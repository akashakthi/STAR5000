use nalgebra::{Matrix3, SMatrix, SVector, Vector3};

use crate::domain::model::{
    LoadDirection, MemberDistributedLoad, SectionProperties, SteelMaterial,
};

/// 4-point Gauss-Legendre nodes and weights on `[-1, 1]` (exact up to degree 7 polynomials).
const GAUSS_XI: [f64; 4] = [
    -0.861_136_311_594_052_6,
    -0.339_981_043_584_856_3,
    0.339_981_043_584_856_3,
    0.861_136_311_594_052_6,
];
const GAUSS_W: [f64; 4] = [
    0.347_854_845_137_453_8,
    0.652_145_154_862_546_1,
    0.652_145_154_862_546_1,
    0.347_854_845_137_453_8,
];

/// Right-handed local coordinate triad `(e1, e2, e3)` matching SAP2000 `+Z`-up convention.
#[derive(Debug, Clone, Copy)]
pub struct LocalAxes {
    pub length: f64,
    pub e1: [f64; 3],
    pub e2: [f64; 3],
    pub e3: [f64; 3],
    /// 3x3 direction cosine matrix whose rows are `e1`, `e2`, `e3` (`v_local = r3 * v_global`).
    pub r3: Matrix3<f64>,
}

impl LocalAxes {
    pub fn from_endpoints(start: [f64; 3], end: [f64; 3], beta_rad: f64) -> Self {
        let dx = Vector3::new(end[0] - start[0], end[1] - start[1], end[2] - start[2]);
        let length = dx.norm();
        let e1 = dx / length;

        // Default SAP2000 orientation (+Z upward):
        // - Non-vertical: e2 lies in vertical plane containing e1 and +Z (so e3 = normalize(e1 x Z)).
        // - Vertical: e3_0 = +Y, e2_0 = e3_0 x e1 (gives e2 = +X, e3 = +Y for upward columns).
        let (e2_0, e3_0) = if e1.z.abs() >= 1.0 - 1.0e-6 {
            let e3_0 = Vector3::new(0.0, 1.0, 0.0);
            let e2_0 = e3_0.cross(&e1).normalize();
            // Project the reference vector onto the section plane for nearly vertical members.
            (e2_0, e1.cross(&e2_0).normalize())
        } else {
            let z_up = Vector3::new(0.0, 0.0, 1.0);
            let e3_0 = e1.cross(&z_up).normalize();
            let e2_0 = e3_0.cross(&e1).normalize();
            (e2_0, e3_0)
        };

        let (sb, cb) = beta_rad.sin_cos();
        let e2 = (cb * e2_0 + sb * e3_0).normalize();
        let e3 = (-sb * e2_0 + cb * e3_0).normalize();

        let r3 = Matrix3::from_rows(&[e1.transpose(), e2.transpose(), e3.transpose()]);

        Self {
            length,
            e1: [e1.x, e1.y, e1.z],
            e2: [e2.x, e2.y, e2.z],
            e3: [e3.x, e3.y, e3.z],
            r3,
        }
    }

    /// 12x12 orthogonal rotation matrix transforming global nodal vectors to local vectors.
    pub fn transformation_matrix_12(&self) -> SMatrix<f64, 12, 12> {
        let mut t = SMatrix::<f64, 12, 12>::zeros();
        for block in 0..4 {
            let o = block * 3;
            t.fixed_view_mut::<3, 3>(o, o).copy_from(&self.r3);
        }
        t
    }

    /// Projects a global vector into local `(1, 2, 3)` coordinates.
    pub fn global_to_local(&self, v: [f64; 3]) -> [f64; 3] {
        let lv = self.r3 * Vector3::new(v[0], v[1], v[2]);
        [lv.x, lv.y, lv.z]
    }

    /// Projects a local `(1, 2, 3)` vector into global `(X, Y, Z)` coordinates.
    pub fn local_to_global(&self, v: [f64; 3]) -> [f64; 3] {
        let gv = self.r3.transpose() * Vector3::new(v[0], v[1], v[2]);
        [gv.x, gv.y, gv.z]
    }
}

