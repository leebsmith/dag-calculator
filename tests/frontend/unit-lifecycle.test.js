import test from "node:test";
import assert from "node:assert/strict";

import { withFreshApp } from "./appHelpers.js";

test("a pill returns to its fallback and drops the key", withFreshApp((app) => {
  const grain = () => app.fieldsBySlice.mash.find((f) => f.id === "mash.grain_temp_c");
  app.setUnit("temperature", "degF");
  assert.equal(grain().unitId, "degF");

  app.toggleFieldUnit(grain());
  assert.equal(grain().unitId, "degC");
  assert.equal("mash.grain_temp_c" in app.unitMode, true);

  app.toggleFieldUnit(grain());
  assert.equal(grain().unitId, "degF");
  assert.equal("mash.grain_temp_c" in app.unitMode, false);
}));

test("setting a master absorbs a key that now equals its fallback", withFreshApp((app) => {
  app.setUnit("mass", "lb");
  app.setFieldUnit("hop.mass", "g");
  assert.equal(app.unitMode["hop.mass"], "g");
  assert.equal(app.hopMassUnit, "g");

  app.setUnit("mass", "g");
  assert.equal("hop.mass" in app.unitMode, false);
  assert.equal(app.hopMassUnit, "g");
}));

test("the bill and trace badges cycle every mass unit and clear at the fallback", withFreshApp((app) => {
  assert.equal(app.billMassUnit, "kg");
  assert.equal(app.billMassCustomized, false);

  app.toggleBillMassUnit();
  assert.equal(app.billMassUnit, "oz");
  assert.equal(app.billMassCustomized, true);

  app.toggleBillMassUnit();
  app.toggleBillMassUnit();
  app.toggleBillMassUnit();
  assert.equal(app.billMassUnit, "kg");
  assert.equal(app.billMassCustomized, false);

  assert.equal(app.traceMassUnit, "g");
  assert.equal(app.traceMassCustomized, false);
  app.toggleTraceMassUnit();
  assert.equal(app.traceMassUnit, "lb");
  assert.equal(app.traceMassCustomized, true);
}));

test("the dry-hop badge follows the hop concept and formats the mass", withFreshApp((app) => {
  app.openDryHopEditor();
  app.addCatalogDryHop("cascade");
  app.setDryHopDraftMass(0, "56");
  app.saveDryHopEditor();
  app.compute();

  assert.equal(app.dryHopMassSymbol, "g");
  assert.equal(app.dryHopMassDisplay(app.dryHopRows[0]), "56.0");
  assert.equal(app.dryHopMassCustomized, false);

  app.toggleDryHopMassUnit();
  assert.equal(app.dryHopMassSymbol, "lb");
  assert.equal(app.dryHopMassCustomized, true);
  assert.equal(app.dryHopMassDisplay(app.dryHopRows[0]), "0.12");
}));

test("the points pill shows the override instead of a frozen pts label", withFreshApp((app) => {
  const derate = () =>
    app.fieldsBySlice.yeast.find((field) => field.id === "batch.attenuation_derate_points");

  assert.equal(derate().unit, "pts");
  app.setFieldUnit("batch.attenuation_derate_points", "fraction");
  assert.equal(derate().unit, "×1");
  assert.equal(derate().customized, true);

  app.setFieldUnit("batch.attenuation_derate_points", "pct");
  assert.equal(derate().unit, "pts");
  assert.equal(derate().customized, false);
}));
