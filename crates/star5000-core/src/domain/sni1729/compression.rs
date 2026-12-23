use std::f64::consts::PI;

use serde::{Deserialize, Serialize};

use super::CalculationStep;
use crate::domain::model::{MemberRole, SteelMaterial, SteelSection, StructuralModel};

const PHI_C: f64 = 0.90;
const PHI_T: f64 = 0.90;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct CompressionCheck {
    pub kx: f64,
    pub ky: f64,
    pub ga_x: f64,
    pub gb_x: f64,
    pub ga_y: f64,
    pub gb_y: f64,
    pub slenderness_x: f64,
    pub slenderness_y: f64,
    pub governing_slenderness: f64,
    pub fe_pa: f64,
    pub fcr_pa: f64,
    pub phi_pn_n: f64,
    pub phi_tn_n: f64,
    pub clause: String,
    pub steps: Vec<CalculationStep>,
}

/// Estimates column effective length factors `(Kx, Ky, GA_x, GB_x, GA_y, GB_y)` using the
/// Dumonteil unbraced moment-frame approximation matching SNI 1729:2020 alignment charts.
pub fn estimate_column_k_factors(
    model: &StructuralModel,
    member_idx: usize,
) -> (f64, f64, f64, f64, f64, f64) {
    let col = &model.members[member_idx];
    let g_at_joint = |joint_id: &str, axis_x: bool| -> f64 {
        let j = match model.find_joint(joint_id) {
            Some(j) => j,
            None => return 1.0,
        };
        // Check boundary rotational restraint (ry resists X-sway bending; rx resists Y-sway bending).
        let rot_fixed = if axis_x { j.restraint.ry } else { j.restraint.rx };
        let trans_fixed = j.restraint.ux && j.restraint.uy && j.restraint.uz;
        if trans_fixed && rot_fixed {
            return 1.0; // Fixed base per SNI/AISC Commentary C-A-7.2
        }
        if trans_fixed && !rot_fixed {
            return 10.0; // Pinned base
        }

        let mut sum_col = 0.0;
        let mut sum_beam = 0.0;
        for m in &model.members {
            if m.start_joint_id != joint_id && m.end_joint_id != joint_id {
                continue;
            }
            let (Some(ja), Some(jb), Some(sec)) = (
                model.find_joint(&m.start_joint_id),
                model.find_joint(&m.end_joint_id),
                model.find_section(&m.section_id),
            ) else {
                continue;
            };
            let dx = jb.x - ja.x;
            let dy = jb.y - ja.y;
            let dz = jb.z - ja.z;
            let len = (dx * dx + dy * dy + dz * dz).sqrt();
            if len <= 1.0e-6 {
                continue;
            }
            match m.role {
                MemberRole::Column => {
                    let ic = if axis_x { sec.props.ix } else { sec.props.iy };
                    sum_col += ic / len;
                }
                MemberRole::PrimaryBeam | MemberRole::SecondaryBeam => {
                    let along_axis = if axis_x {
                        dx.abs() >= dy.abs()
                    } else {
                        dy.abs() > dx.abs()
                    };
                    if along_axis {
                        sum_beam += sec.props.ix / len;
                    }
                }
                MemberRole::Brace => {}
            }
        }
        if sum_beam <= 1.0e-12 {
            10.0
        } else {
            (sum_col / sum_beam).clamp(0.1, 10.0)
        }
    };

    let ga_x = g_at_joint(&col.start_joint_id, true);
    let gb_x = g_at_joint(&col.end_joint_id, true);
    let ga_y = g_at_joint(&col.start_joint_id, false);
    let gb_y = g_at_joint(&col.end_joint_id, false);

    let k_dumonteil = |ga: f64, gb: f64| -> f64 {
        ((1.6 * ga * gb + 4.0 * (ga + gb) + 7.5) / (ga + gb + 7.5)).sqrt()
    };

    (
        k_dumonteil(ga_x, gb_x),
        k_dumonteil(ga_y, gb_y),
        ga_x,
        gb_x,
        ga_y,
        gb_y,
    )
}

/// Evaluates factored axial compression (`phi_c*Pn`, Ch. E3) and tension (`phi_t*Tn`, Ch. D2).
pub fn check_compression(
    mat: &SteelMaterial,
    sec: &SteelSection,
    length_m: f64,
    kx: f64,
    ky: f64,
    g_factors: (f64, f64, f64, f64),
) -> CompressionCheck {
    let e = mat.e_pa;
    let fy = mat.fy_pa;
    let p = &sec.props;

    let slenderness_x = kx * length_m / p.rx.max(1.0e-12);
    let slenderness_y = ky * length_m / p.ry.max(1.0e-12);
    let governing_slenderness = slenderness_x.max(slenderness_y).max(1.0e-6);

    let fe_pa = PI * PI * e / (governing_slenderness * governing_slenderness);
    let limit = 4.71 * (e / fy).sqrt();

    let (fcr_pa, clause) = if governing_slenderness <= limit {
        (0.658_f64.powf(fy / fe_pa) * fy, "SNI 1729:2020 E3-2".to_string())
    } else {
        (0.877 * fe_pa, "SNI 1729:2020 E3-3".to_string())
    };

    let phi_pn_n = PHI_C * fcr_pa * p.area;
    let phi_tn_n = PHI_T * fy * p.area;

    let steps = vec![CalculationStep {
        clause: clause.clone(),
        label: "Flexural buckling compression capacity".to_string(),
        formula: if governing_slenderness <= limit {
            "Fcr = 0.658^(Fy/Fe) * Fy, phi*Pn = 0.90 * Fcr * Ag"
        } else {
            "Fcr = 0.877 * Fe, phi*Pn = 0.90 * Fcr * Ag"
        }
        .to_string(),
        value: format!(
            "Kx={kx:.2}, Ky={ky:.2}, KL/r={governing_slenderness:.1} (lim={limit:.1}), Fe={:.1} MPa, Fcr={:.1} MPa, phi*Pn={:.2} kN",
            fe_pa / 1.0e6,
            fcr_pa / 1.0e6,
            phi_pn_n / 1.0e3
        ),
    }];

    CompressionCheck {
        kx,
        ky,
        ga_x: g_factors.0,
        gb_x: g_factors.1,
        ga_y: g_factors.2,
        gb_y: g_factors.3,
        slenderness_x,
        slenderness_y,
        governing_slenderness,
        fe_pa,
        fcr_pa,
        phi_pn_n,
        phi_tn_n,
        clause,
        steps,
    }
}
