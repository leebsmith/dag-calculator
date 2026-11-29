import test from "node:test";
import assert from "node:assert/strict";

import { withFreshApp } from "./appHelpers.js";
import { BOUNDARY_DOUBLE } from "../fixtures/boundaryDouble.js";
import { conditionHolds } from "../../frontend/src/views/producer/checklist/conditions.js";
import { providerText } from "../../frontend/src/views/producer/checklist/providers.js";

function checklistRows(app) {
  return app.reportFormattedTables()["batch.brew_checklist"];
}

function allText(rows) {
  return rows
    .flatMap((row) => Object.values(row))
    .map((cell) => cell?.text ?? "")
    .join("\n");
}

test("hlt_top_up_needed follows the solver top-up", () => {
  assert.equal(
    conditionHolds("hlt_top_up_needed", { resolve: () => 0 }),
    false
  );
  assert.equal(
    conditionHolds("hlt_top_up_needed", { resolve: () => 0.5 }),
    true
  );
});

test("checklist text follows the solved batch", withFreshApp(async (app) => {
  app.setUnit("temperature", "degF");
  app.setRoot("batch.hlt_starting_volume_l", 56.78117676);
  app.compute();

  const rows = checklistRows(app);
  const row = (id) => rows.find((entry) => entry.step_id.text === id);

  assert.match(row("brew-day-setup").text.text, /Add 1 crushed metabisulfite tablet/);
  assert.doesNotMatch(allText(rows), /topped up/);
  assert.equal(rows.some((entry) => entry.step_id.text === "lauter-topup"), false);
  assert.doesNotMatch(allText(rows), /IBU IBU|SRM SRM|pH \d+\.\d+ pH/);
  assert.doesNotMatch(row("mash-out").text.text, / C for/);
  assert.match(row("mash-out").text.text, /°F/);
}));

test("a served HLT top-up adds its step and observation row", withFreshApp(async (app) => {
  const rows = checklistRows(app);
  const step = rows.find((entry) => entry.step_id.text === "lauter-topup");
  const observation = rows.find((entry) => entry.metric_id.text === "hlt.top_up");

  assert.match(step.text.text, /Top up the HLT by 2\.0 L/);
  assert.equal(observation.expected.text, "2.0 L");
  assert.equal(observation.unit.text, "L");
}, {
  boundaries: {
    ...BOUNDARY_DOUBLE,
    batch_sparge_solver: (inputs) => ({
      ...BOUNDARY_DOUBLE.batch_sparge_solver(inputs),
      "hlt.v_hlt_top_up": 2.0,
    }),
  },
}));

test("observation units follow the active presentation", withFreshApp(async (app) => {
  const row = (rows, id) =>
    rows.find((entry) => entry.kind.text === "observation" && entry.metric_id.text === id);

  app.setUnit("volume", "gal");
  app.setUnit("temperature", "degF");
  app.compute();
  let rows = checklistRows(app);
  assert.equal(row(rows, "hlt.fill").expected.text, "7.9 gal");
  assert.equal(row(rows, "hlt.fill").unit.text, "gal");
  assert.equal(row(rows, "strike.temp").expected.text, "168.9 °F");
  assert.equal(row(rows, "strike.temp").unit.text, "°F");
  assert.equal(row(rows, "first_runnings.volume").unit.text, "gal");

  app.setUnit("volume", "L");
  app.setUnit("temperature", "degC");
  app.compute();
  rows = checklistRows(app);
  assert.equal(row(rows, "hlt.fill").expected.text, "30.0 L");
  assert.equal(row(rows, "hlt.fill").unit.text, "L");
  assert.equal(row(rows, "strike.temp").expected.text, "76.0 °C");
  assert.equal(row(rows, "strike.temp").unit.text, "°C");
  assert.equal(row(rows, "first_runnings.volume").unit.text, "L");
}));

test("the dry-hop prescription prints the schedule sentences", () => {
  const engine = {
    get: () => [
      {
        variety: "Mosaic",
        mass_kg: 0.028,
        application: { kind: "event", event: "high_krausen" },
        contact: { kind: "until", instant: { kind: "event", event: "terminal_gravity" } },
      },
      {
        variety: "Citra",
        mass_kg: 0.056,
        application: { kind: "day", day: 3 },
        contact: { kind: "open" },
      },
    ],
  };
  const fmt = { field: (_, value) => `${Math.round(value * 1000)} g` };

  assert.equal(
    providerText("dryHopSchedule", { engine, fmt }),
    "28 g Mosaic — High krausen; contact until Terminal gravity; " +
      "56 g Citra — Day 3; no contact end recorded"
  );
});
