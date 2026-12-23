use std::f64::consts::PI;

use serde::{Deserialize, Serialize};

use super::CalculationStep;
use crate::domain::model::{SectionShape, SteelMaterial, SteelSection};
use crate::domain::solver::ForceStation;

const PHI_B: f64 = 0.90;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct FlexureCheck {
    pub phi_mn_x: f64,
    pub phi_mn_y: f64,
    pub mp_x: f64,
    pub lp_m: f64,
    pub lr_m: f64,
    pub rts_m: f64,
    pub cb: f64,
    pub lb_m: f64,
    pub governing_state_x: String,
    pub governing_state_y: String,
    pub steps: Vec<CalculationStep>,
}

/// Computes the lateral-torsional buckling modification factor `Cb` per SNI 1729:2020 Eq. F1-1:
/// `Cb = 12.5 * Mmax / (2.5*Mmax + 3*Ma + 4*Mb + 3*Mc) >= 1.0`.
pub fn compute_cb(stations: &[ForceStation]) -> f64 {
    if stations.len() < 2 {
        return 1.0;
    }
    let m_max = stations
        .iter()
        .map(|s| s.moment_m3.abs())
        .fold(0.0_f64, f64::max);
    if m_max <= 1.0e-9 {
        return 1.0;
    }
    let interp = |rel: f64| -> f64 {
        let mut prev = &stations[0];
        for st in stations.iter().skip(1) {
            if st.rel_x >= rel {
                let span = st.rel_x - prev.rel_x;
                if span <= 1.0e-12 {
                    return st.moment_m3.abs();
                }
                let t = (rel - prev.rel_x) / span;
                return (prev.moment_m3 + (st.moment_m3 - prev.moment_m3) * t).abs();
            }
            prev = st;
        }
        stations.last().map(|s| s.moment_m3.abs()).unwrap_or(0.0)
    };
    let ma = interp(0.25);
    let mb = interp(0.50);
    let mc = interp(0.75);
    let denom = 2.5 * m_max + 3.0 * ma + 4.0 * mb + 3.0 * mc;
    if denom <= 1.0e-12 {
        1.0
    } else {
        (12.5 * m_max / denom).max(1.0)
    }
}

