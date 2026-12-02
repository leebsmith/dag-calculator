"""The telemetry copy catalog: one sentence per finding code, in data/.

The solver carries no prose; `data/telemetry-copy.json` does. These tests hold
the catalog complete against the codes the solver can emit, and hold every
template renderable — a missing placeholder or an unformatted brace fails here
rather than in a boundary response.
"""

from __future__ import annotations

import json
import string
from pathlib import Path

from app.core import telemetry_copy
from app.core.water import telemetry

REPO_DATA = Path(__file__).resolve().parents[2] / "data" / "telemetry-copy.json"


def _sample_values(template: str) -> dict[str, object]:
    values: dict[str, object] = {}
    for _, field_name, _, _ in string.Formatter().parse(template):
        if field_name:
            values[field_name] = 1.0
    return values


def test_the_generated_module_is_current() -> None:
    source = json.loads(REPO_DATA.read_text(encoding="utf-8"))
    assert telemetry_copy.catalog() == source, "run `make generate` after editing the catalog"


def test_the_catalog_covers_exactly_the_emitted_codes() -> None:
    assert telemetry_copy.codes() == telemetry.TELEMETRY_CODES


def test_every_template_renders_without_leftover_fields() -> None:
    for code, entry in telemetry_copy.catalog().items():
        if "variants" in entry:
            for reason, template in entry["variants"].items():
                values = {**_sample_values(template), "reason": reason}
                rendered = telemetry_copy.render(code, values)
                assert "{" not in rendered and "}" not in rendered, (code, rendered)
            continue
        rendered = telemetry_copy.render(code, _sample_values(entry["message"]))
        assert "{" not in rendered and "}" not in rendered, (code, rendered)


def test_a_variant_is_selected_by_its_reason() -> None:
    entry = telemetry_copy.catalog()["TARGET_MASH_PH_UNREACHABLE"]
    for reason, template in entry["variants"].items():
        rendered = telemetry_copy.render(
            "TARGET_MASH_PH_UNREACHABLE",
            {
                "reason": reason,
                "target_ph": 5.0,
                "predicted_ph": 5.5,
                "model_floor": 4.4,
                "model_ceiling": 6.0,
            },
        )
        assert rendered.startswith(template.split(" pH")[0])


def test_the_surplus_copy_carries_no_figure() -> None:
    entry = telemetry_copy.catalog()["OPERATIONAL_HLT_SURPLUS"]
    assert entry["panel"] == "Surplus minerals will be left behind in the HLT."
    assert not any(character.isdigit() for character in entry["panel"])
