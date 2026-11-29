import test from "node:test";
import assert from "node:assert/strict";

import { createTableConfigs } from "../../frontend/src/adapters/tableConfigs.js";
import { fieldsets } from "../../frontend/src/views/fieldsets.js";
import { read } from "./util.js";

const EPSILON = 0.001;

function widths(columns) {
  return Object.fromEntries(columns.map((column) => [column.id, Number.parseFloat(column.width)]));
}

function tableConfigs(mode) {
  const view = { hopAllocationMode: mode, hopAlphaOutsideStock: () => false };
  const configs = createTableConfigs({ getView: () => view });
  return {
    view,
    grist: configs.gristTableConfig(),
    boil: configs.boilHopTableConfig(),
    whirlpool: configs.whirlpoolHopTableConfig(),
  };
}

function sum(map) {
  return Object.values(map).reduce((total, value) => total + value, 0);
}

test("every wall table column allocation sums to 100%", () => {
  for (const mode of ["ibu_split", "mass_pool"]) {
    const { grist, boil, whirlpool } = tableConfigs(mode);
    for (const [name, config] of Object.entries({ grist, boil, whirlpool })) {
      assert.ok(
        Math.abs(sum(widths(config.columns)) - 100) < EPSILON,
        `${mode} ${name}: ${JSON.stringify(widths(config.columns))}`
      );
    }
  }
});

test("the narrow columns keep room for their headers and inputs", () => {
  const ibu = tableConfigs("ibu_split");
  const mass = tableConfigs("mass_pool");

  assert.ok(widths(ibu.grist.columns).name >= 19, "the malt name column");
  assert.ok(widths(ibu.grist.columns).category >= 14, "Type must fit ROASTED");
  assert.ok(widths(ibu.grist.columns).parts >= 10, "Parts must fit its header");
  assert.ok(widths(ibu.grist.columns).pct >= 11, "Malt % must fit its header");
  assert.ok(widths(ibu.grist.columns).mass >= 14, "Mass must fit 16.39 lb");
  assert.ok(widths(ibu.grist.columns).extract >= 14, "Extract must fit 12.67 lb");
  assert.ok(widths(ibu.grist.columns).fermentable >= 18, "Fermentable must fit its header");
  assert.ok(widths(ibu.boil.columns).parts >= 10, "Parts must fit its header");
  assert.ok(widths(ibu.boil.columns).ibu >= 10, "IBU must fit its value");
  assert.ok(widths(ibu.boil.columns).mass >= 12, "Mass must fit its value");
  assert.ok(widths(ibu.whirlpool.columns).addition >= 10, "After flameout must fit");
  assert.ok(widths(ibu.whirlpool.columns).temp >= 10, "Initial must fit");
  assert.ok(widths(ibu.whirlpool.columns).mass >= 12, "Mass must fit its value");
  assert.ok(widths(mass.boil.columns).name >= 20, "the hop name column");
  assert.ok(widths(mass.boil.columns).alpha >= 15, "the alpha input needs room");
  assert.ok(widths(mass.boil.columns).mass_parts >= 15, "the share input needs room");
  assert.ok(widths(mass.boil.columns).mass_pct >= 12, "the mass share needs room");
  assert.ok(widths(mass.boil.columns).mass >= 12, "Mass must fit its value");
  assert.ok(widths(mass.whirlpool.columns).name >= 18, "the hop name column");
  assert.ok(widths(mass.whirlpool.columns).alpha >= 15, "the alpha input needs room");
  assert.ok(widths(mass.whirlpool.columns).mass_parts >= 15, "the share input needs room");
  assert.ok(widths(mass.whirlpool.columns).mass_pct >= 10, "the mass share needs room");
  assert.ok(widths(mass.whirlpool.columns).mass >= 12, "Mass must fit its value");
});

test("the grist columns clear their labels at the narrow reference width", () => {
  const { grist } = tableConfigs("ibu_split");
  const columnWidths = widths(grist.columns);
  const reference = 628;
  const padding = 24;
  const textWidth = (id) => (reference * columnWidths[id]) / 100 - padding;

  assert.ok(textWidth("name") >= 95, "the malt name column");
  assert.ok(textWidth("category") >= 60, "ROASTED");
  assert.ok(textWidth("parts") >= 36, "Parts");
  assert.ok(textWidth("pct") >= 42, "Malt %");
  assert.ok(textWidth("mass") >= 60, "16.39 lb");
  assert.ok(textWidth("extract") >= 60, "12.67 lb");
  assert.ok(textWidth("fermentable") >= 88, "FERMENTABLE");
});

