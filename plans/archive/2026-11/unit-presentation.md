---
title: Unit Presentation — systems, scales and concept declarations
program: deterministic-dag-calculator
target_repo: ~/Development/dag-calculator
depends_on: [unit-scaling]
blocks: []
gate: one resolver drives fields, tables, cards, panel, findings and report; card/panel/report agree per concept; rewritten guards and docs; make check/test green
status: done (archived 2026-11)
---

# Unit Presentation — systems, scales and concept declarations

<!-- claims: proposed dose.mass dose.volume -->

Status: done (archived 2026-11). Supersedes the auto-display direction in `plans/archive/2026-11/unit-scaling.md`:
the family/rung split is adopted, but magnitude auto-display is **not** a general
readout policy — it is restricted to the Purchases section of the report.

The trigger was a bract-floor readout showing `0.14 lb` while the hops card showed
`2.20 oz`. The two are the same node and the same value; the panel simply used the
mass dimension while the card used a hop-specific key. Auditing why produced this
plan: today there are three independent places a display unit can come from, and
every surface picks a different subset of them.

## 1. Decisions (locked)

1. **Persistence is canonical.** Values are stored in the artifact's base unit
   (or its canonical representation) and never stored as a display string.
2. **Presentation has two axes.** *Family* (metric / imperial, or a set of
   parallel representations) and *rung* (the scale within the family). The flat
   `[kg, lb, oz, g]` list conflated them; it is replaced.
3. **System stays per dimension.** A global metric/imperial switch cannot express
   `gal` strike water beside `mL` lactic acid. Each dimension keeps a menu row;
   a concept may declare a different family when its nature demands it.
4. **Scale is per concept, never per dimension.** Hops are fine, the bill is
   coarse; one dimension cannot hold both.
5. **A concept owns its presentation.** Concept declarations live in the
   registry (presentation), not in `data/labels.json` per path and not in the
   artifact.
6. **Pills override; declarations default.** A user pill beats a concept
   declaration, which beats the dimension's family pick, which beats the
   dimension default.
7. **`customized` means key presence.** A pill is accented iff the user has
   stored a presentation key for it. Concept declarations are never accented.
8. **No invisible pins.** A registry `displayUnit` is not a tier: it becomes a
   concept declaration (shared by every path in the concept) or it is removed.
9. **Master changes absorb equal keys.** Setting a dimension's family sweeps that
   dimension's concept keys and drops any whose unit equals the presentation it
   would inherit (compared against the *fallback*, not the master, so a concept
   with its own declaration is untouched). Pill writes never store a key equal to
   its fallback; cycling back to the inherited rung deletes it.
10. **Compounds are purchases-only.** `lb` + `oz` composition is a Purchases rule,
    not a general auto-scale. (The report-wide `mass_format` option remains for
    now; see §12.)
11. **The hop concept declares *fine*, not `g`.** Imperial shows `oz`, metric
    shows `g`. The hop-mass card key and CARD_UNIT_KEYS retire.
12. **Dry hops drop `mL`.** The dry-hop quantity becomes a canonical mass like the
    boil and whirlpool rows; the display is the hop concept.
13. **`hr` is not a presentable rung.** Brew day is minutes; fermentation is days
    or fractions. `hr` stays in the artifact's conversion table for imports.
14. **`pts` is a non-menu representation of percentage.** A second representation
    with the ×100 scale and the `pts` symbol, registry-only, declared per concept.
    It is not a new dimension and does not change the artifact.
15. **Prefs are nuked.** Greenfield store, no migration.
16. **Plots and conformance follow the dimension family, never concept
    declarations.** A pilled target gravity stays on its row.
17. **Import review stays source-faithful** and outside the resolver.
18. **Collections: the control lives where the concept lives; the table
    displays.** No per-column pills.

## 2. The model

```
persist canonical (base unit / canonical representation)
  family  = user concept override → concept declaration → dimension pick → dimension default
  rung    = user pill            → concept declaration → ladder default
  unit    = ladder(family)[rung]
  render  = fromBase(artifact, dimension, unit) + rung symbol/decimals
```

- A **family** is a named ladder over one dimension. Mass: metric `[kg, g]`,
  imperial `[lb, oz]`. Volume: metric `[L, ml]`, imperial `[gal, qt]`.
  Temperature: metric `[degC]`, imperial `[degF]`. Derived dimensions have one
  rung per family. Representation dimensions (`gravity`, colours, `percentage`)
  have parallel representations instead of metric/imperial. `time` is
  context-fixed: `min` for brew day, `day` for fermentation.
- A **rung** is a position, not a unit id. A concept says *fine* or *coarse*;
  the family maps it to a unit. That is why a pin can no longer be a cross-system
  hazard (`g` under an imperial master).
- A **concept** is the unit's owner. It is a named set of paths that share one
  presentation: hop masses, the bill, trace malts, doses, brew-day durations,
  fermentation durations, percentage points.
