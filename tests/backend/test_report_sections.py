"""Render gates for report sections: presence, isolation, and lib access.

Typst is not a Python dependency (plans/report-renderer.md §7.1); these skip
loudly without the binary, like the formatting parity gate.
"""

from __future__ import annotations

import json
import re
import shutil
import subprocess
import tempfile
from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest

from app.schemas.report_bundle import BUNDLE_FORMAT
from app.services.prose import parse_markdown

ROOT = Path(__file__).resolve().parents[2]
TEMPLATES = ROOT / "backend" / "app" / "templates"
BUNDLE = ROOT / "tests" / "conformance" / "fixtures" / "report-bundle.json"

TYPST = shutil.which("typst")

pytestmark = pytest.mark.skipif(
    TYPST is None, reason="typst binary not installed; render gates skipped"
)

SECTION_IDS = (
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


def stage_root(tmp: Path, bundle: Path | dict[str, Any]) -> Path:
    """Reproduce the service's temp root: templates + report.json beside them."""
    root = tmp / "report"
    shutil.copytree(TEMPLATES, root)
    if isinstance(bundle, dict):
        (root / "report.json").write_text(json.dumps(bundle))
    else:
        shutil.copy(bundle, root / "report.json")
    return root


def run_typst(argv: list[str], root: Path) -> subprocess.CompletedProcess[str]:
    completed = subprocess.run(
        [
            TYPST,
            *argv,
            "--root",
            str(root),
            "--font-path",
            str(root / "fonts"),
            "--ignore-system-fonts",
        ],
        capture_output=True,
        text=True,
        timeout=120,
        check=False,
    )
    if completed.returncode != 0:
        raise AssertionError(f"typst {' '.join(argv)} failed:\n{completed.stderr}")
    return completed


def probe(root: Path, source: str) -> Any:
    path = root / "probe.typ"
    path.write_text(source)
    completed = run_typst(["eval", "query(<probe>)", "--in", str(path)], root)
    payload = json.loads(completed.stdout)
    assert len(payload) == 1, "expected one <probe> metadata node"
    return payload[0]["value"]


def compile_argv(
    root: Path,
    target: Path,
    sections: str | None = None,
    paper: str | None = None,
    mass_format: str | None = None,
) -> list[str]:
    argv = ["compile", "--input", "bundle=/report.json"]
    if sections is not None:
        argv += ["--input", f"sections={sections}"]
    if paper is not None:
        argv += ["--input", f"paper={paper}"]
    if mass_format is not None:
        argv += ["--input", f"mass-format={mass_format}"]
    return [*argv, str(root / "report.typ"), str(target)]


def render(root: Path, sections: str | None = None, paper: str | None = None) -> None:
    run_typst(compile_argv(root, root / "report.pdf", sections, paper), root)


def page_size(root: Path, paper: str = "auto") -> tuple[float, float]:
    target = root / "page-{p}.svg"
    run_typst(
        [
            "compile",
            "--format",
            "svg",
            "--input",
            "bundle=/report.json",
            "--input",
            f"paper={paper}",
            str(root / "report.typ"),
            str(target),
        ],
        root,
    )
    head = (root / "page-1.svg").read_text()[:400]
    width = re.search(r'width="([0-9.]+)pt"', head)
    height = re.search(r'height="([0-9.]+)pt"', head)
    assert width and height, "SVG page box missing"
    return (round(float(width.group(1)), 1), round(float(height.group(1)), 1))


A4 = (595.3, 841.9)
US_LETTER = (612.0, 792.0)


def us_customary(bundle: dict[str, Any]) -> dict[str, Any]:
    nodes = bundle["catalog"]["nodes"]
    nodes["batch.v_ferm"].update(unit="gal", symbol="gal")
    nodes["solver.batch.m_grist"].update(unit="lb", symbol="lb")
    nodes["mash.strike_water_temp_c"].update(unit="degF", symbol="°F")
    return bundle


def fixture() -> dict[str, Any]:
    return json.loads(BUNDLE.read_text())


@pytest.fixture(scope="session")
def shared_root(tmp_path_factory: pytest.TempPathFactory) -> Path:
    """The fixture bundle staged once, for every case that reads the base bundle."""
    return stage_root(tmp_path_factory.mktemp("shared"), BUNDLE)


@pytest.fixture(scope="session")
def compiled(shared_root: Path) -> Callable[..., Path]:
    """One compile per (paper, section set) over the shared bundle."""
    cache: dict[tuple[str, str], Path] = {}

    def compiled(sections: str | None = None, paper: str | None = None) -> Path:
        key = (paper or "auto", sections or "")
        if key not in cache:
            target = shared_root / f"shared-{len(cache)}.pdf"
            run_typst(compile_argv(shared_root, target, sections, paper), shared_root)
            cache[key] = target
        return cache[key]

    return compiled


PRESENCE_PROBE = (
    '#import "sections/volume-ledger.typ": present-volume-ledger\n'
    "#metadata(present-volume-ledger()) <probe>\n"
)

BREWHOUSE_PRESENCE_PROBE = (
    '#import "sections/brewhouse.typ": present-brewhouse\n'
    "#metadata(present-brewhouse()) <probe>\n"
)

VOLUME_LATE_NOTE_PROBE = (
    '#import "sections/volume-ledger.typ": late-sugar-note\n'
    "#metadata(late-sugar-note()) <probe>\n"
)

LIQUOR_PRESENCE_PROBE = (
    '#import "sections/liquor-ledger.typ": present-liquor-ledger\n'
    "#metadata(present-liquor-ledger()) <probe>\n"
)

WATER_PRESENCE_PROBE = (
    '#import "sections/water-chemistry.typ": present-water-chemistry\n'
    "#metadata(present-water-chemistry()) <probe>\n"
)

WATER_ROW_PROBE = (
    '#import "sections/water-chemistry.typ": ion-rows\n'
    "#metadata(ion-rows.map(row => row.label)) <probe>\n"
)

WATER_EVENT_PROBE = (
    '#import "sections/water-chemistry.typ": ordered-events\n'
    '#metadata(ordered-events().map(event => event.at("severity"))) <probe>\n'
)

WATER_DOSAGE_PROBE = (
    '#import "sections/water-chemistry.typ": present-dosage\n'
    "#metadata(present-dosage()) <probe>\n"
)

WATER_SPARGE_LINE_PROBE = (
    '#import "sections/water-chemistry.typ": sparge-line\n'
    "#metadata(sparge-line()) <probe>\n"
)

WATER_DOSE_KEYS_PROBE = (
    '#import "sections/water-chemistry.typ": dose-keys\n'
    '#metadata(dose-keys("mash_additions")) <probe>\n'
)

WATER_LACTATE_PROBE = (
    '#import "sections/water-chemistry.typ": lactate-line\n'
    "#metadata(lactate-line()) <probe>\n"
)

WATER_DOSE_NONZERO_PROBE = (
    '#import "sections/water-chemistry.typ": nonzero\n'
    "#metadata((\n"
    '  mash_gypsum: nonzero("mash_additions.gypsum_kg"),\n'
    '  mash_epsom: nonzero("mash_additions.epsom_kg"),\n'
    '  sparge_gypsum: nonzero("sparge_additions.gypsum_kg"),\n'
    '  sparge_acid: nonzero("sparge_additions.acid_l"),\n'
    ")) <probe>\n"
)

WATER_OBJECTIVES_PRESENCE_PROBE = (
    '#import "sections/water-objectives.typ": present-water-objectives\n'
    "#metadata(present-water-objectives()) <probe>\n"
)

WATER_OBJECTIVES_ROWS_PROBE = (
    '#import "sections/water-objectives.typ": objective-rows\n'
    "#metadata(objective-rows().map(row => row.label)) <probe>\n"
)

BATCH_FACTS_PROBE = (
    '#import "sections/batch-facts.typ": present-batch-facts\n'
    "#metadata(present-batch-facts()) <probe>\n"
)

MASH_RESTS_PRESENCE_PROBE = (
    '#import "sections/mash-rests.typ": present-mash-rests\n'
    "#metadata(present-mash-rests()) <probe>\n"
)

MASH_RESTS_ROWS_PROBE = (
    '#import "lib/format.typ": formatted-table\n'
    '#metadata(formatted-table("mash.rests").map(row => row.at("name").at("text"))) <probe>\n'
)

HOPS_PRESENCE_PROBE = (
    '#import "sections/hops.typ": present-hops\n'
    "#metadata(present-hops()) <probe>\n"
)

HOPS_PURCHASE_PROBE = (
    '#import "sections/purchases.typ": present-hop-purchases\n'
    "#metadata(present-hop-purchases()) <probe>\n"
)

GRAIN_PURCHASE_PROBE = (
    '#import "sections/purchases.typ": present-grain-purchases\n'
    "#metadata(present-grain-purchases()) <probe>\n"
)

HOPS_STRATEGY_PROBE = (
    '#import "sections/hop-strategy.typ": present-hop-strategy\n'
    "#metadata(present-hop-strategy()) <probe>\n"
)

DISCUSSION_PROBE = (
    '#import "sections/discussion.typ": present-discussion\n'
    "#metadata(present-discussion()) <probe>\n"
)

FERMENTATION_STRATEGY_PROBE = (
    '#import "sections/fermentation-strategy.typ": present-fermentation-strategy\n'
    "#metadata(present-fermentation-strategy()) <probe>\n"
)

YEAST_PRESENCE_PROBE = (
    '#import "sections/yeast.typ": present-yeast\n'
    "#metadata(present-yeast()) <probe>\n"
)

LIMITS_PRESENCE_PROBE = (
    '#import "sections/limits.typ": present-limits\n'
    "#metadata(present-limits()) <probe>\n"
)

EXTRACT_LEDGER_PROBE = (
    '#import "sections/limits.typ": present-extract-ledger\n'
    "#metadata(present-extract-ledger()) <probe>\n"
)

EXTRACT_ROW_LABELS_PROBE = (
    '#import "sections/limits.typ": extract-rows\n'
    "#metadata(extract-rows.map(row => row.label)) <probe>\n"
)

BREWHOUSE_ROWS_PROBE = (
    '#import "sections/brewhouse.typ": rows\n'
    "#metadata(rows.map(row => (row.at(0), row.at(1)))) <probe>\n"
)

# Both ratios print as solved values, whichever constraint the solve held.
BREWHOUSE_CONSTRAINT_PROBE = (
    '#import "sections/brewhouse.typ": constraint-rows\n'
    "#metadata(constraint-rows) <probe>\n"
)

# The grist row prints only when the grist is the binding constraint.
YEAST_GRIST_PROBE = (
    '#import "sections/yeast.typ": grist-below-cap\n'
    "#metadata(grist-below-cap()) <probe>\n"
)

YEAST_STRAIN_PROBE = (
    '#import "sections/yeast.typ": temperature-line\n'
    "#metadata(temperature-line()) <probe>\n"
)

# A non-zero derate earns the subtraction row in the yeast layout.
YEAST_GATES_PROBE = (
    '#import "sections/yeast.typ": presents-derate\n'
    "#metadata((derate: presents-derate())) <probe>\n"
)


def test_hops_is_present_with_the_charges(shared_root: Path) -> None:
    assert probe(shared_root, HOPS_PRESENCE_PROBE) is True


def test_hops_is_absent_without_any_charge() -> None:
    bundle = fixture()
    for table in ("batch.boil_hops", "batch.whirlpool_hops", "batch.dry_hops"):
        del bundle["formatted_tables"][table]

    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        assert probe(root, HOPS_PRESENCE_PROBE) is False
        render(root, "hops")


def test_the_hop_strategy_survives_without_hop_rows() -> None:
    bundle = fixture()
    for table in ("batch.boil_hops", "batch.whirlpool_hops", "batch.dry_hops"):
        del bundle["formatted_tables"][table]

    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        assert probe(root, HOPS_STRATEGY_PROBE) is True
        render(root, "hop-strategy")


def test_prose_tables_render_with_a_full_cell_grid() -> None:
    ast = {
        "type": "doc",
        "children": [
            {
                "type": "table",
                "align": ["left"],
                "header": [[{"type": "text", "value": "Header"}]],
                "rows": [[[{"type": "text", "value": "Cell"}]]],
            }
        ],
    }
    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), fixture())
        (root / "table.json").write_text(json.dumps(ast))
        (root / "prose-table-probe.typ").write_text(
            '#import "lib/prose.typ": prose-node\n#prose-node(json("table.json"))\n'
        )
        completed = run_typst(
            ["eval", "query(selector(table))", "--in", str(root / "prose-table-probe.typ")],
            root,
        )
        rendered = json.loads(completed.stdout)
        assert len(rendered) == 1
        assert "0.4pt" in rendered[0]["stroke"]
        assert "#b9b1a4" in rendered[0]["stroke"]


