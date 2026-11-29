import test from "node:test";
import assert from "node:assert/strict";

import {
  createLibraryLayers,
  KEYS as LIBRARY_KEYS,
} from "../../frontend/src/adapters/libraryUi.js";
import { createModalFocusManager } from "../../frontend/src/adapters/modalFocus.js";
import {
  CATALOGS,
  IDENTITY_KINDS,
  INGREDIENT_KINDS,
} from "../../frontend/src/store/userCatalog.js";
import { artifact } from "../guards/util.js";

const ENGINE = {
  call: () => {
    throw new Error("linear dimensions must not call the engine");
  },
};

function setup({
  unitMode = {},
  records = {},
  seeds = {},
  onCreate,
  onRemove,
  loaded = () => true,
  loading = () => false,
  modalFocus = createModalFocusManager(),
} = {}) {
  const events = [];
  const app = {
    libraryRevision: 0,
    unitMode,
    library: {
      loaded,
      loading,
      error: () => null,
      has: (kind, id) => Boolean(records[kind]?.some((r) => r.id === id)),
      async refresh() {
        events.push({ op: "refreshLibrary" });
      },
      list(tab) {
        events.push({ op: "list", tab });
        return records[tab] ?? [];
      },
      async create(tab, component) {
        events.push({ op: "create", tab, component });
        return onCreate ? onCreate(tab, component) : { id: "r1", component };
      },
      async remove(tab, itemId) {
        events.push({ op: "remove", tab, itemId });
        return onRemove ? onRemove(tab, itemId) : null;
      },
    },
    refreshLibraryItems() {
      events.push({ op: "refresh" });
    },
  };

  const layers = createLibraryLayers({
    artifact: artifact(),
    engine: ENGINE,
    cache: { seeds },
    modalFocus,
    getView: () => app,
  });
  for (const layer of layers) {
    Object.defineProperties(app, Object.getOwnPropertyDescriptors(layer));
  }
  return { app, events };
}

function field(app, name) {
  return app.libraryFields.find((spec) => spec.field === name);
}

test("the library layers cover the declared surface without an app", () => {
  const layers = createLibraryLayers({
    artifact: artifact(),
    engine: ENGINE,
    cache: { seeds: {} },
    modalFocus: createModalFocusManager(),
    getView: () => ({ activeKind: "malt", libraryRecords: [], unitMode: {} }),
  });
  const keys = layers.flatMap((layer) => Object.getOwnPropertyNames(layer));

  assert.equal(layers.length, 6);
  assert.deepEqual([...new Set(keys)].sort(), [...LIBRARY_KEYS].sort());
});

test("the surface has two sections: identity sources and formulation ingredients", () => {
  const { app } = setup();

  assert.deepEqual(
    app.identityTabs,
    IDENTITY_KINDS.map((id) => ({ id, label: CATALOGS[id].label }))
  );
  assert.deepEqual(
    app.libraryTabs,
    INGREDIENT_KINDS.map((id) => ({ id, label: CATALOGS[id].label }))
  );
  assert.equal(app.libraryOpen, false);

  app.openLibrary("equipment");
  assert.equal(app.libraryOpen, true);
  assert.equal(app.librarySection, "sources");
  assert.equal(app.activeKind, "equipment");

  app.openLibrary("yeast");
  assert.equal(app.librarySection, "ingredients");
  assert.equal(app.libraryTab, "yeast");
  assert.equal(app.activeKind, "yeast");

  app.libraryDraft = { name: "x" };
  app.closeLibrary();
  assert.equal(app.libraryOpen, false);
  assert.equal(app.libraryDraft, null);
});

test("fields are generated from the primitive schema, excluding identity and lineage", () => {
  const { app } = setup();
  app.selectSourceKind("style");
  const names = app.libraryFields.map((spec) => spec.field);

  assert.equal(names.includes("id"), false);
  assert.equal(names.includes("forked_from_id"), false);
  assert.equal(names.includes("forked_from_name"), false);
  assert.equal(field(app, "og_min").kind, "number");
  assert.equal(field(app, "name").kind, "text");

  app.selectLibraryTab("malt");
  assert.equal(field(app, "category").kind, "select");
  assert.deepEqual(field(app, "category").options, artifact().taxonomies.malt_category);
});

