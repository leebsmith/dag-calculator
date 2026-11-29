// Batch upgrade rules: the authored state repairs a loaded draft needs before
// the first solve. Pure over the engine/cache/master they are handed; each
// returns true when it changed something, so `loadState` can notify once.

import { identityDerivations } from "../views/seedDerivations.js";
import { normalizeRangedYeast } from "../views/producer/yeastRows.js";
import { EQUAL_SUGAR_PARTS } from "../views/producer/sugarAllocation.js";
import { toBase } from "../engine/units.js";

// A saved batch can author a positive sugar share while every row's parts are
// still zero (rows predate the catalog's equal-weight default). The solver
// honors the share, so a zero-weight table would show 0 lb of sugar beside a
// real extract budget. Give that unmigrated state equal weights.
export function seedSugarShareParts({ engine }) {
  if (engine.get("batch.late_addition_intent") !== "share") return false;
  const share = Number(engine.get("batch.sugar_extract_share")) || 0;
  if (!(share > 0)) return false;
  const rows = engine.getAuthored("batch.sugars");
  if (!Array.isArray(rows) || rows.length === 0) return false;
  const total = rows.reduce((sum, row) => sum + (Number(row.parts) || 0), 0);
  if (total > 0) return false;
  engine.setCollection(
    "batch.sugars",
    rows.map((row) => ({ ...row, parts: EQUAL_SUGAR_PARTS }))
  );
  return true;
}

// Drafts saved before the fermenter identity namespace existed carry no cold-side
// vessel, so `batch.v_ferm`'s default resolves to nothing. Attach the default
// record once; the autosave that follows persists the sealed snapshot. A
// read-only batch keeps its historical identity: `setIdentity` is a no-op there.
export function seedFermenterIdentity({ session, cache, defaultId }) {
  const identity = session.identity?.() ?? {};
  if (identity.fermenter && Object.keys(identity.fermenter).length > 0) return false;
  const record = cache?.references?.fermenter?.[defaultId];
  if (!record) return false;
  session.setIdentity("fermenter", record);
  return true;
}

// The import projection once normalised a `pct` onto sugar rows, but the sugar
// item schema declares only `parts` (the share) and `resolved_mass_kg`. An
// undeclared row field is rejected by the report bundle's catalog-coverage
// check, so drop it from saved drafts.
export function dropSugarRowPct({ engine }) {
  const rows = engine.getAuthored("batch.sugars");
  if (!Array.isArray(rows) || !rows.some((row) => row && Object.hasOwn(row, "pct"))) {
    return false;
  }
  engine.setCollection(
    "batch.sugars",
    rows.map((row) => {
      if (!row || typeof row !== "object") return row;
      const next = { ...row };
      delete next.pct;
      return next;
    })
  );
  return true;
}

// Process notes were once a one-column collection; they are now a prose field
// beside the discussion and the two strategies. Join any authored rows into the
// field and drop the collection key so the draft stops carrying it.
export function migrateProcessNotes(state) {
  const rows = state?.collections?.["batch.process_notes"];
  if (!Array.isArray(rows)) return { state, changed: false };
  const collections = { ...(state.collections ?? {}) };
  delete collections["batch.process_notes"];
  const joined = rows
    .map((row) => (typeof row?.text === "string" ? row.text.trim() : ""))
    .filter((text) => text.length > 0)
    .join("\n\n");
  return {
    state: { ...state, process_notes: state?.process_notes ?? joined, collections },
    changed: true,
  };
}

// Drafts saved before the derate became points stored a multiplier of the
// strain maximum. Convert it once, using the selected strain's published
// attenuation; the old root is dropped by the rebuild.
export function migrateAttenuationDerate({ engine, getRoot, setRoot }, legacy) {
  if (typeof legacy !== "number" || !Number.isFinite(legacy)) return false;
  if (getRoot("batch.attenuation_derate_points") !== undefined) return false;
  const aa = engine.resolve("batch.yeast.attenuation_cap_pct");
  if (typeof aa !== "number" || !Number.isFinite(aa)) return false;
  const points = Math.min(0.25, Math.max(0, (1 - legacy) * aa));
  setRoot("batch.attenuation_derate_points", points);
  return true;
}

