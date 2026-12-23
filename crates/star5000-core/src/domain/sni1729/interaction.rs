use std::f64::consts::PI;

use serde::{Deserialize, Serialize};

use super::CalculationStep;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct AmplificationFactors {
    pub b1_x: f64,
    pub b1_y: f64,
    pub b2_x: f64,
    pub b2_y: f64,
    pub pe1_x: f64,
    pub pe1_y: f64,
    pub pe_story_x: f64,
    pub pe_story_y: f64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct InteractionCheck {
    pub pu_n: f64,
    pub mux_nm: f64,
    pub muy_nm: f64,
    pub pr_pc: f64,
    pub mr_mc_x: f64,
    pub mr_mc_y: f64,
    pub dcr: f64,
    pub equation_used: String,
    pub amplification: AmplificationFactors,
    pub steps: Vec<CalculationStep>,
}

/// Computes `B1` P-delta member amplification factor per SNI 1729:2020 Eq. A-8-3 (`K1 = 1.0`).
pub fn compute_b1(
    pu_comp_n: f64,
    e_pa: f64,
    inertia_m4: f64,
    length_m: f64,
    m1_end: f64,
    m2_end: f64,
    has_transverse_load: bool,
) -> (f64, f64) {
    let pe1 = PI * PI * e_pa * inertia_m4 / (length_m * length_m).max(1.0e-12);
    if pu_comp_n <= 0.0 {
        return (1.0, pe1);
    }
    let cm = if has_transverse_load {
        1.0
    } else {
        let (small, large) = if m1_end.abs() <= m2_end.abs() {
            (m1_end, m2_end)
        } else {
            (m2_end, m1_end)
        };
        if large.abs() <= 1.0e-9 {
            1.0
        } else {
            // Double curvature yields positive M1/M2 here in end-moment convention
            // (or standard AISC: positive = double curvature -> reduces Cm toward 0.4).
            (0.6 - 0.4 * (small / large)).clamp(0.4, 1.0)
        }
    };
    let ratio = (pu_comp_n / pe1).min(0.999);
    let b1 = (cm / (1.0 - ratio)).max(1.0);
    (b1, pe1)
}

/// Computes `B2` P-Delta story sway amplification factor per SNI 1729:2020 Eq. A-8-6.
///
/// `rm = 0.85` for moment frames. Returns `(b2, pe_story)`.
pub fn compute_b2(p_story_n: f64, story_height_m: f64, unit_shear_n: f64, drift_m: f64) -> (f64, f64) {
    if drift_m <= 1.0e-12 || unit_shear_n <= 0.0 || p_story_n <= 0.0 {
        return (1.0, f64::INFINITY);
    }
    let pe_story = 0.85 * unit_shear_n * story_height_m / drift_m;
    let ratio = (p_story_n / pe_story).min(0.999);
    let b2 = (1.0 / (1.0 - ratio)).max(1.0);
    (b2, pe_story)
}

/// Evaluates combined axial + biaxial bending interaction per SNI 1729:2020 Eq. H1-1a / H1-1b.
pub fn check_interaction(
    pu_n: f64,
    mux_nm: f64,
    muy_nm: f64,
    pc_n: f64,
    mcx_nm: f64,
    mcy_nm: f64,
    amplification: AmplificationFactors,
) -> InteractionCheck {
    let pr_pc = pu_n.abs() / pc_n.max(1.0e-9);
    let mr_mc_x = mux_nm.abs() / mcx_nm.max(1.0e-9);
    let mr_mc_y = muy_nm.abs() / mcy_nm.max(1.0e-9);

    let (dcr, equation_used) = if pr_pc >= 0.2 {
        (
            pr_pc + (8.0 / 9.0) * (mr_mc_x + mr_mc_y),
            "SNI 1729:2020 H1-1a".to_string(),
        )
    } else {
        (
            pr_pc / 2.0 + mr_mc_x + mr_mc_y,
            "SNI 1729:2020 H1-1b".to_string(),
        )
    };

    let steps = vec![CalculationStep {
        clause: equation_used.clone(),
        label: "Biaxial P-M interaction".to_string(),
        formula: if pr_pc >= 0.2 {
            "Pr/Pc + (8/9)*(Mrx/Mcx + Mry/Mcy) <= 1.0"
        } else {
            "Pr/(2*Pc) + (Mrx/Mcx + Mry/Mcy) <= 1.0"
        }
        .to_string(),
        value: format!(
            "Pu={:.2} kN, Mux={:.2} kNm, Muy={:.2} kNm, B1=({:.2},{:.2}), B2=({:.2},{:.2}) -> DCR={dcr:.3}",
            pu_n / 1.0e3,
            mux_nm / 1.0e3,
            muy_nm / 1.0e3,
            amplification.b1_x,
            amplification.b1_y,
            amplification.b2_x,
            amplification.b2_y
        ),
    }];

    InteractionCheck {
        pu_n,
        mux_nm,
        muy_nm,
        pr_pc,
        mr_mc_x,
        mr_mc_y,
        dcr,
        equation_used,
        amplification,
        steps,
    }
}