test("field units follow the master unit mode", () => {
  const { app } = setup({ unitMode: { percentage: "fraction", grain_color: "Lovibond" } });
  app.selectLibraryTab("malt");

  assert.equal(field(app, "yield_fraction").unitId, "fraction");
  assert.equal(field(app, "color_lovibond").unitId, "Lovibond");
});

test("display converts base values to the active unit and input converts back", () => {
  const { app } = setup();
  app.selectLibraryTab("malt");
  app.libraryDraft = { yield_fraction: 0.8, color_lovibond: 10, name: "Pale" };

  assert.equal(app.libraryFieldDisplay("yield_fraction"), "80.0");
  assert.equal(app.libraryFieldDisplay("color_lovibond"), "19.7");
  assert.equal(app.libraryFieldDisplay("missing"), "");

  app.librarySetField("yield_fraction", "80");
  assert.equal(app.libraryDraft.yield_fraction, 0.8);
  app.librarySetField("name", "Pilsner");
  assert.equal(app.libraryDraft.name, "Pilsner");
});

test("the inspector opens from a user record and a seed and lists each field once", () => {
  const record = {
    id: "eq1",
    name: "House rig",
    description: "Two-vessel",
    max_kettle_volume_l: 80,
    max_mash_tun_volume_l: 60,
    nominal_conversion_efficiency: 0.72,
  };
  const seed = { id: "eqseed", name: "Seed rig", max_kettle_volume_l: 50 };
  const { app } = setup({ records: { equipment: [record] }, seeds: { equipment: { eqseed: seed } } });
  app.openLibrary("equipment");

  app.inspectLibraryItem(app.libraryRecords[0]);
  assert.equal(app.libraryInspect.kind, "equipment");
  assert.equal(app.libraryInspect.seeded, false);
  assert.equal(app.libraryInspectTitle, "House rig");
  assert.equal(app.libraryInspectId, "eq1");
  assert.equal(app.libraryInspectMeta, "Equipment • eq1");

  const listed = app.libraryInspectFields.flatMap((group) => group.entries.map((entry) => entry.field));
  assert.deepEqual(
    listed.slice().sort(),
    app.libraryFields.map((spec) => spec.field).sort(),
    "every field model appears once"
  );
  assert.deepEqual(
    app.libraryInspectFields.map((group) => group.title),
    ["Vessel", "Process", "Other"]
  );

  app.inspectLibraryItem(app.librarySeedItems[0], { seeded: true });
  assert.equal(app.libraryInspectTitle, "Seed rig");
  assert.equal(app.libraryInspectSeeded, true);
  assert.equal(app.libraryInspectCanDelete, false);
  app.closeLibraryInspector();
  assert.equal(app.libraryInspect, null);
});

test("the inspector never opens a draft or writes a record", () => {
  const { app } = setup({
    records: { equipment: [{ id: "eq1", name: "House rig", max_kettle_volume_l: 80 }] },
  });
  app.openLibrary("equipment");

  app.inspectLibraryItem(app.libraryRecords[0]);

  assert.equal(app.libraryDraft, null);
  assert.equal(app.libraryInspectCanFork, false);
  assert.equal(app.libraryInspectCanClone, true);
  assert.equal(app.libraryInspectCanDelete, true);
  assert.ok(
    app.libraryInspectFields
      .flatMap((group) => group.entries)
      .every((entry) => typeof entry.value === "string")
  );
});

