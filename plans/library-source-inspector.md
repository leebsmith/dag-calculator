---
title: Library Source Inspector — read-only record contents
program: deterministic-dag-calculator
target_repo: ~/Development/dag-calculator
depends_on: []
blocks: []
gate: a sealed source record can be read in full from the Library; no write path reaches a sealed record; make check/test/verify green
status: implemented
---

# Library Source Inspector — read-only record contents

## 1. Goal

The Library can create, fork, clone and delete records, but it cannot **read** one.
A sealed equipment record shows only its name and id; its volumes, losses,
efficiency and limits are invisible. The editor is a create/fork form, not a
viewer, and the New Batch dialog shows only select labels.

Add a read-only inspector for the four **Sources** kinds — `style`, `equipment`,
`fermenter`, `water_report` — inside the Library sheet. The live library record
is shown; a batch snapshot is a separate surface and is out of scope.

## 2. Contract

- **Read-only.** The inspector never writes. Corrections still create a new
  record; “fork to change” remains the rule. No `libraryDraft`, no input drafts,
  no save action.
- **Sources only.** The Ingredients section and the `cooling_curve` record kind
  are untouched in this pass.
- **Library only.** No New Batch dialog affordance and no batch-snapshot
  inspector.
- **One record model.** Labels, units, decimals, options and reference labels
  come from the same `libraryFields` model the editor uses; the inspector adds a
  display-only path over an arbitrary record.
- **Current units.** Numbers use the active `masterUnit`/concept presentation,
  so changing a family updates the inspector like every other readout.

## 3. Current gap (audit)

| Surface | Today |
|---|---|
| `partials/library.html` cards | title and id; actions `Fork` / `Clone` / `Delete` |
| `adapters/libraryUi.js` | no selection/inspection state; `libraryRecords` and `librarySeedItems` are list getters |
| `adapters/libraryEditorConfig.js` | editor schema only when `libraryDraft` exists |
| `adapters/libraryFieldEditor.js` | `libraryFieldDisplay` reads `libraryDraft`, not an arbitrary record |
| `store/setupFields.js` | identity pickers are plain selects; option labels only |
| `docs/record-library.md` | describes create/read/delete and the editor; no read surface beyond the list |

`adapters/libraryFields.js` already builds reader-facing fields for the active
kind: dimensioned numbers (through `masterUnit`), taxonomies, references,
booleans, dates and list rows. The four Sources schemas are all scalar; no list
renderer is required for this scope.

## 4. UX

- **Trigger.** Add `Inspect` to each card in “Your records” and to each seed row;
  the title is also a button. The action is available for both user records and
  bundled seeds.
- **Panel.** A read-only region inside the Library sheet, above the records list.
  Not a nested modal.
- **Header.** Record title, kind label, id, and `forked from …` when present; a
  `seed` badge for bundled records.
- **Body.** Grouped definition list (see §5). Numbers show the active unit symbol
  and precision; taxonomies and references show their labels; booleans read
  Unknown / Yes / No; dates stay ISO. Long style prose renders as blocks.
- **Actions.** `Fork` / `Clone` where the kind allows, `Delete` for user records.
  Starting a draft closes the inspector.
- **Keyboard.** Opening moves focus to the inspector heading; Escape closes the
  inspector first and the Library second; closing returns focus to the list.
- **Reset.** Changing Sources kind, switching section, or closing the Library
  clears the inspection.

### Grouping (chosen)

A flat 20-row equipment list is unreadable. Group the identity schemas; a field
missing from a group falls back to “Other” so nothing can vanish silently.

| Kind | Groups (field order within each) |
|---|---|
| `equipment` | **Vessel** — `max_kettle_volume_l`, `max_mash_tun_volume_l`, `max_hlt_volume_l`, `mash_dead_space_l`, `mash_transfer_loss_l`, `kettle_dead_space_l`, `kettle_transfer_loss_l`, `trub_loss_l`, `hlt_dead_space_l`, `hlt_transfer_loss_l`, `hlt_coil_floor_l`. **Process** — `nominal_boil_off_rate_l_per_hr`, `grain_absorption_factor_l_per_kg`, `mash_heating_rate_c_per_min`, `min_lgr_l_per_kg`, `nominal_conversion_efficiency`, `shrinkage_pct`, `mash_tun_specific_heat`, `mash_tun_mass_kg` |
| `fermenter` | **Capacity** — `max_volume_l`, `nominal_volume_l` |
| `water_report` | **Sample** — `date_received`, `date_reported`, `laboratory`, `sample_id`, `source_name`, `location`, `ph`, `tds_ppm`, `electrical_conductivity_mmho_cm`. **Ions** — `calcium_ca`, `magnesium_mg`, `sodium_na`, `potassium_k`, `chloride_cl`, `sulfate_so4`, `bicarbonate_hco3`, `total_alkalinity_caco3`, `total_hardness_caco3`, `nitrate_no3_n`, `total_phosphorus_p`, `total_iron_fe`. **Notes** — `notes` |
| `style` | **Identity** — `category_id`, `category_name`, `type`. **Vitals** — `og_min`, `og_max`, `fg_min`, `fg_max`, `ibu_min`, `ibu_max`, `srm_min`, `srm_max`, `abv_min`, `abv_max`. **Prose** — `overall_impression`, `aroma`, `appearance`, `flavor`, `mouthfeel`, `comments`, `history`, `characteristic_ingredients`, `style_comparison`, `entry_instructions`, `commercial_examples`, `tags` |

