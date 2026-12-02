# ADSCO UI model

Status: **locked** (reconciled). Supersedes the vendored UI passages where they
differ; decisions are recorded in `plans/archive/2026-11/adsco-contract.md` (§ Locked decisions
7-11).

## State model — one source of truth

- **Route**: `water.route`, derived from `water.pinned_ions`; never persisted.
  The persisted state is the objective set and its values.
- **Objective values**: six editable roots `water.target.<ion>`.
- **Calcium band**: `water.target_profile.calcium_floor_ppm` and
  `water.target_profile.calcium_ceiling_ppm` (or their roots), both editable; a
  minimum and a maximum applied by the dosing routes, not objectives.
- **Objectives**: `water.pinned_ions` collection.
- **Profile**: a quick-fill affordance, **not** persisted selection. Applying a
  profile sets the objective set, values and calcium band, then becomes inert; the
  selector reads Custom objectives once the set is edited.

## Recompute

No "Solve" button. The live DAG recomputes on every edit, debounced through
`boundaryRunner`. Invalid/incomplete states surface as live warnings and a
pending/error boundary status, never a blocked submit.

### Readouts are refresh-time snapshots

Alpine only tracks dependencies it can see, and the engine is not reactive. A
getter that reads the engine registers nothing, so a template bound to it
freezes at its first render. Every readout derived from the engine — a fieldset
or a panel determination — is therefore a **mirror**: the surface's `refresh*`
function assigns a plain property,
and the getter returns that property. Never bind a partial to a live engine
read. `tests/guards/engine-read-mirrors.test.js` enforces this; the allowlisted
getters read the engine behind a value every refresh reassigns — the sugar
readouts behind `fieldsBySlice`/`draftRows`, the cooling-curve picker's value
behind `libraryRevision`.

## Fieldset layout

The Water fieldset is the decision surface: the source report picker, the
objective preset picker, the calcium band (minimum and maximum), the mash pH
objective, the objective-vs-actual grid, the pinned ions and the salt/acid
practice. The band and the mash-pH objective carry a `seed` badge while their
value is inherited and a `↺` reset once it has been authored.

The prescription (dosing volume, residual HLT, nonzero mash/sparge additions and
the destination basis) and the solve's warning lines are **panel determinations**:
the Water group holds the pH, status, the liquor left in the HLT, the deliverable
surplus, the salted-sparge volume, every nonzero treatment dose for both
destinations (gypsum, calcium chloride, Epsom salt, table salt, acid and the
alkaline agents), and the warning messages; the full telemetry log, the ratio
basis and the not-modelled caveat live in the report. A nonzero sparge acid dose
still carries the note `Sparge acid prescribed to keep sparge pH ≤ 5.80` in the
report.

The source report picker carries identity only; source ions render solely in the
grid's Source column. Predicted pH/status is a Water group determination and is
not repeated in the fieldset. The warning badge counts the WARNING telemetry
entries and opens the Water group, which prints them above its readouts; INFO and
NOTE entries remain in the full log. A finding whose text embeds a figure is
restated there as its consequence — the surplus line names the stranded minerals
and leaves the volume to the readout beside it — so the panel never prints a
metric number next to its unit-aware readouts. Every water finding sentence,
including the surplus line, lives in `data/telemetry-copy.json`; the solver
renders the report's sentence from that catalog and the panel renders its own
from the same file, and the report keeps the solver's figure.

### Precision

| Quantity | Precision |
| --- | --- |
| Source, target, post-addition, Δ concentrations | 1 dp (Δ signed; zero `0.0`) |
| Mash pH readouts | 2 dp |
| Mass (g) | 1 dp |
| Volume (L) | 1 dp |
| Acid (mL) | 1 dp |
| Ratio | 1 dp; delta factor 2 dp |
| Editable inputs | natural value, no forced padding |

Additions that format to `0.0` at the chosen precision are suppressed. A vessel
with no additions reads `No mash additions` / `No sparge additions`; a vessel
with a mix adds `Only nonzero additions shown.`

## Objective selector