test("inspector numbers follow the active unit family", () => {
  const { app } = setup({
    records: { equipment: [{ id: "eq1", name: "House rig", max_kettle_volume_l: 80 }] },
  });
  app.openLibrary("equipment");
  app.inspectLibraryItem(app.libraryRecords[0]);

  const volume = () =>
    app.libraryInspectFields
      .flatMap((group) => group.entries)
      .find((entry) => entry.field === "max_kettle_volume_l");

  assert.equal(volume().value, "80.0 L");
  app.unitMode = { volume: "imperial" };
  assert.equal(volume().value, "21.1 gal");
});

test("only Sources expose the inspector, and the inspection resets with the surface", () => {
  const { app } = setup({
    records: { equipment: [{ id: "eq1", name: "House rig" }] },
  });

  app.openLibrary("malt");
  app.inspectLibraryItem({ id: "m1", name: "House malt" });
  assert.equal(app.libraryInspect, null, "ingredients have no inspector");

  app.openLibrary("equipment");
  app.inspectLibraryItem(app.libraryRecords[0]);
  app.selectSourceKind("style");
  assert.equal(app.libraryInspect, null, "a kind switch clears the record");

  app.selectSourceKind("equipment");
  app.inspectLibraryItem(app.libraryRecords[0]);
  app.selectLibrarySection("ingredients");
  assert.equal(app.libraryInspect, null, "a section switch clears the record");

  app.selectLibrarySection("sources");
  app.inspectLibraryItem(app.libraryRecords[0]);
  app.closeLibrary();
  assert.equal(app.libraryInspect, null, "closing the Library clears the record");
});

test("Escape closes the inspector before the Library", () => {
  const { app } = setup({
    records: { equipment: [{ id: "eq1", name: "House rig" }] },
  });
  app.openLibrary("equipment");
  app.inspectLibraryItem(app.libraryRecords[0]);

  app.handleLibraryEscape();
  assert.equal(app.libraryInspect, null);
  assert.equal(app.libraryOpen, true);

  app.handleLibraryEscape();
  assert.equal(app.libraryOpen, false);
});

test("forking or cloning closes the inspector and starts the draft", () => {
  const { app } = setup();
  app.openLibrary("style");
  app.inspectLibraryItem({ id: "21A", name: "American IPA", og_min: 1.056 });
  app.forkLibraryItem(app.libraryInspect.item);
  assert.equal(app.libraryInspect, null);
  assert.ok(app.libraryDraft);

  app.openLibrary("fermenter");
  app.inspectLibraryItem({ id: "f1", name: "Conical", max_volume_l: 30 });
  app.cloneLibraryItem(app.libraryInspect.item);
  assert.equal(app.libraryInspect, null);
  assert.ok(app.libraryDraft);
});

test("the record display path formats numbers, selects, booleans and dates", () => {
  const { app } = setup();
  app.selectLibraryTab("yeast");

  assert.equal(app.libraryRecordDisplay({ sta1: true }, "sta1"), "Yes");
  assert.equal(app.libraryRecordDisplay({ sta1: false }, "sta1"), "No");
  assert.equal(app.libraryRecordDisplay({}, "sta1"), "Unknown");
  assert.equal(app.libraryRecordDisplay({ pof: "positive" }, "pof"), "Positive");
  assert.equal(app.libraryRecordDisplay({ name: "Pale" }, "name"), "Pale");

  app.openLibrary("cooling_curve");
  assert.equal(
    app.libraryRecordDisplay({ measured_at: "2026-01-02" }, "measured_at"),
    "2026-01-02"
  );
  assert.equal(app.libraryRecordDisplay({ ambient_temp_c: 18 }, "ambient_temp_c"), "18.0 °C");
});

test("a ranged yeast draft locks the cap to the published high", () => {
  const { app } = setup();
  app.selectLibraryTab("yeast");
  app.cloneLibraryItem({
    id: "ranged",
    name: "Ranged strain",
    attenuation_low_pct: 0.8,
    attenuation_high_pct: 0.86,
    attenuation_cap_pct: 0.86,
  });

  const cap = field(app, "attenuation_cap_pct");
  assert.equal(cap.readOnly, true);
  assert.equal(cap.hint, "Cap follows the published high (86%)");

  app.librarySetField("attenuation_cap_pct", "50");
  assert.equal(app.libraryDraft.attenuation_cap_pct, 0.86);

  app.librarySetField("attenuation_high_pct", "84");
  assert.equal(app.libraryDraft.attenuation_high_pct, 0.84);
  assert.equal(app.libraryDraft.attenuation_cap_pct, 0.84);
});

