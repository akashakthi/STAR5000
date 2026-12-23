use std::f64::consts::PI;

use star5000_core::domain::model::templates::{
    template_1story_uas_portal, template_4story_reference,
};
use star5000_core::domain::model::{SteelMaterial, SteelSection};
use star5000_core::domain::sni1729::compression::check_compression;
use star5000_core::domain::sni1729::flexure::check_flexure;
use star5000_core::domain::sni1729::interaction::{check_interaction, AmplificationFactors};
use star5000_core::domain::sni1729::shear::check_shear;
use star5000_core::domain::sni1729::{run_sni_design, DesignOptions};
use star5000_core::domain::solver::run_analysis;

fn assert_rel_close(actual: f64, expected: f64, rel_tol: f64, label: &str) {
    let scale = expected.abs().max(1.0);
    let diff = (actual - expected).abs();
    assert!(
        diff <= rel_tol * scale,
        "{label}: actual={actual:.6e}, expected={expected:.6e}, rel_diff={:.3e} > tol={rel_tol:.3e}",
        diff / scale
    );
}

#[test]
fn wf300_flexure_all_three_ltb_zones() {
    let mat = SteelMaterial::bj41(); // Fy=250 MPa, E=200000 MPa
    let sec = SteelSection::wf_300x150();
    let p = &sec.props;
    let e = mat.e_pa;
    let fy = mat.fy_pa;

    // Hand-calc reference values per SNI 1729:2020 Ch. F2
    let mp = fy * p.zx;
    let lp = 1.76 * p.ry * (e / fy).sqrt();
    let rts = ((p.iy * p.cw).sqrt() / p.sx).sqrt();
    let jc = p.j / (p.sx * p.ho);
    let q = 0.7 * fy / e;
    let lr = 1.95 * rts / q * (jc + (jc * jc + 6.76 * q * q).sqrt()).sqrt();

    // Zone 1: Yielding (Lb = 1.0 m <= Lp)
    let f1 = check_flexure(&mat, &sec, 1.0, 1.0);
    assert_rel_close(f1.lp_m, lp, 1.0e-9, "Lp");
    assert_rel_close(f1.lr_m, lr, 1.0e-9, "Lr");
    assert_rel_close(f1.rts_m, rts, 1.0e-9, "rts");
    assert_rel_close(f1.phi_mn_x, 0.90 * mp, 1.0e-9, "Zone 1 phi*Mn");
    assert!(f1.governing_state_x.contains("Yielding"));

    // Zone 2: Inelastic LTB (Lb = 3.0 m, between Lp and Lr)
    assert!(3.0 > lp && 3.0 < lr);
    let f2 = check_flexure(&mat, &sec, 3.0, 1.0);
    let mn_inelastic = mp - (mp - 0.7 * fy * p.sx) * (3.0 - lp) / (lr - lp);
    assert_rel_close(f2.phi_mn_x, 0.90 * mn_inelastic, 1.0e-9, "Zone 2 phi*Mn");
    assert!(f2.governing_state_x.contains("Inelastic"));

    // Zone 3: Elastic LTB (Lb = 8.0 m > Lr)
    assert!(8.0 > lr);
    let f3 = check_flexure(&mat, &sec, 8.0, 1.0);
    let slend = 8.0 / rts;
    let fcr = PI * PI * e / (slend * slend) * (1.0 + 0.078 * jc * slend * slend).sqrt();
    assert_rel_close(f3.phi_mn_x, 0.90 * fcr * p.sx, 1.0e-9, "Zone 3 phi*Mn");
    assert!(f3.governing_state_x.contains("Elastic"));

    println!(
        "[WF300x150 BJ41 Flexure] Lp={:.3} m | Lr={:.3} m | phi*Mn(1m)={:.2} kNm | phi*Mn(3m)={:.2} kNm | phi*Mn(8m)={:.2} kNm",
        lp,
        lr,
        f1.phi_mn_x / 1.0e3,
        f2.phi_mn_x / 1.0e3,
        f3.phi_mn_x / 1.0e3
    );
}

#[test]
fn wf300_shear_compact_and_slender_web() {
    let mat = SteelMaterial::bj41();

    // Compact web: WF 300x150x6.5x9 -> d*tw = 0.3*0.0065 = 0.00195 m^2, phi_v = 1.0, Cv1 = 1.0
    let wf = SteelSection::wf_300x150();
    let s1 = check_shear(&mat, &wf);
    let expected_vn = 1.0 * 0.6 * 250.0e6 * (0.300 * 0.0065);
    assert_rel_close(s1.phi_v, 1.0, 1.0e-12, "compact phi_v");
    assert_rel_close(s1.cv1, 1.0, 1.0e-12, "compact Cv1");
    assert_rel_close(s1.phi_vn_n, expected_vn, 1.0e-9, "compact phi*Vn");

    // Slender built-up web: d=1200mm, bf=300mm, tw=6mm, tf=16mm -> h/tw = 194.7 > 2.24*sqrt(E/Fy)=63.36
    let plate = SteelSection::wide_flange_mm("PG1200", "PG 1200x300x6x16", 1200.0, 300.0, 6.0, 16.0, 0.0);
    let s2 = check_shear(&mat, &plate);
    assert_rel_close(s2.phi_v, 0.90, 1.0e-12, "slender phi_v");
    assert!(s2.cv1 < 1.0);
    let expected_cv1 = 1.10 * (5.34 * 200_000.0 / 250.0_f64).sqrt() / ((1200.0 - 32.0) / 6.0);
    assert_rel_close(s2.cv1, expected_cv1, 1.0e-9, "slender Cv1");

    println!(
        "[Shear G2] WF300 phi*Vn={:.2} kN (phi={:.2}, Cv1={:.2}) | PG1200 phi*Vn={:.2} kN (phi={:.2}, Cv1={:.3})",
        s1.phi_vn_n / 1.0e3,
        s1.phi_v,
        s1.cv1,
        s2.phi_vn_n / 1.0e3,
        s2.phi_v,
        s2.cv1
    );
}