One select decides which ions the solver must satisfy. Routing is *derived* from
the checked set and sent as the request's `strategy`; there is no separate mode
control.

| Selection | Checked ions | Values | Route |
| --- | --- | --- | --- |
| No objectives | none | cleared | BASELINE |
| A profile | the profile's ions | the profile's values | derived from the set |
| Custom objectives | none at first | cleared | derived as ions are checked |

- The checkbox means **hold this ion**: checked ⇒ the solver holds or optimises
  it. Unchecking clears that cell.
- Profiles are value bundles: selecting one clears every value, checks its ions
  and fills them. Editing the checked set detaches the preset (the selector then
  reads Custom objectives); editing a held value keeps it.
- The empty set is one state with one name: the grid stays interactive, and
  ticking any ion composes a set from it. Unticking the last objective returns to
  it, so a user can cycle through profiles without a reset control.
- The checked set is stored in `water.pinned_ions`; `water.route` is derived
  from it: {} → BASELINE, {SO₄,Cl} → CALCIUM_FLOOR,
  {SO₄,Cl,alk} → HYBRID, all six → OPTIMIZE, anything else → CUSTOM with those
  ions as pins.
- A checked ion with no value is excluded and hinted (`no objective entered`); it
  is never sent as a zero objective.
- An objective below the source is refused by the solver
  (`ION_TARGET_BELOW_SOURCE`): salts only add ions. The row hints `below source`
  before the solve runs, so the refusal is never a surprise.

## Objective vs actual grid (the hero)

One row per ion, with the Objective checkbox and value in the same table:

```
Objective  Ion         Source  Objective value  Post-add  Δ      Status
[x]        Calcium     12.0    60               72.4           +12.4  Held
[ ]        Sulfate     15.0    (none)           250.0          —      Floated
[ ]        Alkalinity  35.0    (none)           35.0           —      Floated
```

- Checked + value: the cell is an input; that ion is a held objective. If the
  finished value differs because the pH correction moved it, the status reads
  `Held (pre-correction)` and the hint says `moved by the mash-pH correction`.
- Unchecked: the cell reads `(none)`; the ion floats. When the pH correction
  moved it, the row hints `moved by the mash-pH correction`.
- Checked + empty: `Unset` status with a hint; excluded from the solve.
- Status vocabulary: `Held` (hard equality in the finished water), `Held
  (pre-correction)` (the equality held, then the pH correction moved the finished
  value — the hint names the driver), `Held (min)` (a minimum, e.g. the buffered
  alkalinity, so its Δ is expected to be non-zero), `Best fit` (all six — least
  squares, nothing held exactly), `Unset` (unfinished entry), `Floated` (no
  objective).
- `Δ = post − objective` is only meaningful for held ions; floated rows render `—`.
- The line under the grid names the route: `Objectives: SO₄/Cl (2) — exact`,
  `Objectives: all six — best fit, nothing held exactly`,
  `No objectives — no mineral dosing; mash pH still corrected`.
  Five checked is allowed but flagged `exactly determined, may be infeasible`.
  Six checked routes to best fit and warns that no individual objective is
  guaranteed.

## Preset labels

Options lead with the constraint set and name the style as an example:

| Selection | Label |
| --- | --- |
| preset `hoppy-ipa` | `SO₄/Cl — Hoppy / IPA` |
| preset `dark-stout` | `SO₄/Cl/Alk — Dark / Stout` |
| preset `soft-pilsner` | `All six — Soft Pilsner` |
| pseudo | `No objectives — no ion objectives` (first) |
| pseudo | `Custom objectives — compose your own set` (last) |

Presets are sorted by constraint-set size, then label. A profile record targets
the ions it declares a number for (`null` floats).

## Telemetry

- **Route line**: one line under the grid — the objective set and its exactness.
- **Audit log**: collapsible drawer grouped by category; INFO collapsed, NOTE
  neutral, WARNING/ERROR surfaced. Host-side only (never a DAG output).
