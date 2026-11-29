// Dry-hop card: the hop, quantity and unit stay inline; the schedule lives in
// the language module and the inspector. Descriptive only — the calculator has
// no fermentation model, so a schedule records intent, never a prediction.

import { rowDefaults } from "../../views/producer/authoring.js";
import { toBase } from "../../engine/units.js";
import { displayValue } from "../../views/producer.js";
import { defaultApplication, defaultContact } from "../../views/dryHopSchedule.js";
import { DRY_HOP_NODES as N, DRY_HOP_VALUE_LABELS } from "../../views/registry/dry-hops.js";
import { HOP_NODES as H } from "../../views/registry/hops.js";
import { HOP_MASS_KEY } from "../../views/hopsLogic.js";
import { resolvePresentation } from "../../views/registry/concepts.js";
import { MASS_UNIT_CYCLE } from "../../views/registry/units.js";
import { DRY_HOP_FORMS } from "../../views/producer/hopRows.js";
import {
  countLabel,
  cycleUnit,
  firstNonEmptyString,
  formatWithDecimals,
  optionLabel,
  resultCounter,
} from "../../utils.js";
import { KEYS as scheduleUiKeys, dryHopScheduleActions } from "./dryHopScheduleUi.js";
import {
  catalogDraftKeys,
  catalogDraftLayer,
  createCatalogDraft,
} from "./catalogDraft.js";

const MAX_VISIBLE = 25;
const DRY_HOP_FORM_VALUES = DRY_HOP_FORMS.map((form) => form.value);

const dryHopTitle = (row) => firstNonEmptyString(row?.variety, "New dry hop");

export function makeDryHopRow(artifact, item) {
  const node = artifact.nodes[N.collection];
  const schema = artifact.primitive_schemas[node.item_schema] ?? {};
  const row = rowDefaults(schema, artifact.taxonomies);
  row.hop_id = item.id;
  row.variety = item.name;
  row.product_type = item.product_form ?? "t90_pellet";
  row.application = defaultApplication();
  row.contact = defaultContact();
  return row;
}

function dryHopOptions(artifact, taxonomyId, only = null) {
  const values = artifact.taxonomies[taxonomyId] ?? [];
  return (only ? values.filter((value) => only.includes(value)) : values).map((value) => ({
    value,
    label: optionLabel(DRY_HOP_VALUE_LABELS[taxonomyId] ?? {}, value),
  }));
}

function dryHopLabel(taxonomyId, value) {
  return optionLabel(DRY_HOP_VALUE_LABELS[taxonomyId] ?? {}, value);
}

function dryHopDraftConfig(ctx) {
  const { artifact } = ctx;
  const seeds = ctx.cache.seeds ?? {};
  return {
    prefix: "dryHop",
    Cap: "DryHop",
    nodeId: N.collection,
    seedKey: "hops",
    catalog: () => [
      ...Object.values(seeds.hops ?? {}),
      ...Object.values(seeds.hopProducts ?? {}),
    ],
    searchFields: ["name", "notes", "manufacturer", "brand"],
    idField: "hop_id",
    allowDuplicates: true,
    categoryField: "purpose",
    makeRow: (item) => makeDryHopRow(artifact, item),
    maxVisible: MAX_VISIBLE,
    itemMeta: (item) => [
      item.product_form ? item.brand ?? "Product" : item.purpose || "Hop",
      item.manufacturer,
      item.origin,
    ],
    searchPlaceholder: "Search hops and products by name or maker…",
    emptyMessage: "No matching entries found.",
    resultLabel: (view) => view.dryHopResultLabel,
  };
}

function dryHopMassActions({ artifact, getView }) {
  return {
    dryHopMassValue(row) {
      const view = getView();
      const unitId = resolvePresentation({
        path: H.totalMass,
        dimension: "mass",
        unitMode: view.unitMode,
      }).unitId;
      const kg = row?.mass_kg;
      if (typeof kg !== "number" || !Number.isFinite(kg)) return "";
      return displayValue(artifact, "mass", unitId, kg);
    },

    dryHopMassDisplay(row) {
      const view = getView();
      const presentation = resolvePresentation({
        path: H.totalMass,
        dimension: "mass",
        unitMode: view.unitMode,
      });
      const kg = row?.mass_kg;
      if (typeof kg !== "number" || !Number.isFinite(kg)) return "";
      return formatWithDecimals(
        displayValue(artifact, "mass", presentation.unitId, kg),
        presentation.decimals
      );
    },

    setDryHopDraftMass(index, value) {
      const view = getView();
      const unitId = resolvePresentation({
        path: H.totalMass,
        dimension: "mass",
        unitMode: view.unitMode,
      }).unitId;
      const text = String(value ?? "").trim();
      const number = Number(text);
      const kg = text && Number.isFinite(number)
        ? toBase(artifact, "mass", unitId, number)
        : null;
      getView().patchDraftRow(index, { mass_kg: kg });
    },

    toggleDryHopMassUnit() {
      const view = getView();
      const inherited = resolvePresentation({
        path: H.totalMass,
        dimension: "mass",
        unitMode: view.unitMode,
      }).unitId;
      const next = cycleUnit(MASS_UNIT_CYCLE, view.dryHopMassUnit);
      view.setFieldUnit(HOP_MASS_KEY, next === inherited ? null : next);
    },
  };
}

