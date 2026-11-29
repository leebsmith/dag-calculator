// Concept declarations: the unit owner for a set of paths. A concept names a
// rung role (or a non-menu representation), never a raw unit, so its display
// follows the family the dimension's master selects. Pure presentation: nothing
// here feeds the artifact, the engine, or a solver.

import {
  UNIT_DIMENSIONS,
  UNIT_REPRESENTATIONS,
  UNIT_SYMBOLS,
  defaultFamily,
  familyOfUnit,
  masterUnit,
  rungUnit,
  unitDecimals,
} from "./units.js";

function dosePaths(suffix) {
  return ["mash_additions", "sparge_additions"].map(
    (group) => `solver.water.${group}.${suffix}`
  );
}

const DOSE_MASS_PATHS = [
  "baking_soda_kg",
  "cacl2_kg",
  "chalk_kg",
  "epsom_kg",
  "gypsum_kg",
  "nacl_kg",
  "pickling_lime_kg",
].flatMap((suffix) => dosePaths(suffix));

const DOSE_VOLUME_PATHS = ["solver.water.mash_additions.acid_l", "solver.water.sparge_additions.acid_l"];

// One concept owns one dimension. A concept that needs a different family from
// the dimension master (the dose) declares it; everything else inherits.
export const CONCEPTS = {
  hop: {
    id: "hop",
    key: "hop.mass",
    label: "Hop mass",
    dimension: "mass",
    rung: "fine",
    paths: [
      "solver.hops.boil_mass_kg",
      "solver.hops.whirlpool_mass_kg",
      "solver.hops.total_mass_kg",
      "solver.hops.bract_mass_kg",
      "solver.hops.lupulin_mass_kg",
      "batch.bract_floor_kg",
      "batch.bract_shortfall_kg",
      "batch.dry_hops.mass_kg",
    ],
  },
  bill: {
    id: "bill",
    key: "concept.bill",
    label: "Bill mass",
    dimension: "mass",
    rung: "coarse",
    paths: [
      "grist.total_mass",
      "grist.major_malts.mass_kg",
      "grist.major_malts.extract_kg",
      "grist.sugars_mass",
      "batch.sugars.mass_kg",
      "batch.sugars.resolved_mass_kg",
      "batch.sugar_extract_total",
    ],
  },
  trace: {
    id: "trace",
    key: "concept.trace",
    label: "Trace malt mass",
    dimension: "mass",
    rung: "fine",
    paths: ["grist.trace_malts.mass_kg", "grist.trace_malts_mass"],
  },
  doseMass: {
    id: "doseMass",
    key: "concept.dose.mass",
    label: "Dose mass",
    dimension: "mass",
    family: "metric",
    rung: "fine",
    paths: DOSE_MASS_PATHS,
  },
  doseVolume: {
    id: "doseVolume",
    key: "concept.dose.volume",
    label: "Dose volume",
    dimension: "volume",
    family: "metric",
    rung: "fine",
    paths: DOSE_VOLUME_PATHS,
  },
  points: {
    id: "points",
    key: "concept.points",
    label: "Percentage points",
    dimension: "percentage",
    representation: "pts",
    paths: ["batch.attenuation_above_cap", "batch.attenuation_derate_points"],
  },
};

const CONCEPT_BY_PATH = new Map();
for (const concept of Object.values(CONCEPTS)) {
  for (const path of concept.paths) CONCEPT_BY_PATH.set(path, concept);
}

export function conceptForPath(path) {
  return CONCEPT_BY_PATH.get(path) ?? null;
}

const CONCEPT_BY_KEY = new Map(Object.values(CONCEPTS).map((concept) => [concept.key, concept]));

export function conceptForKey(key) {
  return CONCEPT_BY_KEY.get(key) ?? null;
}

// The Units popover's concept column: one row per concept, offering the units of
// its dimension. The selected value is resolved live by `conceptUnitValue`.
export function conceptMenuGroups() {
  return Object.values(CONCEPTS).map((concept) => {
    const dimension = UNIT_DIMENSIONS.find((entry) => entry.id === concept.dimension);
    return {
      key: concept.key,
      label: concept.label,
      dimension: concept.dimension,
      choices: (dimension?.units ?? []).map(([value, label]) => ({ value, label })),
    };
  });
}

