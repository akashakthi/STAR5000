mod adapters;
mod commands;
mod error;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            commands::project_create_template,
            commands::project_open,
            commands::project_save,
            commands::model_preflight,
            commands::solver_run_analysis,
            commands::design_run_sni1729,
            commands::s2k_export_file,
            commands::s2k_import_file,
            commands::s2k_preview,
            commands::catalog_presets,
            commands::section_compute_properties,
            commands::model_rebuild_from_grid,
            commands::report_export_xlsx,
            commands::report_export_pdf,
        ])
        .run(tauri::generate_context!())
        .expect("error while running STAR5000");
}
