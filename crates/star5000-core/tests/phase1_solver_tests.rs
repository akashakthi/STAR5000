use star5000_core::domain::model::templates::{
    template_1story_uas_portal, template_4story_reference,
};
use star5000_core::domain::model::{
    GridSystem, Joint, JointLoad, LoadCombination, LoadDirection, LoadPattern, LoadPatternType,
    Member, MemberDistributedLoad, MemberRole, Restraint, SteelMaterial, SteelSection,
    StructuralModel, TrapezoidalStation,
};
use star5000_core::domain::preflight::{run_preflight, DiagnosticCode};
use star5000_core::domain::solver::{run_analysis, SolverError};

fn assert_rel_close(actual: f64, expected: f64, rel_tol: f64, label: &str) {
    let scale = expected.abs().max(1.0);
    let diff = (actual - expected).abs();
    assert!(
        diff <= rel_tol * scale,
        "{label}: actual={actual:.6e}, expected={expected:.6e}, rel_diff={:.3e} > tol={rel_tol:.3e}",
        diff / scale
    );
}

fn single_beam_model(
    length: f64,
    start_restraint: Restraint,
    end_restraint: Restraint,
    joint_loads: Vec<JointLoad>,
    member_loads: Vec<MemberDistributedLoad>,
) -> StructuralModel {
    let mat = SteelMaterial::new("M1", "Weightless Steel", 250.0, 410.0, 200_000.0, 0.30, 0.0, "#2563EB");
    let sec = SteelSection::wf_300x150();
    StructuralModel {
        schema_version: "1.0".to_string(),
        name: "SingleBeamTest".to_string(),
        grid: GridSystem::from_spacings(&[length], &[], &[]),
        materials: vec![mat],
        sections: vec![sec],
        joints: vec![
            Joint {
                id: "J1".to_string(),
                x: 0.0,
                y: 0.0,
                z: 0.0,
                restraint: start_restraint,
            },
            Joint {
                id: "J2".to_string(),
                x: length,
                y: 0.0,
                z: 0.0,
                restraint: end_restraint,
            },
        ],
        members: vec![Member {
            id: "B1".to_string(),
            start_joint_id: "J1".to_string(),
            end_joint_id: "J2".to_string(),
            material_id: "M1".to_string(),
            section_id: "SEC-WF300".to_string(),
            role: MemberRole::PrimaryBeam,
            beta_rad: 0.0,
            lb_m: Some(length),
        }],
        load_patterns: vec![LoadPattern {
            id: "P1".to_string(),
            name: "Test Load".to_string(),
            kind: LoadPatternType::Other,
            self_weight_multiplier: 0.0,
        }],
        joint_loads,
        member_loads,
        combinations: vec![LoadCombination {
            id: "C1".to_string(),
            name: "1.0P".to_string(),
            factors: vec![("P1".to_string(), 1.0)],
        }],
    }
}