def test_prose_math_renders_as_inline_equations() -> None:
    ast = parse_markdown(r"Salt $\text{CaCl}_2$ and $SO_4^{2-}$.")
    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), fixture())
        (root / "math.json").write_text(json.dumps(ast))
        (root / "prose-math-probe.typ").write_text(
            '#import "lib/prose.typ": prose-node\n#prose-node(json("math.json"))\n'
        )
        completed = run_typst(
            [
                "eval",
                "query(selector(math.equation))",
                "--in",
                str(root / "prose-math-probe.typ"),
            ],
            root,
        )
        rendered = json.loads(completed.stdout)
        assert [equation["block"] for equation in rendered] == [False, False]
        assert rendered[0]["body"] == {
            "func": "attach",
            "base": {"func": "text", "text": "CaCl"},
            "t": None,
            "b": {"func": "text", "text": "2"},
        }
        assert rendered[1]["body"]["t"]["children"][1] == {"func": "text", "text": "-"}


def test_the_hop_purchase_table_is_present_with_its_rows(shared_root: Path) -> None:
    assert probe(shared_root, HOPS_PURCHASE_PROBE) is True


def test_the_grain_purchase_table_is_present_with_its_rows(shared_root: Path) -> None:
    assert probe(shared_root, GRAIN_PURCHASE_PROBE) is True