- **Calcium band**: a minimum and a maximum, both editable, both graded only by
  a route that applied them, and each reported once. The minimum's shortfall
  warning names the finished concentration, the floor, and that the pinned
  equalities took precedence; the maximum's warning fires when the source or a
  pinned objective leaves no room to stay under it. A baseline batch carries no
  band finding. The band is what orders the dose: gypsum first, Epsom only when
  the ceiling leaves no other route to the sulfate target.
- **Ion ceilings**: magnesium (30 recommended/50 hard), sulfate (400), sodium (50) and chloride
  (300) warn on the finished water and never clamp a dose; the sodium and chloride
  warnings name their sources and the styles that go higher by design.

## Brew-day prescription

Unchanged two-destination checklist (mash grist / HLT after top-up), now fed by
the corrected pH and the full dose (salts + agent + acid).

## Ingredient figures (attenuation)

The fermentables, late-addition, and trace tables show the **real** fermentable
share of extract. The figure carries a marker so an assumption is never rendered
as data:

| Marker | Meaning | Example |
| --- | --- | --- |
| *(none)* | captured, real basis, point value | `87.0%` |
| `≥` | the source published a minimum; the value is a floor | `≥87.0%` |
| `≈` | converted from an apparent figure at the fixed 12 °P reference | `≈63.5%` |
| `~` | assumed prior (no published figure) | `~64.3%` |

Markers compose (`≥≈63.5%` for a Dingemans minimum published as final
attenuation). The underlying value is the real fraction the solver consumes;
the marker is presentation only. A prior is stamped `kind: "prior"` in the row's
provenance, and the same marker applies to a prior yield.

The realized **FG** readout floors at SG 1.000 (0 °P in Plato): when apparent
extract is at or below zero (a near-1.0 attenuation cap plus sugar), the field
displays `≤ 1.000` / `≤ 0.0` rather than a sub-gravity number. The stored value
is unchanged; the conformance layer still sees the computed gravity.

### Attenuation readouts

The wall shows the yeast derate on the Yeast fieldset; the solved cap and the
above-cap diagnosis are Batch determinations in the panel, so the Yeast fieldset
does not duplicate them.

The artifact still carries `batch.attenuation_above_cap` — `max(0, blend AA −
malt cap)`, null when the cap holds. The report prints it as **Above malt cap**;
the only cause is uncapped sugar extract.

### Yeast strain and batch attenuation

The Yeast fieldset has two layers. The selected strain carries its name,
manufacturer, form, flocculation, temperature band and `mine`/STA1/POF badges,
plus the published attenuation band; **Change yeast…** opens the picker. The
batch attenuation row carries the derate; the solved target cap
`batch.yeast_cap`, the realized apparent attenuation and the above-cap diagnosis
are Batch determinations, and the report carries the published band, the binding
constraint and
the above-cap row with its inferred cause. A collapsible **Strain details**
holds form, flocculation, tolerance, temperature, recipes, source and notes, and
a second disclosure explains the attenuation model.

`batch.attenuation_derate_points` is the one editable attenuation control:
points off the strain's published maximum, committed on change, never guessed
from the mash or the grist. The vendor percentages (attenuation and its
published band) and the derate stay in percent and points; only the solved cap
follows the percentage unit menu. Every strain, ranged or point-only, uses the
same numeric derate input. The published high end is the cap; the derate moves
below it. The binding readout names `grist-limited`, `yeast cap` or `sugar`.

The picker is a modal, opened from the Yeast fieldset. It owns the catalog: one compact
filter strip with name search (and the notes toggle), manufacturer, attenuation
tier, tri-state STA1 tier and POF tier. Filters reset when it opens, so a
narrowing from the last visit cannot hide the catalog; the list shows 50 rows
and the counter reports the truncation. Rows show the name with `mine`, STA1
and asserted POF badges, manufacturer, published attenuation (point or band),
temperature and `Use`; flocculation and tolerance sit under the row's optional
details. `Use` writes `batch.yeast_id`, snapshots the selection and closes the
modal; cloning starts in the Library, not the picker. Clearing the selection
empties the row and the cap, and `attenuation_cap_pct` falls back to a legacy
snapshot's old key rather than losing the figure.

