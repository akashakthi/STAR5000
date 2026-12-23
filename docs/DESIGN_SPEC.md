> **Current workflow** — See [the feature audit](UX_AUDIT.md) for the revised scope. References below to the SNI design step and DCR reports describe the earlier design. The active desktop workflow now ends at Show Forces/Stresses and supports editable linear combinations.

# STAR5000 — Design System & Motion Specification

**Theme:** Single Light Clean Technical Studio *(v1.0)*  
**Design Inspiration:** Archy (floating CAD panels, clean grid workspace, bottom tool dock) + Revallo (Project Hub cards, status pills, calm slate hierarchy) + SAP2000 (precision structural views & extruded palettes)  
**UI Language:** 100% Full English  
**Figma Source File:** `gPOIjQSOwFPNVOMgddBrS2` — `🎨 03 Design System (Atomic)`  

---

## 1. Three-Layer Token Architecture

### Layer 1 — Primitives (Raw Values)
| Group | Token | Value |
| --- | --- | --- |
| Slate | `slate-50` / `100` / `200` / `300` / `500` / `600` / `900` | `#F8FAFC` / `#F1F5F9` / `#E2E8F0` / `#CBD5E1` / `#64748B` / `#475569` / `#0F172A` |
| Cobalt | `cobalt-50` / `200` / `600` / `700` / `800` | `#EFF6FF` / `#BFDBFE` / `#2563EB` / `#1D4ED8` / `#1E40AF` |
| Emerald | `emerald-50` / `100` / `300` / `500` / `700` | `#F0FDF4` / `#DCFCE7` / `#86EFAC` / `#22C55E` / `#15803D` |
| Amber | `amber-100` / `300` / `500` / `700` | `#FEF3C7` / `#FCD34D` / `#F59E0B` / `#B45309` |
| Crimson | `crimson-100` / `300` / `500` / `600` | `#FEE2E2` / `#FCA5A5` / `#EF4444` / `#DC2626` |
| Sky | `sky-100` / `600` | `#E0F2FE` / `#0284C7` |
| Orange | `orange-600` | `#EA580C` |
| Canvas | `canvas-bg` / `canvas-grid` | `#F4F6F9` / `#E6EBF2` |

### Layer 2 — Semantic (Light Mode) & Tailwind CSS v4 Mapping
```css
@theme {
  /* Surfaces */
  --color-bg-canvas: #F4F6F9;
  --color-bg-grid: #E6EBF2;
  --color-bg-surface: #FFFFFF;
  --color-bg-subtle: #F8FAFC;
  --color-bg-input: #F1F5F9;

  /* Borders */
  --color-border-default: #E2E8F0;
  --color-border-strong: #CBD5E1;

  /* Typography */
  --color-text-primary: #0F172A;   /* 17.4:1 on #FFFFFF */
  --color-text-secondary: #475569; /* 7.5:1 on #FFFFFF */
  --color-text-muted: #64748B;     /* 4.8:1 on #FFFFFF — WCAG AA PASS */

  /* Brand Accent */
  --color-brand-primary: #2563EB;  /* 5.17:1 with #FFFFFF text */
  --color-brand-hover: #1D4ED8;
  --color-brand-active: #1E40AF;
  --color-brand-soft: #EFF6FF;
  --color-brand-border: #BFDBFE;

  /* Semantic DCR & Validation Status */
  --color-status-info: #0284C7;
  --color-status-info-bg: #E0F2FE;
  --color-status-safe: #15803D;
  --color-status-safe-bg: #DCFCE7;
  --color-status-safe-border: #86EFAC;
  --color-status-warn: #B45309;
  --color-status-warn-bg: #FEF3C7;
  --color-status-warn-border: #FCD34D;
  --color-status-fail: #DC2626;
  --color-status-fail-bg: #FEE2E2;
  --color-status-fail-border: #FCA5A5;

  /* Structural 3D Palette */
  --color-struct-column: #22C55E;
  --color-struct-column-stroke: #15803D;
  --color-struct-beam-primary: #2563EB;
  --color-struct-beam-primary-stroke: #1E40AF;
  --color-struct-beam-secondary: #F59E0B;
  --color-struct-beam-secondary-stroke: #B45309;
  --color-struct-slab: #EF4444;
  --color-struct-diagram-pos: #2563EB;
  --color-struct-diagram-neg: #EA580C;

  /* Radii */
  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 14px;
  --radius-full: 9999px;

  /* Fonts */
  --font-sans: "Inter", system-ui, -apple-system, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, monospace;

  /* Elevation & Depth (Layered Shadows + Glass + Specular Inner Rims) */
  --shadow-panel: 0 1px 2px rgba(15, 23, 42, 0.06), 0 8px 20px rgba(15, 23, 42, 0.07), 0 18px 36px -6px rgba(15, 23, 42, 0.08);
  --shadow-dock: 0 10px 28px rgba(15, 23, 42, 0.14), 0 2px 6px rgba(15, 23, 42, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.9);
  --shadow-modal: 0 24px 56px -8px rgba(15, 23, 42, 0.22), 0 4px 14px rgba(15, 23, 42, 0.08);
  --shadow-primary-cta: 0 6px 18px -2px rgba(37, 99, 235, 0.36), inset 0 1px 0 rgba(255, 255, 255, 0.32);
  --shadow-input-inset: inset 0 1px 3px rgba(15, 23, 42, 0.08);

  /* Dark Midnight Slate Contrast Anchors */
  --color-anchor-dark: #0F172A;
  --color-anchor-dark-mid: #1E293B;
}
```

