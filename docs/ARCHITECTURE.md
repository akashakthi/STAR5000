> **Current workflow** — See [the feature audit](UX_AUDIT.md) for the revised scope. References below to the SNI design step and DCR reports describe the earlier design. The active desktop workflow now ends at Show Forces/Stresses and supports editable linear combinations.

# STAR5000 — Software Architecture Specification

**Product:** STAR5000 — *3D Steel Frame Analysis & SNI 1729:2020 Design Studio*  
**Version:** 1.0 (Locked Pre-Implementation Architecture)  
**Companion Docs:** [PRD.md](./PRD.md) | [DESIGN_SPEC.md](./DESIGN_SPEC.md)  
**Target Stack:** Tauri v2 · Rust (`nalgebra`) · React (TypeScript) · Tailwind CSS v4 · Zustand · Three.js  
**Packaging:** Standalone Offline Windows `.exe` / `.msi`  

---

## 1. Executive Decision

**Locked Architecture: Pragmatic Hybrid — Hexagonal (Ports & Adapters) in Rust + Reactive MVVM in React/Three.js.**

STAR5000 splits cleanly into two distinct engineering domains: deterministic structural mechanics (Rust backend) and interactive 3D CAD visualization (TypeScript frontend). Using a single monolithic pattern forces painful trade-offs; pairing each layer with the pattern that fits it best gives maximum clarity, reliability, and grading strength under the UNISSULA UAS rubric:

| Pattern Evaluated | Decision | Rationale for STAR5000 |
| --- | :---: | --- |
| **Pragmatic Hexagonal (Rust Backend)** | **Adopted** | Isolates `domain/` (6-DOF DSM solver, equilibrium, SNI 1729:2020) from Tauri, UI, and file formats. Enables millisecond `cargo test` validation against hand calculations and SAP2000 `.s2k` benchmarks (**40% UAS rubric weight**). Avoids enterprise over-engineering: traits/ports are introduced only at real I/O boundaries (`.star5`, `.s2k`, reports). |
| **Reactive MVVM (Frontend + Three.js)** | **Adopted** | Decouples React UI views (`features/`) from state/ViewModel logic (`stores/`) and the real-time WebGL viewport (`engine3d/`). Changes in modals immediately propagate to the 3D scene, Property Inspector, and Model Explorer without manual DOM/scene glue code. |
| **Pure MVC** | Rejected | In 3D CAD/FEM desktop apps, Controllers quickly degrade into bloated *God Classes* mixing camera orbit, dialogs, solver math, and file I/O—making isolated mathematical verification brittle. |
| **Pure MVVM Alone** | Rejected | Solves frontend UI reactivity cleanly, but provides no architectural boundary for backend numerical solvers, interchange formats (`.s2k`), or report exporters. |
| **Pure ECS** | Rejected | Optimized for tens of thousands of dynamic game entities per frame. For structural frames (joints, members, sections, load cases, SNI clauses), ECS obscures readable engineering formulas needed for the **10% source code appendix rubric**. |

---

## 2. System Architecture & Dependency Rule

Dependencies strictly point **inward**: outer UI, Tauri, and file adapters may depend on inner use cases and domain types, while `domain/` depends on **nothing** except pure math crates (`nalgebra`, `serde` for DTO neutrality when desired, or pure structs mapped in adapters).

