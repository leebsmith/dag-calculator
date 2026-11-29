// Finding operand formatting: the one place a relation operand leaves its base
// unit for display. Reads the user's unit mode and the concept declarations,
// like the scalar producer.

import { fromBase } from "../../engine/units.js";
import { UNIT_DIMENSIONS, UNIT_SYMBOLS, unitDecimals } from "../registry/units.js";
import { resolvePresentation } from "../registry/concepts.js";
import { unitSymbol } from "../../utils.js";
import { nonlinearFns } from "./valuation.js";
import { formatCell, cellLabel } from "./cell.js";

export function createFindingFormatter(artifact, engine, ui) {
  const unitMode = ui?.unitMode ?? {};
  const nl = nonlinearFns(artifact, engine);
  return ({ path = null, value, dimension, unit }) => {
    if (typeof value !== "number" || !Number.isFinite(value)) return "—";
    const dim = UNIT_DIMENSIONS.find((entry) => entry.id === dimension);
    const allowed = new Set((dim?.units ?? []).map(([id]) => id));
    const forced = typeof unit === "string" && allowed.has(unit) ? unit : null;
    let unitId;
    let symbol;
    let decimals;
    if (forced) {
      unitId = forced;
      symbol = unitSymbol(UNIT_SYMBOLS, dimension, forced);
      decimals = unitDecimals(dimension, forced);
    } else {
      const presentation = resolvePresentation({ path, dimension, unitMode });
      unitId = presentation.unitId;
      symbol = presentation.symbol;
      decimals = presentation.decimals;
    }
    if (!unitId) return formatCell(value).display;
    const shown = fromBase(artifact, dimension, unitId, value, nl);
    return cellLabel(shown, { decimals, symbol });
  };
}