def test_the_hop_strategy_is_present_with_its_markdown(shared_root: Path) -> None:
    assert probe(shared_root, HOPS_STRATEGY_PROBE) is True


def test_the_hop_strategy_is_absent_without_rows() -> None:
    bundle = fixture()
    del bundle["formatted_tables"]["report.hop_strategy"]

    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        assert probe(root, HOPS_STRATEGY_PROBE) is False
        render(root, "hop-strategy")


def test_the_discussion_is_present_with_its_markdown(shared_root: Path) -> None:
    assert probe(shared_root, DISCUSSION_PROBE) is True


def test_the_discussion_is_absent_without_rows() -> None:
    bundle = fixture()
    del bundle["formatted_tables"]["report.discussion"]

    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        assert probe(root, DISCUSSION_PROBE) is False
        render(root, "discussion")


def test_the_fermentation_strategy_is_present_with_its_markdown(shared_root: Path) -> None:
    assert probe(shared_root, FERMENTATION_STRATEGY_PROBE) is True


def test_the_fermentation_strategy_is_absent_without_rows() -> None:
    bundle = fixture()
    del bundle["formatted_tables"]["report.fermentation_strategy"]

    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        assert probe(root, FERMENTATION_STRATEGY_PROBE) is False
        render(root, "fermentation-strategy")


