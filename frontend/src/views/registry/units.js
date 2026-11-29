// Unit presentation: the dimensions the global switcher exposes, their display
// names, and the id -> symbol map the producer uses for readout labels. Pure
// presentation — never feeds back into the artifact.
//
// `group` clusters the master menu into columns: "Base" = single-reference
// quantities, "Derived" = compound/rate dimensions. Every dimension with
// alternate units must appear here (see tests/guards/unit-menu-coverage.test.js).
//
// Unit entries are `[id, symbol, decimals?]`. `decimals` is the per-UNIT display
// precision (e.g. SG needs 3, °P needs 1) — precision is a property of the unit,
// not the dimension, because switching units on the same field changes how many
// digits are meaningful. A dimension-level `decimals` remains a fallback for
// dimensions whose units share one precision (e.g. color).

export const UNIT_DIMENSIONS = [
  { id: "temperature", group: "Base", label: "Temperature", units: [["degC", "°C", 1], ["degF", "°F", 1]] },
  { id: "temperature_delta", group: "Base", label: "Temperature Δ", units: [["dC", "Δ°C", 1], ["dF", "Δ°F", 1]] },
  { id: "time", group: "Base", label: "Time", units: [["min", "min", 0], ["day", "day", 1]] },
  { id: "volume", group: "Base", label: "Volume", units: [["L", "L", 1], ["gal", "gal", 1], ["qt", "qt", 1], ["ml", "mL", 1]] },
  { id: "mass", group: "Base", label: "Mass", units: [["kg", "kg"], ["lb", "lb", 2], ["oz", "oz", 2], ["g", "g", 1]] },
  { id: "gravity", group: "Base", label: "Gravity", default: "Plato", units: [["SG", "SG", 3], ["Plato", "°P", 1]] },
  { id: "grain_color", group: "Base", label: "Grain Color", default: "EBC", decimals: 1, units: [["Lovibond", "°L"], ["EBC", "EBC"]] },
  { id: "beer_color", group: "Base", label: "Beer Color", default: "EBC", decimals: 1, units: [["SRM", "SRM"], ["EBC", "EBC"]] },
  { id: "percentage", group: "Base", label: "Percentage", default: "pct", units: [["fraction", "×1", 3], ["pct", "%", 1]] },
  { id: "abv", group: "Base", label: "ABV", hidden: true, units: [["pct", "%"]] },
  { id: "ibu", group: "Base", label: "IBU", hidden: true, units: [["IBU", "IBU"]] },
  { id: "ph", group: "Base", label: "pH", hidden: true, units: [["pH", "pH"]] },
  { id: "concentration", group: "Base", label: "Concentration", hidden: true, units: [["ppm", "ppm"]] },
  { id: "volume_per_time", group: "Derived", label: "Boil-off rate", units: [["L_per_hr", "L/hr"], ["gal_per_hr", "gal/hr"]] },
  { id: "temperature_delta_per_time", group: "Derived", label: "Heating Rate", units: [["dC_per_min", "°C/min", 2], ["dF_per_min", "°F/min", 2]] },
  { id: "specific_heat", group: "Derived", label: "Specific Heat", units: [["kcal_per_kg_degC", "kcal/(kg·°C)"], ["btu_per_lb_degF", "BTU/(lb·°F)"]] },
  { id: "mash_thickness", group: "Derived", label: "Mash Thickness", units: [["L_per_kg", "L/kg"], ["qt_per_lb", "qt/lb"]] },
  { id: "extract_yield", group: "Derived", label: "Extract Yield", units: [["L_deg_per_kg", "L·°/kg"], ["gal_deg_per_lb", "gal·°/lb"]] },
  { id: "total_extract", group: "Derived", label: "Total Extract", units: [["L_deg", "L·°"], ["gal_pts", "gal·pts"]] },
];

export const UNIT_SYMBOLS = Object.fromEntries(
  UNIT_DIMENSIONS.map((d) => [d.id, Object.fromEntries(d.units.map(([id, sym]) => [id, sym]))])
);

export const MASS_UNIT_CYCLE = ["oz", "g", "lb", "kg"];

