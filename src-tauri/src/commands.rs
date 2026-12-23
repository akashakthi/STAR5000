use serde::Serialize;
use star5000_core::domain::model::templates::{
    generate_frame_from_grid, template_1story_uas_portal, template_4story_reference,
};
use star5000_core::domain::model::{
    GridSystem, LoadDirection, MemberDistributedLoad, MemberRole, Restraint, SectionProperties,
    SectionShape, SteelMaterial, SteelSection, StructuralModel,
};
use star5000_core::domain::preflight::{run_preflight, DiagnosticReport};
use star5000_core::domain::sni1729::{run_sni_design, DesignOptions, SniDesignReport};
use star5000_core::domain::solver::{run_analysis, AnalysisResults};
use star5000_core::io::export_s2k;

use crate::adapters::{report_exporter, star5_repo};
use crate::error::AppError;

#[derive(Debug, Clone, Serialize)]
pub struct SaveResult {
    pub path: String,
    pub bytes: usize,
}

#[derive(Debug, Clone, Serialize)]
pub struct S2kImportResult {
    pub model: StructuralModel,
    pub warnings: Vec<String>,
}

fn template_warehouse_2bay() -> StructuralModel {
    let grid = GridSystem::from_spacings(&[8.0, 8.0], &[6.0, 6.0], &[5.5]);
    let mut model = generate_frame_from_grid(
        "Warehouse_2Bay",
        grid,
        SteelMaterial::bj41(),
        SteelSection::h_250x250(),
        SteelSection::wf_350x175(),
        Restraint::fixed(),
    );
    let ids: Vec<String> = model
        .members
        .iter()
        .filter(|m| matches!(m.role, MemberRole::PrimaryBeam))
        .map(|m| m.id.clone())
        .collect();
    for id in ids {
        model.member_loads.push(MemberDistributedLoad::uniform(
            id.clone(),
            "DEAD",
            LoadDirection::GlobalZ,
            -8_000.0,
        ));
        model.member_loads.push(MemberDistributedLoad::uniform(
            id,
            "LIVE",
            LoadDirection::GlobalZ,
            -6_000.0,
        ));
    }
    model
}

fn template_2d_portal() -> StructuralModel {
    let grid = GridSystem::from_spacings(&[8.0], &[], &[4.5]);
    let mut model = generate_frame_from_grid(
        "MomentPortal_2D",
        grid,
        SteelMaterial::bj41(),
        SteelSection::h_200x200(),
        SteelSection::wf_300x150(),
        Restraint::fixed(),
    );
    let ids: Vec<String> = model
        .members
        .iter()
        .filter(|m| matches!(m.role, MemberRole::PrimaryBeam))
        .map(|m| m.id.clone())
        .collect();
    for id in ids {
        model.member_loads.push(MemberDistributedLoad::uniform(
            id.clone(),
            "DEAD",
            LoadDirection::GlobalZ,
            -12_000.0,
        ));
        model.member_loads.push(MemberDistributedLoad::uniform(
            id,
            "LIVE",
            LoadDirection::GlobalZ,
            -8_000.0,
        ));
    }
    model
}

fn template_blank_grid() -> StructuralModel {
    let grid = GridSystem::from_spacings(&[6.0], &[5.0], &[4.0]);
    generate_frame_from_grid(
        "New_Steel_Frame",
        grid,
        SteelMaterial::bj41(),
        SteelSection::h_250x250(),
        SteelSection::wf_300x150(),
        Restraint::fixed(),
    )
}

#[tauri::command]
pub fn project_create_template(template_id: String) -> Result<StructuralModel, AppError> {
    match template_id.as_str() {
        "4story_reference" => Ok(template_4story_reference()),
        "1story_uas" => Ok(template_1story_uas_portal()),
        "warehouse_2bay" => Ok(template_warehouse_2bay()),
        "2d_portal" => Ok(template_2d_portal()),
        "blank_grid" => Ok(template_blank_grid()),
        other => Err(AppError::invalid_template(other)),
    }
}

#[tauri::command]
pub fn project_open(path: String) -> Result<StructuralModel, AppError> {
    star5_repo::load_star5(&path)
}

#[tauri::command]
pub fn project_save(path: String, model: StructuralModel) -> Result<SaveResult, AppError> {
    let bytes = star5_repo::save_star5_atomic(&path, &model)?;
    Ok(SaveResult { path, bytes })
}

#[tauri::command]
pub fn model_preflight(model: StructuralModel) -> DiagnosticReport {
    run_preflight(&model)
}

#[tauri::command]
pub fn solver_run_analysis(model: StructuralModel) -> Result<AnalysisResults, AppError> {
    Ok(run_analysis(&model)?)
}

#[tauri::command]
pub fn design_run_sni1729(
    model: StructuralModel,
    analysis: AnalysisResults,
    options: Option<DesignOptions>,
) -> SniDesignReport {
    run_sni_design(&model, &analysis, &options.unwrap_or_default())
}

