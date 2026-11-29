"""Report rendering: artifacts, spec errors, headers, and the two routes."""

from __future__ import annotations

import json
import os
import shutil
from io import BytesIO
from pathlib import Path

import pytest
from conftest import FakeBatchRepo
from fastapi.testclient import TestClient
from pypdf import PdfReader

from app.auth.deps import get_current_user, require_allowed_user
from app.main import app
from app.schemas.report_bundle import ReportBundle
from app.services import batch_service
from app.services.batch_service import BatchService, get_batch_service
from app.services.bundle_integrity import parse_bundle, seal_bundle
from app.services.report_render import (
    ReportRenderError,
    ReportSpecError,
    parse_spec,
    render,
)

TYPST = shutil.which("typst")

pytestmark = pytest.mark.skipif(
    TYPST is None, reason="typst binary not installed; render gates skipped"
)

UID = "user-1"
BUNDLE = (
    Path(__file__).resolve().parents[2]
    / "tests"
    / "conformance"
    / "fixtures"
    / "report-bundle.json"
)
SECTIONS = (
    "discussion",
    "hop-strategy",
    "fermentation-strategy",
    "process",
    "brewhouse",
    "equipment",
    "batch-facts",
    "mash-rests",
    "hops",
    "purchases",
    "yeast",
    "volume-ledger",
    "liquor-ledger",
    "water-chemistry",
    "water-objectives",
    "limits",
    "checklist",
)


def bundle_dict() -> dict:
    return json.loads(BUNDLE.read_text())


def bundle() -> ReportBundle:
    return parse_bundle(bundle_dict())


def draft_bundle_dict() -> dict:
    """The fixture reshaped as the draft preview the client would post."""
    data = bundle_dict()
    data["batch"].update({"status": "draft", "frozen_at": None, "parent_batch_id": None})
    return seal_bundle(data).model_dump(mode="json")


def _pdf_text(data: bytes) -> str:
    reader = PdfReader(BytesIO(data))
    return "\n".join(page.extract_text() or "" for page in reader.pages)


@pytest.fixture(scope="session")
def render_once():
    """One compile per (bundle, spec) for the session.

    The determinism case renders directly, so its two compiles stay independent
    of this cache.
    """
    cache = {}

    def render_once(bundle_obj, spec):
        key = (
            bundle_obj.content_hash,
            spec.doc_kind,
            spec.fmt,
            spec.sections,
            spec.paper,
            spec.mass_format,
            spec.page,
            os.environ.get("TYPST_BIN"),
        )
        if key not in cache:
            cache[key] = render(bundle_obj, spec)
        return cache[key]

    return render_once


@pytest.fixture(scope="session")
def frozen_report(render_once):
    return render_once(bundle(), parse_spec())


@pytest.fixture(scope="session")
def second_frozen_report():
    return render(bundle(), parse_spec())


def test_a_frozen_bundle_renders_a_pdf(frozen_report) -> None:
    rendered = frozen_report

    assert rendered.data.startswith(b"%PDF")
    assert rendered.media_type == "application/pdf"
    assert rendered.sections == SECTIONS
    assert rendered.pages >= 1
    assert rendered.key is not None and len(rendered.key) == 16


def test_a_png_request_returns_one_page(render_once) -> None:
    rendered = render_once(bundle(), parse_spec(fmt="png", page=2))

    assert rendered.data.startswith(b"\x89PNG")
    assert rendered.media_type == "image/png"
    assert rendered.page == 2


def test_a_page_beyond_the_document_is_a_spec_error() -> None:
    with pytest.raises(ReportSpecError, match="beyond"):
        render(bundle(), parse_spec(fmt="png", page=99))


def test_an_unknown_section_is_a_spec_error() -> None:
    with pytest.raises(ReportSpecError, match="unknown section"):
        render(bundle(), parse_spec(sections="not-a-section"))


def test_an_empty_resolved_selection_is_a_spec_error() -> None:
    data = bundle_dict()
    del data["formatted"]["batch.target_ibu"]  # batch-facts loses its presence

    with pytest.raises(ReportSpecError, match="nothing to report"):
        render(seal_bundle(data), parse_spec(sections="batch-facts"))


def test_the_checklist_section_renders(render_once) -> None:
    rendered = render_once(bundle(), parse_spec(sections="checklist"))

    assert rendered.data.startswith(b"%PDF")
    assert rendered.sections == ("checklist",)
    assert rendered.pages >= 1


def _cell(text: str) -> dict:
    return {"text": text, "number": None, "unit": None}