def test_the_hop_purchase_table_is_absent_without_rows() -> None:
    bundle = fixture()
    del bundle["formatted_tables"]["report.hop_purchases"]

    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        assert probe(root, HOPS_PURCHASE_PROBE) is False
        render(root, "purchases")


def test_brewhouse_is_present_with_the_process_inputs(shared_root: Path) -> None:
    assert probe(shared_root, BREWHOUSE_PRESENCE_PROBE) is True


def test_brewhouse_is_absent_without_a_process_input() -> None:
    bundle = fixture()
    del bundle["formatted"]["batch.conversion_efficiency"]

    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        assert probe(root, BREWHOUSE_PRESENCE_PROBE) is False
        render(root, "brewhouse")


def test_the_brewhouse_names_the_pinned_target(shared_root: Path) -> None:
    assert probe(shared_root, BREWHOUSE_ROWS_PROBE)[0] == [
        "Target ABV",
        "batch.target_abv",
    ]


def test_an_og_pin_retitles_the_target_row() -> None:
    bundle = fixture()
    bundle["state"]["valuation"]["batch.scale_pin"] = "og"
    bundle["formatted"]["batch.target_og"] = {
        "text": "1.075",
        "number": "1.075",
        "unit": "SG",
        "base": None,
        "dimension": None,
    }

    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        assert probe(root, BREWHOUSE_ROWS_PROBE)[0] == ["Target OG", "batch.target_og"]
        render(root, "brewhouse")


def test_an_fg_pin_retitles_the_target_row() -> None:
    bundle = fixture()
    bundle["state"]["valuation"]["batch.scale_pin"] = "fg"
    bundle["formatted"]["batch.target_fg"] = {
        "text": "1.012",
        "number": "1.012",
        "unit": "SG",
        "base": None,
        "dimension": None,
    }

    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        assert probe(root, BREWHOUSE_ROWS_PROBE)[0] == ["Target FG", "batch.target_fg"]
        render(root, "brewhouse")


def test_the_brewhouse_prints_both_solved_ratios(shared_root: Path) -> None:
    assert probe(shared_root, BREWHOUSE_CONSTRAINT_PROBE) == [
        ["Constraint", "batch.topology"],
        ["Liquor-to-grist ratio", "solver.batch.mash_thickness_l_per_kg"],
        ["Runnings ratio (r)", "batch.runnings_ratio"],
    ]


def test_the_brewhouse_ratios_do_not_depend_on_the_topology(shared_root: Path) -> None:
    bundle = fixture()
    bundle["state"]["valuation"]["batch.topology"] = "runoff_ratio"
    bundle["formatted"]["batch.topology"] = {"text": "Runnings ratio (r)"}
    bundle["state"]["valuation"]["solver.batch"]["mash_thickness_l_per_kg"] = 3.4
    bundle["formatted"]["solver.batch.mash_thickness_l_per_kg"] = {
        "text": "3.40 L/kg",
        "number": "3.40",
        "unit": "L/kg",
    }

    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        assert probe(root, BREWHOUSE_CONSTRAINT_PROBE) == [
            ["Constraint", "batch.topology"],
            ["Liquor-to-grist ratio", "solver.batch.mash_thickness_l_per_kg"],
            ["Runnings ratio (r)", "batch.runnings_ratio"],
        ]
        render(root, "brewhouse")


@pytest.mark.parametrize("section", SECTION_IDS)
def test_a_section_renders_alone_and_in_the_full_report(
    compiled: Callable[..., Path], section: str
) -> None:
    assert compiled(section).stat().st_size > 0
    assert compiled().stat().st_size > 0


def test_the_volume_ledger_names_the_sugar_inside_the_post_boil(shared_root: Path) -> None:
    assert probe(shared_root, VOLUME_LATE_NOTE_PROBE) == (
        "Late sugar (0.5 L) is included in the post-boil figure."
    )


def test_the_late_sugar_note_is_absent_without_a_sugar_volume() -> None:
    bundle = fixture()
    del bundle["formatted"]["batch.late_addition_volume_l"]

    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        assert probe(root, VOLUME_LATE_NOTE_PROBE) is None
        render(root, "volume-ledger")


