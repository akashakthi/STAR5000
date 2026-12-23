use std::fs::{self, File};
use std::io::Write;
use std::path::Path;

use star5000_core::domain::model::StructuralModel;
use star5000_core::io::{deserialize_star5, export_s2k, import_s2k, serialize_star5};

use crate::error::AppError;

/// Writes a `.star5` file atomically (`*.tmp` -> `sync_all()` -> `rename`).
pub fn save_star5_atomic(path: &str, model: &StructuralModel) -> Result<usize, AppError> {
    let json = serialize_star5(model)?;
    let target = Path::new(path);
    if let Some(parent) = target.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent).map_err(|e| AppError::io(e.to_string()))?;
        }
    }
    let tmp_path = format!("{path}.tmp");
    {
        let mut f = File::create(&tmp_path).map_err(|e| AppError::io(e.to_string()))?;
        f.write_all(json.as_bytes())
            .map_err(|e| AppError::io(e.to_string()))?;
        f.sync_all().map_err(|e| AppError::io(e.to_string()))?;
    }
    fs::rename(&tmp_path, target).map_err(|e| {
        let _ = fs::remove_file(&tmp_path);
        AppError::io(e.to_string())
    })?;
    Ok(json.len())
}

pub fn load_star5(path: &str) -> Result<StructuralModel, AppError> {
    let content = fs::read_to_string(path).map_err(|e| AppError::io(e.to_string()))?;
    Ok(deserialize_star5(&content)?)
}

pub fn write_s2k(path: &str, model: &StructuralModel) -> Result<usize, AppError> {
    let s2k = export_s2k(model);
    fs::write(path, s2k.as_bytes()).map_err(|e| AppError::io(e.to_string()))?;
    Ok(s2k.len())
}

pub fn read_s2k(path: &str) -> Result<(StructuralModel, Vec<String>), AppError> {
    let content = fs::read_to_string(path).map_err(|e| AppError::io(e.to_string()))?;
    Ok(import_s2k(&content)?)
}
