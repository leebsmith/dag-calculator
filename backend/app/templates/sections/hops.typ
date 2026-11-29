// Hops: the three charges — boil, whirlpool, dry — then the IBU splits and the
// roll-up. Every figure is the bundle's frozen display string; this section only
// arranges them.

#import "../lib/bundle.typ": state
#import "../lib/format.typ": cell-text, formatted-summary, formatted-table, formatted-text, present-formatted, present-formatted-table
#import "../lib/prose.typ": prose-cell

#let BOIL = "batch.boil_hops"
#let WHIRLPOOL = "batch.whirlpool_hops"
#let DRY = "batch.dry_hops"

// Boil and whirlpool are solved; dry hops are descriptive and add no IBU, so the
// section exists when the batch has any charge at all.
#let present-strategy() = present-formatted-table("report.hop_strategy")

#let present-hops() = (
  present-formatted-table(BOIL)
  or present-formatted-table(WHIRLPOOL)
  or present-formatted-table(DRY)
  or present-strategy()
)

#let text-or(path) = if present-formatted(path) { formatted-text(path) } else { "—" }

#let note(body) = text(size: 8pt, fill: rgb("#6b6b6b"), body)

// The oil a bill adds, never the oil that survives the whirlpool. Absent when no
// charge could be priced, which is different from a charge of zero.
#let oil-note(collection) = {
  let summary = formatted-summary(collection)
  if summary == none { return }
  let oil = summary.at("oil", default: none)
  if oil == none { return }
  let priced = present-formatted-table(DRY)
  let tail = if priced {
    ". Dry hops are not priced; they add oil this figure does not include."
  } else {
    "."
  }
  note[Oil added (kettle): #cell-text(oil)#tail]
}

// One hop table: a frozen display string per cell, and only the column layout
// lives here. Each column is (header, row key, alignment).
#let hop-table(collection, columns) = {
  let rows = formatted-table(collection)
  if rows.len() == 0 { return }
  table(
    columns: (auto,) * columns.len(),
    align: columns.map(column => column.at(2)),
    stroke: none,
    inset: (x: 3pt, y: 2pt),
    table.header(..columns.map(column => column.at(0))),
    ..rows
      .map(row => columns.map(column => cell-text(row.at(column.at(1)))))
      .flatten(),
  )
}

#let boil-columns = (
  ([Hop], "name", left),
  ([Form], "form", left),
  ([Alpha], "alpha", right),
  ([Boil], "boil", right),
  ([Share], "ibu_share", right),
  ([IBU], "ibu", right),
  ([Amount], "amount", right),
)

#let whirlpool-columns = (
  ([Hop], "name", left),
  ([Form], "form", left),
  ([Alpha], "alpha", right),
  ([After flameout], "add", right),
  ([Temp], "temp", right),
  ([Share], "ibu_share", right),
  ([IBU], "ibu", right),
  ([Amount], "amount", right),
)

#let dry-columns = (
  ([Hop], "name", left),
  ([Type], "type", left),
  ([Mass], "mass", right),
  ([When], "applied", left),
  ([Contact], "contact", left),
)