// Selections saved before the cap was renamed stored `attenuation_pct`. Treat
// that value as the cap once and drop the retired key, then apply the ranged
// invariant: when a published range exists, the cap is its high end. A leftover
// legacy key is undeclared state, and the report bundle's coverage check rejects
// it. Old drafts and frozen forks keep their figure without rewriting the
// persisted batch.
export function migrateLegacyYeastCap({ session }) {
  const snapshots = session.selections();
  let changed = false;
  for (const [nodeId, component] of Object.entries(snapshots)) {
    if (!component || typeof component !== "object") continue;
    let next = component;
    if (Object.hasOwn(next, "attenuation_pct")) {
      const { attenuation_pct: legacy, ...rest } = next;
      next = {
        ...rest,
        ...(rest.attenuation_cap_pct === undefined && typeof legacy === "number"
          ? { attenuation_cap_pct: legacy }
          : {}),
      };
    }
    next = normalizeRangedYeast(next);
    if (next === component) continue;
    session.setSelection(nodeId, next);
    changed = true;
  }
  return changed;
}

// Seed the creation-time residuals from the batch's identity snapshot when the
// draft does not already carry them. Identity is read-only in the workspace, so
// this is the only place the residual roots are derived.
export function seedIdentityResiduals({ identity, getRoot, setRoot }) {
  let changed = false;
  for (const [namespace, component] of Object.entries(identity ?? {})) {
    if (!component || Object.keys(component).length === 0) continue;
    for (const { rootId, derive } of identityDerivations(namespace)) {
      if (getRoot(rootId) !== undefined) continue;
      const value = derive(component);
      if (typeof value === "number" || (typeof value === "string" && value !== "")) {
        setRoot(rootId, value);
        changed = true;
      }
    }
  }
  return changed;
}

const DRY_HOP_MASS_UNITS = new Set(["kg", "g", "oz", "lb"]);

// Dry hops once stored a display quantity plus a unit enum. The row now stores a
// canonical mass; convert any saved pair once and drop the retired fields.
export function migrateDryHopMass({ engine, artifact }) {
  const rows = engine.getAuthored("batch.dry_hops");
  if (!Array.isArray(rows) || !rows.some((row) => row && Object.hasOwn(row, "quantity"))) {
    return false;
  }
  engine.setCollection(
    "batch.dry_hops",
    rows.map((row) => {
      if (!row || typeof row !== "object" || !Object.hasOwn(row, "quantity")) return row;
      const quantity = Number(row.quantity);
      const unit = row.unit ?? "g";
      const mass = Number.isFinite(quantity) && DRY_HOP_MASS_UNITS.has(unit)
        ? toBase(artifact, "mass", unit, quantity)
        : null;
      const next = { ...row, mass_kg: mass };
      delete next.quantity;
      delete next.unit;
      return next;
    })
  );
  return true;
}

// Copy every referenced component into the batch when it lacks a snapshot.
// Returns true when anything was materialised.
export function materializeSelections({
  engine,
  artifact,
  cache,
  session,
  reportError = () => {},
}) {
  const snapshots = session.selections();
  let changed = false;
  for (const [id, node] of Object.entries(artifact.nodes)) {
    if (node.kind !== "selection" || snapshots[id]) continue;
    let refValue;
    try {
      refValue = engine.get(node.ref);
    } catch (err) {
      reportError("batchMigrations.materializeSelections", err);
      continue;
    }
    if (!refValue) continue;
    const component = cache.references[node.output?.schema]?.[refValue];
    if (!component) continue;
    session.setSelection(id, component);
    changed = true;
  }
  return changed;
}
