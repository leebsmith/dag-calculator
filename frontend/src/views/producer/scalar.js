// Scalar valuation: resolves one projected field, applies display units,
// validation, and presentation overrides.

import { refKey, resolveReference } from "../../engine/paths.js";
import { ignoreError } from "../../observability.js";
import { fromBase } from "../../engine/units.js";
import { UNIT_DIMENSIONS, UNIT_SYMBOLS, unitDecimals } from "../registry/units.js";
import { resolvePresentation } from "../registry/concepts.js";
import { formatWithDecimals, unitSymbol } from "../../utils.js";
import { applyPresentation, presentationFor } from "../registry/presentation.js";
import { formatCell } from "./cell.js";

// Resolve a field's value, falling back to its authored root when a mirrored
// solved path is not available yet. A failure is reported, never swallowed.
// The silent default is for direct unit tests; `valuate` passes the app reporter.
function resolveFieldValue(field, engine, reportError = ignoreError) {
  const sourcePath = field.valuePath ?? field.id;
  try {
    return { ok: true, value: engine.resolve(sourcePath) };
  } catch (err) {
    if (!field.valuePath) {
      reportError("producer.scalar.value", err);
      return { ok: false };
    }
    try {
      return { ok: true, value: engine.resolve(field.id) };
    } catch (fallbackError) {
      reportError("producer.scalar.value", fallbackError);
      return { ok: false };
    }
  }
}

function resolveUnit(field, unitMode) {
  const dimDef = field.dimension
    ? UNIT_DIMENSIONS.find((d) => d.id === field.dimension)
    : null;
  const toggleable = Boolean(dimDef && !dimDef.hidden);
  const baseUnitId = dimDef?.units[0]?.[0] ?? null;
  const path = field.valuePath ?? field.id;
  const presentation = field.dimension
    ? resolvePresentation({
        path,
        dimension: field.dimension,
        unitMode,
        displayUnit: field.displayUnit,
      })
    : null;
  const unitId = presentation?.unitId ?? null;
  const baseSymbol = dimDef ? unitSymbol(UNIT_SYMBOLS, field.dimension, baseUnitId) : null;
  return { toggleable, baseUnitId, unitId, baseSymbol, presentation };
}

function presentValue(field, value, artifact, nl, resolved) {
  const { unitId, baseUnitId, baseSymbol, presentation } = resolved;
  const shown =
    unitId && typeof value === "number" && artifact
      ? fromBase(artifact, field.dimension, unitId, value, nl)
      : value;
  let symbol = field.symbol;
  if (!symbol) symbol = presentation?.symbol;
  if (!symbol && unitId) symbol = unitSymbol(UNIT_SYMBOLS, field.dimension, unitId);
  if (!symbol) symbol = baseSymbol;
  const decimals =
    field.decimals ??
    presentation?.decimals ??
    unitDecimals(field.dimension, unitId ?? baseUnitId);
  return { shown, symbol, decimals };
}

// AI AGENT HOOKS: Use this valuator for scalar field resolution and display
// units. Do not duplicated this logic elsewhere.
export function valuateScalar(field, engine, ctx, nl) {
  const { ui, artifact } = ctx;
  const unitMode = ui?.unitMode ?? {};
  const fieldDomains = ctx.fieldDomains ?? {};
  const resolved = resolveFieldValue(field, engine, ctx.reportError);
  if (!resolved.ok) return null;
  const value = resolved.value;
  // Display-only unit resolution (the base value stays canonical). The resolver
  // applies the concept declaration, a per-field pill, a legacy registry pin and
  // the dimension master, in that order. The canonical value never moves.
  const unitResolution = resolveUnit(field, unitMode);
  const { toggleable, baseUnitId, presentation: unitPresentation } = unitResolution;
  const unitId = unitResolution.unitId;
  const { shown, symbol, decimals } = presentValue(field, value, artifact, nl, unitResolution);
  // A toggleable field with no unit id and no registry `unit` (e.g. equipment
  // conversion efficiency) still needs a pill label — fall back to the
  // dimension's base-unit symbol (so a fraction reads "×1", not blank).
  const fallbackSymbol = !symbol && toggleable ? unitSymbol(UNIT_SYMBOLS, field.dimension, baseUnitId, null) : null;
  // Editable number inputs render their natural value (no fixed-decimal
  // padding) so a debounced re-render never rewrites "6" into "6.0" while the
  // user is mid-keystroke. Readouts keep their pinned precision.
  const display = formatCell(shown, {
    decimals: field.control === "number" ? null : decimals,
  }).display;
  const out = {
    ...field,
    value,
    unit: symbol ?? field.unit ?? fallbackSymbol,
    display,
    decimals,
    toggleable,
    unitId,
    // Accented ONLY on a deliberate per-field (or per-concept) deviation from
    // the inherited presentation; declarations and pins never are.
    customized: toggleable && (unitPresentation?.customized ?? false),
  };
  // Per-field domain state of the selected component (e.g. an equipment
  // constant), for inline surfacing.
  const vkey = refKey(resolveReference(artifact, field.id));
  out.validation = (vkey && fieldDomains[vkey]) || null;
  // Host-side presentation overrides (polymorphic labels/units, solver hints).
  // The artifact stays the sole owner of value semantics.
  const presentation = presentationFor(field.id);
  if (presentation) {
    applyPresentation(out, presentation, {
      get: (id) => engine.get(id),
      resolve: (path) => engine.resolve(path),
      displayFloor: (base) =>
        unitId && artifact ? fromBase(artifact, field.dimension, unitId, base, nl) : base,
      displayQuantity: (base) => {
        const converted =
          unitId && artifact ? fromBase(artifact, field.dimension, unitId, base, nl) : base;
        return `${formatWithDecimals(converted, decimals)}${out.unit ? " " + out.unit : ""}`;
      },
      reportError: ctx.reportError,
    });
  }
  return out;
}