test("a point-only yeast draft keeps the cap editable", () => {
  const { app } = setup();
  app.selectLibraryTab("yeast");
  app.cloneLibraryItem({ id: "point", name: "Point strain", attenuation_cap_pct: 0.78 });

  const cap = field(app, "attenuation_cap_pct");
  assert.equal(cap.readOnly, undefined);
  assert.equal(cap.hint, undefined);

  app.librarySetField("attenuation_cap_pct", "80");
  assert.equal(app.libraryDraft.attenuation_cap_pct, 0.8);
});

test("saving a ranged yeast with a mismatched cap is rejected", async () => {
  const { app, events } = setup({ records: { yeast: [] } });
  app.selectLibraryTab("yeast");
  app.libraryDraft = {
    name: "Bad range",
    attenuation_low_pct: 0.8,
    attenuation_high_pct: 0.86,
    attenuation_cap_pct: 0.85,
  };

  await app.saveLibraryItem();

  assert.equal(events.some((event) => event.op === "create"), false);
  assert.deepEqual(app.libraryErrors, [
    {
      field: "attenuation_cap_pct",
      message: "Cap must equal the published high when a range is set.",
    },
  ]);
});

test("the yeast kind has two faces: strains and blends, split by composition", () => {
  const { app } = setup({
    records: {
      yeast: [
        { id: "y1", name: "House Saison" },
        { id: "b1", name: "Blend: Saison + Brett", blend_of: "House Saison, Brett Brux" },
      ],
    },
  });
  app.selectLibraryTab("yeast");

  assert.equal(field(app, "blend_of").kind, "text", "the composition is an authored field");
  assert.deepEqual(
    app.libraryGroups.map((group) => [group.title, group.items.map((item) => item.id)]),
    [
      ["Strains", ["y1"]],
      ["Blends", ["b1"]],
    ]
  );
  assert.equal(app.libraryItemComposition({ blend_of: "A, B" }), "Blend of A, B");
  assert.equal(app.libraryItemComposition({ name: "strain" }), "");

  app.selectLibraryTab("malt");
  assert.equal(app.libraryGroups.length, 1, "other kinds are one list");
});

test("a blend is saved with its composition", async () => {
  const { app, events } = setup({
    records: { yeast: [] },
    onCreate: (kind, component) => ({ id: "b1", component }),
  });
  app.selectLibraryTab("yeast");
  app.newLibraryItem();
  app.librarySetField("name", "Blend: Saison + Brett");
  app.librarySetField("attenuation_cap_pct", "78");
  app.librarySetField("blend_of", "House Saison, Brett Brux");
  await app.saveLibraryItem();

  const created = events.find((event) => event.op === "create");
  assert.equal(created.tab, "yeast");
  assert.equal(created.component.blend_of, "House Saison, Brett Brux");
  assert.equal(created.component.attenuation_cap_pct, 0.78);
});

test("styles are forked, never authored from scratch", () => {
  const { app, events } = setup();
  app.selectSourceKind("style");

  assert.equal(app.canAuthorRecord, false);
  assert.equal(app.canForkRecord, true);

  app.newLibraryItem();
  assert.equal(app.libraryDraft, null);

  app.forkLibraryItem({ id: "21A", name: "American IPA", og_min: 1.056 });
  assert.equal(app.libraryDraft.name, "American IPA (copy)");
  assert.equal(app.libraryDraft.id, undefined);
  assert.equal(app.libraryDraft.forked_from_id, "21A");
  assert.equal(app.libraryDraft.forked_from_name, "American IPA");
  assert.equal(events.some((event) => event.op === "create"), false);
});

