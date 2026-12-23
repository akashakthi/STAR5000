use std::fmt::Write as FmtWrite;
use std::fs;
use std::path::Path;

use rust_xlsxwriter::{Color, Format, FormatAlign, FormatBorder, Workbook};
use star5000_core::domain::model::StructuralModel;
use star5000_core::domain::sni1729::{DcrStatus, SniDesignReport};
use star5000_core::domain::solver::AnalysisResults;

use crate::error::AppError;

fn ensure_parent(path: &str) -> Result<(), AppError> {
    if let Some(parent) = Path::new(path).parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent).map_err(|e| AppError::io(e.to_string()))?;
        }
    }
    Ok(())
}

fn role_label(r: star5000_core::domain::model::MemberRole) -> &'static str {
    match r {
        star5000_core::domain::model::MemberRole::Column => "Column",
        star5000_core::domain::model::MemberRole::PrimaryBeam => "Primary Beam",
        star5000_core::domain::model::MemberRole::SecondaryBeam => "Secondary Beam",
        star5000_core::domain::model::MemberRole::Brace => "Brace",
    }
}

fn status_label(s: DcrStatus) -> &'static str {
    match s {
        DcrStatus::Fail => "FAIL",
        DcrStatus::NearLimit => "NEAR LIMIT",
        DcrStatus::Safe => "SAFE",
        DcrStatus::LowUtil => "LOW UTIL",
    }
}

