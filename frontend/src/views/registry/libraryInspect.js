export const INSPECT_GROUPS = {
  equipment: [
    {
      id: "vessel",
      title: "Vessel",
      fields: [
        "max_kettle_volume_l",
        "max_mash_tun_volume_l",
        "max_hlt_volume_l",
        "mash_dead_space_l",
        "mash_transfer_loss_l",
        "kettle_dead_space_l",
        "kettle_transfer_loss_l",
        "trub_loss_l",
        "hlt_dead_space_l",
        "hlt_transfer_loss_l",
        "hlt_coil_floor_l",
      ],
    },
    {
      id: "process",
      title: "Process",
      fields: [
        "nominal_boil_off_rate_l_per_hr",
        "grain_absorption_factor_l_per_kg",
        "mash_heating_rate_c_per_min",
        "min_lgr_l_per_kg",
        "nominal_conversion_efficiency",
        "shrinkage_pct",
        "mash_tun_specific_heat",
        "mash_tun_mass_kg",
      ],
    },
  ],
  fermenter: [
    {
      id: "capacity",
      title: "Capacity",
      fields: ["max_volume_l", "nominal_volume_l"],
    },
  ],
  water_report: [
    {
      id: "sample",
      title: "Sample",
      fields: [
        "date_received",
        "date_reported",
        "laboratory",
        "sample_id",
        "source_name",
        "location",
        "ph",
        "tds_ppm",
        "electrical_conductivity_mmho_cm",
      ],
    },
    {
      id: "ions",
      title: "Ions",
      fields: [
        "calcium_ca",
        "magnesium_mg",
        "sodium_na",
        "potassium_k",
        "chloride_cl",
        "sulfate_so4",
        "bicarbonate_hco3",
        "total_alkalinity_caco3",
        "total_hardness_caco3",
        "nitrate_no3_n",
        "total_phosphorus_p",
        "total_iron_fe",
      ],
    },
    {
      id: "notes",
      title: "Notes",
      fields: ["notes"],
    },
  ],
  style: [
    {
      id: "identity",
      title: "Identity",
      fields: ["category_id", "category_name", "type"],
    },
    {
      id: "vitals",
      title: "Vitals",
      fields: [
        "og_min",
        "og_max",
        "fg_min",
        "fg_max",
        "ibu_min",
        "ibu_max",
        "srm_min",
        "srm_max",
        "abv_min",
        "abv_max",
      ],
    },
    {
      id: "prose",
      title: "Prose",
      prose: true,
      fields: [
        "overall_impression",
        "aroma",
        "appearance",
        "flavor",
        "mouthfeel",
        "comments",
        "history",
        "characteristic_ingredients",
        "style_comparison",
        "entry_instructions",
        "commercial_examples",
        "tags",
      ],
    },
  ],
};

function fieldsOf(schema) {
  if (Array.isArray(schema)) {
    return schema.map((entry) => (typeof entry === "string" ? entry : entry?.field)).filter(Boolean);
  }
  return Object.keys(schema ?? {});
}

export function inspectGroupsFor(kind, schema) {
  const available = new Set(fieldsOf(schema));
  const seen = new Set();
  const groups = (INSPECT_GROUPS[kind] ?? []).map((group) => {
    const fields = group.fields.filter((field) => {
      if (!available.has(field) || seen.has(field)) return false;
      seen.add(field);
      return true;
    });
    return { id: group.id, title: group.title, prose: Boolean(group.prose), fields };
  });

  const other = [...available].filter((field) => !seen.has(field));
  if (other.length) {
    groups.push({ id: "other", title: "Other", prose: false, fields: other });
  }
  return groups;
}
