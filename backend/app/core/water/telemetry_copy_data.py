"""Generated from data/telemetry-copy.json. Do not edit.

Change the catalog and run `make generate`.
"""

CATALOG: dict[str, dict[str, object]] = {
    "ENZYMATIC_ACID_DOSE_PRESCRIBED": {
        "message": "Mash acidification prescribed: {volume_ml:.2f} mL of {acid_medium} ({meq_total:.1f} mEq) required to shift mash from pH {ph_start:.2f} toward target pH {ph_target:.2f}; model predicts pH {ph_after:.2f} after dosing."
    },
    "ENZYMATIC_ALKALINE_DOSE_PRESCRIBED": {
        "message": "Mash buffering prescribed: {mass_g:.2f} g of {agent} ({meq_total:.1f} mEq) required to raise mash pH from {ph_start:.2f} toward target pH {ph_target:.2f}; model predicts pH {ph_after:.2f} after dosing."
    },
    "ENZYMATIC_MASH_PH_OPTIMAL": {
        "message": "Predicted mash pH ({predicted_ph:.2f}) is within the optimal enzymatic window ({optimal_low:.2f} - {optimal_high:.2f}). Optimal alpha/beta-amylase activity projected."
    },
    "ENZYMATIC_MASH_PH_OUT_OF_BOUNDS": {
        "message": "Predicted mash pH ({predicted_ph:.2f}) is {status} (optimal: {optimal_low:.2f} - {optimal_high:.2f}). Acid or alkaline correction prescribed."
    },
    "ENZYMATIC_SPARGE_ACID_NOT_REQUIRED": {
        "message": "No sparge acid: the treated HLT's residual alkalinity is {residual_alkalinity_ppm:.1f} ppm as CaCO3, at or below the target; the calcium and magnesium in the liquor offset the source alkalinity ({source_alkalinity_ppm:.1f} ppm)."
    },
    "ENZYMATIC_SPARGE_ACID_PRESCRIBED": {
        "message": "Sparge acidification prescribed: {volume_ml:.2f} mL of {acid_medium} ({meq_total:.1f} mEq) required to neutralize sparge alkalinity and cap pH at {target_ph:.2f}."
    },
    "GUARDRAIL_CALCIUM_ABOVE_CEILING": {
        "message": "Calcium {actual:.1f} ppm is above the {ceiling:.0f} ppm ceiling: the source contributes {source:.1f} ppm and the salts {added:.1f} ppm."
    },
    "GUARDRAIL_CALCIUM_BAND_OVERRIDDEN": {
        "message": "Calcium ceiling {ceiling:.1f} ppm is below the {floor:.1f} ppm floor; the band collapses to the floor. Raise the ceiling above the minimum."
    },
    "GUARDRAIL_CALCIUM_BELOW_FLOOR": {
        "message": "Calcium {actual:.1f} ppm is below the {floor:.0f} ppm floor."
    },
    "GUARDRAIL_CALCIUM_FLOOR_OVERRIDDEN": {
        "message": "User overrode Minimum Calcium Floor to {floor:.1f} ppm (below recommended {recommended_min:.0f} ppm baseline). Verify adequate yeast nutrients (zinc/amino acids) are added in the fermenter."
    },
    "GUARDRAIL_CALCIUM_FLOOR_UNREACHABLE": {
        "message": "Calcium floor unreachable with pinned flavor targets: Resulting Ca2+ ({actual:.1f} ppm) is below the {floor:.1f} ppm floor. Flavor equalities took precedence."
    },
    "GUARDRAIL_CHLORIDE_ABOVE_RECOMMENDED": {
        "message": "Chloride above the recommended maximum: Total Cl- reached {actual_cl:.1f} ppm (recommended max {limit:.0f} ppm). Table salt and calcium chloride raise it; malt-forward and hazy beers may go higher by design."
    },
    "GUARDRAIL_MAGNESIUM_TOXICITY_CEILING": {
        "message": "Magnesium above the recommended band: Total Mg2+ reached {actual_mg:.1f} ppm (recommended max: {recommended_max:.0f} ppm, hard max: {hard_max:.0f} ppm). Risk of astringent bitterness or laxative defect."
    },
    "GUARDRAIL_PH_MODEL_OUT_OF_RANGE": {
        "message": "Predicted mash pH ({predicted_ph:.2f}) is outside the model's calibrated band ({model_min:.1f} - {model_max:.1f}); treat it as indicative and re-check the target vector and alkalinity inputs."
    },
    "GUARDRAIL_SODIUM_ABOVE_RECOMMENDED": {
        "message": "Sodium above the recommended maximum: Total Na+ reached {actual_na:.1f} ppm (recommended max {limit:.0f} ppm). Table salt and baking soda raise it; Gose and stout may go higher by design."
    },
    "GUARDRAIL_SOURCE_CONTAMINANT_DETECTED": {
        "message": "Source water contaminant threshold exceeded: {ion_upper} is {actual:.2f} ppm (recommended max: {limit:.2f} ppm). Dilution with Reverse Osmosis (RO) water is strongly advised."
    },
    "GUARDRAIL_SULFATE_HARSHNESS_CEILING": {
        "message": "Sulfate harshness limit exceeded: Total SO4(2-) reached {actual_so4:.1f} ppm. Bitterness perception will likely turn dry, metallic, and astringent above {limit:.0f} ppm."
    },
    "OPERATIONAL_HLT_SURPLUS": {
        "message": "HLT surplus detected: Treated liquor exceeds sparge demand by {surplus_l:.2f} L. Surplus minerals will be left behind in the HLT.",
        "panel": "Surplus minerals will be left behind in the HLT."
    },
    "OPERATIONAL_SALT_DISSOLUTION_LIMIT": {
        "message": "Low salt solubility: Chalk (CaCO3) has extremely low solubility at room temperature. Ensure chalk is added directly to the mash tun with grains, or substitute Baking Soda/Pickling Lime."
    },
    "OPT_CLONE_CONSTRAINT_RELAXED": {
        "message": "Profile cloner relaxed calcium floor to locate mathematical fit."
    },
    "OPT_CLONE_WEIGHTED_COMPROMISE": {
        "message": "Profile compromise accepted: Prioritized enzymatic ions (Ca2+ error: {ca_error:+.1f} ppm, Alk error: {alk_error:+.1f} ppm); accepted variance on sensory counter-ions (Na+ error: {na_error:+.1f} ppm)."
    },
    "OPT_LP_LEXICOGRAPHIC_TIE_BREAK": {
        "message": "Gypsum-first pass applied: the dose prefers gypsum over Epsom salt, removing {epsom_saved_g_per_l:.3f} g/L of Epsom from the added-ion optimum."
    },
    "OPT_LP_RELAXATION_APPLIED": {
        "message": "Calcium band relaxed: the pinned flavor equalities cannot be met while holding calcium between the floor and the ceiling. Pinned SO4/Cl preserved."
    },
    "OPT_MINIMAL_MASS_ACHIEVED": {
        "message": "Optimal mineral dose identified: Total added salt mass is {total_mass_g:.2f} g ({dose_rate_g_l:.2f} g/L). Added mineral contribution to TDS: {added_tds_ppm:.1f} ppm."
    },
    "OPT_SPARSE_EQUALITIES_ONLY": {
        "message": "Sparse solve could not also meet the calcium minimum; the pinned equalities are preserved and the shortfall is reported."
    },
    "ROUTER_MODE_1_LINEAR_FLAVOR": {
        "message": "Routed to Linear Minimalist Engine (Mode 1: Flavor Balance). Order: satisfy the flavor equalities, hold the calcium band, prefer gypsum, minimize magnesium, then minimize added ion load."
    },
    "ROUTER_MODE_2_HYBRID_BUFFER": {
        "message": "Routed to Hybrid Optimization Engine (Mode 2: Ratio + Buffer). Objective: Minimizing flavor salts via Linear Programming while allocating structural alkalinity via {agent} and secondary acid neutralization."
    },
    "ROUTER_MODE_3_NONLINEAR_CLONE": {
        "message": "Routed to Non-Linear Cloner Engine (Mode 3: Profile Clone). Objective: Minimizing weighted sum of squared errors (SSE) across all 6 ions simultaneously."
    },
    "ROUTER_MODE_4_BASELINE_ONLY": {
        "message": "Routed to Baseline Water Correction Engine (Mode 4: Null Targets). Mineral salt dosing bypassed (0.0 g). Solving strictly for grist residual alkalinity, mash pH, and sparge acidification."
    },
    "ROUTER_MODE_5_CUSTOM_SPARSE": {
        "message": "Routed to Dynamic Sparse Linear Engine (Mode 5: Custom Permutation). Pinned targets: {pinned}; floating unconstrained: {floating}."
    },
    "TARGET_MASH_PH_MISSED": {
        "message": "Dose inversion missed the mash pH target (target {target_ph:.2f}, achieved {achieved_ph:.2f}). This is a solver defect; report the batch inputs."
    },
    "TARGET_MASH_PH_UNREACHABLE": {
        "variants": {
            "below_model_floor": "Mash pH target {target_ph:.2f} is at or below the model floor ({model_floor:.1f}); the model saturates there. The current correction neutralises all available alkalinity and predicts pH {predicted_ph:.2f}. Mitigations: choose a target above {model_floor:.1f}, increase grist acidity, or lower the Ca/Mg target.",
            "above_model_ceiling": "Mash pH target {target_ph:.2f} is above the model ceiling ({model_ceiling:.1f}); the model saturates there. The current vector predicts pH {predicted_ph:.2f} with no correction. Mitigations: choose a target below {model_ceiling:.1f}, or increase alkalinity/use a lower-acidity grist."
        }
    }
}