#[test]
fn cantilever_major_minor_axial_and_torsion_exact() {
    let l = 4.0;
    let p_ax = 50_000.0;
    let p_z = -12_000.0; // major plane (1-2) for horizontal X-beam
    let p_y = 8_000.0; // minor plane (1-3) for horizontal X-beam
    let t_x = 6_000.0; // torsion about X

    let model = single_beam_model(
        l,
        Restraint::fixed(),
        Restraint::free(),
        vec![JointLoad {
            joint_id: "J2".to_string(),
            pattern_id: "P1".to_string(),
            fx: p_ax,
            fy: p_y,
            fz: p_z,
            mx: t_x,
            my: 0.0,
            mz: 0.0,
        }],
        vec![],
    );

    let mat = &model.materials[0];
    let sec = &model.sections[0].props;
    let e = mat.e_pa;
    let g = mat.shear_modulus_pa();

    let res = run_analysis(&model).expect("cantilever analysis failed");
    let c = &res.combos[0];
    assert!(c.equilibrium.passed, "equilibrium failed: {:?}", c.equilibrium);
    assert!(c.equilibrium.max_force_diff_pct < 1.0e-8);
    assert!(c.equilibrium.max_moment_diff_pct < 1.0e-8);

    let tip = &c.joints[1].disp;
    assert_rel_close(tip[0], p_ax * l / (e * sec.area), 1.0e-10, "axial dx");
    assert_rel_close(tip[2], p_z * l.powi(3) / (3.0 * e * sec.ix), 1.0e-10, "major dz");
    assert_rel_close(tip[4], -p_z * l.powi(2) / (2.0 * e * sec.ix), 1.0e-10, "major ry");
    assert_rel_close(tip[1], p_y * l.powi(3) / (3.0 * e * sec.iy), 1.0e-10, "minor dy");
    assert_rel_close(tip[5], p_y * l.powi(2) / (2.0 * e * sec.iy), 1.0e-10, "minor rz");
    assert_rel_close(tip[3], t_x * l / (g * sec.j), 1.0e-10, "torsion rx");

    let b1 = &c.members[0];
    assert_rel_close(b1.max_abs_m3, (p_z * l).abs(), 1.0e-9, "major moment M3");
    assert_rel_close(b1.max_abs_m2, (p_y * l).abs(), 1.0e-9, "minor moment M2");
    assert_rel_close(b1.max_abs_n, p_ax.abs(), 1.0e-9, "axial N");
    assert_rel_close(b1.max_abs_t, t_x.abs(), 1.0e-9, "torsion T");
}

#[test]
fn fixed_fixed_beam_uniform_load_exact() {
    let l = 6.0;
    let w = 20_000.0; // downward 20 kN/m

    let model = single_beam_model(
        l,
        Restraint::fixed(),
        Restraint::fixed(),
        vec![],
        vec![MemberDistributedLoad::uniform(
            "B1",
            "P1",
            LoadDirection::GlobalZ,
            -w,
        )],
    );

    let e = model.materials[0].e_pa;
    let ix = model.sections[0].props.ix;

    let res = run_analysis(&model).expect("fixed-fixed uniform failed");
    let c = &res.combos[0];
    assert!(c.equilibrium.passed);
    assert!(c.equilibrium.max_force_diff_pct < 1.0e-8);

    let b1 = &c.members[0];
    let mid = &b1.stations[10]; // rel_x = 0.5
    let end_i = &b1.stations[0];
    let end_j = &b1.stations[20];

    let m_end = -w * l * l / 12.0;
    let m_mid = w * l * l / 24.0;
    let d_mid = -w * l.powi(4) / (384.0 * e * ix);

    assert_rel_close(end_i.moment_m3, m_end, 1.0e-9, "M3 start");
    assert_rel_close(end_j.moment_m3, m_end, 1.0e-9, "M3 end");
    assert_rel_close(mid.moment_m3, m_mid, 1.0e-9, "M3 midspan");
    assert_rel_close(end_i.shear_v2, w * l / 2.0, 1.0e-9, "V2 start");
    assert_rel_close(end_j.shear_v2, -w * l / 2.0, 1.0e-9, "V2 end");
    assert_rel_close(mid.disp_global[2], d_mid, 1.0e-9, "midspan deflection");
}