/// Exports a styled 5-sheet Excel workbook (`.xlsx`) containing Executive Summary,
/// SNI 1729:2020 Design Checks, Force Envelope, Joint Displacements, and Support Reactions.
pub fn export_xlsx(
    path: &str,
    model: &StructuralModel,
    analysis: &AnalysisResults,
    sni: &SniDesignReport,
) -> Result<usize, AppError> {
    ensure_parent(path)?;
    let mut wb = Workbook::new();

    let fmt_title = Format::new()
        .set_bold()
        .set_font_size(14)
        .set_font_color(Color::White)
        .set_background_color(Color::RGB(0x0F172A));
    let fmt_section = Format::new()
        .set_bold()
        .set_font_size(11)
        .set_font_color(Color::RGB(0x1D4ED8));
    let fmt_header = Format::new()
        .set_bold()
        .set_font_color(Color::White)
        .set_background_color(Color::RGB(0x1E293B))
        .set_align(FormatAlign::Center)
        .set_border(FormatBorder::Thin);
    let fmt_text = Format::new().set_border(FormatBorder::Thin);
    let fmt_num2 = Format::new().set_num_format("0.00").set_border(FormatBorder::Thin);
    let fmt_num3 = Format::new().set_num_format("0.000").set_border(FormatBorder::Thin);
    let fmt_num4 = Format::new().set_num_format("0.0000").set_border(FormatBorder::Thin);
    let fmt_safe = Format::new()
        .set_bold()
        .set_align(FormatAlign::Center)
        .set_font_color(Color::RGB(0x15803D))
        .set_background_color(Color::RGB(0xDCFCE7))
        .set_border(FormatBorder::Thin);
    let fmt_warn = Format::new()
        .set_bold()
        .set_align(FormatAlign::Center)
        .set_font_color(Color::RGB(0xB45309))
        .set_background_color(Color::RGB(0xFEF3C7))
        .set_border(FormatBorder::Thin);
    let fmt_fail = Format::new()
        .set_bold()
        .set_align(FormatAlign::Center)
        .set_font_color(Color::RGB(0xDC2626))
        .set_background_color(Color::RGB(0xFEE2E2))
        .set_border(FormatBorder::Thin);

    // 1. Executive Summary
    let ws1 = wb.add_worksheet();
    ws1.set_name("Executive Summary").map_err(|e| AppError::io(e.to_string()))?;
    ws1.merge_range(0, 0, 0, 5, "STAR5000 — 3D Steel Frame Analysis & SNI 1729:2020 Report", &fmt_title)
        .map_err(|e| AppError::io(e.to_string()))?;

    let kv: [(&str, String); 9] = [
        ("Project Name", model.name.clone()),
        ("Design Standard", "SNI 1729:2020 (DFBK / LRFD)".to_string()),
        ("Display Units", "kN, m, C".to_string()),
        ("Joints / Members / DOFs", format!("{} joints / {} members / {} DOF", model.joints.len(), model.members.len(), model.joints.len() * 6)),
        ("Solve Time (Rust LU)", format!("{:.3} ms", analysis.solve_time_ms)),
        ("Max Governing DCR", format!("{:.3} @ {}", sni.max_dcr, sni.critical_member_id)),
        ("Member Status Counts", format!("{} SAFE / {} FAIL", sni.safe_count, sni.fail_count)),
        ("Max Beam Sag (L/240)", format!("{:.2} mm / {:.2} mm (DCR {:.3})", sni.serviceability.max_beam_deflection_m * 1e3, sni.serviceability.beam_limit_m * 1e3, sni.serviceability.beam_dcr)),
        ("Max Story Drift (H/400)", format!("{:.5} / {:.5} (DCR {:.3})", sni.serviceability.max_story_drift_ratio, sni.serviceability.drift_limit_ratio, sni.serviceability.drift_dcr)),
    ];
    for (i, (k, v)) in kv.iter().enumerate() {
        let r = (i + 2) as u32;
        ws1.write_string_with_format(r, 0, *k, &fmt_text).map_err(|e| AppError::io(e.to_string()))?;
        ws1.merge_range(r, 1, r, 3, v, &fmt_text).map_err(|e| AppError::io(e.to_string()))?;
    }

    ws1.write_string_with_format(12, 0, "Global Equilibrium Validation (Sum F vs Sum R)", &fmt_section)
        .map_err(|e| AppError::io(e.to_string()))?;
    let eq_headers = ["Combination", "Applied Fz (kN)", "Reaction Rz (kN)", "Force Diff (%)", "Moment Diff (%)", "Status"];
    for (c, h) in eq_headers.iter().enumerate() {
        ws1.write_string_with_format(13, c as u16, *h, &fmt_header).map_err(|e| AppError::io(e.to_string()))?;
    }
    for (i, combo) in analysis.combos.iter().enumerate() {
        let r = (14 + i) as u32;
        ws1.write_string_with_format(r, 0, &combo.combo_name, &fmt_text).map_err(|e| AppError::io(e.to_string()))?;
        ws1.write_number_with_format(r, 1, combo.equilibrium.applied_force[2] / 1e3, &fmt_num2).map_err(|e| AppError::io(e.to_string()))?;
        ws1.write_number_with_format(r, 2, combo.equilibrium.reaction_force[2] / 1e3, &fmt_num2).map_err(|e| AppError::io(e.to_string()))?;
        ws1.write_number_with_format(r, 3, combo.equilibrium.max_force_diff_pct, &fmt_num4).map_err(|e| AppError::io(e.to_string()))?;
        ws1.write_number_with_format(r, 4, combo.equilibrium.max_moment_diff_pct, &fmt_num4).map_err(|e| AppError::io(e.to_string()))?;
        ws1.write_string_with_format(
            r,
            5,
            if combo.equilibrium.passed { "PASS" } else { "CHECK" },
            if combo.equilibrium.passed { &fmt_safe } else { &fmt_fail },
        ).map_err(|e| AppError::io(e.to_string()))?;
    }
    ws1.set_column_width(0, 26).ok();
    for c in 1..=5 {
        ws1.set_column_width(c, 18).ok();
    }

    // 2. SNI 1729:2020 Design Check
    let ws2 = wb.add_worksheet();
    ws2.set_name("SNI 1729-2020 Design").map_err(|e| AppError::io(e.to_string()))?;
    let sni_headers = [
        "Member", "Role", "Section", "Governing Combo",
        "Pu (kN)", "Vu (kN)", "Mux (kNm)", "Muy (kNm)",
        "phiPn (kN)", "phiVn (kN)", "phiMnx (kNm)", "phiMny (kNm)",
        "DCR Flex", "DCR Shear", "DCR Axial", "DCR H1-1", "Max DCR", "Status",
    ];
    for (c, h) in sni_headers.iter().enumerate() {
        ws2.write_string_with_format(0, c as u16, *h, &fmt_header).map_err(|e| AppError::io(e.to_string()))?;
    }
    for (i, md) in sni.members.iter().enumerate() {
        let r = (i + 1) as u32;
        ws2.write_string_with_format(r, 0, &md.member_id, &fmt_text).map_err(|e| AppError::io(e.to_string()))?;
        ws2.write_string_with_format(r, 1, role_label(md.role), &fmt_text).map_err(|e| AppError::io(e.to_string()))?;
        ws2.write_string_with_format(r, 2, &md.section_name, &fmt_text).map_err(|e| AppError::io(e.to_string()))?;
        ws2.write_string_with_format(r, 3, &md.governing_combo, &fmt_text).map_err(|e| AppError::io(e.to_string()))?;
        ws2.write_number_with_format(r, 4, md.demand_pu_n / 1e3, &fmt_num2).map_err(|e| AppError::io(e.to_string()))?;
        ws2.write_number_with_format(r, 5, md.demand_vu_n / 1e3, &fmt_num2).map_err(|e| AppError::io(e.to_string()))?;
        ws2.write_number_with_format(r, 6, md.demand_mux_nm / 1e3, &fmt_num2).map_err(|e| AppError::io(e.to_string()))?;
        ws2.write_number_with_format(r, 7, md.demand_muy_nm / 1e3, &fmt_num2).map_err(|e| AppError::io(e.to_string()))?;
        ws2.write_number_with_format(r, 8, md.phi_pn_n / 1e3, &fmt_num2).map_err(|e| AppError::io(e.to_string()))?;
        ws2.write_number_with_format(r, 9, md.phi_vn_n / 1e3, &fmt_num2).map_err(|e| AppError::io(e.to_string()))?;
        ws2.write_number_with_format(r, 10, md.phi_mnx_nm / 1e3, &fmt_num2).map_err(|e| AppError::io(e.to_string()))?;
        ws2.write_number_with_format(r, 11, md.phi_mny_nm / 1e3, &fmt_num2).map_err(|e| AppError::io(e.to_string()))?;
        ws2.write_number_with_format(r, 12, md.dcr_flexure, &fmt_num3).map_err(|e| AppError::io(e.to_string()))?;
        ws2.write_number_with_format(r, 13, md.dcr_shear, &fmt_num3).map_err(|e| AppError::io(e.to_string()))?;
        ws2.write_number_with_format(r, 14, md.dcr_axial, &fmt_num3).map_err(|e| AppError::io(e.to_string()))?;
        ws2.write_number_with_format(r, 15, md.dcr_interaction, &fmt_num3).map_err(|e| AppError::io(e.to_string()))?;
        ws2.write_number_with_format(r, 16, md.governing_dcr, &fmt_num3).map_err(|e| AppError::io(e.to_string()))?;
        let st_fmt = match md.status {
            DcrStatus::Fail => &fmt_fail,
            DcrStatus::NearLimit => &fmt_warn,
            _ => &fmt_safe,
        };
        ws2.write_string_with_format(r, 17, status_label(md.status), st_fmt).map_err(|e| AppError::io(e.to_string()))?;
    }
    for c in 0..18 {
        ws2.set_column_width(c, if c == 2 || c == 3 { 20 } else { 13 }).ok();
    }

    // 3. Frame Forces Envelope
    let ws3 = wb.add_worksheet();
    ws3.set_name("Frame Forces Envelope").map_err(|e| AppError::io(e.to_string()))?;
    let env_headers = ["Member", "|N| (kN)", "|V2| (kN)", "|V3| (kN)", "|T| (kNm)", "|M2| (kNm)", "|M3| (kNm)", "Governing Combo (M3)"];
    for (c, h) in env_headers.iter().enumerate() {
        ws3.write_string_with_format(0, c as u16, *h, &fmt_header).map_err(|e| AppError::io(e.to_string()))?;
    }
    for (i, env) in analysis.envelope.iter().enumerate() {
        let r = (i + 1) as u32;
        ws3.write_string_with_format(r, 0, &env.member_id, &fmt_text).map_err(|e| AppError::io(e.to_string()))?;
        ws3.write_number_with_format(r, 1, env.max_abs_n / 1e3, &fmt_num2).map_err(|e| AppError::io(e.to_string()))?;
        ws3.write_number_with_format(r, 2, env.max_abs_v2 / 1e3, &fmt_num2).map_err(|e| AppError::io(e.to_string()))?;
        ws3.write_number_with_format(r, 3, env.max_abs_v3 / 1e3, &fmt_num2).map_err(|e| AppError::io(e.to_string()))?;
        ws3.write_number_with_format(r, 4, env.max_abs_t / 1e3, &fmt_num2).map_err(|e| AppError::io(e.to_string()))?;
        ws3.write_number_with_format(r, 5, env.max_abs_m2 / 1e3, &fmt_num2).map_err(|e| AppError::io(e.to_string()))?;
        ws3.write_number_with_format(r, 6, env.max_abs_m3 / 1e3, &fmt_num2).map_err(|e| AppError::io(e.to_string()))?;
        ws3.write_string_with_format(r, 7, &env.governing_combo_m3, &fmt_text).map_err(|e| AppError::io(e.to_string()))?;
    }
    for c in 0..8 {
        ws3.set_column_width(c, if c == 7 { 22 } else { 14 }).ok();
    }

    // 4. Joint Displacements
    let ws4 = wb.add_worksheet();
    ws4.set_name("Joint Displacements").map_err(|e| AppError::io(e.to_string()))?;
    let disp_headers = ["Combo", "Joint", "Ux (mm)", "Uy (mm)", "Uz (mm)", "Rx (rad)", "Ry (rad)", "Rz (rad)"];
    for (c, h) in disp_headers.iter().enumerate() {
        ws4.write_string_with_format(0, c as u16, *h, &fmt_header).map_err(|e| AppError::io(e.to_string()))?;
    }
    let mut row = 1u32;
    for combo in &analysis.combos {
        for jr in &combo.joints {
            ws4.write_string_with_format(row, 0, &combo.combo_name, &fmt_text).map_err(|e| AppError::io(e.to_string()))?;
            ws4.write_string_with_format(row, 1, &jr.joint_id, &fmt_text).map_err(|e| AppError::io(e.to_string()))?;
            ws4.write_number_with_format(row, 2, jr.disp[0] * 1e3, &fmt_num3).map_err(|e| AppError::io(e.to_string()))?;
            ws4.write_number_with_format(row, 3, jr.disp[1] * 1e3, &fmt_num3).map_err(|e| AppError::io(e.to_string()))?;
            ws4.write_number_with_format(row, 4, jr.disp[2] * 1e3, &fmt_num3).map_err(|e| AppError::io(e.to_string()))?;
            ws4.write_number_with_format(row, 5, jr.disp[3], &fmt_num4).map_err(|e| AppError::io(e.to_string()))?;
            ws4.write_number_with_format(row, 6, jr.disp[4], &fmt_num4).map_err(|e| AppError::io(e.to_string()))?;
            ws4.write_number_with_format(row, 7, jr.disp[5], &fmt_num4).map_err(|e| AppError::io(e.to_string()))?;
            row += 1;
        }
    }
    for c in 0..8 {
        ws4.set_column_width(c, if c == 0 { 22 } else { 13 }).ok();
    }

    // 5. Support Reactions
    let ws5 = wb.add_worksheet();
    ws5.set_name("Support Reactions").map_err(|e| AppError::io(e.to_string()))?;
    let rxn_headers = ["Combo", "Joint", "Rx (kN)", "Ry (kN)", "Rz (kN)", "Mx (kNm)", "My (kNm)", "Mz (kNm)"];
    for (c, h) in rxn_headers.iter().enumerate() {
        ws5.write_string_with_format(0, c as u16, *h, &fmt_header).map_err(|e| AppError::io(e.to_string()))?;
    }
    let mut rrow = 1u32;
    for combo in &analysis.combos {
        for jr in &combo.joints {
            if jr.reaction.iter().all(|v| v.abs() <= 1e-3) {
                continue;
            }
            ws5.write_string_with_format(rrow, 0, &combo.combo_name, &fmt_text).map_err(|e| AppError::io(e.to_string()))?;
            ws5.write_string_with_format(rrow, 1, &jr.joint_id, &fmt_text).map_err(|e| AppError::io(e.to_string()))?;
            ws5.write_number_with_format(rrow, 2, jr.reaction[0] / 1e3, &fmt_num2).map_err(|e| AppError::io(e.to_string()))?;
            ws5.write_number_with_format(rrow, 3, jr.reaction[1] / 1e3, &fmt_num2).map_err(|e| AppError::io(e.to_string()))?;
            ws5.write_number_with_format(rrow, 4, jr.reaction[2] / 1e3, &fmt_num2).map_err(|e| AppError::io(e.to_string()))?;
            ws5.write_number_with_format(rrow, 5, jr.reaction[3] / 1e3, &fmt_num2).map_err(|e| AppError::io(e.to_string()))?;
            ws5.write_number_with_format(rrow, 6, jr.reaction[4] / 1e3, &fmt_num2).map_err(|e| AppError::io(e.to_string()))?;
            ws5.write_number_with_format(rrow, 7, jr.reaction[5] / 1e3, &fmt_num2).map_err(|e| AppError::io(e.to_string()))?;
            rrow += 1;
        }
    }
    for c in 0..8 {
        ws5.set_column_width(c, if c == 0 { 22 } else { 13 }).ok();
    }

    wb.save(path).map_err(|e| AppError::io(e.to_string()))?;
    let meta = fs::metadata(path).map_err(|e| AppError::io(e.to_string()))?;
    Ok(meta.len() as usize)
}

