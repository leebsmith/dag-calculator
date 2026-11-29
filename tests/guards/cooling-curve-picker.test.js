import test from "node:test";
import assert from "node:assert/strict";

import { read } from "./util.js";

test("the Boil & whirlpool fieldset renders the shared cooling-curve picker", () => {
  const block = read("frontend/src/partials/wall-block.html");

  assert.match(block, /f\.id !== 'batch\.cooling_curve_id'/);
  assert.match(block, /coolingCurveSelectOptions/);
  assert.match(block, /selectCoolingCurve/);
  assert.match(block, /openCoolingCurveLibrary/);
});
