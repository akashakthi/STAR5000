use nalgebra::Vector3;
use serde::{Deserialize, Serialize};

use super::stiffness::{LocalAxes, LocalLoadSegment};

/// Global static equilibrium verification comparing total applied loads against support reactions.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct EquilibriumCheck {
    pub applied_force: [f64; 3],
    pub reaction_force: [f64; 3],
    pub applied_moment: [f64; 3],
    pub reaction_moment: [f64; 3],
    pub max_force_diff_pct: f64,
    pub max_moment_diff_pct: f64,
    pub passed: bool,
}

/// Accumulates exact global force and moment resultants about `(0, 0, 0)` from a local load segment.
pub fn accumulate_segment_global_resultant(
    start_pos: [f64; 3],
    axes: &LocalAxes,
    segments: &[LocalLoadSegment],
    applied_force: &mut [f64; 3],
    applied_moment: &mut [f64; 3],
) {
    let r0 = Vector3::new(start_pos[0], start_pos[1], start_pos[2]);
    let e1 = Vector3::new(axes.e1[0], axes.e1[1], axes.e1[2]);

    for seg in segments {
        let dx = seg.x_end - seg.x_start;
        if dx <= 0.0 {
            continue;
        }
        let wa = Vector3::new(seg.w_start[0], seg.w_start[1], seg.w_start[2]);
        let wb = Vector3::new(seg.w_end[0], seg.w_end[1], seg.w_end[2]);

        // Force resultant in local coords.
        let fl = 0.5 * (wa + wb) * dx;
        let fg = axes.local_to_global([fl.x, fl.y, fl.z]);
        let fg_v = Vector3::new(fg[0], fg[1], fg[2]);

        // Exact first moment ∫_a^b t * w(t) dt along the segment.
        let a = seg.x_start;
        let dx2 = dx * dx;
        let first_mom_local = a * fl + dx2 * (wa / 6.0 + wb / 3.0);
        let first_mom_global = axes.local_to_global([
            first_mom_local.x,
            first_mom_local.y,
            first_mom_local.z,
        ]);
        let first_mom_v = Vector3::new(first_mom_global[0], first_mom_global[1], first_mom_global[2]);

        // Moment about origin = r0 x F_g + e1 x (∫ t * w_g(t) dt).
        let mg = r0.cross(&fg_v) + e1.cross(&first_mom_v);

        for k in 0..3 {
            applied_force[k] += fg[k];
            applied_moment[k] += mg[k];
        }
    }
}

/// Evaluates global equilibrium residual `F_applied + R_reaction ≈ 0` with `< 0.01%` pass gate.
pub fn check_equilibrium(
    applied_force: [f64; 3],
    reaction_force: [f64; 3],
    applied_moment: [f64; 3],
    reaction_moment: [f64; 3],
) -> EquilibriumCheck {
    let f_scale = applied_force
        .iter()
        .map(|v| v.abs())
        .fold(0.0_f64, f64::max)
        .max(1.0);
    let m_scale = applied_moment
        .iter()
        .map(|v| v.abs())
        .fold(0.0_f64, f64::max)
        .max(1.0);

    let mut max_f_res = 0.0_f64;
    let mut max_m_res = 0.0_f64;
    for k in 0..3 {
        max_f_res = max_f_res.max((applied_force[k] + reaction_force[k]).abs());
        max_m_res = max_m_res.max((applied_moment[k] + reaction_moment[k]).abs());
    }

    let max_force_diff_pct = (max_f_res / f_scale) * 100.0;
    let max_moment_diff_pct = (max_m_res / m_scale) * 100.0;

    let f_ok = max_f_res <= 1.0e-3_f64.max(1.0e-4 * f_scale);
    let m_ok = max_m_res <= 1.0e-3_f64.max(1.0e-4 * m_scale);

    EquilibriumCheck {
        applied_force,
        reaction_force,
        applied_moment,
        reaction_moment,
        max_force_diff_pct,
        max_moment_diff_pct,
        passed: f_ok && m_ok,
    }
}