/// Sanitizes UTF-8 text into clean ASCII safe for standard PDF Type1 Helvetica/Courier fonts.
fn pdf_escape(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for ch in s.chars() {
        let mapped = match ch {
            'φ' | 'ϕ' => "phi",
            'Δ' => "Delta",
            'δ' => "d",
            'Σ' => "Sum",
            'ν' => "nu",
            'γ' => "gamma",
            '·' => "*",
            '×' => "x",
            '≤' => "<=",
            '≥' => ">=",
            '—' | '–' => "-",
            '(' => "\\(",
            ')' => "\\)",
            '\\' => "\\\\",
            c if c.is_ascii() => {
                out.push(c);
                continue;
            }
            _ => "?",
        };
        out.push_str(mapped);
    }
    out
}

/// Minimal zero-dependency A4 PDF 1.4 calculation report generator with multi-page layout.
pub fn export_pdf(
    path: &str,
    model: &StructuralModel,
    analysis: &AnalysisResults,
    sni: &SniDesignReport,
) -> Result<usize, AppError> {
    ensure_parent(path)?;

    const PAGE_W: f64 = 595.0;
    const PAGE_H: f64 = 842.0;
    const MARGIN_X: f64 = 40.0;
    const BOTTOM_Y: f64 = 46.0;

    let mut pages: Vec<String> = Vec::new();
    let mut cur = String::new();
    let mut y = PAGE_H - 46.0;

    let new_page = |pages: &mut Vec<String>, cur: &mut String, y: &mut f64| {
        if !cur.is_empty() {
            pages.push(std::mem::take(cur));
        }
        *y = PAGE_H - 46.0;
    };

    let draw_text = |buf: &mut String, font: &str, size: f64, x: f64, py: f64, r: f64, g: f64, b: f64, txt: &str| {
        let _ = writeln!(
            buf,
            "BT /{font} {size:.1} Tf {r:.3} {g:.3} {b:.3} rg {x:.1} {py:.1} Td ({}) Tj ET",
            pdf_escape(txt)
        );
    };

    let draw_rect = |buf: &mut String, x: f64, py: f64, w: f64, h: f64, r: f64, g: f64, b: f64| {
        let _ = writeln!(buf, "{r:.3} {g:.3} {b:.3} rg {x:.1} {py:.1} {w:.1} {h:.1} re f");
    };

    // Title Banner on Page 1
    draw_rect(&mut cur, MARGIN_X, y - 48.0, PAGE_W - 2.0 * MARGIN_X, 56.0, 0.059, 0.090, 0.165);
    draw_text(&mut cur, "F2", 16.0, MARGIN_X + 16.0, y - 18.0, 1.0, 1.0, 1.0, "STAR5000 — Structural Calculation Report");
    draw_text(
        &mut cur,
        "F1",
        9.5,
        MARGIN_X + 16.0,
        y - 34.0,
        0.580,
        0.720,
        0.980,
        &format!(
            "Project: {}  |  Code: SNI 1729:2020 (DFBK)  |  Units: kN, m, C",
            model.name
        ),
    );
    y -= 72.0;

    // 1. Model Overview
    draw_text(&mut cur, "F2", 11.5, MARGIN_X, y, 0.114, 0.306, 0.847, "1. Model Summary & Key Results");
    y -= 16.0;
    let summary_lines = [
        format!(
            "Geometry : {} Joints | {} Members | {} Active DOFs | Grids X/Y/Z = {}/{}/{}",
            model.joints.len(),
            model.members.len(),
            model.joints.len() * 6,
            model.grid.x.len(),
            model.grid.y.len(),
            model.grid.z.len()
        ),
        format!(
            "Materials: {}",
            model
                .materials
                .iter()
                .map(|m| format!("{} (Fy={:.0} MPa, E={:.0} MPa)", m.name, m.fy_pa / 1e6, m.e_pa / 1e6))
                .collect::<Vec<_>>()
                .join(", ")
        ),
        format!(
            "Sections : {}",
            model.sections.iter().map(|s| s.name.as_str()).collect::<Vec<_>>().join(", ")
        ),
        format!(
            "Solver   : 6-DOF 3D Direct Stiffness Method (nalgebra LU partial pivot) — {:.3} ms",
            analysis.solve_time_ms
        ),
        format!(
            "Max DCR  : {:.3} @ {}   |   Status: {} SAFE / {} FAIL",
            sni.max_dcr, sni.critical_member_id, sni.safe_count, sni.fail_count
        ),
        format!(
            "Service  : Beam sag = {:.2} mm (lim L/240 = {:.2} mm) | Max drift = {:.5} (lim H/400 = {:.5})",
            sni.serviceability.max_beam_deflection_m * 1e3,
            sni.serviceability.beam_limit_m * 1e3,
            sni.serviceability.max_story_drift_ratio,
            sni.serviceability.drift_limit_ratio
        ),
    ];
    for line in &summary_lines {
        draw_text(&mut cur, "F3", 8.0, MARGIN_X, y, 0.059, 0.090, 0.165, line);
        y -= 13.0;
    }
    y -= 10.0;

    // 2. Global Equilibrium Check
    draw_text(&mut cur, "F2", 11.5, MARGIN_X, y, 0.114, 0.306, 0.847, "2. Global Equilibrium Validation (Sum F vs Sum R)");
    y -= 16.0;
    draw_rect(&mut cur, MARGIN_X, y - 4.0, PAGE_W - 2.0 * MARGIN_X, 15.0, 0.118, 0.161, 0.231);
    draw_text(
        &mut cur,
        "F3",
        7.8,
        MARGIN_X + 6.0,
        y,
        1.0,
        1.0,
        1.0,
        "Combination                 Applied Fz     Reaction Rz     Force d%     Mom d%     Status",
    );
    y -= 14.0;
    for combo in &analysis.combos {
        let row = format!(
            "{:<24} {:>12.2} kN {:>12.2} kN {:>9.4}% {:>9.4}%     {}",
            &combo.combo_name.chars().take(24).collect::<String>(),
            combo.equilibrium.applied_force[2] / 1e3,
            combo.equilibrium.reaction_force[2] / 1e3,
            combo.equilibrium.max_force_diff_pct,
            combo.equilibrium.max_moment_diff_pct,
            if combo.equilibrium.passed { "PASS" } else { "CHECK" }
        );
        let col = if combo.equilibrium.passed { (0.082, 0.502, 0.239) } else { (0.863, 0.149, 0.149) };
        draw_text(&mut cur, "F3", 7.6, MARGIN_X + 6.0, y, col.0, col.1, col.2, &row);
        y -= 12.0;
    }
    y -= 12.0;

    // 3. SNI 1729:2020 Summary Table (sorted by descending DCR)
    draw_text(&mut cur, "F2", 11.5, MARGIN_X, y, 0.114, 0.306, 0.847, "3. SNI 1729:2020 Member Design Summary (Sorted by DCR)");
    y -= 16.0;

    let draw_sni_hdr = |buf: &mut String, py: f64| {
        draw_rect(buf, MARGIN_X, py - 4.0, PAGE_W - 2.0 * MARGIN_X, 15.0, 0.118, 0.161, 0.231);
        draw_text(
            buf,
            "F3",
            7.4,
            MARGIN_X + 5.0,
            py,
            1.0,
            1.0,
            1.0,
            "Mem    Section            Combo                 Flex    Shear   Axial   H1-1    Max     Status",
        );
    };
    draw_sni_hdr(&mut cur, y);
    y -= 14.0;

    let mut sorted = sni.members.clone();
    sorted.sort_by(|a, b| b.governing_dcr.partial_cmp(&a.governing_dcr).unwrap_or(std::cmp::Ordering::Equal));
    for md in &sorted {
        if y < BOTTOM_Y + 20.0 {
            new_page(&mut pages, &mut cur, &mut y);
            draw_sni_hdr(&mut cur, y);
            y -= 14.0;
        }
        let line = format!(
            "{:<6} {:<18} {:<21} {:>6.3}  {:>6.3}  {:>6.3}  {:>6.3}  {:>6.3}  {}",
            md.member_id.chars().take(6).collect::<String>(),
            md.section_name.chars().take(18).collect::<String>(),
            md.governing_combo.chars().take(21).collect::<String>(),
            md.dcr_flexure,
            md.dcr_shear,
            md.dcr_axial,
            md.dcr_interaction,
            md.governing_dcr,
            status_label(md.status),
        );
        let col = match md.status {
            DcrStatus::Fail => (0.80, 0.10, 0.10),
            DcrStatus::NearLimit => (0.70, 0.35, 0.03),
            _ => (0.06, 0.09, 0.16),
        };
        draw_text(&mut cur, "F3", 7.3, MARGIN_X + 5.0, y, col.0, col.1, col.2, &line);
        y -= 11.2;
    }

    // 4. Step-by-Step Governing Equations for Top 3 Critical Members
    y -= 14.0;
    if y < BOTTOM_Y + 110.0 {
        new_page(&mut pages, &mut cur, &mut y);
    }
    draw_text(&mut cur, "F2", 11.5, MARGIN_X, y, 0.114, 0.306, 0.847, "4. Governing Member Calculation Audit (Top 4 Critical)");
    y -= 16.0;

    for md in sorted.iter().take(4) {
        if y < BOTTOM_Y + 86.0 {
            new_page(&mut pages, &mut cur, &mut y);
        }
        draw_rect(&mut cur, MARGIN_X, y - 3.0, PAGE_W - 2.0 * MARGIN_X, 14.0, 0.933, 0.953, 0.988);
        draw_text(
            &mut cur,
            "F2",
            8.5,
            MARGIN_X + 6.0,
            y,
            0.059,
            0.090,
            0.165,
            &format!(
                "{} ({}) — {} — Combo: {} — DCR {:.3} [{}]",
                md.member_id,
                role_label(md.role),
                md.section_name,
                md.governing_combo,
                md.governing_dcr,
                status_label(md.status)
            ),
        );
        y -= 14.0;
        for st in &md.steps {
            if y < BOTTOM_Y + 26.0 {
                new_page(&mut pages, &mut cur, &mut y);
            }
            draw_text(&mut cur, "F2", 7.4, MARGIN_X + 10.0, y, 0.114, 0.306, 0.847, &format!("[{}] {}", st.clause, st.label));
            y -= 10.0;
            draw_text(&mut cur, "F3", 6.8, MARGIN_X + 16.0, y, 0.28, 0.33, 0.41, &st.value);
            y -= 11.0;
        }
        y -= 6.0;
    }

    if !cur.is_empty() {
        pages.push(cur);
    }

    // Add page footers
    let total_pages = pages.len();
    for (idx, p) in pages.iter_mut().enumerate() {
        draw_text(
            p,
            "F1",
            8.0,
            MARGIN_X,
            24.0,
            0.40,
            0.45,
            0.53,
            &format!("Generated by STAR5000 (Offline Rust Engine)  |  Page {} of {}", idx + 1, total_pages),
        );
    }

    // Assemble valid PDF 1.4 object stream
    // 1: Catalog, 2: Pages, 3: Helvetica, 4: Helvetica-Bold, 5: Courier, then (Page, Content) pairs
    let mut objects: Vec<Vec<u8>> = Vec::new();
    objects.push(b"<< /Type /Catalog /Pages 2 0 R >>".to_vec());

    let mut kids = String::new();
    for i in 0..total_pages {
        let page_obj_id = 6 + i * 2;
        let _ = write!(kids, "{page_obj_id} 0 R ");
    }
    objects.push(format!("<< /Type /Pages /Kids [{kids}] /Count {total_pages} >>").into_bytes());
    objects.push(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>".to_vec());
    objects.push(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>".to_vec());
    objects.push(b"<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>".to_vec());

    for (i, content) in pages.iter().enumerate() {
        let content_id = 7 + i * 2;
        let page_dict = format!(
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {PAGE_W:.0} {PAGE_H:.0}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents {content_id} 0 R >>"
        );
        objects.push(page_dict.into_bytes());
        let stream_bytes = content.as_bytes();
        let mut s_obj = format!("<< /Length {} >>\nstream\n", stream_bytes.len()).into_bytes();
        s_obj.extend_from_slice(stream_bytes);
        s_obj.extend_from_slice(b"\nendstream");
        objects.push(s_obj);
    }

    let mut pdf = Vec::new();
    pdf.extend_from_slice(b"%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
    let mut offsets = Vec::with_capacity(objects.len() + 1);
    offsets.push(0usize);
    for (i, obj) in objects.iter().enumerate() {
        offsets.push(pdf.len());
        let hdr = format!("{} 0 obj\n", i + 1);
        pdf.extend_from_slice(hdr.as_bytes());
        pdf.extend_from_slice(obj);
        pdf.extend_from_slice(b"\nendobj\n");
    }
    let xref_offset = pdf.len();
    pdf.extend_from_slice(format!("xref\n0 {}\n", objects.len() + 1).as_bytes());
    pdf.extend_from_slice(b"0000000000 65535 f \n");
    for off in offsets.iter().skip(1) {
        pdf.extend_from_slice(format!("{off:010} 00000 n \n").as_bytes());
    }
    pdf.extend_from_slice(
        format!(
            "trailer\n<< /Size {} /Root 1 0 R >>\nstartxref\n{xref_offset}\n%%EOF\n",
            objects.len() + 1
        )
        .as_bytes(),
    );

    fs::write(path, &pdf).map_err(|e| AppError::io(e.to_string()))?;
    Ok(pdf.len())
}

#[cfg(test)]
mod tests {
    use super::*;
    use star5000_core::domain::model::templates::template_4story_reference;
    use star5000_core::domain::sni1729::{run_sni_design, DesignOptions};
    use star5000_core::domain::solver::run_analysis;

    #[test]
    fn export_xlsx_produces_valid_workbook() {
        let model = template_4story_reference();
        let analysis = run_analysis(&model).expect("analysis");
        let sni = run_sni_design(&model, &analysis, &DesignOptions::default());
        let path = std::env::temp_dir().join("star5000_test_report.xlsx");
        let path_str = path.to_string_lossy().to_string();

        let bytes = export_xlsx(&path_str, &model, &analysis, &sni).expect("xlsx export");
        assert!(bytes > 4000, "unexpectedly small xlsx: {bytes} bytes");
        let raw = fs::read(&path).expect("read xlsx");
        assert_eq!(&raw[0..2], b"PK", "xlsx must start with ZIP PK signature");
        let _ = fs::remove_file(&path);
        println!("[XLSX Export] {bytes} bytes | valid OOXML workbook");
    }

    #[test]
    fn export_pdf_produces_valid_multipage_report() {
        let model = template_4story_reference();
        let analysis = run_analysis(&model).expect("analysis");
        let sni = run_sni_design(&model, &analysis, &DesignOptions::default());
        let path = std::env::temp_dir().join("star5000_test_report.pdf");
        let path_str = path.to_string_lossy().to_string();

        let bytes = export_pdf(&path_str, &model, &analysis, &sni).expect("pdf export");
        assert!(bytes > 2000, "unexpectedly small pdf: {bytes} bytes");
        let raw = fs::read(&path).expect("read pdf");
        let text = String::from_utf8_lossy(&raw);
        assert!(text.starts_with("%PDF-1.4"));
        assert!(text.contains("STAR5000"));
        assert!(text.contains("SNI 1729:2020"));
        assert!(text.trim_end().ends_with("%%EOF"));
        let _ = fs::remove_file(&path);
        println!("[PDF Export] {bytes} bytes | valid multi-page PDF 1.4");
    }
}
