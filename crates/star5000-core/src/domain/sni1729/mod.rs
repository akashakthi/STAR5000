pub mod compression;
pub mod flexure;
pub mod interaction;
pub mod serviceability;
pub mod shear;

use serde::{Deserialize, Serialize};

use self::compression::{check_compression, estimate_column_k_factors, CompressionCheck};
use self::flexure::{check_flexure, compute_cb, FlexureCheck};
use self::interaction::{check_interaction, compute_b1, compute_b2, AmplificationFactors, InteractionCheck};
use self::serviceability::{check_serviceability, ServiceabilityCheck};
use self::shear::{check_shear, ShearCheck};
use crate::domain::model::{JointLoad, LoadCombination, LoadPatternType, MemberRole, StructuralModel};
use crate::domain::solver::{run_analysis, AnalysisResults};

/// Single transparent equation trace item shown in the STAR5000 SNI Inspector panel.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct CalculationStep {
    pub clause: String,
    pub label: String,
    pub formula: String,
    pub value: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct DesignOptions {
    pub cb_override: Option<f64>,
    pub k_override: Option<(f64, f64)>,
    pub include_b2_amplification: bool,
}

impl Default for DesignOptions {
    fn default() -> Self {
        Self {
            cb_override: None,
            k_override: None,
            include_b2_amplification: true,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum DcrStatus {
    LowUtil,
    Safe,
    NearLimit,
    Fail,
}

impl DcrStatus {
    pub fn from_dcr(dcr: f64) -> Self {
        if dcr > 1.0 {
            Self::Fail
        } else if dcr >= 0.85 {
            Self::NearLimit
        } else if dcr >= 0.50 {
            Self::Safe
        } else {
            Self::LowUtil
        }
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct MemberDesignCheck {
    pub member_id: String,
    pub role: MemberRole,
    pub section_name: String,
    pub governing_combo: String,
    pub dcr_flexure: f64,
    pub dcr_shear: f64,
    pub dcr_axial: f64,
    pub dcr_interaction: f64,
    pub governing_dcr: f64,
    pub status: DcrStatus,
    pub demand_pu_n: f64,
    pub demand_vu_n: f64,
    pub demand_mux_nm: f64,
    pub demand_muy_nm: f64,
    pub phi_pn_n: f64,
    pub phi_vn_n: f64,
    pub phi_mnx_nm: f64,
    pub phi_mny_nm: f64,
    pub flexure: FlexureCheck,
    pub shear: ShearCheck,
    pub compression: CompressionCheck,
    pub interaction: InteractionCheck,
    pub steps: Vec<CalculationStep>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SniDesignReport {
    pub members: Vec<MemberDesignCheck>,
    pub serviceability: ServiceabilityCheck,
    pub max_dcr: f64,
    pub critical_member_id: String,
    pub safe_count: usize,
    pub fail_count: usize,
    pub all_passed: bool,
}

/// Computes elastic story stiffnesses `(k_x, k_y)` in `N/m` by solving unit lateral roof shear probes.
fn compute_story_stiffnesses(model: &StructuralModel) -> Vec<(f64, f64, f64, f64)> {
    // Returns Vec of (z_bot, z_top, k_story_x, k_story_y) per story.
    let mut z_levels: Vec<f64> = model.joints.iter().map(|j| j.z).collect();
    z_levels.sort_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));
    z_levels.dedup_by(|a, b| (*a - *b).abs() < 1.0e-4);

    if z_levels.len() < 2 {
        return Vec::new();
    }

    let mut probe_model = model.clone();
    probe_model.joint_loads.clear();
    probe_model.member_loads.clear();
    for p in &mut probe_model.load_patterns {
        p.self_weight_multiplier = 0.0;
    }
    let pat_x = "_PROBE_X".to_string();
    let pat_y = "_PROBE_Y".to_string();
    probe_model.load_patterns.push(crate::domain::model::LoadPattern {
        id: pat_x.clone(),
        name: pat_x.clone(),
        kind: LoadPatternType::Other,
        self_weight_multiplier: 0.0,
    });
    probe_model.load_patterns.push(crate::domain::model::LoadPattern {
        id: pat_y.clone(),
        name: pat_y.clone(),
        kind: LoadPatternType::Other,
        self_weight_multiplier: 0.0,
    });
    let z_top_all = *z_levels.last().unwrap();
    let roof_joints: Vec<String> = model
        .joints
        .iter()
        .filter(|j| (j.z - z_top_all).abs() < 1.0e-4)
        .map(|j| j.id.clone())
        .collect();
    let f_each = 1000.0 / roof_joints.len().max(1) as f64; // Total 1 kN unit lateral probe
    for jid in &roof_joints {
        probe_model.joint_loads.push(JointLoad {
            joint_id: jid.clone(),
            pattern_id: pat_x.clone(),
            fx: f_each,
            fy: 0.0,
            fz: 0.0,
            mx: 0.0,
            my: 0.0,
            mz: 0.0,
        });
        probe_model.joint_loads.push(JointLoad {
            joint_id: jid.clone(),
            pattern_id: pat_y.clone(),
            fx: 0.0,
            fy: f_each,
            fz: 0.0,
            mx: 0.0,
            my: 0.0,
            mz: 0.0,
        });
    }
    probe_model.combinations = vec![
        LoadCombination {
            id: "PX".to_string(),
            name: "PX".to_string(),
            factors: vec![(pat_x, 1.0)],
        },
        LoadCombination {
            id: "PY".to_string(),
            name: "PY".to_string(),
            factors: vec![(pat_y, 1.0)],
        },
    ];

    let Ok(res) = run_analysis(&probe_model) else {
        return Vec::new();
    };
    let avg_disp = |combo_idx: usize, z_target: f64, axis: usize| -> f64 {
        let vals: Vec<f64> = model
            .joints
            .iter()
            .enumerate()
            .filter(|(_, j)| (j.z - z_target).abs() < 1.0e-4)
            .map(|(ji, _)| res.combos[combo_idx].joints[ji].disp[axis])
            .collect();
        if vals.is_empty() {
            0.0
        } else {
            vals.iter().sum::<f64>() / vals.len() as f64
        }
    };

    let mut stories = Vec::new();
    for pair in z_levels.windows(2) {
        let z_bot = pair[0];
        let z_top = pair[1];
        let dx = (avg_disp(0, z_top, 0) - avg_disp(0, z_bot, 0)).abs();
        let dy = (avg_disp(1, z_top, 1) - avg_disp(1, z_bot, 1)).abs();
        let kx = if dx > 1.0e-12 { 1000.0 / dx } else { f64::INFINITY };
        let ky = if dy > 1.0e-12 { 1000.0 / dy } else { f64::INFINITY };
        stories.push((z_bot, z_top, kx, ky));
    }
    stories
}

/// Executes full SNI 1729:2020 (DFBK) structural steel design checks across all members and combos.
pub fn run_sni_design(
    model: &StructuralModel,
    analysis: &AnalysisResults,
    options: &DesignOptions,
) -> SniDesignReport {
    let story_stiff = if options.include_b2_amplification {
        compute_story_stiffnesses(model)
    } else {
        Vec::new()
    };

    // Determine which combos carry lateral wind/seismic load patterns (to separate Mnt vs Mlt cleanly).
    let lateral_pattern_ids: std::collections::HashSet<&str> = model
        .load_patterns
        .iter()
        .filter(|p| {
            matches!(
                p.kind,
                LoadPatternType::WindX | LoadPatternType::WindY | LoadPatternType::Seismic
            )
        })
        .map(|p| p.id.as_str())
        .collect();
    let combo_has_lateral: Vec<bool> = model
        .combinations
        .iter()
        .map(|c| {
            c.factors
                .iter()
                .any(|(pid, f)| f.abs() > 0.0 && lateral_pattern_ids.contains(pid.as_str()))
        })
        .collect();

    // Compute per-combo total story gravity load P_story for B2 calculation.
    let story_p_loads: Vec<Vec<f64>> = analysis
        .combos
        .iter()
        .map(|combo| {
            story_stiff
                .iter()
                .map(|&(z_bot, z_top, _, _)| {
                    let mid_z = 0.5 * (z_bot + z_top);
                    let mut p_sum = 0.0;
                    for (mi, m) in model.members.iter().enumerate() {
                        if !matches!(m.role, MemberRole::Column) {
                            continue;
                        }
                        if let (Some(ja), Some(jb)) = (
                            model.find_joint(&m.start_joint_id),
                            model.find_joint(&m.end_joint_id),
                        ) {
                            let m_mid_z = 0.5 * (ja.z + jb.z);
                            if (m_mid_z - mid_z).abs() < 0.25 * (z_top - z_bot).max(1.0) {
                                let mr = &combo.members[mi];
                                let comp = (-mr.stations[0].axial_n).max(0.0);
                                p_sum += comp;
                            }
                        }
                    }
                    p_sum
                })
                .collect()
        })
        .collect();

    let mut members_out = Vec::with_capacity(model.members.len());
    let mut max_dcr = 0.0_f64;
    let mut critical_member_id = String::new();
    let mut safe_count = 0usize;
    let mut fail_count = 0usize;

    for (mi, member) in model.members.iter().enumerate() {
        let mat = model.find_material(&member.material_id).expect("valid material");
        let sec = model.find_section(&member.section_id).expect("valid section");
        let ja = model.find_joint(&member.start_joint_id).expect("valid start joint");
        let jb = model.find_joint(&member.end_joint_id).expect("valid end joint");
        let length_m = ((jb.x - ja.x).powi(2) + (jb.y - ja.y).powi(2) + (jb.z - ja.z).powi(2)).sqrt();
        let lb_m = member.lb_m.unwrap_or(length_m);

        // Effective length factors for columns (1.0 default for beams).
        let (kx, ky, ga_x, gb_x, ga_y, gb_y) = if matches!(member.role, MemberRole::Column) {
            if let Some((ko_x, ko_y)) = options.k_override {
                (ko_x, ko_y, 0.0, 0.0, 0.0, 0.0)
            } else {
                estimate_column_k_factors(model, mi)
            }
        } else {
            (1.0, 1.0, 0.0, 0.0, 0.0, 0.0)
        };

        let shear = check_shear(mat, sec);
        let compression = check_compression(mat, sec, length_m, kx, ky, (ga_x, gb_x, ga_y, gb_y));

        // Locate story index for columns (used for B2).
        let story_idx_opt = if matches!(member.role, MemberRole::Column) {
            let m_mid_z = 0.5 * (ja.z + jb.z);
            story_stiff
                .iter()
                .position(|&(zb, zt, _, _)| m_mid_z >= zb - 1.0e-3 && m_mid_z <= zt + 1.0e-3)
        } else {
            None
        };

        let mut best: Option<MemberDesignCheck> = None;

        for (ci, combo) in analysis.combos.iter().enumerate() {
            let mr = &combo.members[mi];
            let cb = options
                .cb_override
                .unwrap_or_else(|| compute_cb(&mr.stations));
            let flexure = check_flexure(mat, sec, lb_m, cb);

            let is_sway_combo = combo_has_lateral.get(ci).copied().unwrap_or(false);
            let (b2_x, b2_y, pe_story_x, pe_story_y) =
                if options.include_b2_amplification && is_sway_combo {
                    if let Some(si) = story_idx_opt {
                        let (zb, zt, kx_s, ky_s) = story_stiff[si];
                        let h_s = zt - zb;
                        let p_s = story_p_loads[ci][si];
                        let (bx, px) = compute_b2(p_s, h_s, kx_s, 1.0);
                        let (by, py) = compute_b2(p_s, h_s, ky_s, 1.0);
                        (bx, by, px, py)
                    } else {
                        (1.0, 1.0, f64::INFINITY, f64::INFINITY)
                    }
                } else {
                    (1.0, 1.0, f64::INFINITY, f64::INFINITY)
                };

            let end_n_comp = mr
                .stations
                .iter()
                .map(|s| (-s.axial_n).max(0.0))
                .fold(0.0_f64, f64::max);
            let max_abs_n = mr.max_abs_n;
            let is_comp_gov = end_n_comp >= max_abs_n - 1.0e-6;
            let pc_cap = if is_comp_gov {
                compression.phi_pn_n
            } else {
                compression.phi_tn_n
            };

            let m1_x = mr.stations.first().map(|s| s.moment_m3).unwrap_or(0.0);
            let m2_x = mr.stations.last().map(|s| s.moment_m3).unwrap_or(0.0);
            let m1_y = mr.stations.first().map(|s| s.moment_m2).unwrap_or(0.0);
            let m2_y = mr.stations.last().map(|s| s.moment_m2).unwrap_or(0.0);

            let has_transverse = !matches!(member.role, MemberRole::Column);
            let (b1_x, pe1_x) = compute_b1(
                end_n_comp,
                mat.e_pa,
                sec.props.ix,
                length_m,
                m1_x,
                m2_x,
                has_transverse,
            );
            let (b1_y, pe1_y) = compute_b1(
                end_n_comp,
                mat.e_pa,
                sec.props.iy,
                length_m,
                m1_y,
                m2_y,
                has_transverse,
            );

            // For beams, avoid applying column story sway B2 to gravity midspan moments.
            let (amp_x, amp_y) = if matches!(member.role, MemberRole::Column) {
                (b1_x.max(b2_x), b1_y.max(b2_y))
            } else {
                (b1_x, b1_y)
            };

            let mux = mr.max_abs_m3 * amp_x;
            let muy = mr.max_abs_m2 * amp_y;
            let vu = mr.max_abs_v2.max(mr.max_abs_v3);
            let pu = max_abs_n;

            let amp = AmplificationFactors {
                b1_x,
                b1_y,
                b2_x,
                b2_y,
                pe1_x,
                pe1_y,
                pe_story_x,
                pe_story_y,
            };

            let interaction = check_interaction(
                pu,
                mux,
                muy,
                pc_cap,
                flexure.phi_mn_x,
                flexure.phi_mn_y,
                amp,
            );

            let dcr_flexure = (mux / flexure.phi_mn_x.max(1.0e-9))
                .max(muy / flexure.phi_mn_y.max(1.0e-9));
            let dcr_shear = vu / shear.phi_vn_n.max(1.0e-9);
            let dcr_axial = pu / pc_cap.max(1.0e-9);
            let dcr_interaction = interaction.dcr;

            let governing_dcr = if matches!(member.role, MemberRole::Column | MemberRole::Brace) {
                dcr_interaction.max(dcr_shear).max(dcr_axial)
            } else {
                dcr_flexure.max(dcr_shear).max(dcr_interaction)
            };

            let mut steps = Vec::new();
            steps.extend(flexure.steps.clone());
            steps.extend(shear.steps.clone());
            if matches!(member.role, MemberRole::Column | MemberRole::Brace) {
                steps.extend(compression.steps.clone());
            }
            steps.extend(interaction.steps.clone());

            let candidate = MemberDesignCheck {
                member_id: member.id.clone(),
                role: member.role,
                section_name: sec.name.clone(),
                governing_combo: combo.combo_name.clone(),
                dcr_flexure,
                dcr_shear,
                dcr_axial,
                dcr_interaction,
                governing_dcr,
                status: DcrStatus::from_dcr(governing_dcr),
                demand_pu_n: pu,
                demand_vu_n: vu,
                demand_mux_nm: mux,
                demand_muy_nm: muy,
                phi_pn_n: pc_cap,
                phi_vn_n: shear.phi_vn_n,
                phi_mnx_nm: flexure.phi_mn_x,
                phi_mny_nm: flexure.phi_mn_y,
                flexure,
                shear: shear.clone(),
                compression: compression.clone(),
                interaction,
                steps,
            };

            let replace = match &best {
                Some(prev) => candidate.governing_dcr > prev.governing_dcr,
                None => true,
            };
            if replace {
                best = Some(candidate);
            }
        }

        let res = best.expect("at least one load combination");
        if res.governing_dcr > max_dcr {
            max_dcr = res.governing_dcr;
            critical_member_id = res.member_id.clone();
        }
        if res.governing_dcr <= 1.0 {
            safe_count += 1;
        } else {
            fail_count += 1;
        }
        members_out.push(res);
    }

    let serviceability = check_serviceability(model, analysis);
    let all_passed = fail_count == 0 && serviceability.passed;

    SniDesignReport {
        members: members_out,
        serviceability,
        max_dcr,
        critical_member_id,
        safe_count,
        fail_count,
        all_passed,
    }
}