- Canonical values never move. This is presentation-only, except the dry-hop
  schema and the artifact's conversion-table membership (see §7).

### Dimension taxonomy

| Kind | Dimensions | Axes |
|---|---|---|
| System, multi-rung | `mass`, `volume` | family + rung |
| System, single-rung | `temperature`, `temperature_delta`, `temperature_delta_per_time`, `volume_per_time`, `specific_heat`, `mash_thickness`, `extract_yield`, `total_extract` | family only |
| Representation | `gravity`, `grain_color`, `beer_color`, `percentage` | representation only |
| Context-fixed | `time` | rung only (`min` / `day`) |
| Fixed | `ph`, `concentration`, `abv`, `ibu` | none |
| Unitless | `reference`, `dimensionless` | none; decimals only |

`gravity` is nonlinear SG↔Plato; the resolver must call the engine's transforms,
not a factor. `temperature` is affine. `specific_heat`'s factor of 1 is correct
(BTU/(lb·°F) = kcal/(kg·°C)) and should be guarded as intentional.

## 3. Concept declarations

| Concept | Paths | Family | Rung |
|---|---|---|---|
| hop | `solver.hops.*`, `batch.bract_floor_kg`, `batch.bract_shortfall_kg`, hop card composition | inherited | fine |
| bill | `grist.total_mass`, `grist.major_malts.mass_kg`, `grist.sugars_mass`, `batch.sugar_extract_total` | inherited | coarse |
| trace | `grist.trace_malts.mass_kg`, `grist.trace_malts_mass` | inherited | fine |
| dose | water salt and acid additions | metric | fine |
| brew-day | mash rests, boil, whirlpool, brew-day checklist durations | — | min |
| fermentation | dry-hop schedule, fermentation durations | — | day |
| points | `batch.attenuation_above_cap`, `batch.attenuation_derate_points` | — | pts |

Collections follow their concept: `grist.major_malts` and `batch.sugars` → bill;
`grist.trace_malts` → trace; `batch.boil_hops`, `batch.whirlpool_hops`,
`batch.dry_hops` → hop; `water.pinned_ions` → fixed `ppm`; `mash.rests` →
brew-day.

## 4. Surfaces

| Surface | Rule |
|---|---|
| Scalar fields | The shared resolver. Pills write the concept key, accent on deviation |
| Collection tables | Display the concept's unit; no per-column pill |
| Cards | The control for a concept sits on the card that owns it: hop pill on the hops card, dose controls on the water card, bill and trace controls in the grist fieldset |
| Panel | Same resolver as fields; rows inherit their concept's presentation |
| Findings/relations | Same resolver as the panel; operands use the operand's concept |
| Plots, conformance | Dimension family only; concept declarations are ignored |
| Report catalog | Same resolver; the frozen bundle keeps its formatted strings |
| Purchases | Compound `lb`+`oz`, the only composition |
| Import review/ledger | Source-faithful units; never the resolver |
| Backend | Base-unit numbers only; no change |

## 5. What retires

- Every `displayUnit` pin in `data/labels.json`: replaced by a concept
  declaration or removed. The bract floor and shortfall pins become the hop
  concept's *fine* declaration.
- The hop-mass card key and `CARD_UNIT_KEYS` in `store/unitPrefs.js`.
- The forced-unit tier (panel rows passing `unit: "g"`); the dose concept
  replaces it.
- `hr` as a presentable rung.
- `ml` in the dry-hop unit taxonomy.
- Raw-unit ids in `unitMode`, and the artifact-schema-version stamp on the prefs
  store (greenfield).

## 6. Audit — why this is systemic

The hop split is reproduced inside the report: row totals are pinned `g` while
the row masses follow the master, so a report can print pounds and grams in the
same section. The grist is worse: the bill total (coarse) sums major malts,
trace malts (pinned `oz`) and sugar (master), so the total and its parts cannot
be reconciled by eye. The panel and findings share the drifted formatter
(`views/producer/finding.js`), which never reads the registry at all — hence
`0.14 lb`, `%` where `pts` was intended, and `SRM` rendering EBC.

Three sources of unit truth exist today: artifact factors, the UI menu
(order/symbols/decimals/defaults), and per-path pins. Families and rungs add a
fourth unless one declarative table owns them. The plan therefore puts families,
rungs, menus, defaults and concept declarations in the registry, and leaves only
conversion factors in the artifact.

### Binding guard

`tests/guards/unit-menu-coverage.test.js` currently requires every dimension with
alternates to be in the menu, the first menu unit to be the base, and every menu
id to be a real dimension. That triple is incompatible with families, non-base
ladders, non-dimension concepts and dropped rungs. It is replaced by:

- every artifact unit is either a presentable rung or declared conversion-only
  (`hr`);
- every rung exists in the artifact and belongs to exactly one family;
- every family has a declared default;
- every concept's paths resolve and share one dimension;
- no path has a `displayUnit` pin.

