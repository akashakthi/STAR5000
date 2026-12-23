use thiserror::Error;

use crate::domain::model::StructuralModel;

#[derive(Debug, Error)]
pub enum Star5Error {
    #[error("Failed to serialize .star5 JSON: {0}")]
    Serialize(#[from] serde_json::Error),

    #[error("Unsupported .star5 schema version '{0}' (expected '1.0').")]
    UnsupportedSchema(String),
}

/// Serializes a `StructuralModel` to pretty-printed `.star5` JSON text.
pub fn serialize_star5(model: &StructuralModel) -> Result<String, Star5Error> {
    Ok(serde_json::to_string_pretty(model)?)
}

/// Deserializes `.star5` JSON text and recomputes derived section properties for integrity.
pub fn deserialize_star5(json: &str) -> Result<StructuralModel, Star5Error> {
    let mut model: StructuralModel = serde_json::from_str(json)?;
    if model.schema_version != "1.0" {
        return Err(Star5Error::UnsupportedSchema(model.schema_version));
    }
    for sec in &mut model.sections {
        sec.props = sec.shape.compute_properties();
    }
    // Legacy grids stored the same definition twice. Preserve conflicting
    // definitions for preflight rather than silently choosing one.
    let mut unique = Vec::with_capacity(model.sections.len());
    for section in model.sections {
        if !unique.contains(&section) {
            unique.push(section);
        }
    }
    model.sections = unique;
    Ok(model)
}