### Late-addition intent

Late additions are authored either as a **dose** (mass) or as a **share** of
total post-boil extract. The mode is a batch-level control; switching it does
not discard the other representation:

| Mode | Editable | Read-only | Meaning |
| --- | --- | --- | --- |
| Dose | Mass | Resolved mass (hidden) | the authored sugar mass feeds the solver's late extract |
| Share | Parts | Mass (derived) | parts weight the sugar-extract budget; the solver derives the share per candidate gravity |

Only the active representation is displayed. In share mode, a zero share
derives a zero mass; “Adopt share into masses” at zero therefore clears the
dose masses. The dormant `mass_kg` stays in the row so switching back to dose
round-trips it.

The share root is bounded at 95 % and warns above 90 %. A share above zero with
no sugar rows raises the `sugar_share_without_sugar` advisory; it never silently
adds extract. The first dose → share switch seeds the share from the current
dose and the parts from each row's extract; afterward both authored states
round-trip. A dose of zero seeds equal row weights, catalog additions start at
equal weight, and a share with no row weights is completed on save and repaired
on load — so the derived masses always account for the budget. A positive share
therefore always carries weights; set the share to zero to remove sugar.
"Adopt current dose" and "Adopt share into masses" are explicit re-sync actions,
not implicit rewrites.

### Hop allocation mode

The hop bill has two authoring modes, chosen in the Targets fieldset beside the
IBU band and stored on the batch as `batch.hop_allocation_mode`. The band also
carries the **Bitterness allocation** slider, which is the split itself: it reads
back as the boil IBU, the whirlpool share and the whirlpool IBU and hides while
the one-pool mode is selected, because the split is then emergent. The mode is a
batch root, so it travels in the record, the import projection and the frozen
report.

| Mode | Authored per row | Budget | Stage IBU split |
| --- | --- | --- | --- |
| Two pools (default) | `parts` — share of its stage's IBU pool | `batch.target_ibu`, divided by `batch.whirlpool_ibu_fraction` | authored |
| One pool | `mass_parts` — share of the boil + whirlpool mass | `batch.target_ibu`, undivided | emergent |

Only the active share column is editable; the other stays in the row. In the
one pool the parts normalize across both tables with the Hamilton rule, so a
share typed in the boil table moves the whirlpool percentages too, and the
table footer reports the share of the boil + whirlpool pool rather than a per-table total.

The Bitterness group in the panel shows the stage totals in both modes: the boil
and whirlpool IBU targets, the hot and cool mass shares, the realized IBU and the
bract floor with its shortfall. The masses are the same three either way; what
changes is which split was authored. A boil + whirlpool row with no share adds no
mass and is counted in a hint rather than guessed at.

Switching from two pools to one seeds `mass_parts` from the batch's current
solved masses, so the grams do not jump — those masses already summed to the
target. Switching back restores the untouched `parts`. Nothing migrates: the
default is the two-pool mode, and a batch is only re-expressed when someone
chooses the other.

### Bract floor

The Bitterness group shows the **bract floor** and its shortfall whenever the bill
carries lupulin: a shortfall names the T-90 to add and the lupulin that would have
to be converted instead. It is advisory and never rewrites the bill. A bill with
no lupulin shows nothing. The ratio `batch.bract_floor_ratio` is a YCH benchmark
held in the model with no wall control; the report prints the same composition in
its overall-hops block.

### Dry-hop schedule

Dry hops are descriptive and outside the IBU and mass maths. Their timing is
authored in the language defined by
[`docs/hops/dry-hop-schedule.md`](../hops/dry-hop-schedule.md), not by calendar
dates: each charge records an application instant (an event with a signed day
offset, a fermentation day, or a position after another charge) and a contact
span (`for` days, `until` an instant, or open).

The editor table keeps hop, type, quantity and unit inline and prints the When
and Contact sentences read-only; the row's pencil opens the inspector, where two
blocks — Application and Contact — edit the variant. Every control comes from
the artifact descriptor, so a new variant needs no bespoke branch. The old free
text **Trigger** column is gone; its prose migrates into Notes. The read-only Dry
Hops table and the report print the same sentences. Legacy rows translate on
load, and nothing here is solved.