function validUnit(dimensionId, unitId) {
  if (typeof unitId !== "string") return null;
  const dim = UNIT_DIMENSIONS.find((entry) => entry.id === dimensionId);
  return dim?.units.some(([id]) => id === unitId) ? unitId : null;
}

const EMPTY = {
  unitId: null,
  symbol: null,
  decimals: null,
  customized: false,
  concept: null,
};

function resolveUserUnit(dimension, path, concept, unitMode) {
  if (concept) {
    const byConcept = validUnit(dimension, unitMode[concept.key]);
    if (byConcept) return byConcept;
  }
  if (path) return validUnit(dimension, unitMode[path]);
  return null;
}

function resolveDeclaration(dimension, concept, master) {
  if (!concept) return null;
  if (concept.representation) {
    const representation = UNIT_REPRESENTATIONS[dimension]?.[concept.representation];
    if (!representation) return null;
    return {
      unitId: representation.unit,
      symbol: representation.symbol,
      decimals: representation.decimals,
    };
  }
  if (concept.unit) return { unitId: concept.unit, symbol: null, decimals: null };
  if (!concept.rung) return null;
  const family = concept.family || familyOfUnit(dimension, master) || defaultFamily(dimension);
  const unitId = rungUnit(dimension, family, concept.rung);
  if (!unitId) return null;
  return { unitId, symbol: null, decimals: null };
}

function symbolFor(dimension, unitId, declaration) {
  if (declaration && declaration.symbol) return declaration.symbol;
  const symbol = UNIT_SYMBOLS[dimension]?.[unitId];
  if (symbol) return symbol;
  return unitId;
}

function conceptInDimension(concept, dimension) {
  return concept && concept.dimension === dimension ? concept : null;
}

function chooseUnit(dimension, userUnit, declaration, displayUnit, master) {
  if (userUnit) return userUnit;
  if (declaration) return declaration.unitId;
  const pinned = validUnit(dimension, displayUnit);
  if (pinned) return pinned;
  return master;
}

function accentFor(userUnit, dimDef) {
  return Boolean(userUnit) && !dimDef.hidden;
}

function decimalsFor(dimension, unitId, declaration) {
  if (declaration && declaration.decimals) return declaration.decimals;
  return unitDecimals(dimension, unitId);
}

/**
 * Resolve one path's display unit, ignoring any user override. This is the
 * fallback a pill returns to, and the unit the master sweep compares against.
 *
 * @pure
 * @param {{ path?: string|null, dimension: string|null, unitMode?: Readonly<Record<string,string>>, displayUnit?: string|null }} args
 */
export function presentationFallback({
  path = null,
  dimension,
  unitMode = {},
  displayUnit = null,
} = {}) {
  if (!dimension) return EMPTY;
  const dimDef = UNIT_DIMENSIONS.find((entry) => entry.id === dimension);
  if (!dimDef) return EMPTY;

  const ownConcept = conceptInDimension(conceptForPath(path), dimension);
  const master = masterUnit(unitMode, dimension);
  const declaration = resolveDeclaration(dimension, ownConcept, master);
  const unitId = chooseUnit(dimension, null, declaration, displayUnit, master);
  if (!unitId) return { ...EMPTY, concept: ownConcept };

  return {
    unitId,
    symbol: symbolFor(dimension, unitId, declaration),
    decimals: decimalsFor(dimension, unitId, declaration),
    customized: false,
    concept: ownConcept,
  };
}

/**
 * Resolve one path's display unit. Precedence:
 *   user concept key -> user path key -> concept declaration
 *   -> registry pin -> dimension master -> dimension default.
 *
 * @pure
 * @param {{ path?: string|null, dimension: string|null, unitMode?: Readonly<Record<string,string>>, displayUnit?: string|null }} args
 */
export function resolvePresentation({
  path = null,
  dimension,
  unitMode = {},
  displayUnit = null,
} = {}) {
  const fallback = presentationFallback({ path, dimension, unitMode, displayUnit });
  if (!fallback.unitId) return fallback;
  const userUnit = resolveUserUnit(dimension, path, fallback.concept, unitMode);
  if (!userUnit) return fallback;
  const dimDef = UNIT_DIMENSIONS.find((entry) => entry.id === dimension);
  return {
    unitId: userUnit,
    symbol: symbolFor(dimension, userUnit, null),
    decimals: unitDecimals(dimension, userUnit),
    customized: accentFor(userUnit, dimDef),
    concept: fallback.concept,
  };
}

