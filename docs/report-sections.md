# Report sections

Generated from the registry literal in
[`backend/app/templates/report.typ`](../backend/app/templates/report.typ) — do
not edit by hand. Regenerate after adding, removing, or reordering a section:

```bash
node scripts/emit-report-sections.mjs
```

**Registry order is canonical render order.** The four prose sections lead the
report because they are the brewer's prospective intent, authored together in
the Notes drawer; the calculated sections follow in brewing order. The report
spec selects a subset by id (`sections=a,b`); it cannot reorder. A row's
position is therefore the section's position in every report.

Presence predicates decide whether a requested section renders at all
(`include = requested ∧ present`), keyed off output existence rather than
value so an unsolved boundary never renders plausible zeros. The authoring
checklist is [`adding-a-section.md`](adding-a-section.md).

| # | id | title | presence | source |
|---|---|---|---|---|
| 1 | `discussion` | Discussion | `present-discussion` | [`sections/discussion.typ`](../backend/app/templates/sections/discussion.typ) |
| 2 | `hop-strategy` | Hop strategy | `present-hop-strategy` | [`sections/hop-strategy.typ`](../backend/app/templates/sections/hop-strategy.typ) |
| 3 | `fermentation-strategy` | Fermentation strategy | `present-fermentation-strategy` | [`sections/fermentation-strategy.typ`](../backend/app/templates/sections/fermentation-strategy.typ) |
| 4 | `process` | Process notes | `present-process` | [`sections/process.typ`](../backend/app/templates/sections/process.typ) |
| 5 | `brewhouse` | Brewhouse | `present-brewhouse` | [`sections/brewhouse.typ`](../backend/app/templates/sections/brewhouse.typ) |
| 6 | `equipment` | Equipment | `present-equipment` | [`sections/equipment.typ`](../backend/app/templates/sections/equipment.typ) |
| 7 | `batch-facts` | Batch Facts | `present-batch-facts` | [`sections/batch-facts.typ`](../backend/app/templates/sections/batch-facts.typ) |
| 8 | `mash-rests` | Mash Rests | `present-mash-rests` | [`sections/mash-rests.typ`](../backend/app/templates/sections/mash-rests.typ) |
| 9 | `hops` | Hops | `present-hops` | [`sections/hops.typ`](../backend/app/templates/sections/hops.typ) |
| 10 | `purchases` | Purchases | `present-purchases` | [`sections/purchases.typ`](../backend/app/templates/sections/purchases.typ) |
| 11 | `yeast` | Yeast | `present-yeast` | [`sections/yeast.typ`](../backend/app/templates/sections/yeast.typ) |
| 12 | `volume-ledger` | Volume Ledger | `present-volume-ledger` | [`sections/volume-ledger.typ`](../backend/app/templates/sections/volume-ledger.typ) |
| 13 | `liquor-ledger` | Liquor Ledger | `present-liquor-ledger` | [`sections/liquor-ledger.typ`](../backend/app/templates/sections/liquor-ledger.typ) |
| 14 | `water-chemistry` | Water Chemistry | `present-water-chemistry` | [`sections/water-chemistry.typ`](../backend/app/templates/sections/water-chemistry.typ) |
| 15 | `water-objectives` | Water Objectives | `present-water-objectives` | [`sections/water-objectives.typ`](../backend/app/templates/sections/water-objectives.typ) |
| 16 | `limits` | Limits | `present-limits` | [`sections/limits.typ`](../backend/app/templates/sections/limits.typ) |
| 17 | `checklist` | Brew Checklist | `present-checklist` | [`sections/checklist.typ`](../backend/app/templates/sections/checklist.typ) |