test("saving a forked style posts it under the style kind and refreshes", async () => {
  const { app, events } = setup();
  app.selectSourceKind("style");
  app.forkLibraryItem({ id: "21A", name: "American IPA", og_min: 1.056, og_max: 1.07 });

  await app.saveLibraryItem();

  const create = events.find((event) => event.op === "create");
  assert.equal(create.tab, "style");
  assert.equal(create.component.id, undefined);
  assert.equal(create.component.forked_from_id, "21A");
  assert.equal(create.component.forked_from_name, "American IPA");
  assert.equal(app.libraryDraft, null);
  assert.equal(events.at(-1).op, "refresh");
});

test("seed cloning opens a draft and seals only when saved", async () => {
  const { app, events } = setup();
  app.selectLibraryTab("yeast");
  const seed = {
    id: "m31",
    name: "Belgian Tripel M31",
    attenuation_cap_pct: 0.85,
    sta1: null,
    pof: "unknown",
  };

  app.cloneLibraryItem(seed);

  assert.equal(app.canCloneRecord, true);
  assert.equal(app.libraryDraft.name, "Belgian Tripel M31 (copy)");
  assert.equal(app.libraryDraft.id, undefined);
  assert.equal(app.libraryCloneOf, "Belgian Tripel M31");
  assert.equal(app.libraryEditorTitle, "Clone of Belgian Tripel M31");
  assert.equal(events.some((event) => event.op === "create"), false);

  app.librarySetField("pof", "positive");
  await app.saveLibraryItem();
  const create = events.find((event) => event.op === "create");
  assert.equal(create.tab, "yeast");
  assert.equal(create.component.pof, "positive");
  assert.equal(seed.pof, "unknown", "the seed is not mutated");
  assert.equal(app.libraryDraft, null);
  assert.equal(app.libraryCloneOf, "");
});

test("styles fork but do not clone", () => {
  const { app } = setup();
  app.selectSourceKind("style");

  assert.equal(app.canForkRecord, true);
  assert.equal(app.canCloneRecord, false);
  app.cloneLibraryItem({ id: "21A", name: "American IPA" });
  assert.equal(app.libraryDraft, null);
});

test("seed paging shows 50 at a time and resets with the filter", () => {
  const yeasts = Object.fromEntries(
    Array.from({ length: 60 }, (_, index) => [
      `yeast-${index}`,
      { id: `yeast-${index}`, name: `Yeast ${index}`, attenuation_cap_pct: 0.8 },
    ])
  );
  const { app } = setup({ seeds: { yeasts } });
  app.selectLibraryTab("yeast");

  assert.equal(app.librarySeedCount, 60);
  assert.equal(app.librarySeedItems.length, 50);
  app.showMoreSeeds();
  assert.equal(app.librarySeedItems.length, 60);
  app.librarySetSearch("Yeast 5");
  assert.equal(app.librarySeedLimit, 50);
});

test("boolean fields are tri-state and store real booleans", () => {
  const { app } = setup();
  app.selectLibraryTab("yeast");
  app.libraryDraft = { name: "House strain" };

  assert.equal(field(app, "sta1").kind, "boolean");
  app.librarySetField("sta1", "true");
  assert.equal(app.libraryDraft.sta1, true);
  assert.equal(app.libraryFieldDisplay("sta1"), "true");
  app.librarySetField("sta1", "false");
  assert.equal(app.libraryDraft.sta1, false);
  app.librarySetField("sta1", "");
  assert.equal("sta1" in app.libraryDraft, false);
  assert.equal(app.libraryFieldDisplay("sta1"), "");
});

test("POF is a taxonomy select with an explicit unknown", () => {
  const { app } = setup();
  app.selectLibraryTab("yeast");

  assert.equal(field(app, "pof").kind, "select");
  assert.deepEqual(field(app, "pof").options, ["unknown", "positive", "negative"]);
  app.libraryDraft = { name: "House strain" };
  app.librarySetField("pof", "positive");
  assert.equal(app.libraryDraft.pof, "positive");
});

