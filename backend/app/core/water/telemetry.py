"""The telemetry stream, one factory per finding code.

Every user-facing finding is a ``TelemetryEvent``; ``warnings`` and ``notes`` on
the boundary response are projections of that single stream rather than a second
wording of the same fact (``derive_findings``). Adding a finding is one factory
edit plus its entry in ``TELEMETRY_CODES`` and ``data/telemetry-copy.json``.

Factories take measurements. The sentence a reader sees lives in the copy
catalog, resolved against the published ``context`` plus the model's named
constants, so this module carries no prose and a threshold quoted in copy is
still the constant the solver applies.
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass, field
from typing import Any

from app.core import telemetry_copy
from app.core.water.constants import (
    HARD_MAGNESIUM_MAX_PPM,
    HARD_SULFATE_MAX_PPM,
    MASH_PH_CEIL,
    MASH_PH_FLOOR,
    MASH_PH_MODEL_MAX,
    MASH_PH_MODEL_MIN,
    MASH_PH_OPTIMAL_HIGH,
    MASH_PH_OPTIMAL_LOW,
    MASH_PH_TARGET_TOLERANCE,
    RECOMMENDED_CALCIUM_MIN_PPM,
    RECOMMENDED_CHLORIDE_MAX_PPM,
    RECOMMENDED_MAGNESIUM_MAX_PPM,
    RECOMMENDED_SODIUM_MAX_PPM,
    SPARGE_ACID_PH,
)

ROUTER = "ROUTER"
GUARDRAIL = "GUARDRAIL"
OPTIMIZATION = "OPTIMIZATION"
ENZYMATIC = "ENZYMATIC"
OPERATIONAL = "OPERATIONAL"
VALIDATION = "VALIDATION"

INFO = "INFO"
NOTE = "NOTE"
WARNING = "WARNING"
ERROR = "ERROR"

IONS = ("ca", "mg", "na", "so4", "cl", "alk")


@dataclass(frozen=True)
class TelemetryEvent:
    """Structured decision and telemetry message matching the ADSCO telemetry contract."""

    code: str
    category: str
    severity: str
    message: str
    context: dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        return {
            "code": self.code,
            "category": self.category,
            "severity": self.severity,
            "message": self.message,
            "context": self.context,
        }


def _event(
    code: str,
    category: str,
    severity: str,
    render: Mapping[str, Any] | None = None,
    **context: Any,
) -> TelemetryEvent:
    """One event: copy rendered from the catalog, measurements published as context."""
    values = {**context, **(render or {})}
    return TelemetryEvent(
        code=code,
        category=category,
        severity=severity,
        message=telemetry_copy.render(code, values),
        context=context,
    )


# ---------------------------------------------------------------------------
# Routing (ROUTER)
# ---------------------------------------------------------------------------


def router_mode_1_linear_flavor() -> TelemetryEvent:
    return _event("ROUTER_MODE_1_LINEAR_FLAVOR", ROUTER, INFO)


def router_mode_2_hybrid_buffer(agent: str) -> TelemetryEvent:
    return _event("ROUTER_MODE_2_HYBRID_BUFFER", ROUTER, INFO, {"agent": agent})


def router_mode_3_nonlinear_clone() -> TelemetryEvent:
    return _event("ROUTER_MODE_3_NONLINEAR_CLONE", ROUTER, INFO)


def router_mode_4_baseline_only() -> TelemetryEvent:
    return _event("ROUTER_MODE_4_BASELINE_ONLY", ROUTER, INFO)


def router_mode_5_custom_sparse(pinned_ions: Sequence[str]) -> TelemetryEvent:
    floating = [ion for ion in IONS if ion not in pinned_ions]
    return _event(
        "ROUTER_MODE_5_CUSTOM_SPARSE",
        ROUTER,
        INFO,
        {"pinned": list(pinned_ions), "floating": floating},
    )


# ---------------------------------------------------------------------------
# Guardrails (GUARDRAIL)
# ---------------------------------------------------------------------------


def calcium_floor_unreachable(actual: float, floor: float) -> TelemetryEvent:
    return _event("GUARDRAIL_CALCIUM_FLOOR_UNREACHABLE", GUARDRAIL, WARNING, actual=actual, floor=floor)


def calcium_floor_overridden(floor: float) -> TelemetryEvent:
    return _event(
        "GUARDRAIL_CALCIUM_FLOOR_OVERRIDDEN",
        GUARDRAIL,
        WARNING,
        floor=floor,
        recommended_min=RECOMMENDED_CALCIUM_MIN_PPM,
    )


def calcium_below_floor(actual: float, floor: float) -> TelemetryEvent:
    return _event("GUARDRAIL_CALCIUM_BELOW_FLOOR", GUARDRAIL, WARNING, actual=actual, floor=floor)


def calcium_above_ceiling(actual: float, ceiling: float, source: float) -> TelemetryEvent:
    return _event(
        "GUARDRAIL_CALCIUM_ABOVE_CEILING",
        GUARDRAIL,
        WARNING,
        {"actual": actual, "added": actual - source},
        ceiling=ceiling,
        source=source,
    )


def calcium_band_overridden(floor: float, ceiling: float) -> TelemetryEvent:
    return _event(
        "GUARDRAIL_CALCIUM_BAND_OVERRIDDEN",
        GUARDRAIL,
        WARNING,
        floor=floor,
        ceiling=ceiling,
    )


def source_contaminant_detected(ion: str, actual: float, limit: float) -> TelemetryEvent:
    return _event(
        "GUARDRAIL_SOURCE_CONTAMINANT_DETECTED",
        GUARDRAIL,
        WARNING,
        {"ion_upper": ion.upper()},
        ion=ion,
        actual=actual,
        limit=limit,
    )


def magnesium_toxicity_ceiling(actual_mg: float, added_mg: float) -> TelemetryEvent:
    return _event(
        "GUARDRAIL_MAGNESIUM_TOXICITY_CEILING",
        GUARDRAIL,
        WARNING,
        {
            "recommended_max": RECOMMENDED_MAGNESIUM_MAX_PPM,
            "hard_max": HARD_MAGNESIUM_MAX_PPM,
        },
        actual_mg=actual_mg,
        added_mg=added_mg,
    )


def sulfate_harshness_ceiling(actual_so4: float) -> TelemetryEvent:
    return _event(
        "GUARDRAIL_SULFATE_HARSHNESS_CEILING",
        GUARDRAIL,
        WARNING,
        actual_so4=actual_so4,
        limit=HARD_SULFATE_MAX_PPM,
    )


def sodium_above_recommended(actual_na: float) -> TelemetryEvent:
    return _event(
        "GUARDRAIL_SODIUM_ABOVE_RECOMMENDED",
        GUARDRAIL,
        WARNING,
        actual_na=actual_na,
        limit=RECOMMENDED_SODIUM_MAX_PPM,
    )


def chloride_above_recommended(actual_cl: float) -> TelemetryEvent:
    return _event(
        "GUARDRAIL_CHLORIDE_ABOVE_RECOMMENDED",
        GUARDRAIL,
        WARNING,
        actual_cl=actual_cl,
        limit=RECOMMENDED_CHLORIDE_MAX_PPM,
    )


def ph_model_out_of_range(predicted_ph: float) -> TelemetryEvent:
    return _event(
        "GUARDRAIL_PH_MODEL_OUT_OF_RANGE",
        GUARDRAIL,
        WARNING,
        {"model_min": MASH_PH_MODEL_MIN, "model_max": MASH_PH_MODEL_MAX},
        predicted_ph=predicted_ph,
    )


# ---------------------------------------------------------------------------
# Optimization (OPTIMIZATION)
# ---------------------------------------------------------------------------


def lp_relaxation_applied() -> TelemetryEvent:
    return _event("OPT_LP_RELAXATION_APPLIED", OPTIMIZATION, NOTE)


def lp_lexicographic_tie_break(epsom_saved_g_per_l: float) -> TelemetryEvent:
    return _event(
        "OPT_LP_LEXICOGRAPHIC_TIE_BREAK",
        OPTIMIZATION,
        INFO,
        epsom_saved_g_per_l=epsom_saved_g_per_l,
    )


def clone_weighted_compromise(ca_error: float, alk_error: float, na_error: float) -> TelemetryEvent:
    return _event(
        "OPT_CLONE_WEIGHTED_COMPROMISE",
        OPTIMIZATION,
        NOTE,
        ca_error=ca_error,
        alk_error=alk_error,
        na_error=na_error,
    )


def clone_constraint_relaxed() -> TelemetryEvent:
    return _event("OPT_CLONE_CONSTRAINT_RELAXED", OPTIMIZATION, NOTE)


def sparse_equalities_only() -> TelemetryEvent:
    return _event("OPT_SPARSE_EQUALITIES_ONLY", OPTIMIZATION, NOTE)


def minimal_mass_achieved(
    total_mass_g: float, dose_rate_g_l: float, added_tds_ppm: float
) -> TelemetryEvent:
    return _event(
        "OPT_MINIMAL_MASS_ACHIEVED",
        OPTIMIZATION,
        INFO,
        total_mass_g=total_mass_g,
        dose_rate_g_l=dose_rate_g_l,
        added_tds_ppm=added_tds_ppm,
    )


# ---------------------------------------------------------------------------
# Enzymatic (ENZYMATIC)
# ---------------------------------------------------------------------------


def acid_dose_prescribed(
    volume_ml: float,
    acid_medium: str,
    meq_total: float,
    ph_start: float,
    ph_target: float,
    ph_after: float,
) -> TelemetryEvent:
    return _event(
        "ENZYMATIC_ACID_DOSE_PRESCRIBED",
        ENZYMATIC,
        INFO,
        volume_ml=volume_ml,
        acid_medium=acid_medium,
        meq_total=meq_total,
        ph_start=ph_start,
        ph_target=ph_target,
        ph_after=ph_after,
    )


def alkaline_dose_prescribed(
    mass_g: float,
    agent: str,
    meq_total: float,
    ph_start: float,
    ph_target: float,
    ph_after: float,
) -> TelemetryEvent:
    return _event(
        "ENZYMATIC_ALKALINE_DOSE_PRESCRIBED",
        ENZYMATIC,
        INFO,
        mass_g=mass_g,
        agent=agent,
        meq_total=meq_total,
        ph_start=ph_start,
        ph_target=ph_target,
        ph_after=ph_after,
    )


def sparge_acid_prescribed(volume_ml: float, acid_medium: str, meq_total: float) -> TelemetryEvent:
    return _event(
        "ENZYMATIC_SPARGE_ACID_PRESCRIBED",
        ENZYMATIC,
        INFO,
        volume_ml=volume_ml,
        acid_medium=acid_medium,
        meq_total=meq_total,
        target_ph=SPARGE_ACID_PH,
    )


def sparge_acid_not_required(
    residual_alkalinity_ppm: float, source_alkalinity_ppm: float
) -> TelemetryEvent:
    return _event(
        "ENZYMATIC_SPARGE_ACID_NOT_REQUIRED",
        ENZYMATIC,
        INFO,
        residual_alkalinity_ppm=residual_alkalinity_ppm,
        source_alkalinity_ppm=source_alkalinity_ppm,
    )


def mash_ph_optimal(predicted_ph: float) -> TelemetryEvent:
    return _event(
        "ENZYMATIC_MASH_PH_OPTIMAL",
        ENZYMATIC,
        INFO,
        {"optimal_low": MASH_PH_OPTIMAL_LOW, "optimal_high": MASH_PH_OPTIMAL_HIGH},
        predicted_ph=predicted_ph,
    )


def mash_ph_out_of_bounds(predicted_ph: float, status: str) -> TelemetryEvent:
    return _event(
        "ENZYMATIC_MASH_PH_OUT_OF_BOUNDS",
        ENZYMATIC,
        WARNING,
        {"optimal_low": MASH_PH_OPTIMAL_LOW, "optimal_high": MASH_PH_OPTIMAL_HIGH},
        predicted_ph=predicted_ph,
        status=status,
    )


def target_mash_ph_unreachable(
    reason: str,
    target_ph: float,
    predicted_ph: float,
    ca_ppm: float,
    mg_ppm: float,
    mitigations: Sequence[str],
) -> TelemetryEvent:
    return _event(
        "TARGET_MASH_PH_UNREACHABLE",
        ENZYMATIC,
        WARNING,
        reason=reason,
        target_ph=target_ph,
        predicted_ph=predicted_ph,
        model_floor=MASH_PH_FLOOR,
        model_ceiling=MASH_PH_CEIL,
        ca_ppm=ca_ppm,
        mg_ppm=mg_ppm,
        mitigations=list(mitigations),
    )


def target_mash_ph_missed(target_ph: float, achieved_ph: float) -> TelemetryEvent:
    return _event(
        "TARGET_MASH_PH_MISSED",
        ENZYMATIC,
        WARNING,
        target_ph=target_ph,
        achieved_ph=achieved_ph,
        tolerance=MASH_PH_TARGET_TOLERANCE,
    )


# ---------------------------------------------------------------------------
# Operational (OPERATIONAL)
# ---------------------------------------------------------------------------


def salt_dissolution_limit() -> TelemetryEvent:
    return _event("OPERATIONAL_SALT_DISSOLUTION_LIMIT", OPERATIONAL, WARNING)


def hlt_surplus(surplus_l: float) -> TelemetryEvent:
    return _event("OPERATIONAL_HLT_SURPLUS", OPERATIONAL, WARNING, surplus_l=surplus_l)


TELEMETRY_CODES: frozenset[str] = frozenset(
    {
        "ROUTER_MODE_1_LINEAR_FLAVOR",
        "ROUTER_MODE_2_HYBRID_BUFFER",
        "ROUTER_MODE_3_NONLINEAR_CLONE",
        "ROUTER_MODE_4_BASELINE_ONLY",
        "ROUTER_MODE_5_CUSTOM_SPARSE",

        "GUARDRAIL_CALCIUM_FLOOR_UNREACHABLE",
        "GUARDRAIL_CALCIUM_FLOOR_OVERRIDDEN",
        "GUARDRAIL_CALCIUM_BELOW_FLOOR",
        "GUARDRAIL_CALCIUM_ABOVE_CEILING",
        "GUARDRAIL_CALCIUM_BAND_OVERRIDDEN",
        "GUARDRAIL_SOURCE_CONTAMINANT_DETECTED",
        "GUARDRAIL_MAGNESIUM_TOXICITY_CEILING",
        "GUARDRAIL_SULFATE_HARSHNESS_CEILING",
        "GUARDRAIL_CHLORIDE_ABOVE_RECOMMENDED",
        "GUARDRAIL_SODIUM_ABOVE_RECOMMENDED",
        "GUARDRAIL_PH_MODEL_OUT_OF_RANGE",
        "OPT_LP_RELAXATION_APPLIED",
        "OPT_LP_LEXICOGRAPHIC_TIE_BREAK",
        "OPT_CLONE_WEIGHTED_COMPROMISE",
        "OPT_CLONE_CONSTRAINT_RELAXED",
        "OPT_SPARSE_EQUALITIES_ONLY",
        "OPT_MINIMAL_MASS_ACHIEVED",
        "ENZYMATIC_ACID_DOSE_PRESCRIBED",
        "ENZYMATIC_ALKALINE_DOSE_PRESCRIBED",
        "ENZYMATIC_SPARGE_ACID_PRESCRIBED",
        "ENZYMATIC_SPARGE_ACID_NOT_REQUIRED",
        "ENZYMATIC_MASH_PH_OPTIMAL",
        "ENZYMATIC_MASH_PH_OUT_OF_BOUNDS",
        "TARGET_MASH_PH_UNREACHABLE",
        "TARGET_MASH_PH_MISSED",
        "OPERATIONAL_SALT_DISSOLUTION_LIMIT",
        "OPERATIONAL_HLT_SURPLUS",
    }
)
"""Every code a factory can emit. The findings channel speaks only this vocabulary."""


def derive_findings(events: Iterable[TelemetryEvent]) -> tuple[list[str], list[str]]:
    """Project ``warnings`` and ``notes`` from the one telemetry stream.

    Warnings are the ``WARNING`` events; notes are the informational optimization
    and guardrail events. Order and deduplication mirror the event stream, so a
    fact appears once per channel.
    """
    warnings: list[str] = []
    notes: list[str] = []
    for event in events:
        if event.severity == WARNING:
            if event.message not in warnings:
                warnings.append(event.message)
        elif event.severity in {NOTE, INFO} and event.category in {OPTIMIZATION, GUARDRAIL}:
            if event.message not in notes:
                notes.append(event.message)
    return warnings, notes
