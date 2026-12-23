import type { UnitSystem } from "../types/structural";

export interface UnitSystemSpec {
  id: UnitSystem;
  label: string;
  forceLabel: string;
  lengthLabel: string;
  tempLabel: "F" | "C";
  group: "imperial" | "si" | "metric_grav";
  hint?: string;
  /** Exact Newtons per 1 display force unit */
  nPerForce: number;
  /** Exact meters per 1 display length unit */
  mPerLength: number;
  lengthDigits: number;
  dispDigits: number;
  forceDigits: number;
  momentDigits: number;
  lineLoadDigits: number;
  stressDigits: number;
  unitWeightDigits: number;
}

const LB_N = 4.4482216152605;
const KIP_N = 4448.2216152605;
const KGF_N = 9.80665;
const TONF_N = 9806.65;
const IN_M = 0.0254;
const FT_M = 0.3048;

/** Full SAP2000 16-system unit catalog in exact SAP2000 status-bar order. */
export const UNIT_SYSTEMS: readonly UnitSystemSpec[] = [
  {
    id: "lb_in",
    label: "lb, in, F",
    forceLabel: "lb",
    lengthLabel: "in",
    tempLabel: "F",
    group: "imperial",
    nPerForce: LB_N,
    mPerLength: IN_M,
    lengthDigits: 2,
    dispDigits: 3,
    forceDigits: 0,
    momentDigits: 0,
    lineLoadDigits: 2,
    stressDigits: 1,
    unitWeightDigits: 4,
  },
  {
    id: "lb_ft",
    label: "lb, ft, F",
    forceLabel: "lb",
    lengthLabel: "ft",
    tempLabel: "F",
    group: "imperial",
    nPerForce: LB_N,
    mPerLength: FT_M,
    lengthDigits: 2,
    dispDigits: 4,
    forceDigits: 0,
    momentDigits: 1,
    lineLoadDigits: 1,
    stressDigits: 0,
    unitWeightDigits: 1,
  },
  {
    id: "kip_in",
    label: "Kip, in, F",
    forceLabel: "Kip",
    lengthLabel: "in",
    tempLabel: "F",
    group: "imperial",
    nPerForce: KIP_N,
    mPerLength: IN_M,
    lengthDigits: 2,
    dispDigits: 3,
    forceDigits: 2,
    momentDigits: 1,
    lineLoadDigits: 4,
    stressDigits: 2,
    unitWeightDigits: 6,
  },
  {
    id: "kip_ft",
    label: "Kip, ft, F",
    forceLabel: "Kip",
    lengthLabel: "ft",
    tempLabel: "F",
    group: "imperial",
    nPerForce: KIP_N,
    mPerLength: FT_M,
    lengthDigits: 2,
    dispDigits: 4,
    forceDigits: 2,
    momentDigits: 2,
    lineLoadDigits: 3,
    stressDigits: 1,
    unitWeightDigits: 4,
  },
  {
    id: "kn_mm",
    label: "kN, mm, C",
    forceLabel: "kN",
    lengthLabel: "mm",
    tempLabel: "C",
    group: "si",
    nPerForce: 1000,
    mPerLength: 0.001,
    lengthDigits: 0,
    dispDigits: 2,
    forceDigits: 1,
    momentDigits: 0,
    lineLoadDigits: 4,
    stressDigits: 4,
    unitWeightDigits: 8,
  },
  {
    id: "kn_m",
    label: "kN, m, C",
    forceLabel: "kN",
    lengthLabel: "m",
    tempLabel: "C",
    group: "si",
    hint: "SNI",
    nPerForce: 1000,
    mPerLength: 1,
    lengthDigits: 2,
    dispDigits: 4,
    forceDigits: 1,
    momentDigits: 2,
    lineLoadDigits: 2,
    stressDigits: 1,
    unitWeightDigits: 2,
  },
  {
    id: "kn_cm",
    label: "kN, cm, C",
    forceLabel: "kN",
    lengthLabel: "cm",
    tempLabel: "C",
    group: "si",
    nPerForce: 1000,
    mPerLength: 0.01,
    lengthDigits: 1,
    dispDigits: 3,
    forceDigits: 1,
    momentDigits: 1,
    lineLoadDigits: 3,
    stressDigits: 3,
    unitWeightDigits: 6,
  },
  {
    id: "n_mm",
    label: "N, mm, C",
    forceLabel: "N",
    lengthLabel: "mm",
    tempLabel: "C",
    group: "si",
    nPerForce: 1,
    mPerLength: 0.001,
    lengthDigits: 0,
    dispDigits: 2,
    forceDigits: 0,
    momentDigits: 0,
    lineLoadDigits: 2,
    stressDigits: 2,
    unitWeightDigits: 6,
  },
  {
    id: "n_m",
    label: "N, m, C",
    forceLabel: "N",
    lengthLabel: "m",
    tempLabel: "C",
    group: "si",
    nPerForce: 1,
    mPerLength: 1,
    lengthDigits: 2,
    dispDigits: 4,
    forceDigits: 0,
    momentDigits: 0,
    lineLoadDigits: 0,
    stressDigits: 0,
    unitWeightDigits: 0,
  },
  {
    id: "n_cm",
    label: "N, cm, C",
    forceLabel: "N",
    lengthLabel: "cm",
    tempLabel: "C",
    group: "si",
    nPerForce: 1,
    mPerLength: 0.01,
    lengthDigits: 1,
    dispDigits: 3,
    forceDigits: 0,
    momentDigits: 0,
    lineLoadDigits: 1,
    stressDigits: 1,
    unitWeightDigits: 3,
  },
  {
    id: "kgf_mm",
    label: "kgf, mm, C",
    forceLabel: "kgf",
    lengthLabel: "mm",
    tempLabel: "C",
    group: "metric_grav",
    nPerForce: KGF_N,
    mPerLength: 0.001,
    lengthDigits: 0,
    dispDigits: 2,
    forceDigits: 0,
    momentDigits: 0,
    lineLoadDigits: 3,
    stressDigits: 3,
    unitWeightDigits: 7,
  },
  {
    id: "kgf_m",
    label: "kgf, m, C",
    forceLabel: "kgf",
    lengthLabel: "m",
    tempLabel: "C",
    group: "metric_grav",
    hint: "PPIUG",
    nPerForce: KGF_N,
    mPerLength: 1,
    lengthDigits: 2,
    dispDigits: 4,
    forceDigits: 0,
    momentDigits: 1,
    lineLoadDigits: 1,
    stressDigits: 0,
    unitWeightDigits: 0,
  },
  {
    id: "kgf_cm",
    label: "kgf, cm, C",
    forceLabel: "kgf",
    lengthLabel: "cm",
    tempLabel: "C",
    group: "metric_grav",
    nPerForce: KGF_N,
    mPerLength: 0.01,
    lengthDigits: 1,
    dispDigits: 3,
    forceDigits: 0,
    momentDigits: 0,
    lineLoadDigits: 2,
    stressDigits: 2,
    unitWeightDigits: 4,
  },
  {
    id: "tonf_mm",
    label: "Tonf, mm, C",
    forceLabel: "Tonf",
    lengthLabel: "mm",
    tempLabel: "C",
    group: "metric_grav",
    nPerForce: TONF_N,
    mPerLength: 0.001,
    lengthDigits: 0,
    dispDigits: 2,
    forceDigits: 2,
    momentDigits: 1,
    lineLoadDigits: 5,
    stressDigits: 5,
    unitWeightDigits: 9,
  },
  {
    id: "tonf_m",
    label: "Tonf, m, C",
    forceLabel: "Tonf",
    lengthLabel: "m",
    tempLabel: "C",
    group: "metric_grav",
    nPerForce: TONF_N,
    mPerLength: 1,
    lengthDigits: 2,
    dispDigits: 4,
    forceDigits: 2,
    momentDigits: 2,
    lineLoadDigits: 3,
    stressDigits: 2,
    unitWeightDigits: 3,
  },
  {
    id: "tonf_cm",
    label: "Tonf, cm, C",
    forceLabel: "Tonf",
    lengthLabel: "cm",
    tempLabel: "C",
    group: "metric_grav",
    nPerForce: TONF_N,
    mPerLength: 0.01,
    lengthDigits: 1,
    dispDigits: 3,
    forceDigits: 2,
    momentDigits: 1,
    lineLoadDigits: 4,
    stressDigits: 4,
    unitWeightDigits: 6,
  },
] as const;

