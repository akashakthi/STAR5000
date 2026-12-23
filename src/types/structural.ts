export type UnitSystem =
  | "lb_in"
  | "lb_ft"
  | "kip_in"
  | "kip_ft"
  | "kn_mm"
  | "kn_m"
  | "kn_cm"
  | "n_mm"
  | "n_m"
  | "n_cm"
  | "kgf_mm"
  | "kgf_m"
  | "kgf_cm"
  | "tonf_mm"
  | "tonf_m"
  | "tonf_cm";

export type CameraPreset = "iso" | "top" | "side_x" | "side_y" | "front" | "back_x" | "bottom";

export type ProjectionMode = "perspective" | "orthographic";

export type MemberRole = "column" | "primary_beam" | "secondary_beam" | "brace";

export type LoadPatternType =
  | "dead"
  | "live"
  | "super_dead"
  | "wind_x"
  | "wind_y"
  | "seismic"
  | "other";

export type LoadDirection =
  | "global_x"
  | "global_y"
  | "global_z"
  | "local1"
  | "local2"
  | "local3";

export interface GridLine {
  label: string;
  ordinate_m: number;
}

export interface GridSystem {
  x: GridLine[];
  y: GridLine[];
  z: GridLine[];
}

export interface SteelMaterial {
  id: string;
  name: string;
  fy_pa: number;
  fu_pa: number;
  e_pa: number;
  nu: number;
  gamma_n_m3: number;
  color_hex: string;
}

export type SectionShape =
  | { kind: "wide_flange"; d: number; bf: number; tw: number; tf: number; r: number }
  | { kind: "hollow_rect"; d: number; b: number; t: number }
  | { kind: "pipe"; d: number; t: number }
  | { kind: "channel"; d: number; bf: number; tw: number; tf: number }
  | { kind: "angle"; d: number; b: number; t: number };

export interface SectionProperties {
  area: number;
  ix: number;
  iy: number;
  sx: number;
  sy: number;
  zx: number;
  zy: number;
  rx: number;
  ry: number;
  j: number;
  cw: number;
  ho: number;
  h_web: number;
}

export interface SteelSection {
  id: string;
  name: string;
  shape: SectionShape;
  props: SectionProperties;
}

export interface Restraint {
  ux: boolean;
  uy: boolean;
  uz: boolean;
  rx: boolean;
  ry: boolean;
  rz: boolean;
}

export interface Joint {
  id: string;
  x: number;
  y: number;
  z: number;
  restraint: Restraint;
}

export interface Member {
  id: string;
  start_joint_id: string;
  end_joint_id: string;
  material_id: string;
  section_id: string;
  role: MemberRole;
  beta_rad: number;
  lb_m: number | null;
}

export interface LoadPattern {
  id: string;
  name: string;
  kind: LoadPatternType;
  self_weight_multiplier: number;
}

export interface JointLoad {
  joint_id: string;
  pattern_id: string;
  fx: number;
  fy: number;
  fz: number;
  mx: number;
  my: number;
  mz: number;
}

export interface TrapezoidalStation {
  rel_dist: number;
  load_n_m: number;
}

export interface MemberDistributedLoad {
  member_id: string;
  pattern_id: string;
  direction: LoadDirection;
  stations: TrapezoidalStation[];
}

export interface LoadCombination {
  id: string;
  name: string;
  factors: [string, number][];
}

export interface StructuralModel {
  schema_version: string;
  name: string;
  grid: GridSystem;
  materials: SteelMaterial[];
  sections: SteelSection[];
  joints: Joint[];
  members: Member[];
  load_patterns: LoadPattern[];
  joint_loads: JointLoad[];
  member_loads: MemberDistributedLoad[];
  combinations: LoadCombination[];
}

export interface DiagnosticIssue {
  code: string;
  severity: "ERROR" | "WARNING";
  message: string;
  recovery_hint: string | null;
  affected_ids: string[];
}

export interface DiagnosticReport {
  is_valid: boolean;
  issues: DiagnosticIssue[];
}

export interface ForceStation {
  x_m: number;
  rel_x: number;
  axial_n: number;
  shear_v2: number;
  shear_v3: number;
  torsion_t: number;
  moment_m2: number;
  moment_m3: number;
  axial_mpa: number;
  s11_min_mpa: number | null;
  s11_max_mpa: number | null;
  disp_global: [number, number, number];
}

export interface MemberResult {
  member_id: string;
  end_forces_local: number[];
  stations: ForceStation[];
  max_abs_n: number;
  max_abs_v2: number;
  max_abs_v3: number;
  max_abs_t: number;
  max_abs_m2: number;
  max_abs_m3: number;
  max_disp_m: number;
}

export interface JointResult {
  joint_id: string;
  disp: [number, number, number, number, number, number];
  reaction: [number, number, number, number, number, number];
}

export interface EquilibriumCheck {
  applied_force: [number, number, number];
  reaction_force: [number, number, number];
  applied_moment: [number, number, number];
  reaction_moment: [number, number, number];
  max_force_diff_pct: number;
  max_moment_diff_pct: number;
  passed: boolean;
}

export interface ComboAnalysisResult {
  combo_id: string;
  combo_name: string;
  joints: JointResult[];
  members: MemberResult[];
  equilibrium: EquilibriumCheck;
  max_translation_m: number;
}

export interface EnvelopeMemberForces {
  member_id: string;
  max_abs_n: number;
  max_abs_v2: number;
  max_abs_v3: number;
  max_abs_t: number;
  max_abs_m2: number;
  max_abs_m3: number;
  governing_combo_m3: string;
}

export interface AnalysisResults {
  combos: ComboAnalysisResult[];
  envelope: EnvelopeMemberForces[];
  solve_time_ms: number;
}

export interface CalculationStep {
  clause: string;
  label: string;
  formula: string;
  value: string;
}

export type DcrStatus = "LOW_UTIL" | "SAFE" | "NEAR_LIMIT" | "FAIL";

export interface DesignOptions {
  cb_override: number | null;
  k_override: [number, number] | null;
  include_b2_amplification: boolean;
}

export interface MemberDesignCheck {
  member_id: string;
  role: MemberRole;
  section_name: string;
  governing_combo: string;
  dcr_flexure: number;
  dcr_shear: number;
  dcr_axial: number;
  dcr_interaction: number;
  governing_dcr: number;
  status: DcrStatus;
  demand_pu_n: number;
  demand_vu_n: number;
  demand_mux_nm: number;
  demand_muy_nm: number;
  phi_pn_n: number;
  phi_vn_n: number;
  phi_mnx_nm: number;
  phi_mny_nm: number;
  steps: CalculationStep[];
}

export interface ServiceabilityCheck {
  max_beam_deflection_m: number;
  beam_limit_m: number;
  beam_dcr: number;
  max_story_drift_ratio: number;
  drift_limit_ratio: number;
  drift_dcr: number;
  passed: boolean;
  governing_beam_id: string;
  governing_story: string;
}

export interface SniDesignReport {
  members: MemberDesignCheck[];
  serviceability: ServiceabilityCheck;
  max_dcr: number;
  critical_member_id: string;
  safe_count: number;
  fail_count: number;
  all_passed: boolean;
}

export interface AppError {
  code: string;
  message: string;
  recovery_hint: string | null;
  affected_ids: string[];
}
