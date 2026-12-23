use serde::{Deserialize, Serialize};

use super::stiffness::{LocalAxes, LocalLoadSegment};
use crate::domain::model::{SectionShape, SteelSection};

/// Internal forces (`N`, `N*m`) and deflected global position at a station along a member.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ForceStation {
    pub x_m: f64,
    pub rel_x: f64,
    /// Axial force `N` (positive = tension).
    pub axial_n: f64,
    /// Shear force `V2` along local axis 2.
    pub shear_v2: f64,
    /// Shear force `V3` along local axis 3.
    pub shear_v3: f64,
    /// Torsional moment `T` about local axis 1.
    pub torsion_t: f64,
    /// Minor bending moment `M2` about local axis 2.
    pub moment_m2: f64,
    /// Major bending moment `M3` about local axis 3.
    pub moment_m3: f64,
    /// Elastic local normal stress, tension positive. Values in MPa.
    pub axial_mpa: f64,
    pub s11_min_mpa: Option<f64>,
    pub s11_max_mpa: Option<f64>,
    /// Global translational displacement `(ux, uy, uz)` at this station (`m`).
    pub disp_global: [f64; 3],
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct MemberResult {
    pub member_id: String,
    /// Member end forces exerted BY the joint ON the member in local coords:
    /// `[F1i, F2i, F3i, M1i, M2i, M3i, F1j, F2j, F3j, M1j, M2j, M3j]`.
    pub end_forces_local: [f64; 12],
    pub stations: Vec<ForceStation>,
    pub max_abs_n: f64,
    pub max_abs_v2: f64,
    pub max_abs_v3: f64,
    pub max_abs_t: f64,
    pub max_abs_m2: f64,
    pub max_abs_m3: f64,
    pub max_disp_m: f64,
}

/// Extreme fibers at ONE station. Never combine independent member maxima.
/// Non-symmetric sections require a separate fiber model. Keep N/A available.
fn normal_stress(section: &SteelSection, n: f64, m2: f64, m3: f64) -> (f64, Option<f64>, Option<f64>) {
    let p = &section.props;
    let axial = n / p.area / 1e6;
    if p.sx <= 0.0 || p.sy <= 0.0 {
        return (axial, None, None);
    }
    let bending = match section.shape {
        SectionShape::WideFlange { .. } | SectionShape::HollowRect { .. } => {
            m3.abs() / p.sx + m2.abs() / p.sy
        }
        SectionShape::Pipe { .. } => m3.hypot(m2) / p.sx,
        SectionShape::Channel { .. } | SectionShape::Angle { .. } => return (axial, None, None),
    } / 1e6;
    (axial, Some(axial - bending), Some(axial + bending))
}

#[cfg(test)]
mod stress_tests {
    use super::*;

    #[test]
    fn signed_axial_and_biaxial_extremes_in_mpa() {
        let section = SteelSection::wf_300x150();
        let p = &section.props;
        let (axial, lo, hi) = normal_stress(&section, -10e6 * p.area, -5e6 * p.sy, 20e6 * p.sx);
        assert!((axial + 10.0).abs() < 1e-9);
        assert!((lo.unwrap() + 35.0).abs() < 1e-9);
        assert!((hi.unwrap() - 15.0).abs() < 1e-9);
    }

    #[test]
    fn pipe_uses_resultant_and_angle_does_not_claim_combined_stress() {
        let pipe = SteelSection::new("p", "pipe", SectionShape::Pipe { d: 0.2, t: 0.01 });
        let s = pipe.props.sx;
        let (_, lo, hi) = normal_stress(&pipe, 0.0, 3e6 * s, 4e6 * s);
        assert!((lo.unwrap() + 5.0).abs() < 1e-9 && (hi.unwrap() - 5.0).abs() < 1e-9);
        let angle = SteelSection::new("a", "angle", SectionShape::Angle { d: 0.1, b: 0.1, t: 0.01 });
        assert_eq!(normal_stress(&angle, 0.0, 5.0, 4.0), (0.0, None, None));
    }
}