def test_liquor_ledger_is_present_with_the_hlt_budget(shared_root: Path) -> None:
    assert probe(shared_root, LIQUOR_PRESENCE_PROBE) is True


def test_liquor_ledger_is_absent_without_the_hlt_budget() -> None:
    bundle = fixture()
    del bundle["formatted"]["solver.batch.hlt.v_hlt_debt"]

    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        assert probe(root, LIQUOR_PRESENCE_PROBE) is False
        render(root, "liquor-ledger")


def test_water_chemistry_is_present_with_the_treated_mash(shared_root: Path) -> None:
    assert probe(shared_root, WATER_PRESENCE_PROBE) is True


def test_water_chemistry_is_absent_without_the_final_vector() -> None:
    bundle = fixture()
    del bundle["formatted"]["solver.water.post_dose_mash_ions.calcium_ca"]

    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        assert probe(root, WATER_PRESENCE_PROBE) is False
        render(root, "water-chemistry")


def test_the_water_table_has_one_row_per_working_ion(shared_root: Path) -> None:
    assert probe(shared_root, WATER_ROW_PROBE) == [
        "Calcium",
        "Magnesium",
        "Sodium",
        "Sulfate",
        "Chloride",
        "Alkalinity (as CaCO₃)",
    ]


def test_water_objectives_are_present_with_the_pinned_set(shared_root: Path) -> None:
    assert probe(shared_root, WATER_OBJECTIVES_PRESENCE_PROBE) is True


def test_water_objectives_are_absent_without_a_pinned_set() -> None:
    bundle = fixture()
    del bundle["state"]["collections"]["water.pinned_ions"]

    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        assert probe(root, WATER_OBJECTIVES_PRESENCE_PROBE) is False
        render(root, "water-objectives")


def test_water_objectives_list_the_checked_ions(shared_root: Path) -> None:
    assert probe(shared_root, WATER_OBJECTIVES_ROWS_PROBE) == [
        "Calcium",
        "Magnesium",
        "Sodium",
        "Sulfate",
        "Chloride",
        "Alkalinity (as CaCO₃)",
    ]


def test_water_objectives_follow_the_checked_subset() -> None:
    bundle = fixture()
    bundle["state"]["collections"]["water.pinned_ions"] = [{"ion": "so4"}, {"ion": "cl"}]

    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        assert probe(root, WATER_OBJECTIVES_ROWS_PROBE) == ["Sulfate", "Chloride"]
        render(root, "water-objectives")


def test_water_telemetry_reads_problems_first() -> None:
    # The fixture has a NOTE and an INFO; add a WARNING to prove severity order.
    bundle = fixture()
    bundle["telemetry"]["solver.water"]["telemetry"].append(
        {
            "code": "GUARDRAIL_TEST",
            "category": "GUARDRAIL",
            "severity": "WARNING",
            "message": "A warning.",
            "context": {},
        }
    )

    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        assert probe(root, WATER_EVENT_PROBE) == ["WARNING", "NOTE", "INFO"]


def test_the_dosage_subsection_is_present_with_the_additions(shared_root: Path) -> None:
    assert probe(shared_root, WATER_DOSAGE_PROBE) is True
    assert probe(shared_root, WATER_DOSE_NONZERO_PROBE) == {
        "mash_gypsum": True,
        "mash_epsom": False,
        "sparge_gypsum": True,
        "sparge_acid": True,
    }


def test_the_sparge_line_names_the_demand_and_the_available_liquor(shared_root: Path) -> None:
    assert probe(shared_root, WATER_SPARGE_LINE_PROBE) == (
        "HLT after top-up to 18.7 L · 17.7 L sparged of 17.7 L available"
    )


def test_the_dose_table_hides_zero_rounded_rows(shared_root: Path) -> None:
    assert probe(shared_root, WATER_DOSE_KEYS_PROBE) == [
        "mash_additions.gypsum_kg",
        "mash_additions.cacl2_kg",
        "mash_additions.acid_l",
    ]


def test_a_residue_that_rounds_to_zero_is_not_a_dose() -> None:
    bundle = fixture()
    water = bundle["state"]["valuation"]["solver.water"]
    water["mash_additions.epsom_kg"] = 1e-9
    bundle["formatted"]["solver.water.mash_additions.epsom_kg"] = {
        "text": "0.0 g",
        "number": "0.0",
        "unit": "g",
        "base": None,
        "dimension": None,
    }

    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        assert probe(root, WATER_DOSE_KEYS_PROBE) == [
            "mash_additions.gypsum_kg",
            "mash_additions.cacl2_kg",
            "mash_additions.acid_l",
        ]
        render(root, "water-chemistry")


def test_a_visible_dose_prints_even_when_it_is_small() -> None:
    bundle = fixture()
    water = bundle["state"]["valuation"]["solver.water"]
    water["mash_additions.epsom_kg"] = 0.0012
    bundle["formatted"]["solver.water.mash_additions.epsom_kg"] = {
        "text": "1.2 g",
        "number": "1.2",
        "unit": "g",
        "base": None,
        "dimension": None,
    }

    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        assert probe(root, WATER_DOSE_KEYS_PROBE) == [
            "mash_additions.gypsum_kg",
            "mash_additions.cacl2_kg",
            "mash_additions.epsom_kg",
            "mash_additions.acid_l",
        ]


