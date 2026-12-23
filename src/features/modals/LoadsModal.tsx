import { useState } from "react";
import { Flame, Trash2 } from "lucide-react";
import { Button } from "../../components/UiPrimitives";
import { useModelStore } from "../../stores/useModelStore";
import { useUiStore } from "../../stores/useUiStore";
import type { LoadDirection, MemberDistributedLoad, TrapezoidalStation } from "../../types/structural";
import { ModalShell } from "./ModalShell";
import {
  convertForce,
  convertLineLoad,
  forceToSi,
  forceUnitLabel,
  formatForceValue,
  getUnitSpec,
  lineLoadToSi,
  lineLoadUnitLabel,
} from "../../utils/units";

export function LoadsModal() {
  const model = useModelStore((s) => s.model)!;
  const selectedMemberId = useModelStore((s) => s.selectedMemberId);
  const setMemberLoads = useModelStore((s) => s.setMemberLoads);
  const setJointLoads = useModelStore((s) => s.setJointLoads);
  const unitSystem = useUiStore((s) => s.unitSystem);
  const closeModal = useUiStore((s) => s.closeModal);
  const showToast = useUiStore((s) => s.showToast);

  const spec = getUnitSpec(unitSystem);
  const lineUnit = lineLoadUnitLabel(unitSystem);
  const forceUnit = forceUnitLabel(unitSystem);

  const [tab, setTab] = useState<"frame" | "joint">("frame");
  const [target, setTarget] = useState<"selected" | "all_x" | "all_y" | "all_beams">(
    selectedMemberId ? "selected" : "all_x",
  );
  const [patternId, setPatternId] = useState(model.load_patterns[0]?.id ?? "DEAD");
  const [direction, setDirection] = useState<LoadDirection>("global_z");
  const [loadMode, setLoadMode] = useState<"uniform" | "trapezoidal">("uniform");
  const [uniformDisp, setUniformDisp] = useState(() =>
    Number(convertLineLoad(-10000, unitSystem).toFixed(spec.lineLoadDigits)),
  );
  const [stations, setStations] = useState<TrapezoidalStation[]>([
    { rel_dist: 0, load_n_m: 0 },
    { rel_dist: 0.25, load_n_m: -12000 },
    { rel_dist: 0.75, load_n_m: -12000 },
    { rel_dist: 1.0, load_n_m: 0 },
  ]);

  // Joint load form
  const [jointId, setJointId] = useState(() => model.joints[model.joints.length - 1]?.id ?? "");
  const [jointPat, setJointPat] = useState(() =>
    model.load_patterns.find((p) => p.kind === "wind_x")?.id ?? model.load_patterns[0]?.id ?? "WX",
  );
  const [fxDisp, setFxDisp] = useState(() =>
    Number(convertForce(15000, unitSystem).toFixed(spec.forceDigits)),
  );
  const [fyDisp, setFyDisp] = useState(0);
  const [fzDisp, setFzDisp] = useState(0);

  const resolveTargets = (): string[] => {
    if (target === "selected") return selectedMemberId ? [selectedMemberId] : [];
    if (target === "all_x") return model.members.filter((m) => m.id.startsWith("BX")).map((m) => m.id);
    if (target === "all_y") return model.members.filter((m) => m.id.startsWith("BY")).map((m) => m.id);
    return model.members.filter((m) => m.role !== "column").map((m) => m.id);
  };

  const applyFrameLoad = (mode: "replace" | "add" | "clear") => {
    const ids = resolveTargets();
    if (ids.length === 0) {
      showToast("No matching target members found.", "error");
      return;
    }
    const idSet = new Set(ids);
    let next =
      mode === "add"
        ? [...model.member_loads]
        : model.member_loads.filter((ml) => !(idSet.has(ml.member_id) && ml.pattern_id === patternId));

    if (mode !== "clear") {
      const uniformSi = lineLoadToSi(uniformDisp, unitSystem);
      const sts: TrapezoidalStation[] =
        loadMode === "uniform"
          ? [
              { rel_dist: 0, load_n_m: uniformSi },
              { rel_dist: 1, load_n_m: uniformSi },
            ]
          : [...stations].sort((a, b) => a.rel_dist - b.rel_dist);

      const added: MemberDistributedLoad[] = ids.map((member_id) => ({
        member_id,
        pattern_id: patternId,
        direction,
        stations: sts,
      }));
      next = [...next, ...added];
    }

    setMemberLoads(next);
    showToast(
      mode === "clear"
        ? `Cleared ${patternId} on ${ids.length} member(s)`
        : `Assigned ${patternId} load to ${ids.length} member(s)`,
      "success",
    );
    closeModal();
  };

  const addJointLoad = () => {
    if (!jointId) return;
    setJointLoads([
      ...model.joint_loads,
      {
        joint_id: jointId,
        pattern_id: jointPat,
        fx: forceToSi(fxDisp, unitSystem),
        fy: forceToSi(fyDisp, unitSystem),
        fz: forceToSi(fzDisp, unitSystem),
        mx: 0,
        my: 0,
        mz: 0,
      },
    ]);
    showToast(`Added joint load at ${jointId}`, "success");
  };

  const previewStations =
    loadMode === "uniform"
      ? [
          { rel_dist: 0, load_n_m: lineLoadToSi(uniformDisp, unitSystem) },
          { rel_dist: 1, load_n_m: lineLoadToSi(uniformDisp, unitSystem) },
        ]
      : stations;

  return (
    <ModalShell
      title="Assign Frame & Joint Loads"
      subtitle={`Negative Global Z acts downward (gravity). Values entered in ${lineUnit} / ${forceUnit}.`}
      icon={<Flame className="h-4.5 w-4.5" />}
      widthClass="max-w-[780px]"
      onClose={closeModal}
      footer={
        tab === "frame" ? (
          <>
            <Button variant="ghost" onClick={() => applyFrameLoad("clear")}>Clear Target</Button>
            <Button variant="secondary" onClick={() => applyFrameLoad("add")}>Add to Existing</Button>
            <Button variant="primary" onClick={() => applyFrameLoad("replace")}>Replace &amp; Apply</Button>
          </>
        ) : (
          <Button variant="primary" onClick={closeModal}>Done</Button>
        )
      }
    >
      <div className="space-y-4">
        {/* Tabs */}
        <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
          {(["frame", "joint"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-lg px-4 py-1 text-[12px] font-semibold cursor-pointer ${
                tab === t ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {t === "frame" ? "Distributed / Trapezoidal Loads" : "Joint / Wind Loads"}
            </button>
          ))}
        </div>

        {tab === "frame" ? (
          <div className="grid grid-cols-1 md:grid-cols-[1.25fr_0.9fr] gap-5">
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2.5">
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-slate-500">Target</span>
                  <select
                    className="input-inset w-full rounded-lg px-2 py-1.5 text-[12px]"
                    value={target}
                    onChange={(e) => setTarget(e.target.value as typeof target)}
                  >
                    <option value="all_x">All X-Beams</option>
                    <option value="all_y">All Y-Beams</option>
                    <option value="all_beams">All Beams</option>
                    <option value="selected" disabled={!selectedMemberId}>
                      Selected ({selectedMemberId ?? "none"})
                    </option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-slate-500">Pattern</span>
                  <select
                    className="input-inset w-full rounded-lg px-2 py-1.5 text-[12px]"
                    value={patternId}
                    onChange={(e) => setPatternId(e.target.value)}
                  >
                    {model.load_patterns.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-slate-500">Direction</span>
                  <select
                    className="input-inset w-full rounded-lg px-2 py-1.5 text-[12px]"
                    value={direction}
                    onChange={(e) => setDirection(e.target.value as LoadDirection)}
                  >
                    <option value="global_z">Global Z</option>
                    <option value="global_x">Global X</option>
                    <option value="global_y">Global Y</option>
                  </select>
                </label>
              </div>

              <div className="flex items-center gap-2">
                {(["uniform", "trapezoidal"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setLoadMode(m)}
                    className={`rounded-lg border px-3 py-1 text-[11px] font-semibold capitalize cursor-pointer ${
                      loadMode === m
                        ? "border-blue-500 bg-blue-50 text-blue-700"
                        : "border-slate-200 bg-white text-slate-600"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              {loadMode === "uniform" ? (
                <label className="block space-y-1 max-w-[240px]">
                  <span className="text-[11px] font-medium text-slate-500">Uniform Intensity ({lineUnit})</span>
                  <input
                    type="number"
                    step="any"
                    className="input-inset w-full rounded-lg px-3 py-1.5 font-mono text-[13px] tabular-nums"
                    value={uniformDisp}
                    onChange={(e) => setUniformDisp(Number(e.target.value) || 0)}
                  />
                </label>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-1.5">
                  <div className="grid grid-cols-2 text-[10px] font-semibold uppercase text-slate-400 px-1">
                    <span>Rel Dist (0–1)</span>
                    <span>Load ({lineUnit})</span>
                  </div>
                  {stations.map((st, idx) => (
                    <div key={idx} className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        step="0.05"
                        min="0"
                        max="1"
                        className="input-inset rounded-md px-2 py-1 font-mono text-[12px]"
                        value={st.rel_dist}
                        onChange={(e) => {
                          const next = [...stations];
                          next[idx] = { ...st, rel_dist: Math.min(1, Math.max(0, Number(e.target.value) || 0)) };
                          setStations(next);
                        }}
                      />
                      <input
                        type="number"
                        step="any"
                        className="input-inset rounded-md px-2 py-1 font-mono text-[12px]"
                        value={Number(convertLineLoad(st.load_n_m, unitSystem).toFixed(spec.lineLoadDigits))}
                        onChange={(e) => {
                          const next = [...stations];
                          next[idx] = { ...st, load_n_m: lineLoadToSi(Number(e.target.value) || 0, unitSystem) };
                          setStations(next);
                        }}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Live Gravity Diagram Preview */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex flex-col justify-center">
              <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400 mb-2">
                Load Profile Preview
              </div>
              <svg viewBox="0 0 240 120" className="w-full">
                {(() => {
                  const maxQ = Math.max(
                    ...previewStations.map((s) => Math.abs(s.load_n_m)),
                    1000,
                  );
                  const pts = previewStations
                    .map((s) => {
                      const x = 20 + s.rel_dist * 200;
                      const h = (Math.abs(s.load_n_m) / maxQ) * 56;
                      return `${x},${86 - h}`;
                    })
                    .join(" ");
                  return (
                    <>
                      <polygon
                        points={`20,86 ${pts} 220,86`}
                        fill="rgba(220, 38, 38, 0.16)"
                        stroke="#DC2626"
                        strokeWidth="1.6"
                      />
                      <line x1="20" y1="86" x2="220" y2="86" stroke="#0F172A" strokeWidth="4" strokeLinecap="round" />
                      <text x="120" y="106" textAnchor="middle" fontSize="10" fontFamily="JetBrains Mono" fill="#475569">
                        0.0 — Member Span — 1.0
                      </text>
                    </>
                  );
                })()}
              </svg>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-5 gap-2 items-end rounded-xl border border-slate-200 bg-slate-50 p-3">
              <label className="space-y-1">
                <span className="text-[10px] font-medium text-slate-500">Joint</span>
                <select
                  className="input-inset w-full rounded-lg px-2 py-1.5 font-mono text-[11px]"
                  value={jointId}
                  onChange={(e) => setJointId(e.target.value)}
                >
                  {model.joints.map((j) => (
                    <option key={j.id} value={j.id}>{j.id}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[10px] font-medium text-slate-500">Pattern</span>
                <select
                  className="input-inset w-full rounded-lg px-2 py-1.5 text-[11px]"
                  value={jointPat}
                  onChange={(e) => setJointPat(e.target.value)}
                >
                  {model.load_patterns.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[10px] font-medium text-slate-500">Fx ({forceUnit})</span>
                <input
                  type="number"
                  step="any"
                  className="input-inset w-full rounded-lg px-2 py-1.5 font-mono text-[12px]"
                  value={fxDisp}
                  onChange={(e) => setFxDisp(Number(e.target.value) || 0)}
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] font-medium text-slate-500">Fy ({forceUnit})</span>
                <input
                  type="number"
                  step="any"
                  className="input-inset w-full rounded-lg px-2 py-1.5 font-mono text-[12px]"
                  value={fyDisp}
                  onChange={(e) => setFyDisp(Number(e.target.value) || 0)}
                />
              </label>
              <Button variant="primary" size="sm" onClick={addJointLoad}>Add Load</Button>
              <input type="hidden" value={fzDisp} onChange={(e) => setFzDisp(Number(e.target.value) || 0)} />
            </div>

            <div className="max-h-[240px] overflow-y-auto panel-scroll rounded-xl border border-slate-200">
              <table className="w-full text-left font-mono text-[11px]">
                <thead className="bg-slate-50 text-[10px] uppercase text-slate-500 sticky top-0">
                  <tr>
                    <th className="px-3 py-2">Joint</th>
                    <th className="px-3 py-2">Pattern</th>
                    <th className="px-3 py-2">Fx ({forceUnit})</th>
                    <th className="px-3 py-2">Fy ({forceUnit})</th>
                    <th className="px-3 py-2">Fz ({forceUnit})</th>
                    <th className="px-3 py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {model.joint_loads.map((jl, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="px-3 py-1.5 font-semibold">{jl.joint_id}</td>
                      <td className="px-3 py-1.5">{jl.pattern_id}</td>
                      <td className="px-3 py-1.5 tabular-nums">{formatForceValue(jl.fx, unitSystem)}</td>
                      <td className="px-3 py-1.5 tabular-nums">{formatForceValue(jl.fy, unitSystem)}</td>
                      <td className="px-3 py-1.5 tabular-nums">{formatForceValue(jl.fz, unitSystem)}</td>
                      <td className="px-3 py-1.5 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setJointLoads(model.joint_loads.filter((_, i) => i !== idx))
                          }
                          className="text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {model.joint_loads.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-3 py-6 text-center font-sans text-slate-400">
                        No nodal loads assigned yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </ModalShell>
  );
}
