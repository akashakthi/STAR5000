//! STAR5000 pure Rust hexagonal domain core.
//!
//! Contains strictly SI-canonical (`N`, `m`, `Pa`, `rad`) structural models,
//! pre-flight diagnostics, the 6-DOF/node 3D Direct Stiffness Method solver,
//! the SNI 1729:2020 (DFBK) steel design engine, and pure string-level
//! `.star5` JSON & SAP2000 `.s2k` interchange adapters.
//! Zero Tauri, UI, or filesystem dependencies live in this crate.

pub mod domain;
pub mod io;
