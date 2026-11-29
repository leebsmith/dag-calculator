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