def test_the_checklist_omits_skipped_steps() -> None:
    data = bundle_dict()
    data["formatted_tables"]["batch.brew_checklist"].append(
        {
            "kind": _cell("step"),
            "phase": _cell("Brew day"),
            "section": _cell("Setup"),
            "title": _cell("SKIPPEDSENTINELTITLE"),
            "text": _cell("SKIPPEDSENTINELTEXT"),
            "level": _cell("info"),
            "skipped": _cell("Skipped: test"),
        }
    )

    rendered = render(seal_bundle(data), parse_spec(sections="checklist"))
    text = _pdf_text(rendered.data)

    assert "SKIPPEDSENTINELTITLE" not in text
    assert "SKIPPEDSENTINELTEXT" not in text
    assert "Brew Day Setup" in text


def test_the_checklist_renders_notes_without_done_when() -> None:
    data = bundle_dict()
    row = data["formatted_tables"]["batch.brew_checklist"][0]
    row["note"] = _cell("NOTESENTINEL")

    rendered = render(seal_bundle(data), parse_spec(sections="checklist"))
    text = _pdf_text(rendered.data)

    assert "NOTESENTINEL" in text
    assert "Done when" not in text


def test_the_ibu_splits_hide_without_whirlpool_hops() -> None:
    data = bundle_dict()
    del data["formatted_tables"]["batch.whirlpool_hops"]

    rendered = render(seal_bundle(data), parse_spec(sections="hops"))
    text = _pdf_text(rendered.data)

    assert "IBU Splits" not in text
    assert "Overall Hops" in text


def test_the_ibu_splits_render_with_whirlpool_hops(render_once) -> None:
    rendered = render_once(bundle(), parse_spec(sections="hops"))
    assert "Hop Allocation" in _pdf_text(rendered.data)


def test_the_hop_allocation_mode_renders(render_once) -> None:
    text = _pdf_text(render_once(bundle(), parse_spec(sections="hops")).data)
    assert "Hop allocation" in text
    assert "Two pools" in text


def test_the_cooling_curve_provenance_renders(render_once) -> None:
    text = _pdf_text(render_once(bundle(), parse_spec(sections="hops")).data)
    assert "Cooling curve" in text
    assert "Garage kettle" in text


def test_the_bract_floor_renders(render_once) -> None:
    rendered = render_once(bundle(), parse_spec(sections="hops"))
    assert "Bract Floor" in _pdf_text(rendered.data)


def test_the_bract_floor_shortfall_renders() -> None:
    data = bundle_dict()
    data["state"]["valuation"]["batch.bract_shortfall_kg"] = 0.0075
    data["formatted"]["batch.bract_shortfall_kg"] = {
        "text": "7.5 g",
        "number": "7.5",
        "unit": "g",
    }

    rendered = render(seal_bundle(data), parse_spec(sections="hops"))
    assert "Short 7.5 g" in _pdf_text(rendered.data)


def test_the_bract_floor_hides_without_lupulin() -> None:
    data = bundle_dict()
    data["state"]["valuation"]["batch.bract_floor_kg"] = 0.0

    rendered = render(seal_bundle(data), parse_spec(sections="hops"))
    assert "Bract Floor" not in _pdf_text(rendered.data)


def test_the_yeast_section_renders_a_known_pof(render_once) -> None:
    data = bundle_dict()
    data["state"]["valuation"]["batch.yeast"]["pof"] = "positive"
    rendered = render_once(seal_bundle(data), parse_spec(sections="yeast"))

    assert rendered.data.startswith(b"%PDF")
    assert rendered.sections == ("yeast",)
    assert rendered.pages >= 1


def test_the_process_notes_section_renders(render_once) -> None:
    rendered = render_once(bundle(), parse_spec(sections="process"))

    assert rendered.data.startswith(b"%PDF")
    assert rendered.sections == ("process",)
    assert rendered.pages >= 1


def test_process_notes_render_markdown() -> None:
    data = bundle_dict()
    data["formatted_tables"]["report.process_notes"][0]["text"]["text"] = (
        "**PROCESSBOLDSENTINEL** and *PROCESSITALICSENTINEL*"
    )

    rendered = render(seal_bundle(data), parse_spec(sections="process"))
    text = _pdf_text(rendered.data)

    assert "PROCESSBOLDSENTINEL" in text
    assert "PROCESSITALICSENTINEL" in text
    assert "**PROCESSBOLDSENTINEL**" not in text