#[test]
fn fixed_fixed_beam_triangular_trapezoidal_load_exact() {
    let l = 6.0;
    let w = 30_000.0; // linear 0 -> 30 kN/m downward

    let model = single_beam_model(
        l,
        Restraint::fixed(),
        Restraint::fixed(),
        vec![],
        vec![MemberDistributedLoad {
            member_id: "B1".to_string(),
            pattern_id: "P1".to_string(),
            direction: LoadDirection::GlobalZ,
            stations: vec![
                TrapezoidalStation {
                    rel_dist: 0.0,
                    load_n_m: 0.0,
                },
                TrapezoidalStation {
                    rel_dist: 1.0,
                    load_n_m: -w,
                },
            ],
        }],
    );

    let res = run_analysis(&model).expect("triangular load failed");
    let c = &res.combos[0];
    assert!(c.equilibrium.passed);
    assert!(c.equilibrium.max_force_diff_pct < 1.0e-8);
    assert!(c.equilibrium.max_moment_diff_pct < 1.0e-8);

    let end_i = &c.members[0].stations[0];
    let end_j = &c.members[0].stations[20];

    // Closed-form asymmetric fixed-end reactions for 0 -> w downward triangular load:
    // M_i = -wL^2/30, M_j = -wL^2/20, V_i = +3wL/20, V_j = -7wL/20.
    assert_rel_close(end_i.moment_m3, -w * l * l / 30.0, 1.0e-9, "M3 start (tri)");
    assert_rel_close(end_j.moment_m3, -w * l * l / 20.0, 1.0e-9, "M3 end (tri)");
    assert_rel_close(end_i.shear_v2, 3.0 * w * l / 20.0, 1.0e-9, "V2 start (tri)");
    assert_rel_close(end_j.shear_v2, -7.0 * w * l / 20.0, 1.0e-9, "V2 end (tri)");
}

#[test]
fn portal_1story_uas_symmetry_self_weight_and_equilibrium() {
    let model = template_1story_uas_portal();
    let res = run_analysis(&model).expect("1-story portal failed");
    assert_eq!(res.combos.len(), 4);

    // Check global equilibrium on all 4 combinations.
    for c in &res.combos {
        assert!(
            c.equilibrium.passed && c.equilibrium.max_force_diff_pct < 1.0e-3,
            "Combo '{}' failed equilibrium: {:?}",
            c.combo_name,
            c.equilibrium
        );
    }

    // Verify beam + column self-weight is fully included in Combo 1 (1.4D).
    let mat = &model.materials[0];
    let col_area = model.find_section("SEC-H200").unwrap().props.area;
    let beam_area = model.find_section("SEC-WF300").unwrap().props.area;
    let expected_sw_z = mat.gamma_n_m3 * (4.0 * 4.0 * col_area + (2.0 * 6.0 + 2.0 * 5.0) * beam_area);
    let expected_sdl_z = 2.0 * 6.0 * 10_000.0;
    let expected_total_14d = -1.4 * (expected_sw_z + expected_sdl_z);

    let c1 = &res.combos[0]; // 1.4D
    assert_rel_close(c1.equilibrium.applied_force[2], expected_total_14d, 1.0e-9, "1.4D total Fz");
    assert_rel_close(c1.equilibrium.reaction_force[2], -expected_total_14d, 1.0e-9, "1.4D total Rz");

    // Verify gravity symmetry across the 4 base supports in 1.4D.
    let base_rz: Vec<f64> = c1.joints.iter().take(4).map(|j| j.reaction[2]).collect();
    for rz in &base_rz {
        assert_rel_close(*rz, base_rz[0], 1.0e-9, "symmetric column reaction");
    }

    println!(
        "[1-Story UAS Portal] solve_time={:.3} ms | 1.4D eq_diff={:.6}% | 1.2D+1.6L max_disp={:.3} mm",
        res.solve_time_ms,
        c1.equilibrium.max_force_diff_pct,
        res.combos[1].max_translation_m * 1000.0
    );
}