const UNIT_SPEC_MAP: Record<UnitSystem, UnitSystemSpec> = Object.fromEntries(
  UNIT_SYSTEMS.map((spec) => [spec.id, spec]),
) as Record<UnitSystem, UnitSystemSpec>;

export function isUnitSystem(value: unknown): value is UnitSystem {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(UNIT_SPEC_MAP, value);
}

export function getUnitSpec(system: UnitSystem): UnitSystemSpec {
  return UNIT_SPEC_MAP[system] ?? UNIT_SPEC_MAP.kn_m;
}

export function unitLabel(system: UnitSystem): string {
  return getUnitSpec(system).label;
}

export function forceUnitLabel(system: UnitSystem): string {
  return getUnitSpec(system).forceLabel;
}

export function lengthUnitLabel(system: UnitSystem): string {
  return getUnitSpec(system).lengthLabel;
}

export function momentUnitLabel(system: UnitSystem): string {
  const s = getUnitSpec(system);
  return `${s.forceLabel}·${s.lengthLabel}`;
}

export function lineLoadUnitLabel(system: UnitSystem): string {
  const s = getUnitSpec(system);
  return `${s.forceLabel}/${s.lengthLabel}`;
}

export function stressUnitLabel(system: UnitSystem): string {
  const s = getUnitSpec(system);
  if (system === "n_mm") return "MPa";
  return `${s.forceLabel}/${s.lengthLabel}²`;
}