#[test]
fn h200_column_compression_and_h1_interaction() {
    let mat = SteelMaterial::bj41();
    let sec = SteelSection::h_200x200();
    let l = 4.0;
    let kx = 1.25;
    let ky = 1.40;

    let comp = check_compression(&mat, &sec, l, kx, ky, (1.0, 1.0, 1.0, 1.0));
    let kl_r = (kx * l / sec.props.rx).max(ky * l / sec.props.ry);
    let fe = PI * PI * mat.e_pa / (kl_r * kl_r);
    let fcr = 0.658_f64.powf(mat.fy_pa / fe) * mat.fy_pa;
    let phi_pn = 0.90 * fcr * sec.props.area;
    assert_rel_close(comp.fe_pa, fe, 1.0e-9, "Fe");
    assert_rel_close(comp.fcr_pa, fcr, 1.0e-9, "Fcr");
    assert_rel_close(comp.phi_pn_n, phi_pn, 1.0e-9, "phi*Pn");

    let amp = AmplificationFactors {
        b1_x: 1.0,
        b1_y: 1.0,
        b2_x: 1.0,
        b2_y: 1.0,
        pe1_x: 1.0e9,
        pe1_y: 1.0e9,
        pe_story_x: f64::INFINITY,
        pe_story_y: f64::INFINITY,
    };

    // Eq. H1-1a: Pr/Pc = 0.40 >= 0.20
    let i_a = check_interaction(0.40 * phi_pn, 50.0e3, 20.0e3, phi_pn, 100.0e3, 50.0e3, amp.clone());
    assert!(i_a.equation_used.contains("H1-1a"));
    assert_rel_close(i_a.dcr, 0.40 + (8.0 / 9.0) * (0.50 + 0.40), 1.0e-12, "H1-1a DCR");

    // Eq. H1-1b: Pr/Pc = 0.10 < 0.20
    let i_b = check_interaction(0.10 * phi_pn, 50.0e3, 20.0e3, phi_pn, 100.0e3, 50.0e3, amp);
    assert!(i_b.equation_used.contains("H1-1b"));
    assert_rel_close(i_b.dcr, 0.05 + 0.50 + 0.40, 1.0e-12, "H1-1b DCR");

    println!(
        "[H200x200 BJ41 Comp/H1] KL/r={:.1} | Fcr={:.1} MPa | phi*Pn={:.2} kN | H1-1a={:.3} | H1-1b={:.3}",
        kl_r,
        fcr / 1.0e6,
        phi_pn / 1.0e3,
        i_a.dcr,
        i_b.dcr
    );
}

#[test]
fn full_1story_and_4story_sni_design_pipeline() {
    let m1 = template_1story_uas_portal();
    let a1 = run_analysis(&m1).expect("1-story analysis");
    let d1 = run_sni_design(&m1, &a1, &DesignOptions::default());
    assert_eq!(d1.members.len(), m1.members.len());
    for md in &d1.members {
        assert!(md.governing_dcr.is_finite() && md.governing_dcr >= 0.0);
        assert!(!md.steps.is_empty());
        assert!(md.interaction.amplification.b1_x >= 1.0);
        assert!(md.interaction.amplification.b2_x >= 1.0);
    }
    println!(
        "[SNI 1-Story] critical={} | max_DCR={:.3} | safe={} fail={} | beam_sag={:.2} mm (lim {:.2} mm) | drift={:.5} (lim {:.5})",
        d1.critical_member_id,
        d1.max_dcr,
        d1.safe_count,
        d1.fail_count,
        d1.serviceability.max_beam_deflection_m * 1000.0,
        d1.serviceability.beam_limit_m * 1000.0,
        d1.serviceability.max_story_drift_ratio,
        d1.serviceability.drift_limit_ratio
    );

    let m4 = template_4story_reference();
    let a4 = run_analysis(&m4).expect("4-story analysis");
    let d4 = run_sni_design(&m4, &a4, &DesignOptions::default());
    assert_eq!(d4.members.len(), m4.members.len());
    for md in &d4.members {
        assert!(md.governing_dcr.is_finite() && md.governing_dcr >= 0.0);
        assert!(!md.steps.is_empty());
        assert!(md.interaction.amplification.b1_x >= 1.0);
        assert!(md.interaction.amplification.b2_x >= 1.0);
    }
    println!(
        "[SNI 4-Story] critical={} | max_DCR={:.3} | safe={} fail={} | beam_sag={:.2} mm (lim {:.2} mm) | drift={:.5} (lim {:.5})",
        d4.critical_member_id,
        d4.max_dcr,
        d4.safe_count,
        d4.fail_count,
        d4.serviceability.max_beam_deflection_m * 1000.0,
        d4.serviceability.beam_limit_m * 1000.0,
        d4.serviceability.max_story_drift_ratio,
        d4.serviceability.drift_limit_ratio
    );
}