#[test]
fn reference_4story_frame_multi_combo_and_envelope() {
    let model = template_4story_reference();
    assert_eq!(model.joints.len(), 45);
    assert_eq!(model.members.len(), 84);

    let res = run_analysis(&model).expect("4-story reference frame failed");
    assert_eq!(res.combos.len(), 4);
    assert_eq!(res.envelope.len(), 84);

    for c in &res.combos {
        assert!(
            c.equilibrium.passed
                && c.equilibrium.max_force_diff_pct < 1.0e-3
                && c.equilibrium.max_moment_diff_pct < 1.0e-3,
            "4-story combo '{}' equilibrium failed: {:?}",
            c.combo_name,
            c.equilibrium
        );
    }

    // Under WIND X (Combo C3), corner column line (1, A) lateral drift ux must grow monotonically with story.
    let c_wx = &res.combos[2];
    let mut prev_ux = 0.0;
    for iz in 2..=5 {
        let jid = format!("J-1-1-{iz}");
        let ux = c_wx.joints.iter().find(|j| j.joint_id == jid).unwrap().disp[0];
        assert!(
            ux > prev_ux,
            "Expected increasing X drift at {jid}: ux={ux:.6e}, prev={prev_ux:.6e}"
        );
        prev_ux = ux;
    }

    // Under WIND Y (Combo C4), lateral drift uy must grow monotonically with story.
    let c_wy = &res.combos[3];
    let mut prev_uy = 0.0;
    for iz in 2..=5 {
        let jid = format!("J-1-1-{iz}");
        let uy = c_wy.joints.iter().find(|j| j.joint_id == jid).unwrap().disp[1];
        assert!(
            uy > prev_uy,
            "Expected increasing Y drift at {jid}: uy={uy:.6e}, prev={prev_uy:.6e}"
        );
        prev_uy = uy;
    }

    let max_m3_env = res
        .envelope
        .iter()
        .map(|e| e.max_abs_m3)
        .fold(0.0_f64, f64::max);
    assert!(max_m3_env > 0.0);

    println!(
        "[4-Story Reference 2x2 Bay, 270 DOF] solve_time={:.3} ms | WX roof_ux={:.2} mm | WY roof_uy={:.2} mm | max_M3_env={:.2} kNm | max_eq_diff={:.6}%",
        res.solve_time_ms,
        prev_ux * 1000.0,
        prev_uy * 1000.0,
        max_m3_env / 1.0e3,
        res.combos.iter().map(|c| c.equilibrium.max_force_diff_pct).fold(0.0_f64, f64::max)
    );
}

#[test]
fn preflight_catches_unstable_and_invalid_models() {
    // 1. Missing restraints.
    let mut no_support = template_1story_uas_portal();
    for j in &mut no_support.joints {
        j.restraint = Restraint::free();
    }
    let rep = run_preflight(&no_support);
    assert!(!rep.is_valid);
    assert!(rep.issues.iter().any(|i| i.code == DiagnosticCode::MissingRestraint));
    assert!(matches!(run_analysis(&no_support), Err(SolverError::PreflightFailed(_))));

    // 2. Disconnected floating subframe.
    let mut disconnected = template_1story_uas_portal();
    disconnected.joints.push(Joint {
        id: "JF1".to_string(),
        x: 20.0,
        y: 0.0,
        z: 4.0,
        restraint: Restraint::free(),
    });
    disconnected.joints.push(Joint {
        id: "JF2".to_string(),
        x: 24.0,
        y: 0.0,
        z: 4.0,
        restraint: Restraint::free(),
    });
    disconnected.members.push(Member {
        id: "BF1".to_string(),
        start_joint_id: "JF1".to_string(),
        end_joint_id: "JF2".to_string(),
        material_id: "MAT-BJ41".to_string(),
        section_id: "SEC-WF300".to_string(),
        role: MemberRole::PrimaryBeam,
        beta_rad: 0.0,
        lb_m: Some(4.0),
    });
    let rep2 = run_preflight(&disconnected);
    assert!(!rep2.is_valid);
    assert!(rep2.issues.iter().any(|i| i.code == DiagnosticCode::DisconnectedSubframe));

    // 3. Zero-length member.
    let mut zero_len = template_1story_uas_portal();
    zero_len.members.push(Member {
        id: "BZ".to_string(),
        start_joint_id: "J-1-1-2".to_string(),
        end_joint_id: "J-1-1-2".to_string(),
        material_id: "MAT-BJ41".to_string(),
        section_id: "SEC-WF300".to_string(),
        role: MemberRole::PrimaryBeam,
        beta_rad: 0.0,
        lb_m: None,
    });
    let rep3 = run_preflight(&zero_len);
    assert!(!rep3.is_valid);
    assert!(rep3.issues.iter().any(|i| i.code == DiagnosticCode::ZeroLengthMember));
}