def test_the_dosage_reports_the_lactate_load(shared_root: Path) -> None:
    assert probe(shared_root, WATER_LACTATE_PROBE) == (
        "Added lactate 110.7 ppm (sensory threshold 400 ppm)"
    )


def test_a_non_lactic_medium_reports_no_lactate_line() -> None:
    bundle = fixture()
    bundle["state"]["valuation"]["water.added_lactate_ppm"] = 0.0
    bundle["formatted"]["water.added_lactate_ppm"]["number"] = "0.0"
    bundle["formatted"]["water.added_lactate_ppm"]["text"] = "0.0 ppm"

    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        assert probe(root, WATER_LACTATE_PROBE) is None
        render(root, "water-chemistry")


def test_the_dosage_subsection_is_absent_without_the_additions() -> None:
    bundle = fixture()
    del bundle["formatted"]["solver.water.mash_additions.gypsum_kg"]

    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        assert probe(root, WATER_DOSAGE_PROBE) is False
        # The chemistry table still renders: the dosage is its own gate.
        render(root, "water-chemistry")


def test_limits_is_present_with_the_feasibility_bound(shared_root: Path) -> None:
    assert probe(shared_root, LIMITS_PRESENCE_PROBE) is True


def test_limits_is_absent_without_a_feasibility_bound() -> None:
    bundle = fixture()
    del bundle["formatted"]["solver.batch.max_feasible_abv"]

    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        assert probe(root, LIMITS_PRESENCE_PROBE) is False
        render(root, "limits")


def test_the_extract_ledger_is_present_with_the_solved_chain(shared_root: Path) -> None:
    assert probe(shared_root, EXTRACT_LEDGER_PROBE) is True


def test_the_extract_ledger_is_absent_without_the_chain() -> None:
    bundle = fixture()
    del bundle["formatted"]["solver.batch.extract.s_potential"]

    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        assert probe(root, EXTRACT_LEDGER_PROBE) is False
        # The feasibility block still renders: the ledger is its own gate.
        render(root, "limits")


def test_the_extract_ledger_runs_potential_to_fermenter(shared_root: Path) -> None:
    assert probe(shared_root, EXTRACT_ROW_LABELS_PROBE) == [
        "Potential extract (dry basis)",
        "Conversion inefficiency",
        "Converted extract",
        "Mash tun and transfer losses",
        "Extract into the kettle",
        "Late additions",
        "Post-boil extract",
        "Kettle losses",
        "Extract into the fermenter",
    ]


def test_batch_facts_is_present_with_the_realized_values(shared_root: Path) -> None:
    assert probe(shared_root, BATCH_FACTS_PROBE) is True


def test_batch_facts_is_absent_without_a_realized_fact() -> None:
    bundle = fixture()
    del bundle["formatted"]["solver.batch.apparent_attenuation"]

    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        assert probe(root, BATCH_FACTS_PROBE) is False
        render(root, "batch-facts")


def test_mash_rests_lists_the_enabled_schedule(shared_root: Path) -> None:
    assert probe(shared_root, MASH_RESTS_PRESENCE_PROBE) is True
    assert probe(shared_root, MASH_RESTS_ROWS_PROBE) == ["Beta-Amylase Rest"]


def test_mash_rests_is_absent_without_enabled_rows() -> None:
    bundle = fixture()
    del bundle["formatted_tables"]["mash.rests"]

    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        assert probe(root, MASH_RESTS_PRESENCE_PROBE) is False


def test_the_short_id_truncates_with_an_ellipsis(shared_root: Path) -> None:
    source = (
        '#import "lib/format.typ": short-id\n'
        "#metadata((\n"
        '  long: short-id("f2bee3d3-ef7b-4025-996a-0919e2a3b794"),\n'
        '  short: short-id("frozen-1"),\n'
        ")) <probe>\n"
    )
    assert probe(shared_root, source) == {"long": "f2bee3d3…", "short": "frozen-1"}


def test_the_document_metadata_carries_the_full_identity(shared_root: Path) -> None:
    completed = run_typst(
        [
            "query",
            "--input",
            "bundle=/report.json",
            str(shared_root / "report.typ"),
            "<report-meta>",
        ],
        shared_root,
    )
    payload = json.loads(completed.stdout)
    assert len(payload) == 1
    meta = payload[0]["value"]
    assert meta["batch_id"] == "frozen-1"
    assert meta["content_hash"].startswith("sha256:")
    assert meta["sections"] == list(SECTION_IDS)


