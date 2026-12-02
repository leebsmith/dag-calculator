import test from "node:test";
import assert from "node:assert/strict";

import {
  doseRows,
  fmtDelta,
  fmtL,
  fmtPpm,
  ionDelta,
  optionLabelFor,
  severityRank,
  waterTargetOptionsOf,
  waterWarnings,
} from "../../frontend/src/views/waterLogic.js";

test("ionDelta subtracts numeric targets and rejects missing sides", () => {
  assert.equal(ionDelta(10, 6), 4);
  assert.equal(ionDelta(0, 5), -5);
  assert.equal(ionDelta(null, 6), null);
  assert.equal(ionDelta(10, undefined), null);
});

test("optionLabelFor resolves registry labels and falls back to the raw value", () => {
  assert.equal(optionLabelFor("batch.boil_hops.product_form", "t90_pellet"), "T-90 pellet");
  assert.equal(optionLabelFor("missing.field", "raw"), "raw");
});

test("doseRows maps positive additions and reports suppressed zero rows", () => {
  const fields = {
    "solver.water.mash_additions.gypsum_kg": { value: 0.012, display: 12, unit: "g" },
    "solver.water.mash_additions.acid_l": { value: 0.001, display: 1, unit: "ml" },
    "solver.water.mash_additions.chalk_kg": { value: 0.02, display: 0, unit: "g" },
  };
  assert.deepEqual(
    doseRows(fields, "solver.water.mash_additions", {
      gypsum: "anhydrous",
      cacl2: "dihydrate",
      acid: "lactic",
    }),
    {
      rows: [
        { key: "gypsum_kg", label: "gypsum (anhydrous)", text: "12 g" },
        { key: "acid_l", label: "lactic", text: "1 ml" },
      ],
      suppressed: true,
    }
  );
});

test("doseRows returns no rows without mutating the field index", () => {
  const fields = {
    "solver.water.mash_additions.gypsum_kg": { value: 0, display: 0, unit: "g" },
  };
  const before = structuredClone(fields);
  assert.deepEqual(
    doseRows(fields, "solver.water.mash_additions", {
      gypsum: "anhydrous",
      cacl2: "dihydrate",
      acid: "lactic",
    }),
    { rows: [], suppressed: false }
  );
  assert.deepEqual(fields, before);
});

test("formatters render exact fixed-precision strings", () => {
  assert.equal(fmtL(2), "2 L");
  assert.equal(fmtL(1.234), "1.234 L");
  assert.equal(fmtL(null), "—");
  assert.equal(fmtPpm(12.345), "12.3");
  assert.equal(fmtPpm(null), "—");
  assert.equal(fmtDelta(2.5), "+2.5");
  assert.equal(fmtDelta(-2.5), "-2.5");
  assert.equal(fmtDelta(0), "0.0");
  assert.equal(fmtDelta(null), "—");
});

test("severityRank orders known severities and defaults unknown ones to zero", () => {
  assert.equal(severityRank("ERROR"), 3);
  assert.equal(severityRank("WARNING"), 2);
  assert.equal(severityRank("NOTE"), 1);
  assert.equal(severityRank("INFO"), 0);
  assert.equal(severityRank("unknown"), 0);
});

test("waterWarnings keeps WARNING entries once, in order, and drops the rest", () => {
  const log = [
    { severity: "ERROR", code: "e", message: "hard failure" },
    { severity: "WARNING", code: "w1", message: "calcium below floor" },
    { severity: "INFO", code: "i", message: "routed" },
    { severity: "WARNING", code: "w2", message: "calcium below floor" },
    { severity: "WARNING", code: "w3", message: "  " },
    { severity: "NOTE", code: "n", message: "lp relaxation" },
    { severity: "WARNING", code: "w4", message: "mash pH high" },
  ];
  assert.deepEqual(waterWarnings(log), [
    { code: "w1", message: "calcium below floor", context: {}, text: "calcium below floor" },
    { code: "w4", message: "mash pH high", context: {}, text: "mash pH high" },
  ]);
});

test("waterWarnings restates the surplus finding without its metric figure", () => {
  const log = [
    {
      severity: "WARNING",
      code: "OPERATIONAL_HLT_SURPLUS",
      message: "HLT surplus detected: Treated liquor exceeds sparge demand by 25.85 L.",
      context: { surplus_l: 25.85 },
    },
  ];
  const [warning] = waterWarnings(log);
  assert.deepEqual(warning.context, { surplus_l: 25.85 }, "the context survives the projection");
  assert.equal(warning.text, "Surplus minerals will be left behind in the HLT.");
  assert.doesNotMatch(warning.text, /L\b/, "the panel line carries no metric figure");
  assert.match(warning.message, /25\.85 L/, "the solver sentence stays available for the report");
});

test("waterWarnings treats an absent log as no warnings", () => {
  assert.deepEqual(waterWarnings(undefined), []);
  assert.deepEqual(waterWarnings([]), []);
});

test("waterTargetOptionsOf builds sorted preset options without mutating the cache", () => {
  const cache = {
    references: {
      water_target: {
        soft: {
          name: "Soft",
          calcium_ca: 1,
          magnesium_mg: 2,
          sodium_na: 3,
          sulfate_so4: 4,
          chloride_cl: 5,
          alkalinity_as_caco3: 6,
        },
        hoppy: { name: "Hoppy", sulfate_so4: 4, chloride_cl: 5 },
        empty: { name: "Empty", calcium_ca: null },
      },
    },
  };
  const before = structuredClone(cache);
  assert.deepEqual(waterTargetOptionsOf(cache), [
    { value: "none", label: "No objectives — no ion objectives" },
    { value: "hoppy", label: "SO₄/Cl — Hoppy" },
    { value: "soft", label: "All six — Soft" },
    { value: "freeform", label: "Custom objectives — compose your own set" },
  ]);
  assert.deepEqual(cache, before);
});