#let render-hops() = {
  if present-strategy() {
    block(breakable: false, {
      heading(level: 2)[Hopping Strategy]
      for row in formatted-table("report.hop_strategy") {
        prose-cell(row.at("text"))
      }
    })
  }

  if present-formatted-table(BOIL) {
    block(breakable: false, {
      heading(level: 2)[Boil Hops]
      hop-table(BOIL, boil-columns)
      v(2pt)
      note[
        Alpha demanded: #text-or("solver.hops.boil_alpha_mass_kg") for #text-or("batch.boil_target_ibu")
      ]
      v(1pt)
      note[
        Boil IBU: #text-or("batch.boil_target_ibu") · Boil hop mass: #text-or("solver.hops.boil_mass_kg")
      ]
      v(2pt)
      oil-note(BOIL)
      v(2pt)
      note[
        Masses are the product to weigh, solved from each charge's alpha and form.
        The catalog alpha is a stock preset: replace it with the lot certificate.
      ]
    })
  }

  if present-formatted-table(WHIRLPOOL) {
    v(4pt)
    block(breakable: false, {
      heading(level: 2)[Whirlpool Hops]
      hop-table(WHIRLPOOL, whirlpool-columns)
      v(2pt)
      note[
        Whirlpool IBU: #text-or("batch.whirlpool_target_ibu") · Whirlpool hop mass: #text-or("solver.hops.whirlpool_mass_kg")
      ]
      note[
        Alpha demanded: #text-or("solver.hops.whirlpool_alpha_mass_kg")
      ]
      oil-note(WHIRLPOOL)
      v(2pt)
      note[
        Cooling curve: #text-or("batch.cooling_curve_id") · time constant #text-or("batch.whirlpool_cooling_time_constant_min") · ambient #text-or("batch.whirlpool_ambient_temp_c")
      ]
      v(2pt)
      note[
        Additions count from flameout; knockout closes the window from
        #text-or("batch.whirlpool_start_temp_c") at the batch's
        #text-or("batch.whirlpool_cooling_time_constant_min") time constant toward
        #text-or("batch.whirlpool_ambient_temp_c") ambient. A charge colder than that
        curve implies an inferred chill; a warmer one is refused.
      ]
    })
  }

  if present-formatted-table(DRY) {
    v(4pt)
    block(breakable: false, {
      heading(level: 2)[Dry Hops]
      hop-table(DRY, dry-columns)
      v(2pt)
      note[
        Applied in fermentation. The application instant and the contact span record
        intent; there is no fermentation model behind them. Dry hops add no IBU and
        sit outside the totals below.
      ]
    })
  }

  if present-formatted("batch.boil_ibu_share") and present-formatted-table(WHIRLPOOL) {
    v(4pt)
    block(breakable: false, {
      heading(level: 2)[Hop Allocation]
      note[Hop allocation: #text-or("batch.hop_allocation_mode")]
      v(2pt)
      table(
        columns: (auto, auto, auto, auto),
        align: (left, right, right, right),
        stroke: none,
        inset: (x: 3pt, y: 2pt),
        table.header([Stage], [Mass share], [Mass], [IBU]),
        [Boil],
        text-or("batch.hop_boil_mass_share"),
        text-or("solver.hops.boil_mass_kg"),
        text-or("solver.hops.boil_ibu"),
        [Hot WP],
        text-or("batch.hop_hot_mass_share"),
        text-or("solver.hops.whirlpool_hot_mass_kg"),
        text-or("solver.hops.whirlpool_hot_ibu"),
        [Cool WP],
        text-or("batch.hop_cool_mass_share"),
        text-or("solver.hops.whirlpool_cool_mass_kg"),
        text-or("solver.hops.whirlpool_cool_ibu"),
        [*Boil + whirlpool*],
        [—],
        text-or("solver.hops.total_mass_kg"),
        text-or("batch.hop_realized_ibu"),
      )
      v(2pt)
      note[
        The boil + whirlpool pool is every pre-fermentation charge: the boil and
        both whirlpool stands, cut at the top of the isomerization floor band.
        Shares are of hop mass, so a cool charge shows a small mass in a large
        share only when its alpha is low. Dry hops add no IBU and sit outside
        these totals.
      ]
      v(2pt)
      heading(level: 3)[Boil / Whirlpool]
      [
        - *Boil:* #text-or("batch.boil_ibu_share") (#text-or("solver.hops.boil_ibu"))
        - *Whirlpool:* #text-or("batch.whirlpool_ibu_share") (#text-or("solver.hops.whirlpool_hot_ibu") hot + #text-or("solver.hops.whirlpool_cool_ibu") cool)
      ]
      if present-formatted("batch.whirlpool_hot_ibu_share") {
        v(4pt)
        heading(level: 3)[Whirlpool Hot / Cool]
        // The cut is ISOMERIZATION_FLOOR_C in backend/app/core/hop_solver.py.
        [
          - *Hot (above the floor, > 79 °C):* #text-or("batch.whirlpool_hot_ibu_share") (#text-or("solver.hops.whirlpool_hot_ibu"))
          - *Cool (at or below it):* #text-or("batch.whirlpool_cool_ibu_share") (#text-or("solver.hops.whirlpool_cool_ibu"))
        ]
      }
    })
  }

  v(4pt)
  block(breakable: false, {
    heading(level: 2)[Overall Hops]
    note[
      Total IBU (boil + whirlpool): #text-or("batch.target_ibu") · Total hop mass: #text-or("solver.hops.total_mass_kg")
    ]
    v(2pt)
    note[The totals cover the boil and the whirlpool; dry hops are excluded.]
    let bract-floor = state.valuation.at("batch.bract_floor_kg", default: none)
    if bract-floor != none {
      if bract-floor > 0 {
        v(4pt)
        heading(level: 3)[Bract Floor]
        note[
          Boil + whirlpool bract #text-or("solver.hops.bract_mass_kg"), lupulin #text-or("solver.hops.lupulin_mass_kg"), floor #text-or("batch.bract_floor_kg") (#text-or("batch.bract_floor_ratio") × lupulin; YCH benchmark).
        ]
        let shortfall = state.valuation.at("batch.bract_shortfall_kg", default: none)
        if shortfall != none {
          if shortfall > 0 {
            note[
              Short #text-or("batch.bract_shortfall_kg"). Add T-90, or convert lupulin to T-90; the authored bill is unchanged.
            ]
          }
        }
      }
    }
  })
}
