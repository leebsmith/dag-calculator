# Dimensions & Units

This document defines the dimension system: base dimensions, special
dimensions, derived (compound) dimensions, and the four transform kinds. Unit
conversion is **derived** from a value's dimension — there is no per-field
conversion registry. Which unit a surface *shows* is presentation: a dimension's
families and rungs plus the concept declarations in
`frontend/src/views/registry/concepts.js`, never a per-path conversion table.

---

## 1. Transform kinds

Every dimension declares a `kind` governing how its display units map to the
base unit:

| Kind | Shape | Use |
|---|---|---|
| `linear` | `{ factor }` | unit = base × factor (or base = unit ÷ factor) |
| `affine` | `{ factor, offset }` | unit = base × factor + offset |
| `nonlinear` | `{ fwd, inv }` (function ids) | an arbitrary invertible pair |
| `identity` | (none) | dimensionless; no conversion |

Examples:

- `mass` kg→lb: **linear** (factor 0.45359237).
- `temperature` °C→°F: **affine** (factor 1.8, offset 32).
- `gravity` SG↔Plato: **nonlinear** (ASBC cubic + numeric inverse).
- `dimensionless`: **identity**.

---

## 2. Base dimensions

The four physical base dimensions are `mass` (kg), `volume` (L), `temperature`
(°C, affine) and `time` (min). Their alternate units and factors are in
`inventory.md`; the conversion kinds are in §1.

---

## 3. Special dimensions

These are **not** physical base dimensions, but domain quantities with their own
unit semantics.

The artifact declares 21 dimensions in all. `docs/dag-artifacts/inventory.md`
is the authoritative list; this section explains the ones whose conversion is
not a plain linear factor. The remaining scalars are single-unit linear
quantities with no conversion table:

| id | base unit | note |
|---|---|---|
| `abv` | `pct` | alcohol by volume, displayed `%` |
| `concentration` | `ppm` | ion and mineral concentrations |
| `ibu` | `IBU` | bitterness; no alternate unit |
| `ph` | `pH` | logarithmic scale, stored as the reading (no transform) |
| `reference` | `id` | identity: a catalog id, never arithmetic |
| `dimensionless` | `1` | identity: ratios, counts, factors |
| `volume_per_time` | `L_per_hr` | `gal_per_hr` = 3.785411784 L/hr |

### 3.1 `gravity` — dimensionless, nonlinear

Base unit **SG**. `Plato` is a nonlinear transform of SG via the ASBC polynomial:

- `SG → Plato`: `P = −616.868 + 1111.14·SG − 630.272·SG² + 135.997·SG³`
- `Plato → SG`: the numeric inverse (Newton–Raphson).

Both directions are exact inverses (lossless round-trip). Expressed as a
`nonlinear` transform pair (`fwd`/`inv`).

### 3.2 `grain_color` & `beer_color` — two linear ×1.97 dimensions

Color is **two** distinct quantities, not one:

- **`grain_color`** — a malt/sugar spec-sheet attribute. Base unit **Lovibond**
  (°L). `°L` and `EBC_grain` are related by the fixed SRM↔EBC ratio
  (`1°L ≈ 1 SRM` at low-to-moderate color):

  `EBC = 1.97 × °L` · `°L = EBC / 1.97`

- **`beer_color`** — finished-beer/wort color. Base unit **SRM**. `EBC_wort` is
  the same ×1.97 ratio:

  `EBC = 1.97 × SRM`

Both are **linear** (no offset). The finished-beer path computes `SRM` via the
Morey power law (`1.4922·MCU^0.6859`) as a **function**, not a dimension
transform — see `domain-equations.md` §1.3.

> **Reconciliation note.** The prior schema (v2) modeled color as a single
> affine `Lovibond → SRM → EBC` chain (`SRM = 1.3546·L − 0.76`), conflating grain
> color, wort color, and the single-malt Morey *prediction* as unit conversions.
> Schema v3 splits it into the two linear dimensions above and drops the
> `morey_lovibond_to_srm` bridge.