### Depth, Lighting & Corner 3D Axis Gizmo Guidelines
- **Dark-Light Framing:** Dark Midnight Slate sidebar (`Hi-Fi 01`), slim `48px` dark icon rail (`Hi-Fi 02, 03, 05, 06`), and dark hero summary cards inside right inspectors frame bright frosted-glass floating panels (`Glass/FloatingPanel`: 92% white + `backdrop-filter: blur(18px)` + top specular rim).
- **Grounded 3D Stage:** Cool gradient backdrop (`#E8EEF6 → #F7F9FC`) + hairline grid + soft blurred ground contact shadow (`LAYER_BLUR 24px`, 10% `#0F172A`) + back-to-front depth opacity (`0.62` rear → `1.0` foreground).
- **Corner 3D Axis Gizmo (Unity / Roblox Studio / Unreal Style):** Top-right dark-glass widget (`90% #0F172A` + blur + drop shadow) with clickable axis handles (`+X Red` → `Side X (Y-Z)`, `+Y Green` → `Side Y (X-Z)`, `+Z Blue` → `Top (X-Y)`), `Persp ⇄ Ortho` toggle, and **Hold & Drag manual free orbit**.

### Layer 3 — Component Token Examples
- `button.primary.bg` → `--color-brand-primary` (`hover`: `--color-brand-hover`, `active`: `--color-brand-active`)
- `input.numeric.bg` → `--color-bg-input` (`focus.border`: `--color-brand-primary`, `error.border`: `--color-status-fail`)
- `panel.floating.radius` → `--radius-lg` (`14px`) + `--shadow-panel`
- `dcr.bar.safe` → `--color-status-safe` (`≤ 0.85`), `warn` → `--color-status-warn` (`0.85–1.00`), `fail` → `--color-status-fail` (`> 1.00`)

---

## 2. Typography Scale

| Style Name | Font Family | Weight (Figma Exact) | Size / Line Height | Usage |
| --- | --- | --- | --- | --- |
| `Display / Cover` | Inter | `Bold` | `40px / 48px` | Cover & hero titles |
| `Heading / H1` | Inter | `Bold` | `24px / 32px` | Hub page titles |
| `Heading / H2` | Inter | `Semi Bold` | `18px / 24px` | Modal headers, section titles |
| `Heading / H3` | Inter | `Semi Bold` | `14px / 20px` | Panel headers, card titles |
| `Body / Regular` | Inter | `Regular` | `13px / 18px` | Inspector labels, descriptions |
| `Body / Medium` | Inter | `Medium` | `13px / 18px` | Buttons, nav items, table headers |
| `Caption / Small` | Inter | `Medium` | `11px / 16px` | Badges, status chips, metadata |
| `Mono / KPI` | JetBrains Mono | `Bold` | `22px / 28px` | Max DCR, $\delta_{\max}$, hero metrics |
| `Mono / Data` | JetBrains Mono | `Medium` | `12px / 16px` | Inputs, coordinates, table numbers |
| `Mono / Code` | JetBrains Mono | `Regular` | `11px / 16px` | SNI formulas, `.s2k` snippets, status bar |