Fallback for a new field: append it to “Other” in schema order. A guard asserts
every field in the four schemas appears exactly once across the groups.

## 5. Design

### State and actions (`adapters/libraryUi.js`)

- `libraryInspect` — `{ kind, item, seeded }` or `null`.
- `libraryInspectFields` — the grouped, formatted, read-only entries.
- `inspectLibraryItem(item, { seeded })`, `closeLibraryInspector()`,
  `handleLibraryEscape()`.
- Clear the inspection in `selectLibrarySection`, `selectSourceKind`,
  `closeLibrary`, and when a fork/clone starts.
- Add the new keys to the installer's `KEYS`; regenerate the ownership index.

### Display path (`adapters/libraryFieldEditor.js`)

- Add `libraryRecordDisplay(record, field)`:
  - numbers: `displayValue` with the field model's unit and decimals, no input
    draft lookup;
  - selects: `optionLabels[value] ?? value`;
  - booleans: Unknown / Yes / No;
  - dates and text: as stored;
  - long text: the inspector decides block vs inline from the field name.
- Keep `libraryFieldDisplay` for the editor; the two share the number formatter
  where possible.

### Group registry (`views/registry/libraryInspect.js`, new)

- `INSPECT_GROUPS` map: kind → ordered groups of field ids with titles.
- `inspectGroupsFor(kind, schema)` returns the groups plus an `Other` bucket for
  unlisted schema fields.
- Presentation only; no artifact or engine access.

### Markup (`partials/library.html`)

- `Inspect` buttons on user and seed cards; title buttons.
- Inspector region: header, metadata, actions, grouped `<dl>` or definition
  blocks. Long prose in `<p>` blocks.
- The sheet's `@keydown.escape.window` calls `handleLibraryEscape()` instead of
  `closeLibrary()`.
- The editor block is hidden while inspecting; starting a draft closes it.

## 6. Files

| File | Change |
|---|---|
| `frontend/src/adapters/libraryUi.js` | inspection state, actions, descriptors, escape order |
| `frontend/src/adapters/libraryFieldEditor.js` | record-bound display formatter |
| `frontend/src/views/registry/libraryInspect.js` | group titles and field order |
| `frontend/src/partials/library.html` | Inspect controls, inspector region, escape |
| `docs/record-library.md` | “Inspecting a record” subsection |
| `tests/frontend/libraryUi.test.js`, `tests/frontend/library.test.js` | open/close, source-only, seed/user, read-only, units |
| `tests/guards/` | group coverage, ownership, labels, aria/docs |

## 7. Tests and guards

- Inspector opens from a user record and a seed; shows every field once; closes
  on Escape before the Library.
- No write action is reachable: mutating the record after opening it is
  impossible through the inspector (no draft, no inputs).
- Unit changes re-render numeric fields (e.g. equipment volumes in `gal` after
  the family switches).
- Source-only: the Ingredients section has no Inspect action.
- `tests/guards/library-labels.test.js` stays green; the group guard covers the
  four schemas.
- Ownership and installer-surface guards after adding keys.
- Aria/dialog guards: heading focus, no nested dialog, Escape order.
- `docs-claims` after the doc edit.

## 8. Non-goals

- No editing or in-place correction; no save.
- No ingredient or `cooling_curve` inspector.
- No New Batch dialog link.
- No batch-snapshot inspector; a forked library record and a sealed batch
  snapshot can differ and stay separate surfaces.
- No API change; the records are already in the view's library cache.

## 9. Risks

- **Sealed-record safety.** Reusing the editor would put a write path beside a
  sealed record. Keep the inspector display-only.
- **Focus and Escape.** The Library is already a dialog; the inspector must be a
  region with a two-level Escape and a return-focus target.
- **Kind switches.** Clear the inspection when the active kind or section
  changes; a stale record from another schema would mislabel fields.
- **Long prose.** Style fields are paragraphs; a one-line definition row is
  wrong for them.

## 10. Staging

1. Group registry + coverage guard.
2. Record-bound display formatter and tests.
3. Library state/actions and reset/Escape.
4. Markup: triggers, inspector, metadata and actions.
5. Docs, ownership regeneration, `make check`, `make test`, `make verify`.

## 11. Execution checklist

- [x] Add `views/registry/libraryInspect.js` with the four group maps and the
      `Other` fallback.
- [x] Add the group-coverage guard for the four identity schemas.
- [x] Add `libraryRecordDisplay` and its unit/label tests.
- [x] Add inspection state, actions, reset and Escape order in `libraryUi`.
- [x] Render the inspector and Inspect triggers in `library.html`.
- [x] Update `docs/record-library.md`.
- [x] Regenerate the ownership index; run `make check`, `make test`,
      `make verify`.
