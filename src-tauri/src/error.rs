use serde::{Deserialize, Serialize};
use star5000_core::domain::solver::SolverError;
use star5000_core::io::{S2kError, Star5Error};

/// Structured IPC error contract returned by all STAR5000 Tauri commands.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppError {
    pub code: String,
    pub message: String,
    pub recovery_hint: Option<String>,
    pub affected_ids: Vec<String>,
}

impl AppError {
    pub fn io(msg: impl Into<String>) -> Self {
        Self {
            code: "IO_ERROR".to_string(),
            message: msg.into(),
            recovery_hint: None,
            affected_ids: Vec::new(),
        }
    }

    pub fn invalid_template(id: &str) -> Self {
        Self {
            code: "INVALID_TEMPLATE".to_string(),
            message: format!("Unknown template ID '{id}'."),
            recovery_hint: None,
            affected_ids: Vec::new(),
        }
    }
}

impl From<SolverError> for AppError {
    fn from(err: SolverError) -> Self {
        match err {
            SolverError::PreflightFailed(report) => {
                let first = report.issues.first();
                Self {
                    code: "PREFLIGHT_FAILED".to_string(),
                    message: first
                        .map(|i| i.message.clone())
                        .unwrap_or_else(|| "Pre-flight validation failed.".to_string()),
                    recovery_hint: first.and_then(|i| i.recovery_hint.clone()),
                    affected_ids: first.map(|i| i.affected_ids.clone()).unwrap_or_default(),
                }
            }
            SolverError::SingularMatrix {
                combo_id,
                min_pivot_ratio,
            } => Self {
                code: "SINGULAR_MATRIX".to_string(),
                message: format!(
                    "Stiffness matrix is unstable for '{combo_id}' (pivot ratio {min_pivot_ratio:.2e})."
                ),
                recovery_hint: Some("AUTO_FIX_FIXED_SUPPORTS".to_string()),
                affected_ids: Vec::new(),
            },
            SolverError::InvalidLoad(msg) => Self {
                code: "INVALID_LOAD".to_string(),
                message: msg,
                recovery_hint: None,
                affected_ids: Vec::new(),
            },
        }
    }
}

impl From<Star5Error> for AppError {
    fn from(err: Star5Error) -> Self {
        Self {
            code: "STAR5_FORMAT_ERROR".to_string(),
            message: err.to_string(),
            recovery_hint: None,
            affected_ids: Vec::new(),
        }
    }
}

impl From<S2kError> for AppError {
    fn from(err: S2kError) -> Self {
        Self {
            code: "S2K_PARSE_ERROR".to_string(),
            message: err.to_string(),
            recovery_hint: None,
            affected_ids: Vec::new(),
        }
    }
}
