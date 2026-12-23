use serde::{Deserialize, Serialize};

use crate::domain::model::{MemberRole, StructuralModel};
use crate::domain::solver::AnalysisResults;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ServiceabilityCheck {
    pub max_beam_deflection_m: f64,
    pub beam_limit_m: f64,
    pub beam_dcr: f64,
    pub max_story_drift_ratio: f64,
    pub drift_limit_ratio: f64,
    pub drift_dcr: f64,
    pub passed: bool,
    pub governing_beam_id: String,
    pub governing_story: String,
}

/// Evaluates beam relative vertical deflection (`L/240`) and inter-story drift (`H/400`).
pub fn check_serviceability(
    model: &StructuralModel,
    analysis: &AnalysisResults,
) -> ServiceabilityCheck {
    let mut max_beam_def = 0.0_f64;
    let mut beam_limit = 0.0_f64;
    let mut beam_dcr = 0.0_f64;
    let mut governing_beam_id = String::new();

    for combo in &analysis.combos {
        for (mi, member) in model.members.iter().enumerate() {
            if !matches!(member.role, MemberRole::PrimaryBeam | MemberRole::SecondaryBeam) {
                continue;
            }
            let (Some(ja), Some(jb)) = (
                model.find_joint(&member.start_joint_id),
                model.find_joint(&member.end_joint_id),
            ) else {
                continue;
            };
            let len = ((jb.x - ja.x).powi(2) + (jb.y - ja.y).powi(2) + (jb.z - ja.z).powi(2)).sqrt();
            if len <= 1.0e-6 {
                continue;
            }
            let mr = &combo.members[mi];
            let uz_start = mr.stations.first().map(|s| s.disp_global[2]).unwrap_or(0.0);
            let uz_end = mr.stations.last().map(|s| s.disp_global[2]).unwrap_or(0.0);
            let sag = mr
                .stations
                .iter()
                .map(|s| {
                    let chord_z = uz_start + (uz_end - uz_start) * s.rel_x;
                    (s.disp_global[2] - chord_z).abs()
                })
                .fold(0.0_f64, f64::max);
            let limit = len / 240.0;
            let dcr = sag / limit;
            if dcr > beam_dcr {
                beam_dcr = dcr;
                max_beam_def = sag;
                beam_limit = limit;
                governing_beam_id = member.id.clone();
            }
        }
    }

    let drift_limit_ratio = 1.0 / 400.0;
    let mut max_story_drift_ratio = 0.0_f64;
    let mut governing_story = String::new();

    for combo in &analysis.combos {
        let mut joint_disp_map = std::collections::HashMap::new();
        for jr in &combo.joints {
            joint_disp_map.insert(jr.joint_id.as_str(), jr.disp);
        }
        for member in &model.members {
            if !matches!(member.role, MemberRole::Column) {
                continue;
            }
            let (Some(ja), Some(jb)) = (
                model.find_joint(&member.start_joint_id),
                model.find_joint(&member.end_joint_id),
            ) else {
                continue;
            };
            let h = (jb.z - ja.z).abs();
            if h <= 1.0e-6 {
                continue;
            }
            if let (Some(da), Some(db)) = (
                joint_disp_map.get(ja.id.as_str()),
                joint_disp_map.get(jb.id.as_str()),
            ) {
                let d_horiz = ((db[0] - da[0]).powi(2) + (db[1] - da[1]).powi(2)).sqrt();
                let ratio = d_horiz / h;
                if ratio > max_story_drift_ratio {
                    max_story_drift_ratio = ratio;
                    governing_story = format!("{} ({})", member.id, combo.combo_name);
                }
            }
        }
    }

    let drift_dcr = max_story_drift_ratio / drift_limit_ratio;
    let passed = beam_dcr <= 1.0 && drift_dcr <= 1.0;

    ServiceabilityCheck {
        max_beam_deflection_m: max_beam_def,
        beam_limit_m: beam_limit,
        beam_dcr,
        max_story_drift_ratio,
        drift_limit_ratio,
        drift_dcr,
        passed,
        governing_beam_id,
        governing_story,
    }
}