```text
┌────────────────────────────────────────────────────────────────────────────┐
│  FRONTEND — React + TypeScript + Tailwind v4 + Three.js (Reactive MVVM)   │
│                                                                            │
│   ┌──────────────────────────┐        ┌─────────────────────────────────┐  │
│   │  Views (features/)       │◄──────►│  ViewModels (stores/ — Zustand) │  │
│   │  • Hub & Templates       │        │  • useModelStore (+Undo/Redo)   │  │
│   │  • 3D Studio Shell       │        │  • useViewportStore             │  │
│   │  • Setup Modals          │        │  • useResultsStore              │  │
│   │  • Analysis & SNI Panels │        │  • useUiStore (Units, Stepper)  │  │
│   └──────────────────────────┘        └────────┬───────────────┬────────┘  │
│                                                │ subscribe     │ calls     │
│   ┌──────────────────────────┐                 ▼               ▼           │
│   │  engine3d/ (Three.js)    │◄────────────────┘  ┌─────────────────────┐  │
│   │  • Extruded WF/H Meshes  │                    │  api/tauriClient.ts │  │
│   │  • Corner 3D Axis Gizmo  │                    │  (Typed IPC Bridge) │  │
│   │  • Split Ortho & Sync    │                    └──────────┬──────────┘  │
│   │  • Hermite Deform & M/V  │                               │             │
│   └──────────────────────────┘                               │             │
└──────────────────────────────────────────────────────────────┼─────────────┘
                                         Tauri v2 IPC (JSON)   │
┌──────────────────────────────────────────────────────────────▼─────────────┐
│  BACKEND — Rust (Pragmatic Hexagonal / Ports & Adapters)                   │
│                                                                            │
│   Inbound Adapters                                                         │
│   ├── adapters/inbound/tauri_commands.rs   (thin IPC wrapper + AppError)   │
│   └── tests/*.rs                           (automated cargo test harness)  │
│                                     │                                      │
│                                     ▼                                      │
│   Application Layer (application/)                                         │
│   ├── use_cases.rs  (create_project, run_preflight, run_analysis,          │
│   │                  run_sni_check, export_s2k, import_s2k, export_report) │
│   └── ports.rs      (ProjectRepository, S2kInterchange, ReportExporter)    │
│                                     │                                      │
│                                     ▼                                      │
│   Domain Core (domain/) — ZERO Tauri · ZERO UI · ZERO Filesystem I/O       │
│   ├── model/        (Grid, Node, Member, Material, Section, Load, Combo)   │
│   ├── preflight/    (Restraint, connectivity, zero-length, singularity)    │
│   ├── solver/       (6-DOF 3D DSM, nalgebra LU partial pivot, equilibrium) │
│   └── sni1729/      (Ch. E3, F2/F3, G2, H1-1, B1/B2, deflection & drift)   │
│                                                                            │
│   Outbound Adapters (implements application::ports)                        │
│   ├── adapters/outbound/star5_repo.rs       (.star5 JSON, atomic save)     │
│   ├── adapters/outbound/s2k_adapter.rs      (SAP2000 .s2k import/export)   │
│   └── adapters/outbound/report_exporter.rs  (PDF & .xlsx workbook export)  │
└────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Canonical Engineering Rules & CAD Patterns

### 3.1 SI Canonical Units Inside the Domain
- All Rust `domain/` computations operate **strictly in `f64` SI base units**:
  - Force: `N` | Length: `m` | Stress/Modulus: `Pa` (`N/m²`) | Moment: `N·m` | Angle: `rad` | Unit Weight: `N/m³`.
- User-facing unit switching (`kN, m, C` ↔ `N, mm, C`) lives **exclusively** in:
  - Frontend display/input helpers: `src/utils/units.ts`
  - Outbound adapters: `s2k_adapter.rs` and `report_exporter.rs`
- **Benefit:** Eliminates mixed-unit bugs (`kN` vs `N`, `MPa` vs `kPa`, `mm⁴` vs `m⁴`) inside stiffness matrices and SNI 1729:2020 equations.

### 3.2 Immutable Snapshot Undo / Redo (`Ctrl+Z` / `Ctrl+Y`)
- `useModelStore` manages project mutations (`addGridLine`, `updateMaterial`, `assignSection`, `assignLoad`, `toggleSupport`, etc.) using an immutable **50-step snapshot ring buffer** (`past[]`, `present`, `future[]`).
- Structural edits never mutate nested objects in place; `engine3d/` and UI panels react cleanly via referential equality checks.
- Solver results in `useResultsStore` carry a `modelRevision` stamp. Whenever `present` changes, stale analysis badges automatically flip to `OUTDATED — Re-run Analysis`.

### 3.3 Zero-Database Portable Storage
- **No SQLite, PostgreSQL, or background server.**
- Each project is a self-contained **`.star5`** JSON document containing `schemaVersion: "1.0"`, metadata, grids, materials, steel sections, geometry, supports, load patterns/assignments, combinations, and optional cached result summary.
- **Atomic Save Strategy:** `star5_repo.rs` writes to `<filename>.star5.tmp`, calls `sync_all()`, and atomically renames over the target `.star5` file—preventing file corruption on crash or power loss.
- Recent files index (`recent_projects.json` + thumbnail refs) sits cleanly in the OS app-data directory via Tauri's `app_data_dir()`.

### 3.4 Isolated 60 FPS Three.js Engine (`src/engine3d/`)
- React renders declarative workspace chrome, floating glass panels, and dialogs; **Three.js owns the WebGL2 render loop** (`requestAnimationFrame` driven independently of React state churn).
- Subscribes selectively to `useModelStore` (geometry/sections), `useViewportStore` (camera preset, projection, visibility toggles, story slice), and `useResultsStore` (deformed shape, internal force diagrams, DCR colors).
- Handles:
  - Extruded steel cross-sections (`WF`, `H-Beam`, `RHS/SHS`, `CHS`, `C`, `L`) color-coded by role.
  - **Unity/Roblox/Unreal-style Corner 3D Axis Gizmo** (`+X` Side X / Y-Z, `+Y` Side Y / X-Z, `+Z` Top / X-Y, `Persp ⇄ Ortho`, hold-and-drag manual orbit).
  - **Split Orthographic Sync** (linked pan/zoom between 3D Iso, Front X-Z, and Plan X-Y).
  - **Hermite Cubic Deformed Shape** animation (respects `prefers-reduced-motion`).
  - **Filled 3D Internal Force Ribbons** (`M3-3`, `M2-2`, `V2-2`, `V3-3`, `Axial N`, `Torsion T`) and **DCR Heatmap**.
- **Zero structural mechanics formulas** exist in `src/engine3d/`.

---

## 4. Repository & Module Structure

Every module maps directly to functional requirements (`FR-01`–`FR-20`) in [PRD.md](./PRD.md):

```text
.
├── Cargo.toml                         # Rust workspace root (star5000-core + src-tauri)
├── package.json                       # Frontend dependencies & Tauri CLI scripts
├── README.md                          # Project overview, benchmarks & quick start
├── LICENSE                            # MIT License
├── docs/
│   ├── PRD.md                         # Product requirements & UAS rubric
│   ├── DESIGN_SPEC.md                 # Tokens, depth/glass rules, Corner Gizmo
│   ├── ARCHITECTURE.md                # This blueprint
│   ├── VALIDATION.md                  # 4-tier test evidence & SAP2000 checklist
│   ├── USER_GUIDE.md                  # End-user guide & shortcuts
│   └── FIGMA_HANDOFF_LEDGER.json      # Reference Figma node IDs & prototype links
├── assets/
│   └── renders/                       # High-res 3D steel frame renders
├── public/
│   └── renders/                       # Bundled Project Hub card thumbnails
├── crates/
│   └── star5000-core/                 # ── PURE RUST HEXAGONAL CORE (Zero Tauri/UI) ──
│       ├── Cargo.toml                 # nalgebra, serde, serde_json, thiserror
│       ├── src/
│       │   ├── lib.rs
│       │   ├── domain/                # STRICTLY SI BASE UNITS (N, m, Pa, rad)
│       │   │   ├── mod.rs
│       │   │   ├── model/
│       │   │   │   ├── mod.rs         # StructuralModel root aggregate, Restraint, Joint, Member
│       │   │   │   ├── grid.rs        # FR-03: X/Y/Z grids, from_spacings()
│       │   │   │   ├── material.rs    # FR-05: BJ 34–55, ASTM A992 presets
│       │   │   │   ├── section.rs     # FR-06: WF, H, RHS/SHS, CHS, C, L props
│       │   │   │   ├── load.rs        # FR-07/08: patterns, trap. loads, DFBK combos
│       │   │   │   └── templates.rs   # FR-02: 1-story UAS & 4-story 2x2 bay generators
│       │   │   ├── preflight.rs       # FR-12: restraints, connectivity, diagnostics
│       │   │   ├── solver/
│       │   │   │   ├── mod.rs         # FR-11: solver exports
│       │   │   │   ├── stiffness.rs   # 12×12 local stiffness + 3D [T] + 4-pt Gauss FEQ
│       │   │   │   ├── fem.rs         # Global assembly + nalgebra LU partial pivot
│       │   │   │   ├── forces.rs      # FR-13/14: end forces + Hermite stations
│       │   │   │   └── equilibrium.rs # FR-18: ΣF vs ΣR global check
│       │   │   └── sni1729/
│       │   │       ├── mod.rs         # Design orchestration, DesignOptions, CalculationStep
│       │   │       ├── flexure.rs     # Ch. F2/F3/F6/F7/F8/F10 (3 LTB zones)
│       │   │       ├── shear.rs       # Ch. G2 compact & slender webs
│       │   │       ├── compression.rs # Ch. E3 flexural buckling
│       │   │       ├── interaction.rs # Ch. H1-1a/b + App. 8 B1/B2 amplification
│       │   │       └── serviceability.rs # L/240 beam sag & H/400 story drift
│       │   └── io/
│       │       ├── mod.rs
│       │       ├── star5.rs           # Pure JSON .star5 serializer/deserializer
│       │       └── s2k.rs             # Pure SAP2000 v25 .s2k export/import
│       └── tests/                     # Automated Validation Suite (40% UAS Rubric)
│           ├── phase1_solver_tests.rs       # Tier 1: analytical mechanics & equilibrium (6 tests)
│           ├── sni1729_hand_calcs.rs        # Tier 2: textbook SNI 1729:2020 calcs (4 tests)
│           └── sap2000_interchange_tests.rs # Tier 3: .star5 & .s2k roundtrip (2 tests)
├── src-tauri/                         # ── TAURI v2 ADAPTER SHELL ──
│   ├── Cargo.toml                     # depends on star5000-core, rust_xlsxwriter
│   ├── tauri.conf.json                # Window & NSIS/MSI offline bundler config
│   ├── capabilities/default.json      # Tauri v2 capability permissions
│   ├── icons/                         # Multi-resolution Windows app icons
│   └── src/
│       ├── main.rs / lib.rs           # Tauri bootstrap & IPC handler registration
│       ├── error.rs                   # Structured AppError contract
│       ├── commands.rs                # 14 thin #[tauri::command] entrypoints
│       └── adapters/
│           ├── mod.rs
│           ├── star5_repo.rs          # FR-01/19: atomic .star5 & .s2k file I/O
│           └── report_exporter.rs     # FR-20: 5-sheet .xlsx & A4 .pdf exporters (2 tests)
└── src/                               # ── FRONTEND (Reactive MVVM) ──
    ├── App.tsx / main.tsx / index.css # Root shell, offline fonts & Tailwind v4 tokens
    ├── api/
    │   └── tauriClient.ts             # Single typed invoke() gateway
    ├── stores/                        # ViewModels (Zustand)
    │   ├── useModelStore.ts           # Active model + 50-step Undo/Redo history
    │   ├── useViewportStore.ts        # Camera, Gizmo, Ortho split, visibility flags
    │   ├── useResultsStore.ts         # Analysis + SNI results + modelRevision flag
    │   └── useUiStore.ts              # Active step, modals, unit system, toasts
    ├── engine3d/                      # Isolated Three.js / WebGL2 subsystem
    │   ├── Viewport3D.tsx             # Main 3D canvas, deformed shape & force ribbons
    │   ├── AxisGizmo.tsx              # FR-09: Corner 3D Axis Gizmo + orbit drag
    │   └── extrudeSection.ts          # Extruded steel cross-section geometry builder
    ├── components/                    # Reusable Atomic UI primitives
    │   ├── BrandEmblem.tsx
    │   ├── SteelSectionIcon.tsx
    │   └── UiPrimitives.tsx
    ├── features/
    │   ├── hub/ProjectHub.tsx         # FR-01/02: Project Hub & 5 Quick Start templates
    │   ├── workspace/
    │   │   ├── StudioWorkspace.tsx    # Top Stepper, Dark Rail, Explorer, Inspector
    │   │   └── SplitOrthoView.tsx     # FR-09: Linked 2-pane orthographic view
    │   ├── modals/                    # FR-03/05/06/07: ModalShell, Grid, Material, Section, Loads
    │   └── results/
    │       └── ResultsTableDrawer.tsx # Collapsible tabular displacements/forces/DCR drawer
    ├── types/
    │   └── structural.ts              # Shared TypeScript DTO contracts
    └── utils/
        └── units.ts                   # Display/input conversion (kN·m ↔ N·mm)
