// Unit-preference actions: master picks, per-concept/per-field overrides, reset,
// and device-local persistence. The factory receives an explicit view accessor so
// its methods never depend on Alpine's `this`.

import { UNIT_DIMENSIONS, UNIT_FAMILIES, familyOfUnit, masterUnit } from "../views/registry/units.js";
import { conceptForKey, presentationFallback, resolvePresentation } from "../views/registry/concepts.js";
import { registry } from "../views/registry/index.js";
import { clearUnitMode, fieldDimension, saveUnitMode } from "../store/unitPrefs.js";

// The dimension, path and registry pin a preference key resolves to. A concept
// key resolves to its first path; a dimension id is a master, not a pill, and has
// no fallback of its own.
function keyInfo(artifact, key) {
  const concept = conceptForKey(key);
  if (concept) {
    const path = concept.paths[0];
    return {
      dimension: concept.dimension,
      path,
      displayUnit: registry[path]?.displayUnit ?? null,
    };
  }
  if (key in (artifact.dimensions ?? {})) return null;
  const dimension = fieldDimension(artifact, key);
  if (!dimension) return null;
  return { dimension, path: key, displayUnit: registry[key]?.displayUnit ?? null };
}

function fallbackUnit(artifact, unitMode, key) {
  const info = keyInfo(artifact, key);
  if (!info) return null;
  return presentationFallback({
    path: info.path,
    dimension: info.dimension,
    unitMode,
    displayUnit: info.displayUnit,
  }).unitId;
}

// Promotion: when a master changes, a stored key that now equals what it would
// inherit is redundant and is absorbed. Compared against the fallback, not the
// master, so a concept with its own declaration is untouched.
function reconcileUnitMode(artifact, unitMode, dimension) {
  const next = { ...unitMode };
  for (const [key, unit] of Object.entries(unitMode)) {
    if (key === dimension) continue;
    const info = keyInfo(artifact, key);
    if (!info || info.dimension !== dimension) continue;
    if (fallbackUnit(artifact, next, key) === unit) delete next[key];
  }
  return next;
}

// AI AGENT HOOKS: Use this installer for every unit-mode mutation and its
// persistence. Do not duplicate this logic elsewhere.
export function createUnitActions({ artifact, ui, getView }) {
  function applyUnitMode() {
    const view = getView();
    view.unitMode = { ...ui.unitMode };
    saveUnitMode(ui.unitMode, artifact.schema_version);
    view.compute();
  }

  function setUnit(dimension, unit) {
    const picked = unit && UNIT_FAMILIES[dimension]
      ? familyOfUnit(dimension, unit) ?? unit
      : unit;
    if (picked) ui.unitMode[dimension] = picked;
    else delete ui.unitMode[dimension];
    ui.unitMode = reconcileUnitMode(artifact, ui.unitMode, dimension);
    applyUnitMode();
  }

  function resetUnits() {
    ui.unitMode = clearUnitMode();
    applyUnitMode();
  }

  function setFieldUnit(fieldId, unit) {
    const fallback = fallbackUnit(artifact, ui.unitMode, fieldId);
    if (!unit || unit === fallback) delete ui.unitMode[fieldId];
    else ui.unitMode[fieldId] = unit;
    applyUnitMode();
  }

  function toggleFieldUnit(field) {
    const dim = field.dimension;
    if (!dim) return;
    const dimDef = UNIT_DIMENSIONS.find((d) => d.id === dim);
    if (!dimDef) return;
    const units = dimDef.units.map(([id]) => id);
    const key = field.valuePath ?? field.id;
    const fieldDefault =
      fallbackUnit(artifact, ui.unitMode, key) ??
      field.displayUnit ??
      masterUnit(ui.unitMode, dim) ??
      dimDef.default ??
      units[0];
    const current = ui.unitMode[key] ?? fieldDefault;
    const next = units[(units.indexOf(current) + 1) % units.length];
    setFieldUnit(key, next === fieldDefault ? null : next);
  }

  function toggleUnits() {
    const view = getView();
    view.unitsOpen = !view.unitsOpen;
  }

  function conceptUnitValue(key) {
    const concept = conceptForKey(key);
    if (!concept) return null;
    return resolvePresentation({
      path: concept.paths[0],
      dimension: concept.dimension,
      unitMode: ui.unitMode,
    }).unitId;
  }

  function closeUnits() {
    getView().unitsOpen = false;
  }

  return {
    setUnit,
    resetUnits,
    setFieldUnit,
    toggleFieldUnit,
    toggleUnits,
    conceptUnitValue,
    closeUnits,
  };
}

export const KEYS = [
  "setUnit",
  "setFieldUnit",
  "resetUnits",
  "toggleFieldUnit",
  "toggleUnits",
  "conceptUnitValue",
  "closeUnits",
];
