// The telemetry copy catalog is data-owned: data/telemetry-copy.json carries one
// sentence per finding code, the solver renders from it, and the panel lines are
// generated from it. A hand edit to the generated module, or a panel line that
// smuggles a figure into a surface whose readouts own the numbers, fails here.

import test from "node:test";
import assert from "node:assert/strict";

import { buildTelemetryCopy, renderTelemetryCopy } from "../../scripts/emit-telemetry-copy.mjs";
import { TELEMETRY_PANEL_COPY } from "../../frontend/src/views/registry/telemetry.generated.js";
import { read } from "./util.js";

test("the generated panel copy is byte-identical to its source", () => {
  assert.equal(
    read("frontend/src/views/registry/telemetry.generated.js"),
    renderTelemetryCopy()
  );
});

test("a panel line never carries a figure", () => {
  const { panel } = buildTelemetryCopy();
  for (const [code, line] of Object.entries(panel)) {
    assert.doesNotMatch(line, /\d/, `${code} panel copy names a number`);
  }
});

test("the panel reads the generated map, not a second table", () => {
  assert.deepEqual({ ...TELEMETRY_PANEL_COPY }, buildTelemetryCopy().panel);
});