def test_process_notes_render_tables() -> None:
    data = bundle_dict()
    data["formatted_tables"]["report.process_notes"][0]["text"]["text"] = (
        "| Header One | Header Two |\n"
        "| --- | --- |\n"
        "| TableCellOne | TableCellTwo |"
    )

    rendered = render(seal_bundle(data), parse_spec(sections="process"))
    text = _pdf_text(rendered.data)

    assert "Header One" in text
    assert "TableCellOne" in text
    assert "TableCellTwo" in text
    assert "| --- |" not in text


def test_a_legacy_process_notes_collection_still_renders() -> None:
    data = bundle_dict()
    del data["formatted_tables"]["report.process_notes"]
    data["formatted_tables"]["batch.process_notes"] = [
        {"note": {"text": "LEGACYPROCESSNOTESENTINEL"}}
    ]

    rendered = render(seal_bundle(data), parse_spec(sections="process"))
    assert "LEGACYPROCESSNOTESENTINEL" in _pdf_text(rendered.data)


def test_hop_strategy_renders_markdown() -> None:
    data = bundle_dict()
    data["formatted_tables"]["report.hop_strategy"][0]["text"]["text"] = (
        "**STRATEGYBOLDSENTINEL**\n\n- STRATEGYLISTSENTINEL"
    )

    rendered = render(seal_bundle(data), parse_spec(sections="hop-strategy"))
    text = _pdf_text(rendered.data)

    assert "STRATEGYBOLDSENTINEL" in text
    assert "STRATEGYLISTSENTINEL" in text
    assert "**STRATEGYBOLDSENTINEL**" not in text


def test_discussion_renders_markdown() -> None:
    data = bundle_dict()
    data["formatted_tables"]["report.discussion"][0]["text"]["text"] = (
        "**DISCUSSIONBOLDSENTINEL**\n\n- DISCUSSIONLISTSENTINEL"
    )

    rendered = render(seal_bundle(data), parse_spec(sections="discussion"))
    text = _pdf_text(rendered.data)

    assert "DISCUSSIONBOLDSENTINEL" in text
    assert "DISCUSSIONLISTSENTINEL" in text
    assert "**DISCUSSIONBOLDSENTINEL**" not in text


def test_fermentation_strategy_renders_markdown() -> None:
    data = bundle_dict()
    data["formatted_tables"]["report.fermentation_strategy"][0]["text"]["text"] = (
        "**FERMENTBOLDSENTINEL**"
    )

    rendered = render(seal_bundle(data), parse_spec(sections="fermentation-strategy"))
    text = _pdf_text(rendered.data)

    assert "FERMENTBOLDSENTINEL" in text
    assert "**FERMENTBOLDSENTINEL**" not in text


def test_checklist_notes_render_markdown() -> None:
    data = bundle_dict()
    data["formatted_tables"]["batch.brew_checklist"][0]["note"]["text"] = (
        "**CHECKLISTBOLDSENTINEL**"
    )

    rendered = render(seal_bundle(data), parse_spec(sections="checklist"))
    text = _pdf_text(rendered.data)

    assert "CHECKLISTBOLDSENTINEL" in text
    assert "**CHECKLISTBOLDSENTINEL**" not in text


def test_the_mash_rests_section_renders(render_once) -> None:
    rendered = render_once(bundle(), parse_spec(sections="mash-rests"))

    assert rendered.data.startswith(b"%PDF")
    assert rendered.sections == ("mash-rests",)
    assert rendered.pages >= 1


def test_the_mash_rests_section_hides_without_enabled_rows() -> None:
    data = bundle_dict()
    del data["formatted_tables"]["mash.rests"]

    with pytest.raises(ReportSpecError, match="nothing to report"):
        render(seal_bundle(data), parse_spec(sections="mash-rests"))


def test_the_checklist_section_hides_without_rows() -> None:
    data = bundle_dict()
    del data["formatted_tables"]["batch.brew_checklist"]

    with pytest.raises(ReportSpecError, match="nothing to report"):
        render(seal_bundle(data), parse_spec(sections="checklist"))


def test_frozen_renders_are_byte_identical(frozen_report, second_frozen_report) -> None:
    assert frozen_report.data == second_frozen_report.data


def test_the_render_key_tracks_the_spec(
    frozen_report, second_frozen_report, render_once
) -> None:
    assert frozen_report.key == second_frozen_report.key
    assert frozen_report.key != render_once(bundle(), parse_spec(paper="letter")).key
    assert frozen_report.key != render_once(bundle(), parse_spec(fmt="png")).key
    assert (
        frozen_report.key
        != render_once(bundle(), parse_spec(mass_format="lb_oz")).key
    )