/// Evaluates exact internal forces and Hermite-interpolated displacements along a member.
///
/// Internal force sign convention follows standard mechanics on the left cut `[0, x]`:
/// - `N(x) = -F1i - ∫ w1 dt` (positive = tension)
/// - `V2(x) = +F2i + ∫ w2 dt`
/// - `M3(x) = -M3i + F2i * x + ∫ w2(t) * (x - t) dt`
/// - `V3(x) = +F3i + ∫ w3 dt`
/// - `M2(x) = +M2i + F3i * x + ∫ w3(t) * (x - t) dt`
/// - `T(x) = -M1i` (positive = right-hand tension torque)
pub fn evaluate_member_result(
    member_id: &str,
    axes: &LocalAxes,
    e_pa: f64,
    section: &SteelSection,
    d_local: &[f64; 12],
    f_local: &[f64; 12],
    segments: &[LocalLoadSegment],
    n_stations: usize,
) -> MemberResult {
    let props = &section.props;
    let n = n_stations.max(2);
    let l = axes.length;
    let mut stations = Vec::with_capacity(n);

    let mut max_abs_n = 0.0_f64;
    let mut max_abs_v2 = 0.0_f64;
    let mut max_abs_v3 = 0.0_f64;
    let mut max_abs_t = 0.0_f64;
    let mut max_abs_m2 = 0.0_f64;
    let mut max_abs_m3 = 0.0_f64;
    let mut max_disp_m = 0.0_f64;

    // Constant average transverse intensity used for the fixed-fixed interior particular curve
    // (exact for uniform loads; Hermite handles nodal displacements/rotations).
    let (w2_avg, w3_avg) = average_transverse_loads(l, segments);

    for idx in 0..n {
        let rel_x = idx as f64 / (n - 1) as f64;
        let x = rel_x * l;

        let (int_w1, int_w2, int_w3, mom_w2, mom_w3) = integrate_loads_to_x(segments, x);

        let axial_n = -f_local[0] - int_w1;
        let shear_v2 = f_local[1] + int_w2;
        let shear_v3 = f_local[2] + int_w3;
        let torsion_t = -f_local[3];
        let moment_m3 = -f_local[5] + f_local[1] * x + mom_w2;
        let moment_m2 = f_local[4] + f_local[2] * x + mom_w3;

        // Hermite cubic interpolation + fixed-fixed particular deflection term.
        let s = rel_x;
        let s2 = s * s;
        let s3 = s2 * s;
        let h1 = 1.0 - 3.0 * s2 + 2.0 * s3;
        let h2 = l * (s - 2.0 * s2 + s3);
        let h3 = 3.0 * s2 - 2.0 * s3;
        let h4 = l * (s3 - s2);

        let u1 = d_local[0] * (1.0 - s) + d_local[6] * s;
        let part_u2 = w2_avg * x * x * (l - x).powi(2) / (24.0 * e_pa * props.ix);
        let part_u3 = w3_avg * x * x * (l - x).powi(2) / (24.0 * e_pa * props.iy);

        let u2 = h1 * d_local[1] + h2 * d_local[5] + h3 * d_local[7] + h4 * d_local[11] + part_u2;
        let u3 = h1 * d_local[2] - h2 * d_local[4] + h3 * d_local[8] - h4 * d_local[10] + part_u3;
        let disp_global = axes.local_to_global([u1, u2, u3]);
        let disp_mag = (disp_global[0].powi(2) + disp_global[1].powi(2) + disp_global[2].powi(2))
            .sqrt();

        max_abs_n = max_abs_n.max(axial_n.abs());
        max_abs_v2 = max_abs_v2.max(shear_v2.abs());
        max_abs_v3 = max_abs_v3.max(shear_v3.abs());
        max_abs_t = max_abs_t.max(torsion_t.abs());
        max_abs_m2 = max_abs_m2.max(moment_m2.abs());
        max_abs_m3 = max_abs_m3.max(moment_m3.abs());
        max_disp_m = max_disp_m.max(disp_mag);

        let (axial_mpa, s11_min_mpa, s11_max_mpa) =
            normal_stress(section, axial_n, moment_m2, moment_m3);
        stations.push(ForceStation {
            axial_mpa,
            s11_min_mpa,
            s11_max_mpa,
            x_m: x,
            rel_x,
            axial_n,
            shear_v2,
            shear_v3,
            torsion_t,
            moment_m2,
            moment_m3,
            disp_global,
        });
    }

    MemberResult {
        member_id: member_id.to_string(),
        end_forces_local: *f_local,
        stations,
        max_abs_n,
        max_abs_v2,
        max_abs_v3,
        max_abs_t,
        max_abs_m2,
        max_abs_m3,
        max_disp_m,
    }
}

/// Computes exact integrals `∫_0^x w(t) dt` and `∫_0^x w(t)*(x - t) dt` for piecewise-linear loads.
fn integrate_loads_to_x(segments: &[LocalLoadSegment], x: f64) -> (f64, f64, f64, f64, f64) {
    let mut i1 = 0.0;
    let mut i2 = 0.0;
    let mut i3 = 0.0;
    let mut m2 = 0.0;
    let mut m3 = 0.0;

    for seg in segments {
        if seg.x_start >= x {
            continue;
        }
        let b = seg.x_end.min(x);
        let dx = b - seg.x_start;
        if dx <= 0.0 {
            continue;
        }
        let wa = seg.w_start;
        let wb = seg.eval(b);

        // Exact integral of linear load on [a, b]: F = 0.5*(wa + wb)*dx
        let f1 = 0.5 * (wa[0] + wb[0]) * dx;
        let f2 = 0.5 * (wa[1] + wb[1]) * dx;
        let f3 = 0.5 * (wa[2] + wb[2]) * dx;
        i1 += f1;
        i2 += f2;
        i3 += f3;

        // Exact moment of trapezoid about x: ∫_a^b w(t)*(x - t) dt
        // Let x_bar from b toward a for a trapezoid: (dx/3)*(2*wa + wb)/(wa + wb).
        // Writing directly avoids 0/0 when wa + wb == 0:
        // ∫_0^dx (wa + (wb-wa)*u/dx) * (x - a - u) du
        //   = (x - a)*0.5*(wa + wb)*dx - dx^2*(wa/6 + wb/3).
        let arm = x - seg.x_start;
        let dx2 = dx * dx;
        m2 += arm * f2 - dx2 * (wa[1] / 6.0 + wb[1] / 3.0);
        m3 += arm * f3 - dx2 * (wa[2] / 6.0 + wb[2] / 3.0);
    }

    (i1, i2, i3, m2, m3)
}

fn average_transverse_loads(length: f64, segments: &[LocalLoadSegment]) -> (f64, f64) {
    let mut f2 = 0.0;
    let mut f3 = 0.0;
    for seg in segments {
        let dx = seg.x_end - seg.x_start;
        f2 += 0.5 * (seg.w_start[1] + seg.w_end[1]) * dx;
        f3 += 0.5 * (seg.w_start[2] + seg.w_end[2]) * dx;
    }
    if length > 0.0 {
        (f2 / length, f3 / length)
    } else {
        (0.0, 0.0)
    }
}