### Fermentation space (Targets fieldset)

The Targets fieldset plots the batch in the extract plane from a read-only
popover: `x = OE`, `y = AE`. The
plotted plane follows the gravity unit control: with **Plato** selected the axes
are the extract plane (linear in °P); with **SG** selected they are the gravity
plane (linear in SG). The geometry is always computed in °P and projected once,
so the two views are the same region, contours and locus — a projection, not a
second solver. The plot is square, with independent axis scales — the style
window is about 8 °P by 2 °P, so the square is a 4× vertical stretch in Plato
mode (about 2:1 in SG mode). That distortion is accepted because the iso-ABV
contours fill the area with the third variable.

| Element | Meaning | Moves when the pin changes? |
| --- | --- | --- |
| Style region | OG band ∧ FG band ∧ ABV band (a lens, not a rectangle) | no |
| Iso-ABV contours, every 1 % | `AE = f(OE, ABV)`, labelled with their ABV | no |
| ABV band edges | the style's `abvMin`/`abvMax` contours, drawn emphasised | no |
| Composition locus | this batch's shape: one real extract, swept over OE | no |
| Pinned locus | vertical (OG), horizontal (FG), contour (ABV) | which one is drawn |
| Solved dot | the realized batch | **yes — along the locus** |
| Safest point | Chebyshev centre of the region | no |

Reading grammar: **OG is the horizontal projection, FG the vertical projection,
ABV is which contour the dot sits on.** ABV is never read by projection, because
it is a scalar field over the plane rather than an axis. Both axes tick five
times in the gravity display unit; the exact ABV stays in the readout row below,
which remains the source of truth. The target input, the pin labels, the
readout row and the conformance gravity rows use the same unit.

The region's two diagonal cuts are the ABV band edges; the emphasised paths and
their labels say so, and the integer contours are labelled where they cross the
plane. The ABV pin label takes the contour sample farthest from the batch
marker, so the dot never sits inside the text.

Fieldset-level figures (the plot, the vitals range, the target input, the
conformance rows) follow the dimension's family. A per-field or per-concept unit
override stays on the rows it owns and does not move them. Concepts
(`views/registry/concepts.js`) give hop masses, the bill, trace malts, doses and
percentage points their own rung; a readout with no concept follows the dimension
master.

The plotted batch is the **solved** one, so the dot's projections are realized
gravity, not the stored targets; the dormant targets are not drawn. Cycling the
pin moves the dot because it changes the level, not the shape — the locus holds
still. In dose mode the locus bends slightly, because the sugar share moves with
the level.

### Scale pin and preview matrix

The Sugars section of the Grist fieldset carries a collapsible **Pin preview**
when sugar is authored. It shows one row per scale pin — ABV, OG, FG — with the
realized OG, FG and ABV at that pin's persisted target:

| Pin | OG | FG | ABV | Extract share |
| --- | --- | --- | --- | --- |
| ABV | solved | solved | target | solved |
| OG | target | solved | solved | solved |
| FG | solved | target | solved | solved |

The active row is the batch; the other two are hypothetical previews. Cells are
green inside the style envelope, red outside, and neutral without an envelope.
One backend preview call returns all three rows when sugar is authored; no-sugar
batches skip the preview solves. Previews are read-only. The pin selector and the active target live in the
Targets fieldset; the table names the composition representation and is the one
readout the wall keeps beside its authoring table.

The **Extract share** column is the sugar extract each row actually holds. In
share mode it is the authored fraction, identical in every row. In dose mode the
mass is fixed, so the share is `dose / E(OE)` and differs per row — a fixed dose
is a smaller fraction of a bigger batch. The caption states what is held: the
exact share in share mode, the dose plus the span of shares in dose mode
(`Previews hold 0.50 lb sugar extract · 5.3–6.2% of extract`), quoted in the
sugar table's display unit.

