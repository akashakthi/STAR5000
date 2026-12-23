use serde::{Deserialize, Serialize};

use super::CalculationStep;
use crate::domain::model::{SectionShape, SteelMaterial, SteelSection};

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ShearCheck {
    pub phi_v: f64,
    pub cv1: f64,
    pub aw_m2: f64,
    pub vn_n: f64,
    pub phi_vn_n: f64,
    pub web_slenderness: f64,
    pub limit_224: f64,
    pub clause: String,
    pub steps: Vec<CalculationStep>,
}

/// Evaluates nominal and factored web shear capacity `phi_v * Vn` per SNI 1729:2020 Chapter G2.
pub fn check_shear(mat: &SteelMaterial, sec: &SteelSection) -> ShearCheck {
    let e = mat.e_pa;
    let fy = mat.fy_pa;
    let p = &sec.props;
    let limit_224 = 2.24 * (e / fy).sqrt();

    let (phi_v, cv1, aw_m2, web_slenderness, clause) = match sec.shape {
        SectionShape::WideFlange { d, bf: _, tw, tf: _, r: _ } => {
            let aw = d * tw;
            let h_tw = p.h_web / tw.max(1.0e-12);
            if h_tw <= limit_224 {
                (1.00, 1.00, aw, h_tw, "SNI 1729:2020 G2.1(a)".to_string())
            } else {
                let kv = 5.34;
                let cv1 = (1.10 * (kv * e / fy).sqrt() / h_tw).min(1.0);
                (0.90, cv1, aw, h_tw, "SNI 1729:2020 G2.1(b)".to_string())
            }
        }
        SectionShape::HollowRect { d, b: _, t } => {
            let h = (d - 3.0 * t).max(0.0);
            let aw = 2.0 * h * t;
            let h_tw = h / t.max(1.0e-12);
            let kv = 5.0;
            let lim = 1.10 * (kv * e / fy).sqrt();
            let cv = if h_tw <= lim { 1.0 } else { (lim / h_tw).min(1.0) };
            (0.90, cv, aw, h_tw, "SNI 1729:2020 G4".to_string())
        }
        SectionShape::Pipe { d, t } => {
            let aw = 0.5 * p.area;
            let dt = d / t.max(1.0e-12);
            (0.90, 1.0, aw, dt, "SNI 1729:2020 G5".to_string())
        }
        SectionShape::Channel { d, bf: _, tw, tf: _ } => {
            let aw = d * tw;
            let h_tw = p.h_web / tw.max(1.0e-12);
            let kv = 5.34;
            let lim = 1.10 * (kv * e / fy).sqrt();
            let cv = if h_tw <= lim { 1.0 } else { (lim / h_tw).min(1.0) };
            (0.90, cv, aw, h_tw, "SNI 1729:2020 G2.1(b)".to_string())
        }
        SectionShape::Angle { d, b: _, t } => {
            let aw = d * t;
            let bt = d / t.max(1.0e-12);
            let lim = 1.10 * (1.2 * e / fy).sqrt();
            let cv = if bt <= lim { 1.0 } else { (lim / bt).min(1.0) };
            (0.90, cv, aw, bt, "SNI 1729:2020 G3".to_string())
        }
    };

    let vn_n = 0.6 * fy * aw_m2 * cv1;
    let phi_vn_n = phi_v * vn_n;

    let steps = vec![CalculationStep {
        clause: clause.clone(),
        label: "Web shear capacity".to_string(),
        formula: "Vn = 0.6 * Fy * Aw * Cv1, phi_v * Vn".to_string(),
        value: format!(
            "h/tw={web_slenderness:.1} (lim={limit_224:.1}), Cv1={cv1:.3}, phi_v={phi_v:.2}, phi*Vn={:.2} kN",
            phi_vn_n / 1.0e3
        ),
    }];

    ShearCheck {
        phi_v,
        cv1,
        aw_m2,
        vn_n,
        phi_vn_n,
        web_slenderness,
        limit_224,
        clause,
        steps,
    }
}