```

---

## 5. Typed Tauri IPC Contract

All frontend–backend calls pass through `src/api/tauriClient.ts` and map to thin `#[tauri::command]` handlers returning `Result<T, AppError>`.

| IPC Command | Input DTO | Output DTO | Mapped FR |
| --- | --- | --- | :---: |
| `project_create_template` | `{ templateId }` | `StructuralModel` | `FR-02` |
| `project_open` | `{ path }` | `StructuralModel` | `FR-01` |
| `project_save` | `{ path, model }` | `SaveResult { path, bytes }` | `FR-01` |
| `model_preflight` | `{ model }` | `DiagnosticReport` (`issues[]`, `canAutoFix`) | `FR-12` |
| `solver_run_analysis` | `{ model }` | `AnalysisResults` (displacements, forces, reactions, equilibrium) | `FR-11, 13, 14, 18` |
| `design_run_sni` | `{ model, analysis, options }` | `SniDesignReport` (member DCRs + step-by-step clauses) | `FR-15, 16, 17` |
| `s2k_export_file` | `{ path, model }` | `SaveResult { path, bytes }` | `FR-19` |
| `s2k_import_file` | `{ path }` | `S2kImportResult { model, warnings }` | `FR-19` |
| `s2k_preview` | `{ model }` | `String` (SAP2000 `.s2k` text) | `FR-19` |
| `catalog_presets` | `()` | `CatalogPresets { materials, sections }` | `FR-05, 06` |
| `section_compute_properties` | `{ shape }` | `SectionProperties` | `FR-06` |
| `model_rebuild_from_grid` | `{ name, xSpacings, ySpacings, zHeights, material, columnSection, beamSection, fixedBase }` | `StructuralModel` | `FR-03` |
| `report_export_xlsx` | `{ path, model, analysis, sni }` | `SaveResult { path, bytes }` | `FR-20` |
| `report_export_pdf` | `{ path, model, analysis, sni }` | `SaveResult { path, bytes }` | `FR-20` |