The panel starts collapsed, expands on request, and collapses when no sugar
contributes. The section keeps its “Configure Sugars” button.
The Targets fieldset owns the pin selector, the active target, the style reset
and the pin-aware graph; the sugar preview never edits them, so the pin remains
reachable for batches with no sugar.

Style conflicts are warnings, never freeze gates. The retired Belgian knob was
the special-case ABV-at-fixed-AE sugar advisory; the general ABV+FG
composition-solving mode is deferred.

### Sugar effect (fermentables)

The Sugars summary shows what the current sugar is doing **at the active
scale pin**, without asking the designer to unpin it:

| Readout | Meaning |
| --- | --- |
| Extract share | sugar extract ÷ total post-boil extract |
| ΔOG | gravity points added by the dose at the current kettle volume |
| ΔFG | `+0.000` — sugar is fully fermentable and leaves no residual extract |
| ΔABV | alcohol contributed by the sugar's extract share |
| Malt displaced | malt mass that would supply the same extract at the current grist yield |

The decomposition holds the solved apparent extract and removes the sugar's
extract share from OE. It is a host-side readout derived from the batch solve:
nothing is persisted, no root changes, and the active pin is untouched. It answers
"what is this sugar buying me?" — not a second solver result. In share mode the
sugar input is `batch.sugar_extract_total` (the solved budget), so the deltas
remain meaningful when the dose is derived rather than authored.

## Container vocabulary

One name and one element per purpose. The guard is
`tests/guards/container-vocabulary.test.js`; the pinned recipes are in
`tests/guards/container-recipes.json`.

| Purpose | Class | Element |
| --- | --- | --- |
| Page surface | `card` | `section` |
| Centred sheet | `sheet` plus `sheet--library` or `sheet--signin` | `section` |
| Boxed region in a card | `card-section`, plus `card-section--collapsible` when it hosts a disclosure | `section` |
| Unboxed named region | `region`, plus `region--divided` or `region--spaced` | `section` |
| Card heading | `card-title` | `h1` or `h2` |
| Region heading | `region-title` | `h2`–`h4`; `span` only inside `button.section-toggle` or `div.section-header` |
| Pane heading | `pane-title` in the import panes | `h3` or `h4` |
| Micro-heading | `eyebrow` | `h3`, `h4` or `span` |
| Group micro-heading | `group-title` beside a `group-header` rule | `h3` |
| Disclosure parts | `section-toggle`, `section-chevron`, `section-meta`, `section-body` | button plus divs |
| Card-section parts | `card-section-header`, `card-section-actions` | `div` |
| Item surface | `catalog-item-card` | `div` |
| Detail disclosure surface | `detail-panel` | `div` |
| Empty state | `empty-state` | `td` or `div` |
| Static field label | `field-label` | `span` |
| Row actions | `row-actions` | `div` |

`sheet` always carries a modifier: there is no base rule, so a bare `sheet`
would be unstyled. `segmented-control` is a `div` when it filters within a view
and a `nav` when it switches views (the import stages); the element follows the
navigation role, not the class.

Containers are flat: the page card, the boxed region, the sheet, the wall panel
and the drawer carry a 1 px boundary and no elevation. The only raised shadow is
the overlay's (the modal shell, the sheet backdrop's dialog, the unit popover),
and the focus ring has its own shadow token. A boxed region uses `surface-subtle`,
which reads as a panel inside the card in both modes. Every boxed boundary uses
`border-default`; `border-subtle` is reserved for row dividers and table cell
rules, so a boundary never reads as a divider. A summary strip inside a boxed
region uses `surface-elevated` so it stays distinct from the tinted section; a
detail panel keeps its border as the cue. Section headers and card-section
headers carry a bottom rule in `border-default`; the group rule behind a
`group-title` uses the same token.

The contrast target is 2:1 for a boundary against its surface and 1.1:1 for a
divider. The surface separation target is L* 3 for a section against the card
and L* 1.5 for a summary strip against its section;
`tests/guards/container-contrast.test.js` enforces all four in light and dark.