test("saving a valid new ingredient record creates it and refreshes", async () => {
  const { app, events } = setup();
  app.selectLibraryTab("malt");
  app.libraryDraft = { name: "House Pale", category: "BASE", yield_fraction: 0.8 };

  await app.saveLibraryItem();

  const create = events.find((event) => event.op === "create");
  assert.deepEqual(create, {
    op: "create",
    tab: "malt",
    component: { name: "House Pale", category: "BASE", yield_fraction: 0.8 },
  });
  assert.equal(app.libraryDraft, null);
  assert.deepEqual(app.libraryErrors, []);
  assert.equal(events.at(-1).op, "refresh");
});

test("invalid records are rejected locally and keep the draft", async () => {
  const { app, events } = setup();
  app.selectLibraryTab("malt");
  app.libraryDraft = { category: "BASE" };

  await app.saveLibraryItem();

  assert.ok(app.libraryErrors.some((error) => error.field === "name"));
  assert.equal(events.some((event) => event.op === "create"), false);
  assert.deepEqual(app.libraryDraft, { category: "BASE" });
});

test("server validation details surface as errors", async () => {
  const { app } = setup({
    onCreate: () => {
      const err = new Error("Invalid catalog component");
      err.details = { errors: ["yield_fraction: violates domain"] };
      throw err;
    },
  });
  app.selectLibraryTab("malt");
  app.libraryDraft = { name: "House Pale", category: "BASE" };

  await app.saveLibraryItem();

  assert.deepEqual(app.libraryErrors, [
    { field: "*", message: "yield_fraction: violates domain" },
  ]);
});

test("deleting a record calls the library and refreshes", async () => {
  const { app, events } = setup();
  app.selectLibraryTab("malt");

  await app.deleteLibraryItem("r1");

  assert.deepEqual(
    events.filter((event) => event.op === "remove"),
    [{ op: "remove", tab: "malt", itemId: "r1" }]
  );
  assert.equal(events.at(-1).op, "refresh");
});

test("search ranks name matches and gates notes behind the toggle", () => {
  const seeds = {
    malts: {
      m1: { id: "m1", name: "Centennial Malt", notes: "citrus" },
      m2: { id: "m2", name: "Pale Malt", notes: "centennial-like" },
      m3: { id: "m3", name: "Munich Malt", notes: "malty" },
    },
  };
  const records = {
    malt: [{ id: "r1", name: "My Munich", notes: "centennial-ish" }],
  };
  const { app } = setup({ seeds, records });
  app.selectLibraryTab("malt");

  app.librarySetSearch("cen");
  assert.deepEqual(app.librarySeedItems.map((s) => s.id), ["m1"]);
  assert.deepEqual(app.libraryRecords.map((r) => r.id), []);

  app.toggleLibrarySearchNotes();
  assert.deepEqual(app.librarySeedItems.map((s) => s.id), ["m1", "m2"]);
  assert.deepEqual(app.libraryRecords.map((r) => r.id), ["r1"]);

  app.selectLibraryTab("yeast");
  assert.equal(app.librarySearch, "");
  assert.equal(app.librarySearchNotes, false);
});

test("seed listings are read-only and capped for display", () => {
  const seeds = {
    yeasts: Object.fromEntries(
      Array.from({ length: 60 }, (_, i) => [`y${i}`, { id: `y${i}`, name: `Yeast ${i}` }])
    ),
  };
  const { app } = setup({ seeds });
  app.selectLibraryTab("yeast");

  assert.equal(app.librarySeedItems.length, 50);
  assert.equal(app.librarySeedCount, 60);
  assert.equal(app.librarySeedItemTitle(app.librarySeedItems[0]), "Yeast 0");
});

