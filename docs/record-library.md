# Record library — non-DAG records

The library holds two kinds of records:

1. **Artifact-backed records** — styles, equipment, fermenters, water reports, malts,
   hops, sugars and the other catalogs declared in `data/catalogs.json`. Their
   fields are primitive schemas in `data/artifact.json`.
2. **Non-DAG records** — authored measurement documents whose schema is not part
   of the artifact grammar. Their schemas live in `data/record_schemas.json` and
   their catalog metadata in `data/record_catalogs.json`.

Both kinds use the same server collection, the same immutable create/read/delete
rules, and the same copy-forward behaviour when a batch selects a record.

## Why a separate schema layer

A measurement document is not a DAG value:

- it has a variable-length point list,
- no derived node consumes its rows,
- only a host-side reduction produces a scalar the batch can use.

Putting it in `artifact.primitive_schemas` would force a grammar change for every
new measurement kind. The record layer keeps the artifact unchanged.

## Cooling curve

The first record kind is `cooling_curve`:

- `name` — required title
- `description` — optional
- `measured_at` — required ISO date; collection time is not brew time
- `equipment_id` — optional reference to the equipment record; the curve belongs
  to a vessel
- `ambient_temp_c` — required measurement context and fit input
- `start_temp_c` — required fit input
- `points` — at least two rows of `time_min` and `temp_c`; times must be strictly
  increasing and unique. `time_min` may be zero (the start of the measurement);
  negative times are rejected.
- `notes` — optional

The record's name is the display label used by the picker, card and report; the
stored reference remains the record id.

The curve's ambient is **not** copied into a batch. Ambient is an environment
condition; a curve measured at one ambient can still inform a brew at another.
The batch keeps `batch.whirlpool_ambient_temp_c` independently, and the hops-card
picker shows the curve's fitted ambient beside it. Selecting a curve fits `k`
and copies only `1/k` into `batch.whirlpool_cooling_time_constant_min`, with
`batch.cooling_curve_id` recording the source.

## Validation

`data/record_schemas.json` is the single source for both validators:

- `frontend/src/store/userCatalog.js` validates in the browser.
- `backend/app/artifact.py` validates on the server.

They share these rules:

- declared fields only; required fields must be present
- dimensions are finite and inside their domains
- taxonomies are artifact taxonomies
- strings, booleans, and ISO dates
- flat lists only; nested lists are rejected
- `min_items`, `ordered_by`, and `unique_by`

Artifact dimensions, domains and taxonomies are reused; the record layer does
not introduce a second dimension system. A cross-field rule that a domain cannot
express lives in both validators: a `fermenter` record requires both volumes, and
`nominal_volume_l` may not exceed `max_volume_l`.

## Library editor

The library tab shows the record kinds from both registries. A record form is
built from its schema: scalar dimensions become unit-aware number inputs,
taxonomies and references become selectors, `format: "date"` becomes a date
input, `type: "boolean"` becomes a tri-state selector (Unknown / Yes / No), and
`type: "list"` becomes a point-row editor with add/remove. The row list is
sorted by its declared `ordered_by` before validation.

Schema keys are transport names, not labels. The form, the point rows, and the
validation messages resolve through `frontend/src/views/registry/fieldLabels.js`:
known fields get a curated name and new ones are humanized, so a raw underscore
key never reaches the reader. A form-level (`*`) error prints without a field
prefix. `tests/guards/library-labels.test.js` enforces the rule across every
catalog kind.

A bundled seed can be cloned into an editable draft; nothing is saved until
**Save and seal**. Styles are forked instead, because their lineage is part of
the declaration. Pickers only select; cloning happens here.

## Inspecting a record

The Sources section has a read-only inspector for its four record kinds:
`style`, `equipment`, `fermenter` and `water_report`. **Inspect** on a record
card, or on its title, opens the record inside the Library sheet. A bundled seed
shows a `seed` badge and cannot be deleted; a user record keeps its `Delete`
action. Fork and clone stay available where the kind allows them, and starting a
draft closes the inspector.

The inspector is a display surface, not an editor. It has no draft, no inputs and
no save action; a correction still creates a new record. Numbers resolve through
the same `libraryFields` model as the editor, so they use the active unit family
and the field's decimals. Taxonomies and references show their option labels,
booleans read Unknown / Yes / No, and dates stay ISO. Style prose renders as
text blocks rather than one-line rows.

Fields are grouped by `frontend/src/views/registry/libraryInspect.js`. Anything
missing from a declared group falls into **Other** in schema order, so a new
schema field cannot vanish silently. The Ingredients section and the
`cooling_curve` record kind have no inspector in this pass, and a sealed batch
snapshot remains a separate surface.

Escape closes the inspector first and the Library second. Opening the inspector
focuses its heading; closing it returns focus to the records list. Changing the
Sources kind, switching section, or closing the Library clears the inspection.

## Deployment

The deployed backend reads its data from `backend/app/_vendor`. `make
deploy-backend` copies `artifact.json`, `catalogs.json`, `record_schemas.json` and
`record_catalogs.json`; missing record files make the deployed validator reject
the record kind.

## What this layer does not do

- It does not make records DAG values or selections.
- It does not store a derived result in a record; a fit is host-side.
- It does not edit records; corrections create a new record.
- It does not attach records to a batch beyond the scalar roots a future host
  integration copies.