*Numeric tables and coordinates MUST enable `font-variant-numeric: tabular-nums`.*

---

## 3. Spacing Grid (8pt System)
- Macro layout padding & panel gutters: `8, 12, 16, 20, 24, 32, 48 px`
- Micro icon-to-label gap & badge padding: `4 px`
- Desktop Studio Frame Reference: `1440 × 900 px`
  - Top App Bar: `52 px`
  - Far-left Icon Rail: `48 px`
  - Floating Model Explorer: `240 px`
  - Center 3D/2D Viewport: fluid (`~808 px` at 1440px, collapsible side panels for wide view)
  - Right Floating Property/Result Inspector: `296 px`
  - Bottom Status Bar: `28 px`

---

## 4. Atomic Design Component Inventory

| Level | Components |
| --- | --- |
| **L1 Atoms** | `Button` (`Primary`, `Secondary`, `Ghost`, `Danger` × `Default`, `Hover`, `Pressed`, `Focused`, `Disabled`), `Input/NumericUnit` (`Default`, `Focused`, `Error`, `Disabled`), `Badge/Status` (`SAFE`, `LOW UTIL`, `NEAR LIMIT`, `FAIL`, `ANALYZED`, `DRAFT`), `Toggle/Switch`, `Tab/Segmented`, `Icon/SteelSections` (6 vector profiles: WF/I, H-Beam, RHS, CHS, Channel, Angle) |
| **L2 Molecules** | `FormField/WithUnit`, `ViewSwitcher/Pill` (`3D | XY | XZ | YZ | Split`), `StoryStepper` (`Z = 4.2 m ▲▼`), `DCR/ProgressMeter`, `Explorer/TreeItem`, `ProjectCard/Tile` |
| **L3 Organisms** | `Header/AppBar + 5-Step Workflow`, `Sidebar/ModelExplorer`, `Dock/FloatingCADToolbar`, `Inspector/SNI1729Panel`, `StatusBar/CoordinatesUnits` |
| **L4 Templates** | Monochrome Lo-Fi Wireframes (`Hub`, `3D Studio`, `Setup Modals`, `Results & Design`) |
| **L5 Pages** | 7 Hi-Fi Desktop Screens (`1440×900`) including Edge Case states |

### Mandatory State Coverage
- **5 Interactive States:** `Default`, `Hover`, `Pressed`, `Focused` (`2px` `#2563EB` ring), `Disabled` (`opacity: 0.45`).
- **4 Page Edge Cases:** Happy Path (`4-Story Reference`), Empty Canvas (Quick Start), Loading (`Rust DSM Solver Progress`), Error (`Pre-Flight Missing Restraints` with 1-click fix).

---

## 5. 3D Viewport & Micro-Interaction Motion Specification

| Interaction | Motion Spec | Timing / Curve |
| --- | --- | --- |
| **ViewCube / Ortho Switch** | Smooth slerp camera transition between Perspective 3D & Orthographic 2D planes | `300 ms` `cubic-bezier(0.22, 1, 0.36, 1)` |
| **Deformed Shape Animation** | Continuous harmonic oscillation (`sin(ωt)`) of Hermite cubic frame mesh vs static dashed ghost | Toggleable Play/Pause, `0.6 Hz` default |
| **Member Hover / Selection** | Subtle emissive highlight tint + instant floating tooltip (`B12 · WF 300×150 · DCR 0.64`) | `120 ms` `ease-out` |
| **Panel / Modal Open** | Fade + `8px` vertical translate (`transform` + `opacity` only — zero layout thrash) | `180 ms` `ease-out` |
| **DCR FAIL Emphasis** | Crisp crimson outline + subtle pulse indicator in Inspector (never flashing strobe) | `2.0 s` gentle opacity pulse |
| **Reduced Motion** | Honor `@media (prefers-reduced-motion: reduce)` — snap cameras instantly & default deform playback to paused | `0 ms` |