test("closing the Library returns focus to the element that opened it", () => {
  const doc = { activeElement: null };
  const focus = createModalFocusManager({
    document: doc,
    requestAnimationFrame: (fn) => fn(),
  });
  const { app } = setup({ modalFocus: focus });
  const trigger = {
    focused: 0,
    focus() {
      this.focused += 1;
      doc.activeElement = this;
    },
  };
  const panel = {
    querySelectorAll: () => [],
    addEventListener() {},
    removeEventListener() {},
    focus() {},
  };

  trigger.focus();
  focus.dialogFocus(panel, true);
  app.openLibrary("equipment");
  app.closeLibrary();

  assert.equal(app.libraryOpen, false);
  assert.equal(trigger.focused, 2);
});

test("opening the Library fetches records only when the cache is cold", async () => {
  const cold = setup({ loaded: () => false, loading: () => false });
  cold.app.openLibrary("malt");
  await Promise.resolve();
  assert.ok(cold.events.some((event) => event.op === "refreshLibrary"));
  assert.ok(cold.events.some((event) => event.op === "refresh"));

  const warm = setup();
  warm.app.openLibrary("malt");
  await Promise.resolve();
  assert.equal(warm.events.some((event) => event.op === "refreshLibrary"), false);
});

test("a permanent delete asks for confirmation when a window exists", async () => {
  const { app, events } = setup();
  app.selectLibraryTab("malt");
  const original = globalThis.window;

  try {
    globalThis.window = { confirm: () => false };
    await app.deleteLibraryItem("r1");
    assert.equal(events.filter((event) => event.op === "remove").length, 0);

    globalThis.window = { confirm: () => true };
    await app.deleteLibraryItem("r1");
    assert.equal(events.filter((event) => event.op === "remove").length, 1);
  } finally {
    if (original === undefined) delete globalThis.window;
    else globalThis.window = original;
  }
});

test("a failed delete surfaces the message in the Library", async () => {
  const { app } = setup({
    onRemove: async () => {
      throw new Error("record is referenced");
    },
  });
  app.selectLibraryTab("malt");

  await app.deleteLibraryItem("r1");

  assert.deepEqual(app.libraryErrors, [{ field: "*", message: "record is referenced" }]);
});

test("library errors use the friendly field label", () => {
  const { app } = setup();

  assert.equal(
    app.libraryErrorMessage({ field: "ambient_temp_c", message: "must be a number" }),
    "Ambient temperature: must be a number"
  );
  assert.equal(
    app.libraryErrorMessage({ field: "*", message: "a curve needs two points" }),
    "a curve needs two points"
  );
});

test("cooling curves expose a date, equipment reference and sortable point rows", () => {
  const { app } = setup();
  app.openLibrary("cooling_curve");
  assert.equal(app.activeKind, "cooling_curve");
  assert.equal(field(app, "measured_at").kind, "date");
  assert.equal(field(app, "equipment_id").kind, "select");
  assert.equal(field(app, "points").kind, "list");
  assert.equal(field(app, "points").fields.length, 2);

  app.newLibraryItem();
  app.libraryAddPoint();
  assert.equal(app.libraryPointRows()[0].time_min, 0);
  assert.equal(app.libraryPointRows()[0].temp_c, null);
  app.libraryAddPoint();
  assert.equal(app.libraryPointRows()[1].time_min, 1);
  app.librarySetPointField(0, "time_min", 20);
  app.librarySetPointField(0, "temp_c", 68);
  app.librarySetPointField(1, "time_min", 10);
  app.librarySetPointField(1, "temp_c", 80);
  app.librarySortPoints();

  assert.deepEqual(
    app.libraryPointRows().map((row) => row.time_min),
    [10, 20]
  );
  app.libraryRemovePoint(0);
  assert.equal(app.libraryPointRows().length, 1);
});

test("the editor form schema is built from the active kind's field specs", () => {
  const { app } = setup();
  app.selectLibraryTab(INGREDIENT_KINDS[0]);

  const config = app.libraryEditorConfig();

  assert.equal(config.schema.length, app.libraryFields.length);
  assert.ok(config.schema.every((entry) => entry.id.startsWith("library-field-")));
  assert.equal(typeof config.buildFields, "function");
});