/// Evaluates nominal and factored flexural capacities (`phi*Mnx`, `phi*Mny`) per SNI 1729:2020 Chapter F.
pub fn check_flexure(mat: &SteelMaterial, sec: &SteelSection, lb_m: f64, cb: f64) -> FlexureCheck {
    let e = mat.e_pa;
    let fy = mat.fy_pa;
    let p = &sec.props;
    let cb = cb.max(1.0);
    let lb = lb_m.max(0.0);
    let mut steps = Vec::new();

    match sec.shape {
        SectionShape::WideFlange { d: _, bf, tw, tf, r: _ } => {
            let mp_x = fy * p.zx;
            let lp_m = 1.76 * p.ry * (e / fy).sqrt();
            let rts_m = if p.sx > 0.0 {
                ((p.iy * p.cw).sqrt() / p.sx).sqrt()
            } else {
                p.ry
            };
            let c = 1.0; // doubly symmetric I-shape
            let jc = if p.sx > 0.0 && p.ho > 0.0 {
                p.j * c / (p.sx * p.ho)
            } else {
                0.0
            };
            let q = 0.7 * fy / e;
            let lr_m = 1.95 * rts_m / q * (jc + (jc * jc + 6.76 * q * q).sqrt()).sqrt();

            // Major axis yielding + LTB (Ch. F2.2)
            let (mut mn_x, mut state_x) = if lb <= lp_m {
                (mp_x, "Yielding (Lb <= Lp)".to_string())
            } else if lb <= lr_m {
                let m_ltb = cb * (mp_x - (mp_x - 0.7 * fy * p.sx) * (lb - lp_m) / (lr_m - lp_m));
                (m_ltb.min(mp_x), "Inelastic LTB (Lp < Lb <= Lr)".to_string())
            } else {
                let slend = lb / rts_m.max(1.0e-12);
                let fcr = cb * PI * PI * e / (slend * slend)
                    * (1.0 + 0.078 * jc * slend * slend).sqrt();
                ((fcr * p.sx).min(mp_x), "Elastic LTB (Lb > Lr)".to_string())
            };

            steps.push(CalculationStep {
                clause: "SNI 1729:2020 F2-1..F2-6".to_string(),
                label: "Major-axis LTB parameters".to_string(),
                formula: "Lp = 1.76*ry*sqrt(E/Fy), Lr = 1.95*rts*(E/0.7Fy)*sqrt(Jc + sqrt(Jc^2 + 6.76*(0.7Fy/E)^2))".to_string(),
                value: format!(
                    "Mp={:.2} kNm, Lp={:.3} m, Lr={:.3} m, rts={:.1} mm, Cb={:.2}, Lb={:.2} m",
                    mp_x / 1.0e3,
                    lp_m,
                    lr_m,
                    rts_m * 1.0e3,
                    cb,
                    lb
                ),
            });

            // Flange local buckling check (Ch. F3.2)
            let lam_f = bf / (2.0 * tf.max(1.0e-12));
            let lam_pf = 0.38 * (e / fy).sqrt();
            let lam_rf = 1.0 * (e / fy).sqrt();
            if lam_f > lam_pf {
                let mn_flb = if lam_f <= lam_rf {
                    mp_x - (mp_x - 0.7 * fy * p.sx) * (lam_f - lam_pf) / (lam_rf - lam_pf)
                } else {
                    let h_tw = p.h_web / tw.max(1.0e-12);
                    let kc = (4.0 / h_tw.max(1.0e-6).sqrt()).clamp(0.35, 0.76);
                    0.9 * e * kc * p.sx / (lam_f * lam_f)
                };
                if mn_flb < mn_x {
                    mn_x = mn_flb;
                    state_x = if lam_f <= lam_rf {
                        "Flange Local Buckling (Noncompact)".to_string()
                    } else {
                        "Flange Local Buckling (Slender)".to_string()
                    };
                }
            }
            mn_x = mn_x.min(mp_x);

            // Minor axis bending (Ch. F6)
            let mpy = (fy * p.zy).min(1.6 * fy * p.sy);
            let (mn_y, state_y) = if lam_f <= lam_pf {
                (mpy, "Minor-axis Yielding".to_string())
            } else if lam_f <= lam_rf {
                let m = mpy - (mpy - 0.7 * fy * p.sy) * (lam_f - lam_pf) / (lam_rf - lam_pf);
                (m.min(mpy), "Minor-axis FLB (Noncompact)".to_string())
            } else {
                let fcr = 0.69 * e / (lam_f * lam_f);
                ((fcr * p.sy).min(mpy), "Minor-axis FLB (Slender)".to_string())
            };

            let phi_mn_x = PHI_B * mn_x;
            let phi_mn_y = PHI_B * mn_y;

            steps.push(CalculationStep {
                clause: "SNI 1729:2020 F2 / F3 / F6".to_string(),
                label: "Factored flexural capacity".to_string(),
                formula: "phi_b = 0.90, phi*Mn = 0.90 * min(Mp, Mn_LTB, Mn_FLB)".to_string(),
                value: format!(
                    "phi*Mnx={:.2} kNm ({state_x}), phi*Mny={:.2} kNm ({state_y})",
                    phi_mn_x / 1.0e3,
                    phi_mn_y / 1.0e3
                ),
            });

            FlexureCheck {
                phi_mn_x,
                phi_mn_y,
                mp_x,
                lp_m,
                lr_m,
                rts_m,
                cb,
                lb_m: lb,
                governing_state_x: state_x,
                governing_state_y: state_y,
                steps,
            }
        }
        SectionShape::HollowRect { d, b, t } => {
            let mp_x = fy * p.zx;
            let mpy = fy * p.zy;
            let lam_f = (b - 3.0 * t).max(0.0) / t.max(1.0e-12);
            let lam_pf = 1.12 * (e / fy).sqrt();
            let lam_rf = 1.40 * (e / fy).sqrt();
            let mn_x = if lam_f <= lam_pf {
                mp_x
            } else if lam_f <= lam_rf {
                mp_x - (mp_x - fy * p.sx) * (3.57 * lam_f * (fy / e).sqrt() - 4.0).max(0.0)
            } else {
                fy * p.sx * 0.85
            };
            let lam_w = (d - 3.0 * t).max(0.0) / t.max(1.0e-12);
            let mn_y = if lam_w <= lam_pf { mpy } else { fy * p.sy * 0.9 };
            let phi_mn_x = PHI_B * mn_x.min(mp_x);
            let phi_mn_y = PHI_B * mn_y.min(mpy);
            steps.push(CalculationStep {
                clause: "SNI 1729:2020 Ch. F7".to_string(),
                label: "Hollow rectangular section flexure".to_string(),
                formula: "phi*Mn = 0.90 * Mn (yielding / FLB)".to_string(),
                value: format!("phi*Mnx={:.2} kNm, phi*Mny={:.2} kNm", phi_mn_x / 1.0e3, phi_mn_y / 1.0e3),
            });
            FlexureCheck {
                phi_mn_x,
                phi_mn_y,
                mp_x,
                lp_m: 0.0,
                lr_m: 0.0,
                rts_m: p.ry,
                cb,
                lb_m: lb,
                governing_state_x: if lam_f <= lam_pf { "Yielding" } else { "FLB" }.to_string(),
                governing_state_y: if lam_w <= lam_pf { "Yielding" } else { "FLB" }.to_string(),
                steps,
            }
        }
        SectionShape::Pipe { d, t } => {
            let mp_x = fy * p.zx;
            let dt = d / t.max(1.0e-12);
            let mn = if dt <= 0.07 * e / fy {
                mp_x
            } else if dt <= 0.31 * e / fy {
                (0.021 * e / dt + fy) * p.sx
            } else {
                0.33 * e / dt * p.sx
            }
            .min(mp_x);
            let phi_mn = PHI_B * mn;
            steps.push(CalculationStep {
                clause: "SNI 1729:2020 Ch. F8".to_string(),
                label: "Round HSS flexure".to_string(),
                formula: "phi*Mn = 0.90 * Mn (D/t compactness)".to_string(),
                value: format!("D/t={dt:.1}, phi*Mn={:.2} kNm", phi_mn / 1.0e3),
            });
            FlexureCheck {
                phi_mn_x: phi_mn,
                phi_mn_y: phi_mn,
                mp_x,
                lp_m: 0.0,
                lr_m: 0.0,
                rts_m: p.ry,
                cb,
                lb_m: lb,
                governing_state_x: if dt <= 0.07 * e / fy { "Yielding" } else { "Local Buckling" }.to_string(),
                governing_state_y: if dt <= 0.07 * e / fy { "Yielding" } else { "Local Buckling" }.to_string(),
                steps,
            }
        }
        SectionShape::Channel { d: _, bf: _, tw: _, tf: _ } => {
            let mp_x = fy * p.zx;
            let lp_m = 1.76 * p.ry * (e / fy).sqrt();
            let rts_m = if p.sx > 0.0 {
                ((p.iy * p.cw).sqrt() / p.sx).sqrt().max(p.ry)
            } else {
                p.ry
            };
            let q = 0.7 * fy / e;
            let jc = if p.sx > 0.0 && p.ho > 0.0 {
                p.j / (p.sx * p.ho)
            } else {
                0.0
            };
            let lr_m = 1.95 * rts_m / q * (jc + (jc * jc + 6.76 * q * q).sqrt()).sqrt();
            let mn_x = if lb <= lp_m {
                mp_x
            } else if lb <= lr_m {
                (cb * (mp_x - (mp_x - 0.7 * fy * p.sx) * (lb - lp_m) / (lr_m - lp_m))).min(mp_x)
            } else {
                let slend = lb / rts_m.max(1.0e-12);
                (cb * PI * PI * e / (slend * slend) * (1.0 + 0.078 * jc * slend * slend).sqrt() * p.sx)
                    .min(mp_x)
            };
            let mn_y = (fy * p.zy).min(1.6 * fy * p.sy);
            let phi_mn_x = PHI_B * mn_x;
            let phi_mn_y = PHI_B * mn_y;
            steps.push(CalculationStep {
                clause: "SNI 1729:2020 Ch. F2 / F6".to_string(),
                label: "Channel flexure".to_string(),
                formula: "phi*Mn = 0.90 * min(Mp, Mn_LTB)".to_string(),
                value: format!("phi*Mnx={:.2} kNm, phi*Mny={:.2} kNm", phi_mn_x / 1.0e3, phi_mn_y / 1.0e3),
            });
            FlexureCheck {
                phi_mn_x,
                phi_mn_y,
                mp_x,
                lp_m,
                lr_m,
                rts_m,
                cb,
                lb_m: lb,
                governing_state_x: if lb <= lp_m { "Yielding" } else { "LTB" }.to_string(),
                governing_state_y: "Yielding".to_string(),
                steps,
            }
        }
        SectionShape::Angle { d, b, t } => {
            let mp_x = (1.5 * fy * p.sx).min(fy * p.zx);
            let mpy = (1.5 * fy * p.sy).min(fy * p.zy);
            let bt = d.max(b) / t.max(1.0e-12);
            let lam_pf = 0.54 * (e / fy).sqrt();
            let lam_rf = 0.91 * (e / fy).sqrt();
            let factor = if bt <= lam_pf {
                1.0
            } else if bt <= lam_rf {
                1.0 - 0.30 * (bt - lam_pf) / (lam_rf - lam_pf)
            } else {
                0.70
            };
            let phi_mn_x = PHI_B * mp_x * factor;
            let phi_mn_y = PHI_B * mpy * factor;
            steps.push(CalculationStep {
                clause: "SNI 1729:2020 Ch. F10".to_string(),
                label: "Single angle flexure".to_string(),
                formula: "phi*Mn = 0.90 * min(1.5*Fy*S, Fy*Z) * local_factor".to_string(),
                value: format!("b/t={bt:.1}, phi*Mnx={:.2} kNm", phi_mn_x / 1.0e3),
            });
            FlexureCheck {
                phi_mn_x,
                phi_mn_y,
                mp_x,
                lp_m: 0.0,
                lr_m: 0.0,
                rts_m: p.ry,
                cb,
                lb_m: lb,
                governing_state_x: "Yielding / LLB".to_string(),
                governing_state_y: "Yielding / LLB".to_string(),
                steps,
            }
        }
    }
}
