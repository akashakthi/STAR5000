import { useState } from "react";
import { X } from "lucide-react";
import { StatusBadge, dcrStatusLabel, dcrStatusToTone } from "../../components/UiPrimitives";
import { useModelStore } from "../../stores/useModelStore";
import { useResultsStore } from "../../stores/useResultsStore";
import { useUiStore } from "../../stores/useUiStore";
import { useViewportStore } from "../../stores/useViewportStore";
import { formatForce, formatMoment } from "../../utils/units";

export function ResultsTableDrawer() {
  const model = useModelStore((s) => s.model)!;
  const selectedMemberId = useModelStore((s) => s.selectedMemberId);
  const selectMember = useModelStore((s) => s.selectMember);
  const analysis = useResultsStore((s) => s.analysis);
  const sniReport = useResultsStore((s) => s.sniReport);
  const unitSystem = useUiStore((s) => s.unitSystem);
  const setTableDrawerOpen = useUiStore((s) => s.setTableDrawerOpen);
  const activeComboIndex = useViewportStore((s) => s.activeComboIndex);

  const [tab, setTab] = useState<"forces" | "sni" | "reactions">("forces");
  const [filter, setFilter] = useState<"all" | "fail" | "column" | "beam">("all");
  const [useEnvelope, setUseEnvelope] = useState(false);

  const combo = analysis?.combos[activeComboIndex] ?? null;

  return (
    <div className="glass-panel absolute left-3 right-3 bottom-3 z-30 flex h-[256px] flex-col overflow-hidden rounded-2xl border border-slate-300/80 shadow-[0_-10px_32px_rgba(15,23,42,0.14)]">
      {/* Header Bar */}
      <div className="flex items-center justify-between border-b border-slate-200/90 bg-slate-50/90 px-3 py-1.5">
        <div className="flex items-center gap-1.5">
          {[
            { id: "forces" as const, label: "Frame Forces" },
            { id: "sni" as const, label: "SNI 1729:2020 Check" },
            { id: "reactions" as const, label: "Reactions & Equilibrium" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                tab === t.id
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-200/70"
              }`}
            >
              {t.label}
            </button>
          ))}

          {tab === "forces" && analysis && (
            <button
              type="button"
              onClick={() => setUseEnvelope((v) => !v)}
              className={`ml-2 rounded-md border px-2 py-0.5 text-[10px] font-semibold cursor-pointer ${
                useEnvelope
                  ? "border-blue-400 bg-blue-50 text-blue-700"
                  : "border-slate-300 bg-white text-slate-600"
              }`}
            >
              {useEnvelope ? "ENVELOPE" : combo?.combo_name ?? "Combo"}
            </button>
          )}

          {tab === "sni" && (
            <div className="ml-2 flex items-center gap-1">
              {(["all", "fail", "column", "beam"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase cursor-pointer ${
                    filter === f ? "bg-blue-600 text-white" : "text-slate-500 hover:bg-slate-200"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setTableDrawerOpen(false)}
          className="rounded-md p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-800 cursor-pointer"
          aria-label="Close table drawer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Table Body */}
      <div className="flex-1 overflow-auto panel-scroll bg-white/95">
        {!analysis ? (
          <div className="flex h-full items-center justify-center text-[12px] text-slate-400">
            Run Analysis (F5) to populate frame forces, SNI checks, and reactions.
          </div>
        ) : tab === "forces" ? (
          <table className="w-full text-left font-mono text-[11px] tabular-nums">
            <thead className="sticky top-0 bg-slate-100 text-[10px] uppercase text-slate-500">
              <tr>
                <th className="px-3 py-1.5">Member</th>
                <th className="px-3 py-1.5">Role</th>
                <th className="px-3 py-1.5 text-right">Axial |N|</th>
                <th className="px-3 py-1.5 text-right">Shear |V2|</th>
                <th className="px-3 py-1.5 text-right">Shear |V3|</th>
                <th className="px-3 py-1.5 text-right">Torsion |T|</th>
                <th className="px-3 py-1.5 text-right">Moment |M2|</th>
                <th className="px-3 py-1.5 text-right">Moment |M3|</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {model.members.map((mem, idx) => {
                const row = useEnvelope ? analysis.envelope[idx] : combo?.members[idx];
                if (!row) return null;
                const active = mem.id === selectedMemberId;
                return (
                  <tr
                    key={mem.id}
                    onClick={() => selectMember(mem.id)}
                    className={`cursor-pointer ${active ? "bg-blue-50 text-blue-900" : "hover:bg-slate-50"}`}
                  >
                    <td className="px-3 py-1 font-semibold">{mem.id}</td>
                    <td className="px-3 py-1 font-sans text-slate-500">{mem.role.replace("_", " ")}</td>
                    <td className="px-3 py-1 text-right">{formatForce(row.max_abs_n, unitSystem)}</td>
                    <td className="px-3 py-1 text-right">{formatForce(row.max_abs_v2, unitSystem)}</td>
                    <td className="px-3 py-1 text-right">{formatForce(row.max_abs_v3, unitSystem)}</td>
                    <td className="px-3 py-1 text-right">{formatMoment(row.max_abs_t, unitSystem)}</td>
                    <td className="px-3 py-1 text-right">{formatMoment(row.max_abs_m2, unitSystem)}</td>
                    <td className="px-3 py-1 text-right font-semibold">{formatMoment(row.max_abs_m3, unitSystem)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : tab === "sni" && sniReport ? (
          <table className="w-full text-left font-mono text-[11px] tabular-nums">
            <thead className="sticky top-0 bg-slate-100 text-[10px] uppercase text-slate-500">
              <tr>
                <th className="px-3 py-1.5">Member</th>
                <th className="px-3 py-1.5">Section</th>
                <th className="px-3 py-1.5">Governing Combo</th>
                <th className="px-3 py-1.5 text-right">Flexure</th>
                <th className="px-3 py-1.5 text-right">Shear</th>
                <th className="px-3 py-1.5 text-right">Axial</th>
                <th className="px-3 py-1.5 text-right">H1-1 P-M</th>
                <th className="px-3 py-1.5 text-right">Max DCR</th>
                <th className="px-3 py-1.5 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sniReport.members
                .filter((m) => {
                  if (filter === "fail") return m.governing_dcr > 1.0;
                  if (filter === "column") return m.role === "column";
                  if (filter === "beam") return m.role !== "column";
                  return true;
                })
                .map((m) => (
                  <tr
                    key={m.member_id}
                    onClick={() => selectMember(m.member_id)}
                    className={`cursor-pointer ${m.member_id === selectedMemberId ? "bg-blue-50" : "hover:bg-slate-50"}`}
                  >
                    <td className="px-3 py-1 font-semibold">{m.member_id}</td>
                    <td className="px-3 py-1 text-slate-600">{m.section_name}</td>
                    <td className="px-3 py-1 text-slate-500">{m.governing_combo}</td>
                    <td className="px-3 py-1 text-right">{m.dcr_flexure.toFixed(3)}</td>
                    <td className="px-3 py-1 text-right">{m.dcr_shear.toFixed(3)}</td>
                    <td className="px-3 py-1 text-right">{m.dcr_axial.toFixed(3)}</td>
                    <td className="px-3 py-1 text-right">{m.dcr_interaction.toFixed(3)}</td>
                    <td className="px-3 py-1 text-right font-bold">{m.governing_dcr.toFixed(3)}</td>
                    <td className="px-3 py-1 text-center">
                      <StatusBadge label={dcrStatusLabel(m.status)} tone={dcrStatusToTone(m.status)} />
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        ) : combo ? (
          <table className="w-full text-left font-mono text-[11px] tabular-nums">
            <thead className="sticky top-0 bg-slate-100 text-[10px] uppercase text-slate-500">
              <tr>
                <th className="px-3 py-1.5">Joint</th>
                <th className="px-3 py-1.5 text-right">Rx</th>
                <th className="px-3 py-1.5 text-right">Ry</th>
                <th className="px-3 py-1.5 text-right">Rz</th>
                <th className="px-3 py-1.5 text-right">Mx</th>
                <th className="px-3 py-1.5 text-right">My</th>
                <th className="px-3 py-1.5 text-right">Mz</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {combo.joints
                .filter((j) => j.reaction.some((v) => Math.abs(v) > 1e-3))
                .map((j) => (
                  <tr key={j.joint_id} className="hover:bg-slate-50">
                    <td className="px-3 py-1 font-semibold">{j.joint_id}</td>
                    <td className="px-3 py-1 text-right">{formatForce(j.reaction[0], unitSystem)}</td>
                    <td className="px-3 py-1 text-right">{formatForce(j.reaction[1], unitSystem)}</td>
                    <td className="px-3 py-1 text-right font-semibold">{formatForce(j.reaction[2], unitSystem)}</td>
                    <td className="px-3 py-1 text-right">{formatMoment(j.reaction[3], unitSystem)}</td>
                    <td className="px-3 py-1 text-right">{formatMoment(j.reaction[4], unitSystem)}</td>
                    <td className="px-3 py-1 text-right">{formatMoment(j.reaction[5], unitSystem)}</td>
                  </tr>
                ))}
              <tr className="bg-emerald-50 font-semibold text-emerald-900">
                <td className="px-3 py-1.5">
                  Σ Applied / Check (Δ {combo.equilibrium.max_force_diff_pct.toFixed(4)}%)
                </td>
                <td className="px-3 py-1.5 text-right">{formatForce(-combo.equilibrium.applied_force[0], unitSystem)}</td>
                <td className="px-3 py-1.5 text-right">{formatForce(-combo.equilibrium.applied_force[1], unitSystem)}</td>
                <td className="px-3 py-1.5 text-right">{formatForce(-combo.equilibrium.applied_force[2], unitSystem)}</td>
                <td colSpan={3} className="px-3 py-1.5 text-right">
                  {combo.equilibrium.passed ? "EQUILIBRIUM PASS" : "CHECK"}
                </td>
              </tr>
            </tbody>
          </table>
        ) : null}
      </div>
    </div>
  );
}
