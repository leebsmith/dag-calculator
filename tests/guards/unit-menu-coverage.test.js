import test from "node:test";
import assert from "node:assert/strict";

import {
  CONVERSION_ONLY,
  UNIT_DIMENSIONS,
  UNIT_FAMILIES,
  defaultFamily,
  menuChoices,
  menuDefault,
} from "../../frontend/src/views/registry/units.js";
import { CONCEPTS } from "../../frontend/src/views/registry/concepts.js";
import { dimensionOf } from "../../frontend/src/views/registry/catalog.js";
import { artifact } from "./util.js";

const unitsOf = (def) => new Set([def.base_unit, ...Object.keys(def.units ?? {})]);

function presentableKeys() {
  const keys = new Set();
  for (const dimension of UNIT_DIMENSIONS) {
    for (const [unitId] of dimension.units) keys.add(`${dimension.id}.${unitId}`);
  }
  for (const [dimension, families] of Object.entries(UNIT_FAMILIES)) {
    for (const family of Object.values(families)) {
      for (const [unitId] of family.rungs) keys.add(`${dimension}.${unitId}`);
    }
  }
  return keys;
}

test("every menu dimension maps to a real artifact dimension with valid units", () => {
  const a = artifact();
  for (const d of UNIT_DIMENSIONS) {
    const def = a.dimensions[d.id];
    assert.ok(def, `UNIT_DIMENSIONS "${d.id}" has no artifact dimension`);
    assert.ok(d.group, `UNIT_DIMENSIONS "${d.id}" has no menu group (column)`);
    assert.equal(
      d.units[0]?.[0],
      def.base_unit,
      `"${d.id}" first menu unit must be the dimension's base unit`
    );
    for (const [unitId] of d.units) {
      assert.ok(
        unitsOf(def).has(unitId),
        `"${d.id}" menu lists unknown unit "${unitId}"`
      );
    }
    if (d.default !== undefined) {
      assert.ok(
        unitsOf(def).has(d.default),
        `"${d.id}" default unit "${d.default}" is not a valid unit`
      );
    }
  }
});

test("every family rung is a real artifact unit", () => {
  const a = artifact();
  for (const [dimension, families] of Object.entries(UNIT_FAMILIES)) {
    const def = a.dimensions[dimension];
    assert.ok(def, `UNIT_FAMILIES "${dimension}" has no artifact dimension`);
    for (const [familyId, family] of Object.entries(families)) {
      assert.ok(
        family.rungs.length > 0,
        `family "${dimension}/${familyId}" has no rungs`
      );
      for (const [unitId] of family.rungs) {
        assert.ok(
          unitsOf(def).has(unitId),
          `family "${dimension}/${familyId}" lists unknown unit "${unitId}"`
        );
      }
    }
  }
});

test("every artifact unit is presentable or declared conversion-only", () => {
  const a = artifact();
  const presentable = presentableKeys();
  const offenders = [];
  for (const [dimension, def] of Object.entries(a.dimensions)) {
    const only = CONVERSION_ONLY[dimension] ?? [];
    for (const unitId of Object.keys(def.units ?? {})) {
      if (presentable.has(`${dimension}.${unitId}`)) continue;
      if (only.includes(unitId)) continue;
      offenders.push(`${dimension}.${unitId}`);
    }
  }
  assert.deepEqual(offenders, [], `units with no presentation: ${offenders.join(", ")}`);
});

test("conversion-only units are real and not presentable", () => {
  const a = artifact();
  const presentable = presentableKeys();
  for (const [dimension, units] of Object.entries(CONVERSION_ONLY)) {
    const def = a.dimensions[dimension];
    assert.ok(def, `CONVERSION_ONLY "${dimension}" has no artifact dimension`);
    for (const unitId of units) {
      assert.ok(unitsOf(def).has(unitId), `conversion-only "${dimension}.${unitId}" is unknown`);
      assert.ok(
        !presentable.has(`${dimension}.${unitId}`),
        `conversion-only "${dimension}.${unitId}" is also presentable`
      );
    }
  }
});

test("every concept path resolves and matches the concept's dimension", () => {
  const a = artifact();
  for (const concept of Object.values(CONCEPTS)) {
    for (const path of concept.paths) {
      assert.equal(
        dimensionOf(a, path),
        concept.dimension,
        `concept "${concept.id}" path "${path}" does not resolve to ${concept.dimension}`
      );
    }
  }
});

test("family dimensions offer their families in the menu", () => {
  for (const [dimension, families] of Object.entries(UNIT_FAMILIES)) {
    assert.deepEqual(
      menuChoices(dimension).map((choice) => choice.value),
      Object.keys(families),
      `menu for "${dimension}" must offer its families`
    );
    assert.equal(menuDefault(dimension), defaultFamily(dimension));
  }
});