def test_the_renderer_expects_the_current_bundle_format() -> None:
    source = (TEMPLATES / "lib" / "bundle.typ").read_text()
    declared = re.search(r"#let bundle-format = (\d+)", source)
    assert declared, "bundle.typ must declare the bundle format it reads"
    assert int(declared.group(1)) == BUNDLE_FORMAT


def test_an_older_bundle_is_refused_with_its_version() -> None:
    bundle = fixture()
    bundle["bundle_format"] = 5

    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        with pytest.raises(AssertionError, match="format 5 is not supported"):
            render(root, "batch-facts")


def test_grist_tables_are_present_and_optional(shared_root: Path) -> None:
    source = (
        '#import "lib/format.typ": present-formatted-table\n'
        "#metadata((\n"
        '  major: present-formatted-table("grist.major_malts"),\n'
        '  trace: present-formatted-table("grist.trace_malts"),\n'
        '  sugars: present-formatted-table("batch.sugars"),\n'
        ")) <probe>\n"
    )
    assert probe(shared_root, source) == {"major": True, "trace": True, "sugars": True}

    bundle = fixture()
    del bundle["formatted_tables"]["grist.major_malts"]
    del bundle["formatted_tables"]["batch.sugars"]
    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        assert probe(root, source) == {"major": False, "trace": True, "sugars": False}
        render(root, "batch-facts")


def test_summaries_are_present_and_print_the_frozen_cells(shared_root: Path) -> None:
    source = (
        '#import "lib/format.typ": formatted-summary, present-formatted-summary\n'
        "#metadata((\n"
        '  major: present-formatted-summary("grist.major_malts"),\n'
        '  sugars: present-formatted-summary("batch.sugars"),\n'
        '  overall: present-formatted-summary("overall"),\n'
        '  color: formatted-summary("overall").at("color").at("text"),\n'
        '  yield: formatted-summary("overall").at("extract_yield").at("text"),\n'
        ")) <probe>\n"
    )
    assert probe(shared_root, source) == {
        "major": True,
        "sugars": True,
        "overall": True,
        "color": "31.7 °L",
        "yield": "77.6%",
    }

    bundle = fixture()
    del bundle["formatted_summaries"]["overall"]
    presence = (
        '#import "lib/format.typ": present-formatted-summary\n'
        "#metadata((\n"
        '  major: present-formatted-summary("grist.major_malts"),\n'
        '  overall: present-formatted-summary("overall"),\n'
        ")) <probe>\n"
    )
    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        assert probe(root, presence) == {"major": True, "overall": False}
        render(root, "batch-facts")


def test_volume_ledger_is_present_with_the_cascade_and_equipment(shared_root: Path) -> None:
    assert probe(shared_root, PRESENCE_PROBE) is True


def test_volume_ledger_is_absent_without_the_cascade_output() -> None:
    bundle = fixture()
    outputs = bundle["state"]["valuation"]["solver.batch"]
    for key in [key for key in outputs if key.startswith("cascade.")]:
        del outputs[key]
    for path in [path for path in bundle["formatted"] if path.startswith("solver.batch.cascade.")]:
        del bundle["formatted"][path]

    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        assert probe(root, PRESENCE_PROBE) is False
        render(root, "volume-ledger")


def test_identity_values_resolve_from_the_component_snapshot(shared_root: Path) -> None:
    source = (
        '#import "lib/format.typ": formatted-number, formatted-text\n'
        "#metadata((\n"
        '  full: formatted-text("equipment.mash_dead_space_l"),\n'
        '  number: formatted-number("equipment.mash_dead_space_l"),\n'
        ")) <probe>\n"
    )
    assert probe(shared_root, source) == {"full": "0.5 L", "number": "0.5"}


def test_paper_auto_follows_the_display_units(shared_root: Path) -> None:
    assert page_size(shared_root) == A4

    with tempfile.TemporaryDirectory() as tmp:
        customary = stage_root(Path(tmp), us_customary(fixture()))
        assert page_size(customary) == US_LETTER


def test_paper_spec_overrides_the_unit_default(shared_root: Path) -> None:
    assert page_size(shared_root, "letter") == US_LETTER

    with tempfile.TemporaryDirectory() as tmp:
        customary = stage_root(Path(tmp), us_customary(fixture()))
        assert page_size(customary, "a4") == A4


def test_unknown_paper_fails_loudly(shared_root: Path) -> None:
    with pytest.raises(AssertionError, match="unknown paper"):
        page_size(shared_root, "legal")


def test_the_vendored_font_resolves_without_system_fonts() -> None:
    completed = subprocess.run(
        [
            TYPST,
            "fonts",
            "--ignore-system-fonts",
            "--font-path",
            str(TEMPLATES / "fonts"),
        ],
        capture_output=True,
        text=True,
        timeout=60,
        check=True,
    )
    assert "IBM Plex Sans" in completed.stdout


def test_yeast_is_present_with_a_selected_strain(shared_root: Path) -> None:
    assert probe(shared_root, YEAST_PRESENCE_PROBE) is True


