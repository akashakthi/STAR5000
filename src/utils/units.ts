import type { UnitSystem } from "../types/structural";

export function unitLabel(system: UnitSystem): string {
  return system === "kn_m" ? "kN, m, C" : "N, mm, C";
}

export function formatLength(m: number, system: UnitSystem, digits?: number): string {
  if (system === "kn_m") {
    return `${m.toFixed(digits ?? 2)} m`;
  }
  return `${(m * 1000).toFixed(digits ?? 0)} mm`;
}

export function formatDispMm(m: number): string {
  return `${(m * 1000).toFixed(2)} mm`;
}

export function formatForce(n: number, system: UnitSystem, digits?: number): string {
  if (system === "kn_m") {
    return `${(n / 1000).toFixed(digits ?? 1)} kN`;
  }
  return `${n.toFixed(digits ?? 0)} N`;
}

export function formatMoment(nm: number, system: UnitSystem, digits?: number): string {
  if (system === "kn_m") {
    return `${(nm / 1000).toFixed(digits ?? 2)} kN·m`;
  }
  return `${(nm * 1000).toFixed(digits ?? 0)} N·mm`;
}

export function formatStressMpa(pa: number): string {
  return `${(pa / 1e6).toFixed(0)} MPa`;
}

export function formatLineLoad(nm: number, system: UnitSystem): string {
  if (system === "kn_m") {
    return `${(nm / 1000).toFixed(2)} kN/m`;
  }
  return `${nm.toFixed(1)} N/mm`;
}

export function dcrColorHex(dcr: number): string {
  if (dcr > 1.0) return "#DC2626"; // FAIL crimson
  if (dcr >= 0.85) return "#D97706"; // NEAR LIMIT amber
  if (dcr >= 0.50) return "#16A34A"; // SAFE emerald
  return "#0284C7"; // LOW UTIL sky
}
