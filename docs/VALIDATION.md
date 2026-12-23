> **Current workflow** — See [the feature audit](UX_AUDIT.md) for the revised scope. References below to the SNI design step and DCR reports describe the earlier design. The active desktop workflow now ends at Show Forces/Stresses and supports editable linear combinations.

# STAR5000 — Testing & Validation Report

**Product:** STAR5000 — *3D Steel Frame Analysis & SNI 1729:2020 Design Studio*  
**Companion Docs:** [README.md](../README.md) · [PRD.md](./PRD.md) · [ARCHITECTURE.md](./ARCHITECTURE.md)  
**Rubric Alignment:** UNISSULA UAS — Testing & Validation Methodology (**40% weight**)  

---

## 1. Verification Philosophy

STAR5000 isolates all structural mechanics and SNI 1729:2020 design provisions inside the pure Rust crate `crates/star5000-core`, operating strictly in **SI base units (`N`, `m`, `Pa`, `rad`)** with zero dependency on Tauri, UI state, or WebGL. This architecture allows the complete analysis solver, code-checking clauses, and interchange adapters to be validated headlessly and deterministically through `cargo test`.

Every metric recorded in this document comes directly from the release test run:

```powershell
cargo test --workspace --release -- --nocapture
# Result: 14 passed; 0 failed; 0 ignored; 0 warnings
```

---

## 2. Tier 1 — Analytical Mechanics & Equilibrium

**Test File:** `crates/star5000-core/tests/phase1_solver_tests.rs` (**6 / 6 PASS**)

### Closed-Form Structural Benchmarks

| Test Case | Analytical Formulas Verified | Tolerance | Result |
| :--- | :--- | :---: | :---: |
| `cantilever_major_minor_axial_and_torsion_exact` | Axial `PL/(EA)`, major `PL³/(3EIx)` & `PL²/(2EIx)`, minor `PL³/(3EIy)` & `PL²/(2EIy)`, torsion `TL/(GJ)`, end forces `N, M2, M3, T` | `rel_tol = 1e-10` (disp) · `1e-9` (forces) | PASS (`eq_diff < 1e-8%`) |
| `fixed_fixed_beam_uniform_load_exact` | End moment `-wL²/12`, midspan `+wL²/24`, end shear `±wL/2`, midspan deflection `-wL⁴/(384EI)` | `rel_tol = 1e-9` | PASS (`eq_diff < 1e-8%`) |
| `fixed_fixed_beam_triangular_trapezoidal_load_exact` | Asymmetric triangular `0 → w`: `Mi = -wL²/30`, `Mj = -wL²/20`, `Vi = +3wL/20`, `Vj = -7wL/20` | `rel_tol = 1e-9` | PASS (`eq_diff < 1e-8%`) |

### Multi-Member 3D Frame Benchmarks

| Test Case | Geometry & Load Combos | Solve Time (Release) | Global Equilibrium Diff | Key Response |
| :--- | :--- | ---: | ---: | :--- |
| `portal_1story_uas_symmetry_self_weight_and_equilibrium` | 8 joints · 8 members · 4 combos (beam + column self-weight verified) | `0.219 ms` | `0.000000%` | `1.2D+1.6L max_disp = 0.259 mm` · symmetric base `Rz` verified to `1e-9` |
| `reference_4story_frame_multi_combo_and_envelope` | 45 joints · 84 members · 270 DOF · 4 combos + Envelope | `1.644 ms` | `0.000000%` | `WX roof_ux = 111.56 mm` · `WY roof_uy = 153.48 mm` · `max M3 env = 175.38 kNm` |

### Pre-Flight Negative Test Cases

`preflight_catches_unstable_and_invalid_models` verifies that invalid structures are cleanly rejected before matrix factorization:
- `DiagnosticCode::MissingRestraint` — rejects frames with zero restrained base joints (`SolverError::PreflightFailed`).
- `DiagnosticCode::DisconnectedSubframe` — detects floating/isolated members via BFS connectivity traversal.
- `DiagnosticCode::ZeroLengthMember` — blocks degenerate members referencing the same start and end joint.

---

## 3. Tier 2 — SNI 1729:2020 Hand-Calculation Verification

**Test File:** `crates/star5000-core/tests/sni1729_hand_calcs.rs` (**4 / 4 PASS**)

| Test Case | Code Clause | Section / Material | Verified Measured Output |
| :--- | :--- | :--- | :--- |
| `wf300_flexure_all_three_ltb_zones` | Ch. F2 (Yielding, Inelastic LTB, Elastic LTB) | `WF 300×150×6.5×9` · `BJ 41` (`Fy = 250 MPa`) | `Lp = 1.665 m` · `Lr = 4.983 m` · `φMn(1 m) = 117.47 kNm` · `φMn(3 m) = 99.49 kNm` · `φMn(8 m) = 37.28 kNm` (`rel_tol = 1e-9`) |
| `wf300_shear_compact_and_slender_web` | Ch. G2 (Compact & Slender Built-Up Web) | `WF 300×150` & `PG 1200×300×6×16` · `BJ 41` | `WF300 φVn = 292.50 kN` (`φ = 1.00`, `Cv1 = 1.00`) · `PG1200 φVn = 358.99 kN` (`φ = 0.90`, `Cv1 = 0.369`) |
| `h200_column_compression_and_h1_interaction` | Ch. E3 & Ch. H1-1a / H1-1b | `H 200×200×8×12` · `L = 4.0 m` (`Kx = 1.25`, `Ky = 1.40`) | `KL/r = 110.3` · `Fcr = 131.2 MPa` · `φPn = 733.06 kN` · `H1-1a = 1.200` · `H1-1b = 0.950` |