**Structured Error Contract (`AppError`):**
```json
{
  "code": "SINGULAR_MATRIX | MISSING_RESTRAINT | INVALID_SECTION | IO_ERROR | S2K_PARSE_ERROR",
  "message": "Base joints at Z = 0.0 m have no boundary restraints.",
  "recoveryHint": "AUTO_FIX_FIXED_SUPPORTS",
  "affectedIds": ["J1", "J2", "J3"]
}
```

---

## 6. End-to-End Execution Flow

1. **Model & Edit (`MVVM`):** User modifies grids, materials, sections, supports, or loads via Setup Modals or inline Property Inspector → `useModelStore` pushes an immutable snapshot (SI conversion at boundary) and invalidates stale results.
2. **Pre-Flight Check (`Domain`):** Clicking **Run Analysis (`F5`)** first runs `model_preflight`. If unstable or missing restraints, UI shows a plain-English diagnostic card with 1-click auto-fix.
3. **6-DOF DSM Solve (`Rust Domain`):** `stiffness.rs` builds each member's $12\times12$ local stiffness matrix, transforms to global coordinates via $[T]^T[k][T]$, assembles $[K_{ff}]$, applies fixed-end forces for uniform/trapezoidal loads and self-weight, and solves $[K_{ff}]\{d_f\} = \{F_f\}$ via `nalgebra` LU decomposition with partial pivoting.
4. **Equilibrium Verification (`Rust Domain`):** `equilibrium.rs` compares $\sum F_{X,Y,Z}$ against support reactions $\sum R_{X,Y,Z}$ for every load combination and stamps `PASS/FAIL` (`< 0.01%`).
5. **SNI 1729:2020 Check (`Rust Domain`):** `sni1729/` evaluates Ch. F2/F3, G2, E3, H1-1 (with separated $M_{nt}/M_{lt}$ for $B_1, B_2$), and drift, generating **exact step-by-step equation traces** for every member.
6. **Visualize & Export (`Three.js` + `Outbound Adapters`):** Frontend renders Hermite deformed curves, filled M/V/N ribbons, and DCR heatmap. Outbound adapters export `.star5`, SAP2000 `.s2k`, PDF reports, or `.xlsx` tables without touching the solver.