def test_mass_format_prints_pounds_and_ounces() -> None:
    rendered = render(bundle(), parse_spec(sections="batch-facts", mass_format="lb_oz"))
    text = "\n".join(page.extract_text() for page in PdfReader(BytesIO(rendered.data)).pages)
    assert " lb " in text, "the grain bill should print pounds"
    assert " kg" not in text, "the grain bill should not still print kilograms"


def test_a_mismatched_typst_binary_is_unavailable(monkeypatch) -> None:
    monkeypatch.setenv("TYPST_BIN", "/bin/true")

    with pytest.raises(ReportRenderError) as exc:
        render(bundle(), parse_spec())
    assert exc.value.unavailable


@pytest.fixture
def service(monkeypatch, render_once):
    """The service renders through the session cache, so a route case reuses the
    compile its spec already has."""
    monkeypatch.setattr(batch_service, "render_bundle", render_once)
    svc = BatchService(FakeBatchRepo())
    app.dependency_overrides[get_batch_service] = lambda: svc
    app.dependency_overrides[get_current_user] = lambda: {"uid": UID, "token": "test"}
    app.dependency_overrides[require_allowed_user] = lambda: {"uid": UID, "token": "test"}
    yield svc
    app.dependency_overrides.clear()


@pytest.fixture
def client(service):
    return TestClient(app)


def frozen_batch(service) -> str:
    service._repo.create(UID, "batch-1", {"name": "House Pale"})
    record, reason = service._repo.freeze(
        UID,
        "batch-1",
        {"valuation": {}, "provenance": {}},
        bundle_factory=lambda frozen_id, row: bundle_dict(),
    )
    assert reason is None
    return record["id"]


def test_get_renders_a_frozen_batch(client, service) -> None:
    batch_id = frozen_batch(service)

    response = client.get(f"/batches/{batch_id}/report")

    assert response.status_code == 200
    assert response.headers["content-type"] == "application/pdf"
    assert response.content.startswith(b"%PDF")
    assert response.headers["X-Report-Sections"].split(",") == list(SECTIONS)
    assert int(response.headers["X-Report-Pages"]) >= 1
    assert response.headers["ETag"].startswith('"')


def test_get_refuses_a_draft(client, service) -> None:
    service._repo.create(UID, "draft-1", {"name": "Draft"})

    response = client.get("/batches/draft-1/report")

    assert response.status_code == 409


def test_get_is_404_for_another_users_batch(client, service) -> None:
    service._repo.create("someone-else", "their-1", {"name": "Theirs"})

    assert client.get("/batches/their-1/report").status_code == 404


def test_get_maps_spec_errors_to_422(client, service) -> None:
    batch_id = frozen_batch(service)

    assert client.get(f"/batches/{batch_id}/report?sections=nope").status_code == 422
    assert client.get(f"/batches/{batch_id}/report?paper=legal").status_code == 422
    assert client.get(f"/batches/{batch_id}/report?doc_kind=label").status_code == 422
    assert (
        client.get(f"/batches/{batch_id}/report?format=png&page=99").status_code == 422
    )


def test_a_png_route_returns_an_image(client, service) -> None:
    batch_id = frozen_batch(service)

    response = client.get(f"/batches/{batch_id}/report?format=png&page=1")

    assert response.status_code == 200
    assert response.headers["content-type"] == "image/png"
    assert response.content.startswith(b"\x89PNG")


def test_post_renders_a_drafts_bundle(client, service) -> None:
    service._repo.create(UID, "frozen-1", {"name": "Draft"})

    response = client.post(
        "/batches/frozen-1/report", json={"bundle": draft_bundle_dict()}
    )

    assert response.status_code == 200
    assert response.content.startswith(b"%PDF")
    # A preview embeds its compile time, so it makes no ETag claim.
    assert "ETag" not in response.headers


def test_post_refuses_a_frozen_batch(client, service) -> None:
    batch_id = frozen_batch(service)

    response = client.post(f"/batches/{batch_id}/report", json={"bundle": bundle_dict()})

    assert response.status_code == 409


def test_post_rejects_a_foreign_bundle(client, service) -> None:
    service._repo.create(UID, "draft-3", {"name": "Draft"})

    response = client.post(
        "/batches/draft-3/report", json={"bundle": draft_bundle_dict()}
    )

    assert response.status_code == 422


def test_post_rejects_a_frozen_bundle_for_a_draft(client, service) -> None:
    service._repo.create(UID, "frozen-1", {"name": "Draft"})

    response = client.post("/batches/frozen-1/report", json={"bundle": bundle_dict()})

    assert response.status_code == 422