def test_yeast_is_absent_without_a_selected_strain() -> None:
    bundle = fixture()
    del bundle["formatted"]["batch.yeast.name"]

    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        assert probe(root, YEAST_PRESENCE_PROBE) is False
        render(root, "yeast")


def test_the_strain_line_carries_the_sta1_status(shared_root: Path) -> None:
    assert probe(shared_root, YEAST_STRAIN_PROBE) == (
        "15.0–22.0 °C · Medium flocculation · STA1+"
    )

    for value, label in ((False, "STA1−"), (None, "STA1?")):
        bundle = fixture()
        yeast = bundle["state"]["valuation"]["batch.yeast"]
        if value is None:
            yeast.pop("sta1", None)
        else:
            yeast["sta1"] = value
        with tempfile.TemporaryDirectory() as tmp:
            root = stage_root(Path(tmp), bundle)
            assert probe(root, YEAST_STRAIN_PROBE).endswith(" · " + label)


def test_the_derate_row_follows_the_state(shared_root: Path) -> None:
    assert probe(shared_root, YEAST_GATES_PROBE) == {"derate": True}

    bundle = fixture()
    bundle["state"]["valuation"]["batch.attenuation_derate_points"] = 0
    bundle["formatted"]["batch.attenuation_derate_points"] = {"text": "0.0 pts"}

    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        assert probe(root, YEAST_GATES_PROBE) == {"derate": False}
        render(root, "yeast")


ABOVE_CAP_PROBE = (
    '#import "lib/format.typ": formatted-text, present-formatted\n'
    "#metadata((\n"
    '  present: present-formatted("batch.attenuation_above_cap"),\n'
    '  text: if present-formatted("batch.attenuation_above_cap") '
    '{ formatted-text("batch.attenuation_above_cap") } else { "" },\n'
    ")) <probe>\n"
)


def test_the_above_cap_row_appears_only_when_the_cap_is_exceeded(shared_root: Path) -> None:
    assert probe(shared_root, ABOVE_CAP_PROBE) == {"present": True, "text": "2.6 pts"}

    bundle = fixture()
    del bundle["formatted"]["batch.attenuation_above_cap"]

    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        assert probe(root, ABOVE_CAP_PROBE) == {"present": False, "text": ""}
        render(root, "yeast")


def test_the_grist_attenuation_row_follows_the_state(shared_root: Path) -> None:
    assert probe(shared_root, YEAST_GRIST_PROBE) is True

    bundle = fixture()
    # At or above the cap the grist is no longer the binding constraint.
    bundle["state"]["valuation"]["solver.batch"]["grist_attenuation"] = 0.74

    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        assert probe(root, YEAST_GRIST_PROBE) is False
        render(root, "yeast")


EQUIPMENT_PRESENCE_PROBE = (
    '#import "sections/equipment.typ": present-equipment\n'
    "#metadata(present-equipment()) <probe>\n"
)

EQUIPMENT_ROWS_PROBE = (
    '#import "sections/equipment.typ": GROUPS, rows-with-values\n'
    "#metadata(\n"
    "  GROUPS.map(group => (\n"
    "    title: group.title,\n"
    "    rows: rows-with-values(group).map(row => row.at(0)),\n"
    "  ))\n"
    ") <probe>\n"
)

EQUIPMENT_RIG_PROBE = (
    '#import "sections/equipment.typ": rig-line\n'
    "#metadata(rig-line()) <probe>\n"
)


def test_equipment_prints_the_constants_the_rig_has(shared_root: Path) -> None:
    assert probe(shared_root, EQUIPMENT_PRESENCE_PROBE) is True
    assert probe(shared_root, EQUIPMENT_RIG_PROBE) == "HERMS 30L"

    groups = probe(shared_root, EQUIPMENT_ROWS_PROBE)
    assert [group["title"] for group in groups] == [
        "Mash tun",
        "Kettle",
        "Hot liquor tank",
        "Brewhouse",
    ]
    # The fixture's rig carries the losses the volume ledger reads; a constant it
    # does not carry is omitted rather than printed as a dash.
    assert groups[0]["rows"] == ["Dead space", "Transfer loss"]
    assert groups[1]["rows"] == ["Dead space", "Transfer loss", "Trub"]
    assert groups[2]["rows"] == []
    assert groups[3]["rows"] == []


def test_equipment_renders_alone_and_with_the_batch_facts(shared_root: Path) -> None:
    # Batch Facts and the chrome both name the rig; the Equipment section is what
    # supplies that name in its own selection.
    assert probe(shared_root, EQUIPMENT_PRESENCE_PROBE) is True
    render(shared_root, "equipment")
    render(shared_root, "equipment,batch-facts")


def test_a_rig_without_a_name_leaves_the_section_out() -> None:
    bundle = fixture()
    del bundle["formatted"]["equipment.name"]

    with tempfile.TemporaryDirectory() as tmp:
        root = stage_root(Path(tmp), bundle)
        assert probe(root, EQUIPMENT_PRESENCE_PROBE) is False
        render(root, "equipment")