## 7. Implementation staging

1. **Registry.** Rewrite `views/registry/units.js` into families, ladders, menus,
   representations and defaults; add `views/registry/concepts.js`; remove pins
   from `data/labels.json`; drop `ml` from the dry-hop taxonomy; keep `hr`
   conversion-only; add the `pts` representation.
2. **Resolver.** One module owning the two-axis precedence, symbol/decimals, the
   accent, the write rule and the master sweep. Reuse it from the scalar
   producer, collection columns, the panel/findings formatter and the report
   catalog. Delete the duplicate in `views/producer/finding.js`.
3. **Prefs.** New store shape (`family` per dimension, a concept key per override),
   greenfield, its own storage version; delete the old key.
4. **Surfaces.** Cards (hop, water, grist), tables read-only, panel and findings,
   plots/conformance pinned to the dimension, report catalog, purchases compound.
5. **Data.** Dry-hop quantity becomes canonical mass; labels for `SRM` and the
   bill total; regenerate the report fixture if formatted strings move.
6. **Guards and docs** (§8, §9).

## 8. Tests to rewrite or add

- `tests/guards/unit-menu-coverage.test.js` — the replacement guard above.
- `tests/guards/display-only-units.test.js` — A8c/A8d assert raw-unit pins; rewrite
  for family+rung and concept declarations.
- `tests/frontend/panel-units.test.js` — the forced-unit test becomes a concept
  test; add panel == field == report for every concept.
- `tests/frontend/unitPrefs.test.js` — greenfield store.
- `tests/frontend/libraryUi.test.js`, `tests/frontend/attenuation-display.test.js`,
  `tests/frontend/style-card.test.js` — master/representation expectations.
- New: a declaration never accents; a master sweep drops only fallback-equal
  keys; a pill write never stores a fallback-equal key; import review is
  unaffected by prefs; purchases compose and nothing else does.

## 9. Docs to update in the same change

- `docs/adsco/ui.md` (the fieldset/plot unit rule).
- `plans/archive/2026-11/unit-scaling.md` (superseded; auto restricted to purchases).
- `docs/report-bundle.md`, `docs/report-renderer.md` (prefs and frozen strings).
- `docs/hops/dry-hop-schedule.md` and `docs/hops/README.md` (canonical dry-hop
  mass, dropped `ml`).
- `README.md` / `AGENTS.md` (device-local prefs, if the store key changes).
- `data/labels.json` and the generated registry; `make generate`.

## 10. Known deviations and deferred work

- The report-wide `mass_format` option (`"display"` / `"lb_oz"`) stays for now,
  even though compounds are meant to be purchases-only. Revisit after the
  resolver lands.
- General auto-scaling of readouts is deferred. Compounding is the only
  magnitude rule, and only in purchases.
- Liquid dry-hop products are deferred. If they arrive, they need a volume
  dimension and a density, not an extra `hop_unit` value.
- Sugar is assigned to the coarse bill concept. A small sugar addition therefore
  reads coarsely; the alternative is a second sugar concept, deferred.
- `time`'s `hr` is conversion-only; "hours as exact multiples" is not
  implemented, because that would be a compound.

## 11. Resolved implementation choices

1. The concept registry is one module, `views/registry/concepts.js`: a concept id,
   its dimension, an optional family and rung (or a representation), its override
   key, and an explicit path list. A concept spans one dimension, so the dose
   concept is two — `dose.mass` and `dose.volume`.
2. The hop card's pill controls the rung only. The family stays with the dimension
   menu; a concept that needs a different family (the dose) declares it.
3. Tables render the concept's unit in the existing column header and add no
   suffix. A collection with no visible control is display-only.

## 12. Execution checklist

- [x] Resolve §11 and record the choices.
- [x] Replace `tests/guards/unit-menu-coverage.test.js` with the new guard.
- [x] Registry families, ladders, representations (`pts`) and defaults.
- [x] Concept declarations: hop, bill, trace, dose mass, dose volume, points.
- [x] Drop `ml` from the dry-hop taxonomy; make `hr` conversion-only.
- [x] One resolver with tests for precedence and the concept declarations.
- [x] Accent lifecycle: key presence, the no-echo write rule and the master
      sweep.
- [x] Greenfield prefs store (v2 key, concept keys, no migration).
- [x] Route scalar fields, the panel, findings and the report catalog through the
      resolver.
- [x] Route collection columns through the resolver.
- [x] Read-only tables display the concept's unit.
- [x] The hops card reads the concept (card, panel and report agree).
- [x] Registry menu: choose families, not units; concept controls in the Units
      popover.
- [x] Plots and conformance: default comes from the registry, not a literal.
- [x] Remove the legacy pins and update the affected docs.
- [x] Dry-hop canonical mass (artifact + batch migration + card and import).
- [x] `make verify`.
- [x] Archive this plan (2026-11).