#[tauri::command]
pub fn s2k_export_file(path: String, model: StructuralModel) -> Result<SaveResult, AppError> {
    let bytes = star5_repo::write_s2k(&path, &model)?;
    Ok(SaveResult { path, bytes })
}

#[tauri::command]
pub fn s2k_import_file(path: String) -> Result<S2kImportResult, AppError> {
    let (model, warnings) = star5_repo::read_s2k(&path)?;
    Ok(S2kImportResult { model, warnings })
}

#[derive(Debug, Clone, Serialize)]
pub struct CatalogPresets {
    pub materials: Vec<SteelMaterial>,
    pub sections: Vec<SteelSection>,
}

#[tauri::command]
pub fn catalog_presets() -> CatalogPresets {
    CatalogPresets {
        materials: SteelMaterial::presets(),
        sections: SteelSection::catalog_presets(),
    }
}

#[tauri::command]
pub fn section_compute_properties(shape: SectionShape) -> SectionProperties {
    shape.compute_properties()
}

#[allow(clippy::too_many_arguments)]
#[tauri::command]
pub fn model_rebuild_from_grid(
    name: String,
    x_spacings: Vec<f64>,
    y_spacings: Vec<f64>,
    z_heights: Vec<f64>,
    material: SteelMaterial,
    column_section: SteelSection,
    beam_section: SteelSection,
    fixed_base: bool,
) -> Result<StructuralModel, AppError> {
    if x_spacings.is_empty() || z_heights.is_empty() {
        return Err(AppError::io("At least 1 X-bay spacing and 1 story height are required."));
    }
    if x_spacings.iter().chain(y_spacings.iter()).chain(z_heights.iter()).any(|v| *v <= 0.1 || !v.is_finite()) {
        return Err(AppError::io("All bay spacings and story heights must be greater than 0.1 m."));
    }
    let grid = GridSystem::from_spacings(&x_spacings, &y_spacings, &z_heights);
    let restraint = if fixed_base {
        Restraint::fixed()
    } else {
        Restraint::pinned()
    };
    let mut model = generate_frame_from_grid(
        name,
        grid,
        material,
        column_section,
        beam_section,
        restraint,
    );
    // Apply clean default gravity loads on elevated beams so the frame solves immediately.
    let beam_ids: Vec<(String, bool)> = model
        .members
        .iter()
        .filter(|m| matches!(m.role, MemberRole::PrimaryBeam))
        .map(|m| (m.id.clone(), m.id.starts_with("BX")))
        .collect();
    for (id, is_x) in beam_ids {
        model.member_loads.push(MemberDistributedLoad::uniform(
            id.clone(),
            "DEAD",
            LoadDirection::GlobalZ,
            if is_x { -10_000.0 } else { -5_000.0 },
        ));
        model.member_loads.push(MemberDistributedLoad::uniform(
            id,
            "LIVE",
            LoadDirection::GlobalZ,
            if is_x { -8_000.0 } else { -4_000.0 },
        ));
    }
    Ok(model)
}

#[tauri::command]
pub fn s2k_preview(model: StructuralModel) -> String {
    export_s2k(&model)
}

#[tauri::command]
pub fn report_export_xlsx(
    path: String,
    model: StructuralModel,
    analysis: AnalysisResults,
) -> Result<SaveResult, AppError> {
    let bytes = report_exporter::export_xlsx(&path, &model, &analysis)?;
    Ok(SaveResult { path, bytes })
}

#[tauri::command]
pub fn report_export_pdf(
    path: String,
    model: StructuralModel,
) -> Result<SaveResult, AppError> {
    // Recompute from one project snapshot. Do not round-trip multi-MB station data via WebView.
    let analysis = run_analysis(&model)?;
    let bytes = report_exporter::export_pdf(&path, &model, &analysis)?;
    Ok(SaveResult { path, bytes })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pdf_command_uses_project_snapshot_and_signed_factors() {
        let mut model = template_4story_reference();
        model.combinations[0].name = "Service (wind)".into();
        model.combinations[0].factors = vec![("DEAD".into(), 1.0), ("WX".into(), -0.6)];
        let path = std::env::temp_dir().join(format!("star5000-report-{}.pdf", std::process::id()));
        let saved = report_export_pdf(path.to_string_lossy().into_owned(), model).unwrap();
        let data = std::fs::read(&path).unwrap();
        std::fs::remove_file(path).unwrap();
        assert_eq!(saved.bytes, data.len());
        let pdf = String::from_utf8_lossy(&data);
        assert!(pdf.contains(r"Service \(wind\)"));
        assert!(pdf.contains("1 x DEAD - 0.6 x WX"));
        assert!(pdf.contains("S11 max"));
        assert!(!pdf.contains("DCR"));
    }
}
