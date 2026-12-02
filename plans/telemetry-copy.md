---
title: Telemetry copy — retiring solver-authored prose
program: deterministic-dag-calculator
target_repo: ~/Development/dag-calculator
depends_on: []
status: partially shipped
---

# Telemetry copy — retiring solver-authored prose

> **Status (2026-12).** Shipped in full, with one change of form from the
> staging below: instead of the report re-rendering findings from `code` and
> `context`, the *solver* renders its sentence from the catalog at emit time.
> `data/telemetry-copy.json` is now the one home for every water finding
> sentence; the boundary envelope is unchanged, so `warnings`/`notes` and the
> frozen bundle keep working, and the regenerated conformance fixture proved the
> projection byte-identical. The client renders its panel lines from the same
> catalog through a generated module. What remains is copy for panels beyond the
> water warnings and, if the envelope ever drops `message`, the report-side
> renderer sketched in T.2.

## Goal

Move user-facing finding prose out of the numerical solvers. The water boundary
should return *what* happened (`code`, `severity`, `context`) and let each
renderer own *how it is said* and *in which units* — the SPA in the reader's
preferred units, the printed report in its canonical metric.

## Context (what exists)

- Only the water solver emits telemetry. The batch and hop responses carry no
  telemetry, warnings or notes; they speak in error codes. The scope is the 32
  codes enumerated in the solver's own code list.
- The solver's event record is `code`, `category`, `severity`, `message`,
  `context`; the response `warnings` and `notes` arrays are projections of that
  one stream, not a second wording.
- The vendored ADSCO reference spec pins every message template. The water
  solver began life as a sealed port of that reference, and keeping the
  templates verbatim minimised drift during the port.
- The frozen report bundle stores the whole event dict, so the report already
  has `code` and `context` available and can render from them without a bundle
  schema change. Bundles frozen before telemetry existed fall back to `message`.
- The client shows WARNING lines in the water panel and formats every readout
  through the shared unit formatter; the report prints `message` verbatim and
  every figure it prints is metric.
- The repo already has the target pattern elsewhere: relation findings declare
  their ids in the artifact and their wording in a client registry, with values
  formatted at render time.

## Locked decisions

1. `code`, `severity` and `context` are the contract. `message` remains in the
   envelope as the audit and fallback field; it stops being the display source.
2. Copy lives in `data/` (canonical, like `data/labels.json`), generated into the
   frontend registry and read directly by the report service. One wording, two
   renderers.
3. Each renderer formats `context` with its own unit policy. The SPA uses the
   reader's unit preferences; the report stays canonical metric. A finding may
   read `6.8 gal` in the app and `25.85 L` on paper; that is deliberate.
4. No bundle schema change. A renderer that finds no `context` for a code falls
   back to the stored `message`.
5. The vendored spec stays the conformance reference. The divergence is declared
   here and in `docs/adsco/ui.md`, never by editing the frozen document.
6. Severity stays model-owned. The catalog carries copy only.

## Architecture

- `data/telemetry-copy.json` — `code` → `{ label, template }`. Templates use
  named placeholders resolved from `context`.
- The existing generator emits a frontend registry from it; the report service
  reads the same file from the vendored `data/` copy it already ships.
- The SPA formats placeholders through the shared formatter with the reader's
  units; the report formats them through its metric formatter.
- The solver keeps emitting `code` and `context` and keeps `message` until the
  final stage, so both paths can be compared.

## Staging

- **T.0 (shipped).** One client-authored line in the water panel for the HLT
  surplus finding, with no figure in the sentence; the quantity stays in the
  readout beside it.
- **T.1** Catalog plus generator plus guards. No behaviour change: the catalog is
  emitted and every code is covered.
- **T.2** The report renders findings from `code` + `context` through the
  catalog, with the stored `message` as fallback. A parity test proves the
  rendered text equals the solver's message for every code while both exist.
- **T.3** The SPA renders its warning lines from the catalog, formatting
  `context` in the reader's units.
- **T.4** Drop the templates from the solver, leaving `code`, `category`,
  `severity` and `context`. Regenerate the conformance fixture in the same
  commit as the report parity, glossary and divergence note.

## Guards

- Every emitted code has catalog copy (a completeness test over the solver's code
  list).
- Template parity while both sources exist: rendering `context` through the
  catalog yields byte-identical text to the solver's `message` under canonical
  formatting.
- `tests/guards/docs-claims.test.js` keeps the living docs honest about the
  paths this program cites.

## Risks

- The final stage regenerates the conformance fixture and touches report parity,
  the glossary and the frozen-spec divergence; it must be one atomic commit.
- Prose drift: a catalog template can silently diverge from the reference spec,
  which is why the parity guard exists until the solver stops authoring text.
- Placeholder syntax is a new mini-language; keep it named-only (`{surplus}`),
  never expressions.

## Out of scope

- Batch and hop solvers: they emit no telemetry today.
- A units selector for the report beyond the existing mass option.
- Localising copy beyond English.

## Open questions

- Should the catalog also carry a stable short label for list contexts (the
  panel currently prints the full line), or is the sentence enough?
- Does the report want the `label` in its Findings list, or only the sentence?
