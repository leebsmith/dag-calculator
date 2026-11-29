import test from "node:test";
import assert from "node:assert/strict";

import { artifact } from "../guards/util.js";
import {
  conceptForPath,
  resolvePresentation,
} from "../../frontend/src/views/registry/concepts.js";
import { resolveCollectionColumns } from "../../frontend/src/views/producer/projection.js";
import { registry } from "../../frontend/src/views/registry/index.js";
import { createFindingFormatter } from "../../frontend/src/views/producer/finding.js";

const ARTIFACT = artifact();

test("the hop concept is fine in the master's family", () => {
  assert.equal(
    resolvePresentation({ path: "batch.bract_floor_kg", dimension: "mass", unitMode: { mass: "kg" } }).unitId,
    "g"
  );
  assert.equal(
    resolvePresentation({ path: "batch.bract_floor_kg", dimension: "mass", unitMode: { mass: "lb" } }).unitId,
    "oz"
  );
  assert.equal(
    resolvePresentation({ path: "solver.hops.total_mass_kg", dimension: "mass", unitMode: { mass: "lb" } }).unitId,
    "oz"
  );
});

test("the bill is coarse and trace malts are fine", () => {
  assert.equal(
    resolvePresentation({ path: "grist.total_mass", dimension: "mass", unitMode: { mass: "kg" } }).unitId,
    "kg"
  );
  assert.equal(
    resolvePresentation({ path: "grist.total_mass", dimension: "mass", unitMode: { mass: "lb" } }).unitId,
    "lb"
  );
  assert.equal(
    resolvePresentation({ path: "grist.trace_malts.mass_kg", dimension: "mass", unitMode: { mass: "lb" } }).unitId,
    "oz"
  );
});

test("the bill concept covers the extract and sugar row masses", () => {
  for (const path of [
    "grist.major_malts.extract_kg",
    "batch.sugars.mass_kg",
    "batch.sugars.resolved_mass_kg",
  ]) {
    assert.equal(conceptForPath(path)?.id, "bill", path);
  }

  const unitMode = { "concept.bill": "oz" };
  const major = resolveCollectionColumns(
    ARTIFACT,
    registry,
    "grist.major_malts",
    { columns: ["mass_kg", "extract_kg"] },
    unitMode
  );
  assert.deepEqual(major.map((column) => column.unit), ["oz", "oz"]);

  const sugar = resolveCollectionColumns(
    ARTIFACT,
    registry,
    "batch.sugars",
    { columns: ["mass_kg", "resolved_mass_kg"] },
    unitMode
  );
  assert.deepEqual(sugar.map((column) => column.unit), ["oz", "oz"]);
});

test("the dose declares metric fine regardless of the master", () => {
  assert.equal(
    resolvePresentation({ path: "solver.water.mash_additions.acid_l", dimension: "volume", unitMode: { volume: "gal" } }).unitId,
    "ml"
  );
  assert.equal(
    resolvePresentation({ path: "solver.water.mash_additions.gypsum_kg", dimension: "mass", unitMode: { mass: "lb" } }).unitId,
    "g"
  );
});

test("pts is a non-menu representation with percent's scale", () => {
  const presentation = resolvePresentation({
    path: "batch.attenuation_above_cap",
    dimension: "percentage",
    unitMode: {},
  });
  assert.equal(presentation.unitId, "pct");
  assert.equal(presentation.symbol, "pts");
});

test("a user override beats the declaration and is customized", () => {
  const presentation = resolvePresentation({
    path: "batch.bract_floor_kg",
    dimension: "mass",
    unitMode: { mass: "kg", "hop.mass": "lb" },
  });
  assert.equal(presentation.unitId, "lb");
  assert.equal(presentation.customized, true);
});

test("a concept declaration is never customized", () => {
  const presentation = resolvePresentation({
    path: "batch.bract_floor_kg",
    dimension: "mass",
    unitMode: { mass: "lb" },
  });
  assert.equal(presentation.customized, false);
});

test("a legacy pin is honoured when no concept owns the path", () => {
  assert.equal(
    resolvePresentation({
      path: "equipment.min_lgr_l_per_kg",
      dimension: "mash_thickness",
      unitMode: {},
      displayUnit: "qt_per_lb",
    }).unitId,
    "qt_per_lb"
  );
});

test("identity dimensions have no unit", () => {
  assert.equal(
    resolvePresentation({ path: "batch.runnings_ratio", dimension: "dimensionless", unitMode: {} }).unitId,
    null
  );
});

test("the panel formatter and the concept resolver agree", () => {
  const metric = createFindingFormatter(ARTIFACT, {}, { unitMode: { mass: "kg" } });
  const imperial = createFindingFormatter(ARTIFACT, {}, { unitMode: { mass: "lb" } });
  assert.equal(metric({ path: "batch.bract_floor_kg", value: 0.0624, dimension: "mass" }), "62.4 g");
  assert.equal(imperial({ path: "batch.bract_floor_kg", value: 0.0624, dimension: "mass" }), "2.20 oz");
  assert.equal(metric({ path: "grist.total_mass", value: 0.8, dimension: "mass" }), "0.8 kg");
  assert.equal(imperial({ path: "grist.total_mass", value: 0.8, dimension: "mass" }), "1.76 lb");
});

test("percentage points render as pts, not percent", () => {
  const format = createFindingFormatter(ARTIFACT, {}, { unitMode: {} });
  assert.equal(format({ path: "batch.attenuation_above_cap", value: 0.012, dimension: "percentage" }), "1.2 pts");
  assert.equal(format({ value: 0.012, dimension: "percentage" }), "1.2%");
});

test("collection columns follow their concept", () => {
  const trace = resolveCollectionColumns(
    ARTIFACT,
    registry,
    "grist.trace_malts",
    {},
    { mass: "lb" }
  );
  assert.equal(trace.find((column) => column.id === "mass_kg").displayUnit, "oz");

  const major = resolveCollectionColumns(
    ARTIFACT,
    registry,
    "grist.major_malts",
    {},
    { mass: "lb" }
  );
  assert.equal(major.find((column) => column.id === "mass_kg").displayUnit, "lb");
});
