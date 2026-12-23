use std::collections::{HashMap, HashSet, VecDeque};

use serde::{Deserialize, Serialize};

use super::model::StructuralModel;

const MIN_MEMBER_LENGTH_M: f64 = 1.0e-6;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum DiagnosticSeverity {
    Error,
    Warning,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum DiagnosticCode {
    EmptyModel,
    DuplicateId,
    ZeroLengthMember,
    MissingReference,
    InvalidProperty,
    InvalidLoad,
    MissingRestraint,
    DisconnectedSubframe,
    NoLoadCombinations,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct DiagnosticIssue {
    pub code: DiagnosticCode,
    pub severity: DiagnosticSeverity,
    pub message: String,
    pub recovery_hint: Option<String>,
    pub affected_ids: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct DiagnosticReport {
    pub is_valid: bool,
    pub issues: Vec<DiagnosticIssue>,
}

impl DiagnosticReport {
    fn from_issues(issues: Vec<DiagnosticIssue>) -> Self {
        let is_valid = !issues
            .iter()
            .any(|issue| issue.severity == DiagnosticSeverity::Error);
        Self { is_valid, issues }
    }
}

/// Runs pure structural integrity & stability diagnostics before running the solver.
pub fn run_preflight(model: &StructuralModel) -> DiagnosticReport {
    let mut issues = Vec::new();

    if model.joints.is_empty() || model.members.is_empty() {
        issues.push(DiagnosticIssue {
            code: DiagnosticCode::EmptyModel,
            severity: DiagnosticSeverity::Error,
            message: "Model must contain at least one joint and one frame member.".to_string(),
            recovery_hint: Some("LOAD_TEMPLATE".to_string()),
            affected_ids: Vec::new(),
        });
        return DiagnosticReport::from_issues(issues);
    }

    // Check duplicate IDs across joints, members, materials, sections, patterns, combinations.
    check_duplicates(&mut issues, "joint", model.joints.iter().map(|j| j.id.as_str()));
    check_duplicates(&mut issues, "member", model.members.iter().map(|m| m.id.as_str()));
    check_duplicates(
        &mut issues,
        "material",
        model.materials.iter().map(|m| m.id.as_str()),
    );
    check_duplicates(
        &mut issues,
        "section",
        model.sections.iter().map(|s| s.id.as_str()),
    );
    check_duplicates(
        &mut issues,
        "load pattern",
        model.load_patterns.iter().map(|p| p.id.as_str()),
    );
    check_duplicates(
        &mut issues,
        "load combination",
        model.combinations.iter().map(|c| c.id.as_str()),
    );

    // Validate material properties.
    for mat in &model.materials {
        if !(mat.e_pa > 0.0 && mat.e_pa.is_finite())
            || !(mat.nu >= 0.0 && mat.nu < 0.5 && mat.nu.is_finite())
            || !(mat.fy_pa > 0.0 && mat.fy_pa.is_finite())
            || !(mat.gamma_n_m3 >= 0.0 && mat.gamma_n_m3.is_finite())
        {
            issues.push(DiagnosticIssue {
                code: DiagnosticCode::InvalidProperty,
                severity: DiagnosticSeverity::Error,
                message: format!(
                    "Material '{}' has invalid mechanical properties (require E > 0, Fy > 0, 0 <= nu < 0.5, gamma >= 0).",
                    mat.id
                ),
                recovery_hint: Some("FIX_MATERIAL_PROPERTIES".to_string()),
                affected_ids: vec![mat.id.clone()],
            });
        }
    }

    // Validate section properties.
    for sec in &model.sections {
        let p = &sec.props;
        let ok = p.area > 0.0
            && p.ix > 0.0
            && p.iy > 0.0
            && p.j > 0.0
            && p.area.is_finite()
            && p.ix.is_finite()
            && p.iy.is_finite()
            && p.j.is_finite();
        if !ok {
            issues.push(DiagnosticIssue {
                code: DiagnosticCode::InvalidProperty,
                severity: DiagnosticSeverity::Error,
                message: format!(
                    "Section '{}' has non-positive or non-finite properties (require A, Ix, Iy, J > 0).",
                    sec.id
                ),
                recovery_hint: Some("FIX_SECTION_DIMENSIONS".to_string()),
                affected_ids: vec![sec.id.clone()],
            });
        }
    }

    let joint_map: HashMap<&str, usize> = model
        .joints
        .iter()
        .enumerate()
        .map(|(i, j)| (j.id.as_str(), i))
        .collect();
    let mat_set: HashSet<&str> = model.materials.iter().map(|m| m.id.as_str()).collect();
    let sec_set: HashSet<&str> = model.sections.iter().map(|s| s.id.as_str()).collect();
    let mem_set: HashSet<&str> = model.members.iter().map(|m| m.id.as_str()).collect();
    let pat_set: HashSet<&str> = model.load_patterns.iter().map(|p| p.id.as_str()).collect();

    // Build adjacency list over joints while checking member references & lengths.
    let mut adj: Vec<Vec<usize>> = vec![Vec::new(); model.joints.len()];
    let mut active_joints = vec![false; model.joints.len()];

    for member in &model.members {
        let i_opt = joint_map.get(member.start_joint_id.as_str()).copied();
        let j_opt = joint_map.get(member.end_joint_id.as_str()).copied();

        match (i_opt, j_opt) {
            (Some(i), Some(j)) => {
                active_joints[i] = true;
                active_joints[j] = true;
                adj[i].push(j);
                adj[j].push(i);

                let ji = &model.joints[i];
                let jj = &model.joints[j];
                let len = ((jj.x - ji.x).powi(2) + (jj.y - ji.y).powi(2) + (jj.z - ji.z).powi(2))
                    .sqrt();
                if i == j || !(len >= MIN_MEMBER_LENGTH_M && len.is_finite()) {
                    issues.push(DiagnosticIssue {
                        code: DiagnosticCode::ZeroLengthMember,
                        severity: DiagnosticSeverity::Error,
                        message: format!(
                            "Member '{}' has zero or invalid length ({len:.3e} m).",
                            member.id
                        ),
                        recovery_hint: Some("REMOVE_OR_FIX_MEMBER".to_string()),
                        affected_ids: vec![member.id.clone()],
                    });
                }
            }
            _ => {
                issues.push(DiagnosticIssue {
                    code: DiagnosticCode::MissingReference,
                    severity: DiagnosticSeverity::Error,
                    message: format!(
                        "Member '{}' references missing joint(s): '{}', '{}'.",
                        member.id, member.start_joint_id, member.end_joint_id
                    ),
                    recovery_hint: Some("FIX_MEMBER_JOINTS".to_string()),
                    affected_ids: vec![member.id.clone()],
                });
            }
        }

        if !mat_set.contains(member.material_id.as_str()) {
            issues.push(DiagnosticIssue {
                code: DiagnosticCode::MissingReference,
                severity: DiagnosticSeverity::Error,
                message: format!(
                    "Member '{}' references missing material '{}'.",
                    member.id, member.material_id
                ),
                recovery_hint: Some("ASSIGN_VALID_MATERIAL".to_string()),
                affected_ids: vec![member.id.clone(), member.material_id.clone()],
            });
        }

        if !sec_set.contains(member.section_id.as_str()) {
            issues.push(DiagnosticIssue {
                code: DiagnosticCode::MissingReference,
                severity: DiagnosticSeverity::Error,
                message: format!(
                    "Member '{}' references missing section '{}'.",
                    member.id, member.section_id
                ),
                recovery_hint: Some("ASSIGN_VALID_SECTION".to_string()),
                affected_ids: vec![member.id.clone(), member.section_id.clone()],
            });
        }
    }

    // Validate joint loads.
    for jl in &model.joint_loads {
        if !joint_map.contains_key(jl.joint_id.as_str()) {
            issues.push(DiagnosticIssue {
                code: DiagnosticCode::MissingReference,
                severity: DiagnosticSeverity::Error,
                message: format!("Joint load references missing joint '{}'.", jl.joint_id),
                recovery_hint: None,
                affected_ids: vec![jl.joint_id.clone()],
            });
        }
        if !pat_set.contains(jl.pattern_id.as_str()) {
            issues.push(DiagnosticIssue {
                code: DiagnosticCode::MissingReference,
                severity: DiagnosticSeverity::Error,
                message: format!(
                    "Joint load on '{}' references missing pattern '{}'.",
                    jl.joint_id, jl.pattern_id
                ),
                recovery_hint: None,
                affected_ids: vec![jl.joint_id.clone(), jl.pattern_id.clone()],
            });
        }
    }

    // Validate member distributed/trapezoidal loads.
    for ml in &model.member_loads {
        if !mem_set.contains(ml.member_id.as_str()) {
            issues.push(DiagnosticIssue {
                code: DiagnosticCode::MissingReference,
                severity: DiagnosticSeverity::Error,
                message: format!(
                    "Distributed load references missing member '{}'.",
                    ml.member_id
                ),
                recovery_hint: None,
                affected_ids: vec![ml.member_id.clone()],
            });
        }
        if !pat_set.contains(ml.pattern_id.as_str()) {
            issues.push(DiagnosticIssue {
                code: DiagnosticCode::MissingReference,
                severity: DiagnosticSeverity::Error,
                message: format!(
                    "Distributed load on '{}' references missing pattern '{}'.",
                    ml.member_id, ml.pattern_id
                ),
                recovery_hint: None,
                affected_ids: vec![ml.member_id.clone(), ml.pattern_id.clone()],
            });
        }
        if ml.stations.len() < 2 {
            issues.push(DiagnosticIssue {
                code: DiagnosticCode::InvalidLoad,
                severity: DiagnosticSeverity::Error,
                message: format!(
                    "Distributed load on member '{}' must define at least 2 stations.",
                    ml.member_id
                ),
                recovery_hint: None,
                affected_ids: vec![ml.member_id.clone()],
            });
        } else {
            let mut prev = -1.0;
            let mut bad = false;
            for st in &ml.stations {
                if !(st.rel_dist >= 0.0
                    && st.rel_dist <= 1.0
                    && st.rel_dist.is_finite()
                    && st.load_n_m.is_finite()
                    && st.rel_dist >= prev)
                {
                    bad = true;
                    break;
                }
                prev = st.rel_dist;
            }
            if bad {
                issues.push(DiagnosticIssue {
                    code: DiagnosticCode::InvalidLoad,
                    severity: DiagnosticSeverity::Error,
                    message: format!(
                        "Distributed load stations on member '{}' must be finite, sorted ascending, and within [0.0, 1.0].",
                        ml.member_id
                    ),
                    recovery_hint: None,
                    affected_ids: vec![ml.member_id.clone()],
                });
            }
        }
    }

    // Validate load combinations.
    if model.combinations.is_empty() {
        issues.push(DiagnosticIssue {
            code: DiagnosticCode::NoLoadCombinations,
            severity: DiagnosticSeverity::Error,
            message: "At least one load combination is required to run analysis.".to_string(),
            recovery_hint: Some("ADD_DEFAULT_COMBOS".to_string()),
            affected_ids: Vec::new(),
        });
    } else {
        for combo in &model.combinations {
            let mut used = HashSet::new();
            if !combo.factors.iter().any(|(_, v)| *v != 0.0)
                || combo.factors.iter().any(|(id, _)| !used.insert(id))
            {
                issues.push(DiagnosticIssue {
                    code: DiagnosticCode::InvalidLoad,
                    severity: DiagnosticSeverity::Error,
                    message: format!("Combination '{}' needs distinct patterns and a nonzero factor.", combo.name),
                    recovery_hint: None,
                    affected_ids: vec![combo.id.clone()],
                });
            }
            for (pat_id, factor) in &combo.factors {
                if !pat_set.contains(pat_id.as_str()) || !factor.is_finite() {
                    issues.push(DiagnosticIssue {
                        code: DiagnosticCode::MissingReference,
                        severity: DiagnosticSeverity::Error,
                        message: format!(
                            "Combination '{}' references invalid pattern '{}' or non-finite factor.",
                            combo.id, pat_id
                        ),
                        recovery_hint: None,
                        affected_ids: vec![combo.id.clone(), pat_id.clone()],
                    });
                }
            }
        }
    }

    // Check global minimum restraint count (3D rigid body has 6 modes).
    let total_restraints: usize = model
        .joints
        .iter()
        .map(|j| j.restraint.restrained_count())
        .sum();
    if total_restraints < 6 {
        issues.push(DiagnosticIssue {
            code: DiagnosticCode::MissingRestraint,
            severity: DiagnosticSeverity::Error,
            message: format!(
                "Insufficient boundary restraints ({total_restraints} restrained DOFs; at least 6 required for 3D stability)."
            ),
            recovery_hint: Some("AUTO_FIX_FIXED_SUPPORTS".to_string()),
            affected_ids: model
                .joints
                .iter()
                .filter(|j| j.restraint.restrained_count() > 0)
                .map(|j| j.id.clone())
                .collect(),
        });
    }

    // BFS connectivity check: every connected component containing members must have a support.
    let mut visited = vec![false; model.joints.len()];
    for start in 0..model.joints.len() {
        if visited[start] || !active_joints[start] {
            continue;
        }
        let mut queue = VecDeque::new();
        let mut component = Vec::new();
        let mut component_restraints = 0usize;
        visited[start] = true;
        queue.push_back(start);

        while let Some(u) = queue.pop_front() {
            component.push(model.joints[u].id.clone());
            component_restraints += model.joints[u].restraint.restrained_count();
            for &v in &adj[u] {
                if !visited[v] {
                    visited[v] = true;
                    queue.push_back(v);
                }
            }
        }

        if component_restraints == 0 {
            issues.push(DiagnosticIssue {
                code: DiagnosticCode::DisconnectedSubframe,
                severity: DiagnosticSeverity::Error,
                message: format!(
                    "Disconnected structural subframe containing {} joint(s) has no boundary restraints.",
                    component.len()
                ),
                recovery_hint: Some("AUTO_FIX_FIXED_SUPPORTS".to_string()),
                affected_ids: component,
            });
        }
    }

    DiagnosticReport::from_issues(issues)
}

fn check_duplicates<'a>(
    issues: &mut Vec<DiagnosticIssue>,
    kind: &str,
    ids: impl Iterator<Item = &'a str>,
) {
    let mut seen = HashSet::new();
    let mut dupes = Vec::new();
    for id in ids {
        if !seen.insert(id) {
            dupes.push(id.to_string());
        }
    }
    if !dupes.is_empty() {
        issues.push(DiagnosticIssue {
            code: DiagnosticCode::DuplicateId,
            severity: DiagnosticSeverity::Error,
            message: format!("Duplicate {kind} ID(s) detected: {}.", dupes.join(", ")),
            recovery_hint: None,
            affected_ids: dupes,
        });
    }
}
