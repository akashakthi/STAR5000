use std::collections::HashMap;
use std::time::Instant;

use nalgebra::{DMatrix, DVector, SMatrix, SVector, Vector3};
use serde::{Deserialize, Serialize};
use thiserror::Error;

use super::equilibrium::{accumulate_segment_global_resultant, check_equilibrium, EquilibriumCheck};
use super::forces::{evaluate_member_result, MemberResult};
use super::stiffness::{
    equivalent_nodal_loads_local, local_stiffness_matrix, project_member_loads_to_local,
    LocalAxes,
};
use crate::domain::model::{MemberDistributedLoad, StructuralModel};
use crate::domain::preflight::{run_preflight, DiagnosticReport};

const DEFAULT_STATIONS: usize = 21;

#[derive(Debug, Error)]
pub enum SolverError {
    #[error("Pre-flight validation failed with {} issue(s).", .0.issues.len())]
    PreflightFailed(DiagnosticReport),

    #[error("Structural stiffness matrix is singular or ill-conditioned for combination '{combo_id}' (min pivot ratio: {min_pivot_ratio:.3e}).")]
    SingularMatrix {
        combo_id: String,
        min_pivot_ratio: f64,
    },

    #[error("Invalid load definition: {0}")]
    InvalidLoad(String),
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct JointResult {
    pub joint_id: String,
    /// Global displacements `[ux, uy, uz, rx, ry, rz]` (`m`, `rad`).
    pub disp: [f64; 6],
    /// Global support reactions `[Rx, Ry, Rz, Mx, My, Mz]` (`N`, `N*m`).
    pub reaction: [f64; 6],
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ComboAnalysisResult {
    pub combo_id: String,
    pub combo_name: String,
    pub joints: Vec<JointResult>,
    pub members: Vec<MemberResult>,
    pub equilibrium: EquilibriumCheck,
    pub max_translation_m: f64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct EnvelopeMemberForces {
    pub member_id: String,
    pub max_abs_n: f64,
    pub max_abs_v2: f64,
    pub max_abs_v3: f64,
    pub max_abs_t: f64,
    pub max_abs_m2: f64,
    pub max_abs_m3: f64,
    pub governing_combo_m3: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct AnalysisResults {
    pub combos: Vec<ComboAnalysisResult>,
    pub envelope: Vec<EnvelopeMemberForces>,
    pub solve_time_ms: f64,
}

struct PreparedMember {
    index: usize,
    dof_ids: [usize; 12],
    axes: LocalAxes,
    k_local: SMatrix<f64, 12, 12>,
    t_mat: SMatrix<f64, 12, 12>,
    e_pa: f64,
    start_pos: [f64; 3],
}

/// Runs the exact 6-DOF/node 3D Direct Stiffness Method solver across all load combinations.
///
/// Factorizes `[K_ff]` **once** using `nalgebra` LU decomposition with partial pivoting and
/// reuses the factorization for every load combination.
pub fn run_analysis(model: &StructuralModel) -> Result<AnalysisResults, SolverError> {
    let start_clock = Instant::now();

    let preflight = run_preflight(model);
    if !preflight.is_valid {
        return Err(SolverError::PreflightFailed(preflight));
    }

    let n_joints = model.joints.len();
    let n_dofs = n_joints * 6;
    let joint_idx_map: HashMap<&str, usize> = model
        .joints
        .iter()
        .enumerate()
        .map(|(i, j)| (j.id.as_str(), i))
        .collect();

    // Group distributed loads by member index for fast lookup across combos.
    let mut member_loads_by_member: Vec<Vec<&MemberDistributedLoad>> =
        vec![Vec::new(); model.members.len()];
    let member_idx_map: HashMap<&str, usize> = model
        .members
        .iter()
        .enumerate()
        .map(|(i, m)| (m.id.as_str(), i))
        .collect();
    for ml in &model.member_loads {
        if let Some(&mi) = member_idx_map.get(ml.member_id.as_str()) {
            member_loads_by_member[mi].push(ml);
        }
    }

    // Assemble global stiffness matrix [K] once.
    let mut k_global = DMatrix::<f64>::zeros(n_dofs, n_dofs);
    let mut prepared = Vec::with_capacity(model.members.len());

    for (mi, member) in model.members.iter().enumerate() {
        let ji = joint_idx_map[member.start_joint_id.as_str()];
        let jj = joint_idx_map[member.end_joint_id.as_str()];
        let start_joint = &model.joints[ji];
        let end_joint = &model.joints[jj];
        let start_pos = [start_joint.x, start_joint.y, start_joint.z];
        let end_pos = [end_joint.x, end_joint.y, end_joint.z];

        let mat = model.find_material(&member.material_id).expect("preflight validated");
        let sec = model.find_section(&member.section_id).expect("preflight validated");

        let axes = LocalAxes::from_endpoints(start_pos, end_pos, member.beta_rad);
        let k_local = local_stiffness_matrix(axes.length, mat.e_pa, mat.shear_modulus_pa(), &sec.props);
        let t_mat = axes.transformation_matrix_12();
        let k_elem_global = t_mat.transpose() * k_local * t_mat;

        let mut dof_ids = [0usize; 12];
        for k in 0..6 {
            dof_ids[k] = ji * 6 + k;
            dof_ids[6 + k] = jj * 6 + k;
        }

        for r in 0..12 {
            let gr = dof_ids[r];
            for c in 0..12 {
                k_global[(gr, dof_ids[c])] += k_elem_global[(r, c)];
            }
        }

        prepared.push(PreparedMember {
            index: mi,
            dof_ids,
            axes,
            k_local,
            t_mat,
            e_pa: mat.e_pa,
            start_pos,
        });
    }

    // Partition free vs restrained DOFs.
    let mut free_dofs = Vec::with_capacity(n_dofs);
    let mut is_restrained = vec![false; n_dofs];
    for (ji, joint) in model.joints.iter().enumerate() {
        let rest = joint.restraint.as_array();
        for k in 0..6 {
            let g = ji * 6 + k;
            if rest[k] {
                is_restrained[g] = true;
            } else {
                free_dofs.push(g);
            }
        }
    }

    // Factorize [K_ff] ONCE using LU decomposition with partial pivoting.
    let n_free = free_dofs.len();
    let lu_opt = if n_free > 0 {
        let mut k_ff = DMatrix::<f64>::zeros(n_free, n_free);
        for (ri, &gr) in free_dofs.iter().enumerate() {
            for (ci, &gc) in free_dofs.iter().enumerate() {
                k_ff[(ri, ci)] = k_global[(gr, gc)];
            }
        }
        let lu = k_ff.lu();
        let u = lu.u();
        let max_diag = (0..n_free)
            .map(|i| u[(i, i)].abs())
            .fold(0.0_f64, f64::max);
        let min_diag = (0..n_free)
            .map(|i| u[(i, i)].abs())
            .fold(f64::INFINITY, f64::min);
        let ratio = if max_diag > 0.0 {
            min_diag / max_diag
        } else {
            0.0
        };
        if max_diag == 0.0 || !ratio.is_finite() || ratio < 1.0e-12 {
            return Err(SolverError::SingularMatrix {
                combo_id: model
                    .combinations
                    .first()
                    .map(|c| c.id.clone())
                    .unwrap_or_default(),
                min_pivot_ratio: ratio,
            });
        }
        Some(lu)
    } else {
        None
    };

    // Solve each load combination.
    let mut combo_results = Vec::with_capacity(model.combinations.len());

    for combo in &model.combinations {
        let factor_map: HashMap<&str, f64> = combo
            .factors
            .iter()
            .map(|(pid, f)| (pid.as_str(), *f))
            .collect();

        // Total self-weight multiplier across all patterns in this combo.
        let sw_factor: f64 = model
            .load_patterns
            .iter()
            .filter_map(|p| factor_map.get(p.id.as_str()).map(|f| f * p.self_weight_multiplier))
            .sum();

        let mut f_global = DVector::<f64>::zeros(n_dofs);
        let mut applied_force = [0.0_f64; 3];
        let mut applied_moment = [0.0_f64; 3];

        // Concentrated nodal loads.
        for jl in &model.joint_loads {
            if let Some(&fac) = factor_map.get(jl.pattern_id.as_str()) {
                let ji = joint_idx_map[jl.joint_id.as_str()];
                let j = &model.joints[ji];
                let fx = jl.fx * fac;
                let fy = jl.fy * fac;
                let fz = jl.fz * fac;
                let mx = jl.mx * fac;
                let my = jl.my * fac;
                let mz = jl.mz * fac;

                f_global[ji * 6] += fx;
                f_global[ji * 6 + 1] += fy;
                f_global[ji * 6 + 2] += fz;
                f_global[ji * 6 + 3] += mx;
                f_global[ji * 6 + 4] += my;
                f_global[ji * 6 + 5] += mz;

                let r = Vector3::new(j.x, j.y, j.z);
                let fv = Vector3::new(fx, fy, fz);
                let mv = r.cross(&fv) + Vector3::new(mx, my, mz);
                applied_force[0] += fx;
                applied_force[1] += fy;
                applied_force[2] += fz;
                applied_moment[0] += mv.x;
                applied_moment[1] += mv.y;
                applied_moment[2] += mv.z;
            }
        }

        // Equivalent nodal loads from member distributed/trapezoidal loads & self-weight.
        let mut member_segments = Vec::with_capacity(prepared.len());
        let mut member_feq_local = Vec::with_capacity(prepared.len());

        for pm in &prepared {
            let member = &model.members[pm.index];
            let mat = model.find_material(&member.material_id).expect("preflight validated");
            let sec = model.find_section(&member.section_id).expect("preflight validated");
            let factored_loads: Vec<(&MemberDistributedLoad, f64)> = member_loads_by_member
                [pm.index]
                .iter()
                .filter_map(|ml| factor_map.get(ml.pattern_id.as_str()).map(|f| (*ml, *f)))
                .collect();

            let segments =
                project_member_loads_to_local(&pm.axes, mat, &sec.props, sw_factor, &factored_loads);
            let feq_local = equivalent_nodal_loads_local(pm.axes.length, &segments);
            let feq_global = pm.t_mat.transpose() * feq_local;

            for r in 0..12 {
                f_global[pm.dof_ids[r]] += feq_global[r];
            }

            accumulate_segment_global_resultant(
                pm.start_pos,
                &pm.axes,
                &segments,
                &mut applied_force,
                &mut applied_moment,
            );

            member_segments.push(segments);
            member_feq_local.push(feq_local);
        }

        // Solve [K_ff] * {d_f} = {f_f}.
        let mut d_global = DVector::<f64>::zeros(n_dofs);
        if let Some(lu) = &lu_opt {
            let mut f_ff = DVector::<f64>::zeros(n_free);
            for (ri, &gr) in free_dofs.iter().enumerate() {
                f_ff[ri] = f_global[gr];
            }
            let d_ff = lu.solve(&f_ff).ok_or_else(|| SolverError::SingularMatrix {
                combo_id: combo.id.clone(),
                min_pivot_ratio: 0.0,
            })?;
            for (ri, &gr) in free_dofs.iter().enumerate() {
                d_global[gr] = d_ff[ri];
            }
        }

        // Global reactions R = K * d - F_eq (only nonzero at restrained DOFs).
        let r_global = &k_global * &d_global - &f_global;

        let mut joints = Vec::with_capacity(n_joints);
        let mut reaction_force = [0.0_f64; 3];
        let mut reaction_moment = [0.0_f64; 3];
        let mut max_translation_m = 0.0_f64;

        for (ji, joint) in model.joints.iter().enumerate() {
            let mut disp = [0.0_f64; 6];
            let mut reaction = [0.0_f64; 6];
            for k in 0..6 {
                let g = ji * 6 + k;
                disp[k] = d_global[g];
                if is_restrained[g] {
                    reaction[k] = r_global[g];
                }
            }
            let t_mag = (disp[0].powi(2) + disp[1].powi(2) + disp[2].powi(2)).sqrt();
            max_translation_m = max_translation_m.max(t_mag);

            let pos = Vector3::new(joint.x, joint.y, joint.z);
            let rf = Vector3::new(reaction[0], reaction[1], reaction[2]);
            let rm = pos.cross(&rf) + Vector3::new(reaction[3], reaction[4], reaction[5]);
            for k in 0..3 {
                reaction_force[k] += reaction[k];
            }
            reaction_moment[0] += rm.x;
            reaction_moment[1] += rm.y;
            reaction_moment[2] += rm.z;

            joints.push(JointResult {
                joint_id: joint.id.clone(),
                disp,
                reaction,
            });
        }

        let equilibrium = check_equilibrium(
            applied_force,
            reaction_force,
            applied_moment,
            reaction_moment,
        );

        // Recover exact local member end forces and stations.
        let mut members = Vec::with_capacity(prepared.len());
        for pm in &prepared {
            let member = &model.members[pm.index];
            let sec = model.find_section(&member.section_id).expect("preflight validated");

            let mut d_elem_global = SVector::<f64, 12>::zeros();
            for r in 0..12 {
                d_elem_global[r] = d_global[pm.dof_ids[r]];
            }
            let d_local_vec = pm.t_mat * d_elem_global;
            let f_local_vec = pm.k_local * d_local_vec - member_feq_local[pm.index];

            let mut d_local = [0.0_f64; 12];
            let mut f_local = [0.0_f64; 12];
            for r in 0..12 {
                d_local[r] = d_local_vec[r];
                f_local[r] = f_local_vec[r];
            }

            let m_res = evaluate_member_result(
                &member.id,
                &pm.axes,
                pm.e_pa,
                &sec.props,
                &d_local,
                &f_local,
                &member_segments[pm.index],
                DEFAULT_STATIONS,
            );
            members.push(m_res);
        }

        combo_results.push(ComboAnalysisResult {
            combo_id: combo.id.clone(),
            combo_name: combo.name.clone(),
            joints,
            members,
            equilibrium,
            max_translation_m,
        });
    }

    // Build governing ENVELOPE across all load combinations.
    let mut envelope = Vec::with_capacity(model.members.len());
    for (mi, member) in model.members.iter().enumerate() {
        let mut env = EnvelopeMemberForces {
            member_id: member.id.clone(),
            max_abs_n: 0.0,
            max_abs_v2: 0.0,
            max_abs_v3: 0.0,
            max_abs_t: 0.0,
            max_abs_m2: 0.0,
            max_abs_m3: 0.0,
            governing_combo_m3: String::new(),
        };
        for c in &combo_results {
            let mr = &c.members[mi];
            env.max_abs_n = env.max_abs_n.max(mr.max_abs_n);
            env.max_abs_v2 = env.max_abs_v2.max(mr.max_abs_v2);
            env.max_abs_v3 = env.max_abs_v3.max(mr.max_abs_v3);
            env.max_abs_t = env.max_abs_t.max(mr.max_abs_t);
            env.max_abs_m2 = env.max_abs_m2.max(mr.max_abs_m2);
            if mr.max_abs_m3 >= env.max_abs_m3 {
                env.max_abs_m3 = mr.max_abs_m3;
                env.governing_combo_m3 = c.combo_name.clone();
            }
        }
        envelope.push(env);
    }

    let solve_time_ms = start_clock.elapsed().as_secs_f64() * 1000.0;

    Ok(AnalysisResults {
        combos: combo_results,
        envelope,
        solve_time_ms,
    })
}