function dryHopActions({ artifact, getView }) {
  const actions = {
    dryHopRows: [],
    dryHopSectionOpen: true,
    dryHopProductOptions: dryHopOptions(artifact, "hop_product_form", DRY_HOP_FORM_VALUES),

    dryHopTitle,
    ...dryHopMassActions({ artifact, getView }),

    toggleDryHopSection() {
      const view = getView();
      view.dryHopSectionOpen = !view.dryHopSectionOpen;
    },

    dryHopTypeLabel(row) {
      return dryHopLabel("hop_product_form", row?.product_type);
    },

    setDryHopDraftField(index, field, value) {
      getView().patchDraftRow(index, { [field]: value });
    },

    setDryHopDraftNumber(index, field, value) {
      const text = String(value ?? "").trim();
      const number = Number(text);
      getView().patchDraftRow(index, {
        [field]: text && Number.isFinite(number) ? number : null,
      });
    },

  };
  return actions;
}

function dryHopDescriptors(getView) {
  return {
    dryHopMassUnit: {
      configurable: true,
      get() {
        return resolvePresentation({
          path: H.totalMass,
          dimension: "mass",
          unitMode: getView().unitMode,
        }).unitId;
      },
    },
    dryHopMassSymbol: {
      configurable: true,
      get() {
        return resolvePresentation({
          path: H.totalMass,
          dimension: "mass",
          unitMode: getView().unitMode,
        }).symbol;
      },
    },
    dryHopMassCustomized: {
      configurable: true,
      get() {
        return resolvePresentation({
          path: H.totalMass,
          dimension: "mass",
          unitMode: getView().unitMode,
        }).customized;
      },
    },
    dryHopSectionMeta: {
      configurable: true,
      get() {
        return countLabel(getView().dryHopRows?.length ?? 0, "addition");
      },
    },
    dryHopDraftSummary: {
      configurable: true,
      get() {
        return countLabel(getView().draftRows?.length ?? 0, "addition");
      },
    },
    dryHopResultLabel: {
      configurable: true,
      get() {
        const view = getView();
        return resultCounter({
          shown: view.dryHopVisibleCatalog.length,
          total: view.dryHopFilteredCatalog.length,
          noun: "hop",
          truncated: view.dryHopCatalogTruncated,
          truncatedHint: "refine search or purpose filters",
        });
      },
    },
  };
}

function dryHopEditorShellActions() {
  return {
    dryHopEditorConfig() {
      const app = this;
      return {
        id: "dry-hop-editor",
        title: "Dry Hop Editor",
        badge: () => app.dryHopDraftSummary,
        badgeClass: "badge-info",
        cancel: () => app.cancelDryHopEditor(),
        save: () => app.saveDryHopEditor(),
        escape: () => app.handleDryHopEscape(),
      };
    },
  };
}

function dryHopRowIdentitySchema(app) {
  return [
    {
      id: "dry-hop-row-variety",
      type: "text",
      label: "Hop",
      modelKey: "variety",
      default: "",
      lazy: true,
    },
    {
      id: "dry-hop-row-type",
      type: "select",
      label: "Type",
      modelKey: "product_type",
      options: app.dryHopProductOptions,
      lazy: true,
    },
  ];
}

function dryHopRowNotesSchema() {
  return [
    {
      id: "dry-hop-row-notes",
      type: "text",
      label: "Notes",
      modelKey: "notes",
      default: "",
      lazy: true,
    },
  ];
}

function dryHopInspectorActions() {
  return {
    dryHopInspectorFields() {
      const app = this;
      return {
        schema: [...dryHopRowIdentitySchema(app), ...dryHopRowNotesSchema()],
        onChange: (field, value) => {
          if (field.type === "number") {
            return app.setDryHopDraftNumber(app.dryHopActiveIndex, field.modelKey, value);
          }
          return app.setDryHopDraftField(app.dryHopActiveIndex, field.modelKey, value);
        },
      };
    },
  };
}

export function createDryHopCard({ artifact, getView }) {
  const actions = {
    ...dryHopActions({ artifact, getView }),
    ...dryHopEditorShellActions(),
    ...dryHopScheduleActions({ getView }),
    ...dryHopInspectorActions(),
  };
  Object.defineProperties(actions, dryHopDescriptors(getView));
  return actions;
}

export function createDryHopLayers(ctx) {
  return [
    catalogDraftLayer(createCatalogDraft(ctx, dryHopDraftConfig(ctx), ctx.registry)),
    createDryHopCard(ctx),
  ];
}

export function refreshDryHopCard(app, ctx) {
  app.dryHopRows = ctx.engine.get(N.collection) ?? [];
}

export const KEYS = [
  ...catalogDraftKeys("dryHop", "DryHop"),
  "dryHopRows",
  "dryHopSectionOpen",
  "dryHopSectionMeta",
  "toggleDryHopSection",
  "dryHopProductOptions",
  "dryHopMassUnit",
  "dryHopMassSymbol",
  "dryHopMassCustomized",
  "dryHopMassValue",
  "dryHopMassDisplay",
  "toggleDryHopMassUnit",
  "setDryHopDraftMass",
  "dryHopTitle",
  "dryHopTypeLabel",
  "setDryHopDraftField",
  "setDryHopDraftNumber",
  "dryHopDraftSummary",
  "dryHopResultLabel",
  "dryHopEditorConfig",
  "dryHopInspectorFields",
  ...scheduleUiKeys,
];