// Dimension-level readout precision. Per-unit decimals win; this map covers
// dimensions without a switchable unit menu and fills the gaps for dimensions
// whose units share one precision.
export const DIMENSION_DECIMALS = {
  temperature: 1,
  temperature_delta: 1,
  time: 0,
  volume: 1,
  volume_per_time: 1,
  temperature_delta_per_time: 2,
  mass: 1,
  grain_color: 1,
  beer_color: 1,
  percentage: 1,
  ph: 2,
  concentration: 1,
  abv: 1,
  ibu: 1,
  specific_heat: 2,
  mash_thickness: 2,
  extract_yield: 2,
  total_extract: 1,
};

// Per-unit display precision: the unit's own `decimals`, else the dimension's
// fallback, else null (the caller trims trailing zeros via `formatValue`).
export function unitDecimals(dimensionId, unitId) {
  const dim = UNIT_DIMENSIONS.find((d) => d.id === dimensionId);
  const unit = dim?.units.find(([id]) => id === unitId);
  return (
    unit?.[2] ??
    CONVERSION_ONLY_DECIMALS[dimensionId]?.[unitId] ??
    dim?.decimals ??
    DIMENSION_DECIMALS[dimensionId] ??
    null
  );
}

function familyMaster(dimensionId, families, picked, dim) {
  if (!families || typeof picked !== "string" || !(picked in families)) return null;
  return (
    rungUnit(dimensionId, picked, "coarse") ??
    rungUnit(dimensionId, picked, "fine") ??
    dim?.default ??
    dim?.units?.[0]?.[0] ??
    null
  );
}

// The menu's choice, ignoring per-concept overrides. A family dimension stores
// the family id and resolves to its coarse rung; a representation or context
// dimension stores a unit id. Readouts that are not fields follow this master.
export function masterUnit(unitMode, dimensionId) {
  const dim = UNIT_DIMENSIONS.find((d) => d.id === dimensionId);
  const picked = unitMode?.[dimensionId];
  const byFamily = familyMaster(dimensionId, UNIT_FAMILIES[dimensionId], picked, dim);
  if (byFamily) return byFamily;
  if (typeof picked === "string" && dim?.units.some(([id]) => id === picked)) {
    return picked;
  }
  return dim?.default ?? dim?.units?.[0]?.[0] ?? null;
}

// Families: the two-axis presentation model. Each dimension that has a system
// axis declares one ladder per family, ordered fine -> coarse. A concept names a
// rung role ("fine" / "coarse"), never a raw unit, so it cannot become a
// cross-system exception when the master changes.
//
// Rungs are `[id, symbol, decimals?]`, the same shape as UNIT_DIMENSIONS.
export const UNIT_FAMILIES = {
  mass: {
    metric: { label: "Metric", rungs: [["g", "g", 1], ["kg", "kg"]] },
    imperial: { label: "Imperial", rungs: [["oz", "oz", 2], ["lb", "lb", 2]] },
  },
  volume: {
    metric: { label: "Metric", rungs: [["ml", "mL", 1], ["L", "L", 1]] },
    imperial: { label: "Imperial", rungs: [["qt", "qt", 1], ["gal", "gal", 1]] },
  },
  temperature: {
    metric: { label: "Metric", rungs: [["degC", "°C", 1]] },
    imperial: { label: "Imperial", rungs: [["degF", "°F", 1]] },
  },
  temperature_delta: {
    metric: { label: "Metric", rungs: [["dC", "Δ°C", 1]] },
    imperial: { label: "Imperial", rungs: [["dF", "Δ°F", 1]] },
  },
  temperature_delta_per_time: {
    metric: { label: "Metric", rungs: [["dC_per_min", "°C/min", 2]] },
    imperial: { label: "Imperial", rungs: [["dF_per_min", "°F/min", 2]] },
  },
  volume_per_time: {
    metric: { label: "Metric", rungs: [["L_per_hr", "L/hr"]] },
    imperial: { label: "Imperial", rungs: [["gal_per_hr", "gal/hr"]] },
  },
  specific_heat: {
    metric: { label: "Metric", rungs: [["kcal_per_kg_degC", "kcal/(kg·°C)"]] },
    imperial: { label: "Imperial", rungs: [["btu_per_lb_degF", "BTU/(lb·°F)"]] },
  },
  mash_thickness: {
    metric: { label: "Metric", rungs: [["L_per_kg", "L/kg"]] },
    imperial: { label: "Imperial", rungs: [["qt_per_lb", "qt/lb"]] },
  },
  extract_yield: {
    metric: { label: "Metric", rungs: [["L_deg_per_kg", "L·°/kg"]] },
    imperial: { label: "Imperial", rungs: [["gal_deg_per_lb", "gal·°/lb"]] },
  },
  total_extract: {
    metric: { label: "Metric", rungs: [["L_deg", "L·°"]] },
    imperial: { label: "Imperial", rungs: [["gal_pts", "gal·pts"]] },
  },
};