Disclosures have two shapes. A page-level `details` (`import-origin`,
`import-unmodeled`, `whirlpool-ceiling`) is a boxed section with a summary rule;
an inline `details` (`yeast-more`, `yeast-row-details`, `map-search`) is a
summary row with a chevron and no box. Both use the same chevron as
`section-toggle`.

The editor's chrome is one band: the menu bar and the chip row share a single
`border-default` bottom edge, so the scroll region starts under a boundary at the
2:1 tier rather than a divider. The sidecar trigger (`[ Notes | Checklist ]`)
sits at the right end of the chip row and toggles the drawer; the drawer header
carries only the active tab's title and a Close. Notes is four collapsed
disclosures sharing one accordion name, each summarising its prose in a single
line and opening to the one textarea that edits it; the markdown hint appears
once, above the list. The footer is a flush bar — no
radius, `surface-default`, a single top boundary in `border-default` — so the page
bottom reads as content, gap, boundary, bar.

The page card, the boxed region, the unboxed region, the sheet, the wall panel
and the drawer are the structural levels; `sheet` is the only one that is centred
rather than placed in the document flow. The wall's surfaces are `wall-panel`
(fixed, spanning the workspace's two rows) and `wall-drawer` (the bottom sidecar,
which pushes the wall rather than covering the panel). Distinct roles keep their
own names: `catalog-item-card`, `detail-panel`, and the modal drawer classes. A
new container name must be added to the registry and the approved set in the
guard; the guard fails on an unregistered container or a changed recipe.

## Color theme

The theme is a device-local preference (`brew_theme` in localStorage) with three
modes: system, light, dark. `frontend/public/theme-init.js` sets `data-theme`
before the stylesheet paints; `frontend/src/store/theme.js` owns the Alpine
store; `ui-theme-control.html` appears in every menu bar and the library header.
The dark roles are declared under both `prefers-color-scheme` and
`:root[data-theme="dark"]`; `tests/guards/theme-tokens.test.js` keeps the two
blocks identical and checks that the control is surfaced.

## Guardrails / a11y

- Named handlers, `fmt.*` for all numbers/deltas, no inline logic (A8/A10),
  explicit `:selected` on any select, keyboard/aria for the target checkboxes
  and the target inputs.
- Thresholds aligned: Na 0–50, Cl 0–300, SO₄ 400, Mg 50.

## Batch findings (planned)

Batch relations are enumerated, not summed into a bare badge. Each finding
shows its label, the two formatted operands (in the user's unit mode) and a
severity derived from the artifact's `blocking` flag: `error` = unbrewable on
this rig, `warning` = quality/policy. The footer count remains as a summary
badge only.

- **STA1 status** — a selected strain with no published STA1 result raises the
  `sta1_unknown` warning (not blocking): the primary solve still uses the vendor
  attenuation, and the message names that assumption.
- **Sugar share** — a positive share with no sugar rows raises
  `sugar_share_without_sugar`; a share above 90 % raises `sugar_share_high`.
  Both are non-blocking advisories: they describe the authored intent, and the
  solve reports the truth of what was authored.
- **Capacity** — kettle, mash tun (peak of the mash and sparge phases), HLT
  liquor demand and the fermenter's packaged volume report critically: the solve
  completes and every readout stays alive, but the batch cannot be frozen. The
  Batch Sparge field shows the fermenter's maximum as a hint and clamps the
  authored `batch.v_ferm` to it on commit.
- **Mash thickness ceiling** — a policy warning when the resolved thickness
  exceeds 2.0 qt/lb (4.1727 L/kg). Because it is advisory, it never clamps.
- **Pin affordance** — a one-shot action inside that warning, visible only when
  the thickness is implied (`runoff_ratio`) and boundary status is `ok`. It
  writes `max(default_mash_thickness, equipment.min_lgr_l_per_kg)` to
  `batch.mash_thickness_l_per_kg` and disappears; it promises nothing about
  capacity. An authored thickness gets the warning, never a rewrite.
- **Freeze** — refused while the solve failed or any blocking finding stands;
  the refusal cites the finding.
