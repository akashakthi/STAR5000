import type { MemberResult } from "../types/structural";

// Elastic S11 screening only. Never substitute axial stress for missing fibers.
export function peakRatio(member?: MemberResult, fyPa?: number): number | null {
  if (!member?.stations.length || !fyPa || fyPa <= 0 || !Number.isFinite(fyPa)) return null;
  let peak = 0;
  for (const { s11_min_mpa: lo, s11_max_mpa: hi } of member.stations) {
    if (lo == null || hi == null || !Number.isFinite(lo) || !Number.isFinite(hi)) return null;
    peak = Math.max(peak, Math.abs(lo), Math.abs(hi));
  }
  return peak / (fyPa / 1e6);
}

export const ratioBands = [
  { color: "#2563eb", label: "< 0.50" },
  { color: "#16a34a", label: "0.50 to < 0.70" },
  { color: "#f59e0b", label: "0.70 to 1.00" },
  { color: "#ef233c", label: "> 1.00" },
  { color: "#94a3b8", label: "Unavailable" },
];

export function ratioColor(r: number | null) {
  return ratioBands[r == null ? 4 : r < 0.5 ? 0 : r < 0.7 ? 1 : r <= 1 ? 2 : 3].color;
}