export function unitWeightLabel(system: UnitSystem): string {
  const s = getUnitSpec(system);
  return `${s.forceLabel}/${s.lengthLabel}³`;
}

function formatCompact(val: number, digits: number): string {
  const abs = Math.abs(val);
  if (abs === 0) return (0).toFixed(digits);
  if (abs >= 1e7) return val.toExponential(2);
  if (abs < Math.pow(10, -Math.max(digits, 2)) * 0.5) return val.toExponential(2);
  return val.toFixed(digits);
}

// ---- SI -> Display converters ----

export function convertLength(m: number, system: UnitSystem): number {
  return m / getUnitSpec(system).mPerLength;
}

export function lengthToSi(value: number, system: UnitSystem): number {
  return value * getUnitSpec(system).mPerLength;
}

export function convertForce(n: number, system: UnitSystem): number {
  return n / getUnitSpec(system).nPerForce;
}

export function forceToSi(value: number, system: UnitSystem): number {
  return value * getUnitSpec(system).nPerForce;
}

export function convertMoment(nm: number, system: UnitSystem): number {
  const s = getUnitSpec(system);
  return nm / (s.nPerForce * s.mPerLength);
}

export function momentToSi(value: number, system: UnitSystem): number {
  const s = getUnitSpec(system);
  return value * s.nPerForce * s.mPerLength;
}

export function convertLineLoad(nPerM: number, system: UnitSystem): number {
  const s = getUnitSpec(system);
  return (nPerM * s.mPerLength) / s.nPerForce;
}

export function lineLoadToSi(value: number, system: UnitSystem): number {
  const s = getUnitSpec(system);
  return (value * s.nPerForce) / s.mPerLength;
}

export function convertStressPa(pa: number, system: UnitSystem): number {
  const s = getUnitSpec(system);
  return (pa * s.mPerLength * s.mPerLength) / s.nPerForce;
}

export function stressToSi(value: number, system: UnitSystem): number {
  const s = getUnitSpec(system);
  return (value * s.nPerForce) / (s.mPerLength * s.mPerLength);
}