### End-to-End SNI Design Pipeline Summary (`full_1story_and_4story_sni_design_pipeline`)

| Model | Critical Member | Max DCR | SAFE / FAIL | Max Beam Sag (Limit `L/240`) | Max Inter-Story Drift (Limit `H/400`) |
| :--- | :---: | ---: | :---: | :---: | :---: |
| **1-Story UAS Portal** | `C4` | `0.701` | `8 safe / 0 fail` | `14.36 mm` (limit `25.00 mm`) | `0.00356` (limit `0.00250`) |
| **4-Story 2×2 Bay Reference** | `C5` | `1.715` | `38 safe / 46 fail` | `16.69 mm` (limit `29.17 mm`) | `0.01188` (limit `0.00250`) |

All member checks emit finite non-negative DCR values, non-empty transparent `CalculationStep` audit traces, and second-order amplification factors `B1x ≥ 1.0` and `B2x ≥ 1.0`.

---

## 4. Tier 3 — `.star5` & SAP2000 `.s2k` Interchange Verification

**Test File:** `crates/star5000-core/tests/sap2000_interchange_tests.rs` (**2 / 2 PASS**)

### Automated Roundtrip Results

| Test Case | File Payload | Precision / Difference | Result |
| :--- | ---: | ---: | :---: |
| `star5_json_roundtrip_exact` (4-Story) | `65,774 bytes` | Section `Ix`, `Area`, `max_disp`, and envelope `M3` within `1e-12` | PASS |
| `s2k_export_and_import_roundtrip` — 1-Story UAS Portal | `6,227 bytes` | `0` warnings · `max_rel_diff = 0.000000%` across all DOFs & `M3/V2/N` | PASS |
| `s2k_export_and_import_roundtrip` — 4-Story Reference | `39,436 bytes` | `0` warnings · `max_rel_diff = 0.000000%` across all DOFs & `M3/V2/N` | PASS |

The `.s2k` serializer validates presence of all **13 required SAP2000 v25 table blocks**:
`PROGRAM CONTROL`, `GRID LINES`, `MATERIAL PROPERTIES 02 - BASIC MECHANICAL PROPERTIES`, `FRAME SECTION PROPERTIES 01 - GENERAL`, `JOINT COORDINATES`, `JOINT RESTRAINT ASSIGNMENTS`, `CONNECTIVITY - FRAME`, `FRAME SECTION ASSIGNMENTS`, `LOAD PATTERN DEFINITIONS`, `JOINT LOADS - FORCE`, `FRAME LOADS - DISTRIBUTED`, `COMBINATION DEFINITIONS`, and `END TABLE DATA`.

### Manual SAP2000 v25 Cross-Validation Checklist

Use this protocol to generate independent external benchmark screenshots for your UAS report (target agreement `< 1%–5%`):

1. Open the model in **STAR5000** (`1-Story UAS Portal` or `4-Story 2×2 Bay Reference`).
2. Press `F5` to run analysis and export both **SAP2000 `.s2k`** and **Excel `.xlsx`** reports.
3. Launch **SAP2000 v25** and select **File → Import → SAP2000 .s2k Text File...**, then choose the exported `.s2k` file.
4. Confirm units initialize as `kN, m, C` and inspect 3D geometry, base restraints, material `BJ 41`, and distributed/wind loads.
5. Run Analysis (`F5` in SAP2000) and compare against STAR5000's **Results Drawer / `.xlsx` workbook**:
   - Total base reactions (`ΣFx, ΣFy, ΣFz`) for `1.4D` and `1.2D + 1.6L`
   - Roof lateral drift (`ux` under `WIND X`, `uy` under `WIND Y`)
   - Governing member forces (`M3-3`, `V2-2`, `N`) on critical column/beam IDs (`C4`, `C5`)
   - Steel frame design interaction ratios (AISC 360-16 LRFD vs SNI 1729:2020 DFBK — identical governing equations)
6. Record percentage differences in Chapter IV (Validation & Discussion) of the UAS report.

---

## 5. Tier 4 — Report Exporters & Frontend Verification

**Test File:** `src-tauri/src/adapters/report_exporter.rs` (**2 / 2 PASS**)

| Verification Check | Measured Output | Validation Criteria | Status |
| :--- | ---: | :--- | :---: |
| `export_xlsx_produces_valid_workbook` | `43,072 bytes` | Valid ZIP `PK` OOXML header; 5 styled sheets (`Executive Summary`, `SNI 1729:2020`, `Force Envelope`, `Displacements`, `Reactions`) | PASS |
| `export_pdf_produces_valid_multipage_report` | `22,684 bytes` | Valid `%PDF-1.4` header, contains `STAR5000` & `SNI 1729:2020`, clean `%%EOF` trailer | PASS |
| TypeScript & Vite production build (`npm.cmd run build`) | Zero errors | Strict `tsc --noEmit` check + Vite vendor-chunked bundle | PASS |

---

## 6. Reproducing Verification Locally

```powershell
# Run all 14 Rust unit & integration tests (release mode, printed metrics)
cargo test --workspace --release -- --nocapture

# Type-check and compile the frontend production bundle
npm.cmd run build
```
