import { CATALOGS, IDENTITY_KINDS } from "../store/userCatalog.js";
import { inspectGroupsFor } from "../views/registry/libraryInspect.js";
import { joinNonEmpty } from "../utils.js";

function focusById(id) {
  if (typeof document === "undefined") return;
  document.getElementById(id)?.focus?.();
}

function inspectGetters({ getView, titleOf, identityOf }) {
  return {
    get libraryInspectTitle() {
      const inspect = getView().libraryInspect;
      return inspect ? titleOf(CATALOGS[inspect.kind], inspect.item) : "";
    },

    get libraryInspectId() {
      const inspect = getView().libraryInspect;
      return inspect ? identityOf(CATALOGS[inspect.kind], inspect.item) : "";
    },

    get libraryInspectMeta() {
      const inspect = getView().libraryInspect;
      if (!inspect) return "";
      const meta = CATALOGS[inspect.kind];
      return joinNonEmpty([meta?.label, identityOf(meta, inspect.item)]);
    },

    get libraryInspectLineage() {
      const name = getView().libraryInspect?.item?.forked_from_name;
      return name ? `forked from ${name}` : "";
    },

    get libraryInspectCanFork() {
      return getView().libraryInspect?.kind === "style";
    },

    get libraryInspectCanClone() {
      const kind = getView().libraryInspect?.kind;
      return Boolean(kind) && kind !== "style";
    },

    get libraryInspectSeeded() {
      return Boolean(getView().libraryInspect?.seeded);
    },

    get libraryInspectCanDelete() {
      const inspect = getView().libraryInspect;
      return Boolean(inspect) && !inspect.seeded;
    },

    get libraryInspectFields() {
      const view = getView();
      const inspect = view.libraryInspect;
      if (!inspect || inspect.kind !== view.activeKind) return [];
      const specs = new Map(view.libraryFields.map((spec) => [spec.field, spec]));
      return inspectGroupsFor(inspect.kind, view.activeSchema)
        .map((group) => ({
          id: group.id,
          title: group.title,
          prose: group.prose,
          entries: group.fields
            .map((field) => specs.get(field))
            .filter(Boolean)
            .map((spec) => ({
              field: spec.field,
              label: spec.label,
              value: view.libraryRecordDisplay(inspect.item, spec.field),
            })),
        }))
        .filter((group) => group.entries.length);
    },
  };
}

function inspectActions({ getView }) {
  return {
    inspectLibraryItem(item, { seeded = false } = {}) {
      const view = getView();
      if (!item || !IDENTITY_KINDS.includes(view.activeKind)) return;
      view.libraryInspect = { kind: view.activeKind, item, seeded: Boolean(seeded) };
    },

    closeLibraryInspector() {
      const view = getView();
      if (!view.libraryInspect) return;
      view.libraryInspect = null;
      focusById("library-source-records");
    },

    handleLibraryEscape() {
      const view = getView();
      if (view.libraryInspect) {
        view.closeLibraryInspector();
        return;
      }
      view.closeLibrary();
    },
  };
}

export function createLibraryInspect({ getView, titleOf, identityOf }) {
  return Object.defineProperties(
    inspectActions({ getView }),
    Object.getOwnPropertyDescriptors(inspectGetters({ getView, titleOf, identityOf }))
  );
}

export const KEYS = [
  "libraryInspectTitle",
  "libraryInspectId",
  "libraryInspectMeta",
  "libraryInspectLineage",
  "libraryInspectCanFork",
  "libraryInspectCanClone",
  "libraryInspectSeeded",
  "libraryInspectCanDelete",
  "libraryInspectFields",
  "inspectLibraryItem",
  "closeLibraryInspector",
  "handleLibraryEscape",
];