export function convertStressMpa(mpa: number, system: UnitSystem): number {
  return convertStressPa(mpa * 1e6, system);
}

export function convertUnitWeight(nPerM3: number, system: UnitSystem): number {
  const s = getUnitSpec(system);
  return (nPerM3 * Math.pow(s.mPerLength, 3)) / s.nPerForce;
}

export function unitWeightToSi(value: number, system: UnitSystem): number {
  const s = getUnitSpec(system);
  return (value * s.nPerForce) / Math.pow(s.mPerLength, 3);
}

// ---- Display string formatters ----

export function formatLengthValue(m: number, system: UnitSystem, digits?: number): string {
  const s = getUnitSpec(system);
  return convertLength(m, system).toFixed(digits ?? s.lengthDigits);
}

export function formatLength(m: number, system: UnitSystem, digits?: number): string {
  const s = getUnitSpec(system);
  return `${formatLengthValue(m, system, digits)} ${s.lengthLabel}`;
}

export function formatDisp(m: number, system: UnitSystem, digits?: number): string {
  const s = getUnitSpec(system);
  const val = convertLength(m, system);
  return `${val.toFixed(digits ?? s.dispDigits)} ${s.lengthLabel}`;
}

export function formatDispMm(m: number): string {
  return `${(m * 1000).toFixed(2)} mm`;
}

export function formatForceValue(n: number, system: UnitSystem, digits?: number): string {
  const s = getUnitSpec(system);
  return formatCompact(convertForce(n, system), digits ?? s.forceDigits);
}

export function formatForce(n: number, system: UnitSystem, digits?: number): string {
  const s = getUnitSpec(system);
  return `${formatForceValue(n, system, digits)} ${s.forceLabel}`;
}

export function formatMomentValue(nm: number, system: UnitSystem, digits?: number): string {
  const s = getUnitSpec(system);
  return formatCompact(convertMoment(nm, system), digits ?? s.momentDigits);
}

export function formatMoment(nm: number, system: UnitSystem, digits?: number): string {
  return `${formatMomentValue(nm, system, digits)} ${momentUnitLabel(system)}`;
}

export function formatLineLoad(nPerM: number, system: UnitSystem, digits?: number): string {
  const s = getUnitSpec(system);
  const val = convertLineLoad(nPerM, system);
  return `${formatCompact(val, digits ?? s.lineLoadDigits)} ${lineLoadUnitLabel(system)}`;
}

export function formatStressValuePa(pa: number, system: UnitSystem, digits?: number): string {
  const s = getUnitSpec(system);
  return formatCompact(convertStressPa(pa, system), digits ?? s.stressDigits);
}

export function formatStressPa(pa: number, system: UnitSystem, digits?: number): string {
  return `${formatStressValuePa(pa, system, digits)} ${stressUnitLabel(system)}`;
}

export function formatStressValueMpa(mpa: number, system: UnitSystem, digits?: number): string {
  const s = getUnitSpec(system);
  return formatCompact(convertStressMpa(mpa, system), digits ?? s.stressDigits);
}

export function formatStressMpa(pa: number): string {
  return `${(pa / 1e6).toFixed(0)} MPa`;
}

export function formatArea(areaM2: number, system: UnitSystem): string {
  const s = getUnitSpec(system);
  const val = areaM2 / (s.mPerLength * s.mPerLength);
  const digits = s.lengthLabel === "m" ? 5 : s.lengthLabel === "ft" ? 4 : s.lengthLabel === "mm" ? 0 : 2;
  return `${formatCompact(val, digits)} ${s.lengthLabel}²`;
}

export function formatInertia(inertiaM4: number, system: UnitSystem): string {
  const s = getUnitSpec(system);
  const val = inertiaM4 / Math.pow(s.mPerLength, 4);
  const digits = s.lengthLabel === "m" ? 6 : s.lengthLabel === "ft" ? 5 : s.lengthLabel === "mm" ? 0 : 1;
  return `${formatCompact(val, digits)} ${s.lengthLabel}⁴`;
}