---

## 7. Three-Tier Validation Strategy (40% UAS Rubric)

| Tier | Test Suite | Target Tolerance | Purpose |
| --- | --- | :---: | --- |
| **Tier 1** | `tests/equilibrium_and_beams.rs` | `< 0.01%` | Exact closed-form checks (simply supported beam, cantilever, fixed-fixed portal, global $\sum F = \sum R$). |
| **Tier 2** | `tests/sni1729_hand_calcs.rs` | `< 0.5%` | Reproduces manual SNI 1729:2020 textbook calculations for $\phi M_n$, $\phi V_n$, $\phi P_n$, $B_1/B_2$, and H1-1 interaction. |
| **Tier 3** | `tests/sap2000_validation.rs` | `< 5%` (goal `< 1%`) | Compares identical `.s2k`-exported **1-story UAS portal** and **4-story 2×2 bay reference frame** against SAP2000 v25 outputs. |

---

## 8. Five-Phase Build Sequence

| Phase | Deliverable | Exit Gate | Status |
| :---: | :--- | :--- | :---: |
| **Phase 1** | Pure Rust `domain/` (`model`, `preflight`, 6-DOF `solver`, `equilibrium`) | `cargo test` passes Tier 1 (`Δ < 0.01%`) | Completed & Verified (`6/6 PASS`) |
| **Phase 2** | Rust `sni1729/` + `.star5` & `.s2k` pure string adapters | `cargo test` passes Tier 2 & Tier 3 `.s2k` roundtrip | Completed & Verified (`6/6 PASS`) |
| **Phase 3** | Tauri v2 + React + Tailwind v4 shell + Zustand MVVM + Three.js Viewport & Corner 3D Axis Gizmo | Interactive 3D frame opens/saves `.star5` cleanly | Completed & Verified |
| **Phase 4** | Setup Modals (Grid, Material, Section, Loads) + Split Ortho + Deformed/Force Diagrams + SNI Inspector & Tables | End-to-end UX flow matches design spec | Completed & Verified |
| **Phase 5** | Native `.xlsx` & `.pdf` exporters + Offline Windows build (`STAR5000.exe`, `-setup.exe`, `.msi`) | Portable `STAR5000.exe` runs on clean Windows 10/11 | Completed & Verified (`2/2 PASS`, `14/14 total`) |