test("the compact wall input fits its column; the editor input stays wider", () => {
  const tokens = read("frontend/src/styles/tokens/primitives.css");
  assert.match(tokens, /--width-parts-input: 5rem;/);
  const match = tokens.match(/--width-parts-input-compact: (\d+(?:\.\d+)?)rem;/);
  assert.ok(match, "the compact parts input width token");
  const inputWidth = Number(match[1]) * 16;
  const reference = 628;
  const padding = 24;

  const { boil, whirlpool } = tableConfigs("mass_pool");
  for (const [name, config] of Object.entries({ boil, whirlpool })) {
    const column = widths(config.columns);
    for (const id of ["alpha", "mass_parts"]) {
      const available = (reference * column[id]) / 100 - padding;
      assert.ok(available >= inputWidth, `${name}.${id}: ${available}px for a ${inputWidth}px input`);
    }
    const alpha = config.columns.find((columnConfig) => columnConfig.id === "alpha");
    assert.match(alpha.input.class, /table-input-parts--compact/);
    assert.match(alpha.input.hintClass(), /table-alpha-stock--wrap/);
    const share = config.columns.find((columnConfig) => columnConfig.id === "mass_parts");
    assert.match(share.input.class, /table-input-parts--compact/);
  }
});

test("the dry-hop colgroup is rebalanced and sums to 100%", () => {
  const text = read("frontend/src/partials/hops-dry-section.html");
  const values = [...text.matchAll(/<col style="width: (\d+)%" \/>/g)].map((match) =>
    Number(match[1])
  );
  assert.equal(values.length, 5);
  assert.equal(sum(values), 100);
  assert.ok(values[1] >= 16, "Type must fit T-90 pellet");
  assert.ok(values[2] >= 14, "Mass needs room");
});

test("the water table states ppm once, in the caption", () => {
  const text = read("frontend/src/partials/wall-water.html");
  assert.match(text, /<caption class="text-xs text-muted">Concentrations in ppm<\/caption>/);
  assert.equal((text.match(/\(ppm\)/g) ?? []).length, 0);

  const values = [...text.matchAll(/<col style="width: (\d+(?:\.\d+)?)%" \/>/g)].map((match) =>
    Number(match[1])
  );
  assert.equal(values.length, 8);
  assert.equal(sum(values), 100);
  assert.ok(values[1] <= 13, "Ion is narrowed");
  assert.ok(values[3] >= 16, "Objective is widened");
  assert.ok(values[4] >= 12, "Post-add fits its header");
  assert.match(text, /<th>Post-add<\/th>/);
  assert.match(text, /<th class="water-ion">Ion<\/th>/);
  assert.match(text, /<td class="water-ion" x-text="r\.label"><\/td>/);

  const library = read("frontend/src/styles/components/group-library.css");
  assert.match(library, /\.data-table--fixed \.water-ion \{[^}]*font-size: var\(--text-xs\);/s);
});

test("the wall uses fixed reasonable widths and the agreed reading order", () => {
  assert.deepEqual(
    fieldsets.map((fieldset) => fieldset.id),
    ["targets", "yeast", "water", "grist", "hops", "mash", "boil"]
  );

  const byId = Object.fromEntries(fieldsets.map((fieldset) => [fieldset.id, fieldset]));
  assert.equal(byId.targets.width, "half");
  assert.equal(byId.yeast.width, "narrow");
  for (const id of ["grist", "hops", "water"]) {
    assert.equal(byId[id].width, "wide");
  }
  for (const id of ["mash", "boil"]) {
    assert.equal(byId[id].width, "regular");
  }

  const wall = read("frontend/src/styles/layout/wall.css");
  assert.match(wall, /\.wall-fieldset--wide \{[^}]*flex: 0 1 var\(--width-fieldset-wide\);/s);
  assert.match(wall, /\.wall-fieldset--wide \{[^}]*width: var\(--width-fieldset-wide\);/s);
  assert.match(wall, /\.wall-fieldset--wide \{[^}]*max-width: 100%;/s);
  assert.match(wall, /\.wall-fieldset--half \{[^}]*flex: 0 1 var\(--width-fieldset-half\);/s);

  const tokens = read("frontend/src/styles/tokens/semantic.css");
  assert.match(tokens, /--width-fieldset-half: 32rem;/);
  assert.match(tokens, /--width-rail: clamp\(18rem, 22\.5vw, 22\.5rem\);/);
  assert.doesNotMatch(tokens, /--width-fieldset-wide-max/);

  const library = read("frontend/src/styles/components/group-library.css");
  assert.match(library, /\.table-input-parts--compact \{\s*width: var\(--width-parts-input-compact\);/s);
  assert.match(library, /\.table-alpha-stock--wrap \{\s*white-space: normal;/s);
});
