# Visual review — unit presentation model

Status: working review record. Remove or archive once the walkthrough closes.
This is a review aid, not a contract: the decisions live in
`plans/archive/2026-11/unit-presentation.md`, the resolver in
`frontend/src/views/registry/concepts.js`, and the menus/families in
`frontend/src/views/registry/units.js`.

The trigger for the model was a bract-floor readout showing `0.14 lb` while the
hops card showed `2.20 oz`. The change gives every value one presentation owner:
a **family** (metric / imperial, or a representation set), a **rung** (fine /
coarse), and a **concept** that names the rung for a set of paths. The review
below checks that the surfaces agree.

Create the batch from scratch. The artifact bump to schema 13 invalidates stored
unit preferences once, so the first boot after the change is genuinely default.

## Review order

1. **Empty batch, metric defaults.** Confirm every readout lands in the expected
   default before touching a control.
2. **One dimension at a time.** Flip mass to imperial, then volume, then
   gravity to SG, then beer colour to SRM, then percentage to fraction. Watch
   what follows the family and what keeps its concept rung.
3. **Concept overrides.** Set hop to `oz`, bill to `lb`, trace to `oz`; confirm
   Dose mass reads `g` and Dose volume reads `mL`; confirm Percentage points
   renders `pts` even though its select reads `pct`. Then change a master and
   confirm the promotion and absorption rules.
4. **Field pills.** Cycle a few. The accent must appear only on a user override,
   and cycling back to the inherited unit must clear it.
5. **Hops with dry hops.** Check the mass editor, the card composition, the
   purchase table, the report dry-hop table and the checklist line.
6. **Style card.** The plot and the conformance rows follow the dimension
   family; a per-field or per-concept override stays on its own rows.
7. **Import.** A BeerXML with a dry hop, and an imperial source, to confirm the
   review stays source-faithful.

## Expected fresh-batch defaults

| Surface | Default |
|---|---|
| Hop masses, bract floor and shortfall, dry-hop mass | `g` |
| Bill total, sugar, tun mass | `kg` |
| Trace malts | `g` |
| Dose mass / Dose volume (water salts / acid) | `g` / `mL` |
| Volume | `L` |
| Temperature | `°C` |
| OG / FG (`batch.target_og`, `batch.target_fg`, `solver.batch.sg_post_boil`, `batch.realized_fg`) | `°P` (Plato), not SG |
| Beer colour (`grist.finished_beer_srm`) | `EBC`, under the label “Beer color” |
| Percentage | `%` |
| Percentage points (`batch.attenuation_above_cap`, `batch.attenuation_derate_points`) | `pts` |
| Time | `min` (no `hr`) |
| Mash thickness and minimum LGR (`equipment.min_lgr_l_per_kg`) | `L/kg` |

## Deliberate changes that can look like bugs

- **Minimum LGR follows the master.** `equipment.min_lgr_l_per_kg` is no longer
  pinned to `qt/lb`; it follows the mash-thickness family (`L/kg` metric,
  `qt/lb` imperial).
- **The strip no longer says “SRM”.** It says “Beer color” and shows the
  family’s unit, `EBC` by default.
- **Points show `pts`.** The attenuation derate and above-cap rows are
  percentage points, not percentages. `pts` is a representation rather than a
  menu unit, so the concept select reads `pct`/`%` while the rows render `pts`.
- **Dry-hop mass is canonical.** The row stores `batch.dry_hops.mass_kg`; the
  inspector has no quantity/unit fields and the card table edits the mass in the
  hop concept’s unit. Legacy `(quantity, unit)` rows migrate on load.
- **The hops card pill is a concept override.** It does not move the mass master;
  its cycle order is still the card’s own (`oz → g → lb → kg`), so it can cross
  families.
- **Receipts mix scales by design.** A `kg`/`lb` bill total can sit beside `g`/`oz`
  trace malts and sugar; compounds are reserved for purchasing.

## Rough edges to inspect

- The Units popover now has a fourth **Concepts** column. Check its layout at
  narrow widths and that each select’s displayed value matches the card and the
  panel.
- **Percentage points select reads `%`, rows read `pts`.** `pts` is not offered
  as a menu option because it is a representation. Confirm the default rows;
  changing the concept to `%` or `×1` overrides that representation. The derate
  field pill now shows the override (`×1`) instead of a second `pts`.
- Family labels on derived dimensions read “Metric / Imperial” rather than a
  unit. Confirm that is legible beside “Boil-off rate” or “Specific Heat”.
- `hr` is gone from the time menu. Check any duration that used to read in hours.
- A master change that lands on an existing concept override should absorb it
  (the select/card becomes unaccented). A master change that does not land on it
  should leave it accented.
- Legacy saved batches: the dry-hop migration runs on load. Confirm a save and
  reload leaves no `quantity` or `unit` on a dry-hop row.
- The report-wide “Pounds & ounces” mass format still exists (deferred). Check it
  against the dry-hop Mass column.

## Findings log

Record one row per observation so the walkthrough can be triaged without
re-reading the screen.

| Date | Surface | Expected | Actual | Verdict |
|---|---|---|---|---|
| | | | | |

Verdict vocabulary: **fits**, **deliberate** (the table above explains it),
**defect**, **gap** (not modelled yet).

## How the controls divide

- **Dimension menu** — a system dimension offers its families; gravity and the
  colour dimensions offer their representations; time offers its rung.
- **Concept column** — one row per concept, offering its dimension’s units. The
  selected value is the effective unit, and changing it writes the concept’s
  override key.
- **Card badges** — a concept control sits on each section that displays it: hop
  mass on Boil, Whirlpool and Dry Hops; bill mass on Major Grist and Sugars;
  trace mass on Trace malts. Each badge cycles every mass unit and accents on a
  user override.
- **Field pill** — per-field override on an editable scalar. It accents only when
  a user key exists; a concept declaration or a retired pin never does.
- **Readouts** — no pill of their own. They follow their concept, or the
  dimension master when the path has no concept.