/// Piecewise-linear distributed load segment in local `(w1, w2, w3)` coordinates (`N/m`).
#[derive(Debug, Clone, Copy)]
pub struct LocalLoadSegment {
    pub x_start: f64,
    pub x_end: f64,
    pub w_start: [f64; 3],
    pub w_end: [f64; 3],
}

impl LocalLoadSegment {
    /// Linearly interpolates `(w1, w2, w3)` at local coordinate `x` within `[x_start, x_end]`.
    pub fn eval(&self, x: f64) -> [f64; 3] {
        let span = self.x_end - self.x_start;
        if span <= 0.0 {
            return self.w_start;
        }
        let s = ((x - self.x_start) / span).clamp(0.0, 1.0);
        [
            self.w_start[0] + (self.w_end[0] - self.w_start[0]) * s,
            self.w_start[1] + (self.w_end[1] - self.w_start[1]) * s,
            self.w_start[2] + (self.w_end[2] - self.w_start[2]) * s,
        ]
    }
}

/// 12x12 local Euler-Bernoulli 3D frame stiffness matrix.
///
/// Local DOF order: `[u1, u2, u3, r1, r2, r3]` at node `i` then node `j`.
/// Major bending about local axis 3 uses `props.ix` (`du2/dx = +r3`);
/// minor bending about local axis 2 uses `props.iy` (`du3/dx = -r2`).
pub fn local_stiffness_matrix(
    length: f64,
    e_pa: f64,
    g_pa: f64,
    props: &SectionProperties,
) -> SMatrix<f64, 12, 12> {
    let mut k = SMatrix::<f64, 12, 12>::zeros();
    let l = length;
    let l2 = l * l;
    let l3 = l2 * l;

    // Axial (0, 6)
    let ea_l = e_pa * props.area / l;
    k[(0, 0)] = ea_l;
    k[(6, 6)] = ea_l;
    k[(0, 6)] = -ea_l;
    k[(6, 0)] = -ea_l;

    // Torsion (3, 9)
    let gj_l = g_pa * props.j / l;
    k[(3, 3)] = gj_l;
    k[(9, 9)] = gj_l;
    k[(3, 9)] = -gj_l;
    k[(9, 3)] = -gj_l;

    // Major 1-2 plane bending: u2 (1, 7) and r3 (5, 11), du2/dx = +r3
    let c3 = e_pa * props.ix / l3;
    let k12_3 = 12.0 * c3;
    let k6_3 = 6.0 * c3 * l;
    let k4_3 = 4.0 * c3 * l2;
    let k2_3 = 2.0 * c3 * l2;
    set_sym(&mut k, 1, 1, k12_3);
    set_sym(&mut k, 7, 7, k12_3);
    set_sym(&mut k, 1, 7, -k12_3);
    set_sym(&mut k, 1, 5, k6_3);
    set_sym(&mut k, 1, 11, k6_3);
    set_sym(&mut k, 7, 5, -k6_3);
    set_sym(&mut k, 7, 11, -k6_3);
    set_sym(&mut k, 5, 5, k4_3);
    set_sym(&mut k, 11, 11, k4_3);
    set_sym(&mut k, 5, 11, k2_3);

    // Minor 1-3 plane bending: u3 (2, 8) and r2 (4, 10), du3/dx = -r2
    let c2 = e_pa * props.iy / l3;
    let k12_2 = 12.0 * c2;
    let k6_2 = 6.0 * c2 * l;
    let k4_2 = 4.0 * c2 * l2;
    let k2_2 = 2.0 * c2 * l2;
    set_sym(&mut k, 2, 2, k12_2);
    set_sym(&mut k, 8, 8, k12_2);
    set_sym(&mut k, 2, 8, -k12_2);
    set_sym(&mut k, 2, 4, -k6_2);
    set_sym(&mut k, 2, 10, -k6_2);
    set_sym(&mut k, 8, 4, k6_2);
    set_sym(&mut k, 8, 10, k6_2);
    set_sym(&mut k, 4, 4, k4_2);
    set_sym(&mut k, 10, 10, k4_2);
    set_sym(&mut k, 4, 10, k2_2);

    k
}

#[inline]
fn set_sym(m: &mut SMatrix<f64, 12, 12>, i: usize, j: usize, v: f64) {
    m[(i, j)] = v;
    m[(j, i)] = v;
}

