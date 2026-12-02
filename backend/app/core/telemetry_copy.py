"""The telemetry copy catalog: every user-facing finding sentence.

The water solver returns *what* happened; the words live in
``data/telemetry-copy.json`` and reach this module as generated data, so the
numerical layer carries no prose. A template is a Python ``str.format`` string
resolved against the published ``context`` plus the model's named constants, so
a threshold quoted in copy is still the one constant the solver applies.
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from app.core.water import constants as water_constants
from app.core.water.telemetry_copy_data import CATALOG

_CONSTANTS = {
    name: value
    for name, value in vars(water_constants).items()
    if name.isupper() and isinstance(value, (int, float))
}


def catalog() -> dict[str, dict[str, Any]]:
    """The catalog, keyed by telemetry code."""
    return CATALOG


def codes() -> frozenset[str]:
    """Every code the catalog carries copy for."""
    return frozenset(CATALOG)


def render(code: str, values: Mapping[str, Any]) -> str:
    """Render one code's sentence from its catalog template."""
    entry = CATALOG[code]
    variants = entry.get("variants")
    template = (
        variants.get(str(values.get("reason")), next(iter(variants.values())))
        if variants
        else entry["message"]
    )
    return template.format(**{**_CONSTANTS, **values})