### 3.3 `percentage` — display scalar

Base unit **fraction** (0..1). Display `%` = fraction × 100. Linear.

---

## 4. Derived (compound) dimensions

Derived dimensions are **compositions of base dimensions**. Their display
conversions are the **composition of the base conversions** — no independent
constants.

| id | composition | example conversion |
|---|---|---|
| `mash_thickness` | volume / mass | qt/lb = 0.946352946 L ÷ 0.45359237 kg = **2.08635** L/kg |
| `specific_heat` | energy / (mass · ΔT) | BTU/(lb·°F) = kcal/(kg·°C) exactly → factor **1.0** |
| `total_extract` | volume · gravity | gal·pts = **3.785411784** L·° |
| `extract_yield` | volume · gravity / mass | L·°/kg ↔ gal·°/lb = 3.785411784 ÷ 0.45359237 = **8.3454** |
| `temperature_delta_per_time` | Δtemperature / time | °C/min ↔ °F/min = 0.5555… (delta-only, no offset) |

These recovered constants **match** the known-good code (2.08635, 3.785411784,
8.3454, and the specific-heat identity). The derived model explains what the code
hardcoded.

---

## 5. Dimension checking (the engine's job)

The engine validates every expression against dimensions:

- Adding/mixing **same-dimension** values is legal.
- Adding a `temperature` and a `temperature_delta` is legal (affine units have
  no offset in a delta).
- Adding a `temperature` and a `volume` is **illegal** (validation error).
- Reductions preserve dimension: `sum`/`weighted_avg` of `mass` → `mass`.

`temperature_delta` is a **distinct dimension** from `temperature` (linear, no
offset: Δ°F = 1.8·Δ°C) precisely so that `T + ΔT` type-checks while `T + T` is
flagged.

### 5.1 What is inferred

`inferExprDimension` resolves: node identifiers, dotted paths into a boundary
output / selection field / collection field, `constants.<id>` and
`functions.<id>(...)` returns, the reductions (`sum`/`weighted_avg`/`min` bind
`row` to the collection's item schema, including their `_expr` strings), and
`+`/`-`/`*`/`/`. Dimensionless scalars (`dimensionless`, `percentage`) are
absorbed by `*` and `/` (e.g. `mass · percentage → mass`).

Genuinely compound products (e.g. `volume/time · time`) remain **indeterminate**
and are not checked; so are intentionally modeled-away quantities (`grist.mcu`
is declared `dimensionless`). The set of unchecked derived nodes is pinned by
`tests/guards/dimension-coverage.test.js` — a new one must be reviewed, not
silently skipped.

---

## 6. Presentation (families, rungs, concepts)

The artifact owns **conversion**; the registry owns **selection**. The two axes
are independent:

- **Family** — the measurement system or representation set: `mass` metric
  (`kg`, `g`) or imperial (`lb`, `oz`); `volume` metric (`L`, `ml`) or imperial
  (`gal`, `qt`); `gravity` SG or Plato; `beer_color` SRM or EBC; `percentage`
  fraction or `%`.
- **Rung** — the position within a family, ordered fine → coarse. A concept says
  `fine` or `coarse`, never a raw unit, so it cannot become a cross-system
  exception when the master changes.

A **concept** is the unit owner for a set of paths. The declared concepts are hop
mass (fine), the bill (coarse), trace malts (fine), dosing (metric, fine), and
percentage points (`pts`, a non-menu representation of `percentage` that shares
percent's ×100 scale). A readout with no concept follows the dimension master.

`time` is context-fixed: brew-day durations are minutes and fermentation is days.
`hr` stays in the conversion table but is marked conversion-only; it is never a
presentable rung. `CONVERSION_ONLY` in the units registry lists such units, and
the coverage guard requires every artifact unit to be either a presentable rung
or declared there.

The display precedence is:

```
user concept/path key -> concept declaration -> registry pin
  -> dimension master -> dimension default -> base unit
```

A pin is never a separate tier: it is the concept declaration or it does not
exist. The stored value stays canonical; presentation never moves it.