/// Projects factored member distributed loads and self-weight into local load segments (`N/m`).
pub fn project_member_loads_to_local(
    axes: &LocalAxes,
    material: &SteelMaterial,
    props: &SectionProperties,
    self_weight_factor: f64,
    member_loads: &[(&MemberDistributedLoad, f64)],
) -> Vec<LocalLoadSegment> {
    let mut segments = Vec::new();
    let l = axes.length;

    // Self-weight acts along Global -Z across the full member length (including columns!).
    if self_weight_factor.abs() > 0.0 && material.gamma_n_m3 > 0.0 {
        let w_global = [0.0, 0.0, -material.gamma_n_m3 * props.area * self_weight_factor];
        let w_local = axes.global_to_local(w_global);
        segments.push(LocalLoadSegment {
            x_start: 0.0,
            x_end: l,
            w_start: w_local,
            w_end: w_local,
        });
    }

    for (ml, factor) in member_loads {
        if factor.abs() == 0.0 {
            continue;
        }
        let dir_local = match ml.direction {
            LoadDirection::GlobalX => axes.global_to_local([1.0, 0.0, 0.0]),
            LoadDirection::GlobalY => axes.global_to_local([0.0, 1.0, 0.0]),
            LoadDirection::GlobalZ => axes.global_to_local([0.0, 0.0, 1.0]),
            LoadDirection::Local1 => [1.0, 0.0, 0.0],
            LoadDirection::Local2 => [0.0, 1.0, 0.0],
            LoadDirection::Local3 => [0.0, 0.0, 1.0],
        };
        for pair in ml.stations.windows(2) {
            let x_start = pair[0].rel_dist * l;
            let x_end = pair[1].rel_dist * l;
            if x_end - x_start <= 1.0e-12 {
                continue;
            }
            let q0 = pair[0].load_n_m * factor;
            let q1 = pair[1].load_n_m * factor;
            segments.push(LocalLoadSegment {
                x_start,
                x_end,
                w_start: [dir_local[0] * q0, dir_local[1] * q0, dir_local[2] * q0],
                w_end: [dir_local[0] * q1, dir_local[1] * q1, dir_local[2] * q1],
            });
        }
    }

    segments
}

/// Computes exact consistent equivalent nodal load vector `f_eq` in local coordinates via
/// 4-point Gauss-Legendre quadrature (machine-precision exact for piecewise-linear loads).
///
/// Sign convention: member end forces satisfy `f_end = k_local * d_local - f_eq`.
pub fn equivalent_nodal_loads_local(
    length: f64,
    segments: &[LocalLoadSegment],
) -> SVector<f64, 12> {
    let mut feq = SVector::<f64, 12>::zeros();
    let l = length;

    for seg in segments {
        let a = seg.x_start;
        let b = seg.x_end;
        let half = 0.5 * (b - a);
        let mid = 0.5 * (a + b);

        for gp in 0..4 {
            let x = mid + half * GAUSS_XI[gp];
            let weight = half * GAUSS_W[gp];
            let s = x / l;
            let w = seg.eval(x);

            // Linear axial shape functions.
            let n1 = 1.0 - s;
            let n2 = s;

            // Cubic Hermite shape functions on [0, L].
            let s2 = s * s;
            let s3 = s2 * s;
            let h1 = 1.0 - 3.0 * s2 + 2.0 * s3;
            let h2 = l * (s - 2.0 * s2 + s3);
            let h3 = 3.0 * s2 - 2.0 * s3;
            let h4 = l * (s3 - s2);

            // Axial u1
            feq[0] += w[0] * n1 * weight;
            feq[6] += w[0] * n2 * weight;

            // Bending in 1-2 plane (u2, r3; du2/dx = +r3)
            feq[1] += w[1] * h1 * weight;
            feq[5] += w[1] * h2 * weight;
            feq[7] += w[1] * h3 * weight;
            feq[11] += w[1] * h4 * weight;

            // Bending in 1-3 plane (u3, r2; du3/dx = -r2)
            feq[2] += w[2] * h1 * weight;
            feq[4] -= w[2] * h2 * weight;
            feq[8] += w[2] * h3 * weight;
            feq[10] -= w[2] * h4 * weight;
        }
    }

    feq
}