// Non-menu representations: a concept may select one, but the Units menu never
// lists it. `pts` shares percent's x100 scale; it differs in referent, not in
// factor, so it is not a third scale.
export const UNIT_REPRESENTATIONS = {
  percentage: {
    pts: { unit: "pct", symbol: "pts", decimals: 1 },
  },
};

// Artifact units that convert but are never offered as a presentable rung.
export const CONVERSION_ONLY = {
  time: ["hr"],
};

// Precision for conversion-only units, kept beside the presentation table so a
// unit that is convertible but not selectable still has a digit policy.
export const CONVERSION_ONLY_DECIMALS = {
  time: { hr: 1 },
};

export function familyOfUnit(dimensionId, unitId) {
  const families = UNIT_FAMILIES[dimensionId];
  if (!families || !unitId) return null;
  for (const [familyId, family] of Object.entries(families)) {
    if (family.rungs.some(([id]) => id === unitId)) return familyId;
  }
  return null;
}

export function defaultFamily(dimensionId) {
  const dim = UNIT_DIMENSIONS.find((entry) => entry.id === dimensionId);
  const first = dim?.default ?? dim?.units?.[0]?.[0];
  return (
    familyOfUnit(dimensionId, first) ??
    Object.keys(UNIT_FAMILIES[dimensionId] ?? {})[0] ??
    null
  );
}

// The unit a rung role names in a family. A one-rung family ignores the role, so
// a derived dimension's single metric/imperial unit is still reachable.
export function rungUnit(dimensionId, familyId, role) {
  const family = UNIT_FAMILIES[dimensionId]?.[familyId];
  const rungs = family?.rungs ?? [];
  if (rungs.length === 0) return null;
  if (role === "fine") return rungs[0][0];
  if (role === "coarse") return rungs[rungs.length - 1][0];
  return null;
}

// What the Units menu offers for one dimension: families where a system axis
// exists, otherwise the parallel representations or the rung itself (time).
export function menuChoices(dimensionId) {
  const families = UNIT_FAMILIES[dimensionId];
  if (families) {
    return Object.entries(families).map(([value, family]) => ({
      value,
      label: family.label,
    }));
  }
  const dim = UNIT_DIMENSIONS.find((d) => d.id === dimensionId);
  return (dim?.units ?? []).map(([value, label]) => ({ value, label }));
}

export function menuDefault(dimensionId) {
  if (UNIT_FAMILIES[dimensionId]) return defaultFamily(dimensionId);
  const dim = UNIT_DIMENSIONS.find((d) => d.id === dimensionId);
  return dim?.default ?? dim?.units?.[0]?.[0] ?? null;
}

export function isValidPick(dimensionId, value) {
  if (typeof value !== "string") return false;
  if (UNIT_FAMILIES[dimensionId] && value in UNIT_FAMILIES[dimensionId]) return true;
  const dim = UNIT_DIMENSIONS.find((d) => d.id === dimensionId);
  return Boolean(dim?.units.some(([id]) => id === value));
}

// UNIT_DIMENSIONS grouped for the master menu's columns, preserving order. Each
// entry carries the choices the menu renders and the default it shows when the
// user has not picked one.
export const UNIT_GROUPS = (() => {
  const groups = new Map();
  for (const dim of UNIT_DIMENSIONS) {
    if (dim.hidden) continue;
    const key = dim.group ?? "Other";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({
      ...dim,
      choices: menuChoices(dim.id),
      defaultChoice: menuDefault(dim.id),
    });
  }
  return [...groups].map(([label, dims]) => ({ label, dims }));
})();
