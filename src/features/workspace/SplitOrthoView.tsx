import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useModelStore } from "../../stores/useModelStore";
import { useResultsStore } from "../../stores/useResultsStore";
import { useViewportStore } from "../../stores/useViewportStore";
import { dcrColorHex } from "../../utils/units";

const ROLE_STROKE = {
  column: "#16A34A",
  primary_beam: "#2563EB",
  secondary_beam: "#D97706",
  brace: "#64748B",
};

export function SplitOrthoView() {
  const model = useModelStore((s) => s.model)!;
  const selectedMemberId = useModelStore((s) => s.selectedMemberId);
  const selectMember = useModelStore((s) => s.selectMember);
  const sniReport = useResultsStore((s) => s.sniReport);
  const showDcrHeatmap = useViewportStore((s) => s.showDcrHeatmap);
  const showLabels = useViewportStore((s) => s.showLabels);

  const yLevels = model.grid.y.length > 0 ? model.grid.y : [{ label: "A", ordinate_m: 0 }];
  const zLevels = model.grid.z.length > 1 ? model.grid.z.slice(1) : model.grid.z;

  const [yIdx, setYIdx] = useState(0);
  const [zIdx, setZIdx] = useState(0);

  const yTarget = yLevels[Math.min(yIdx, yLevels.length - 1)]?.ordinate_m ?? 0;
  const zTarget = zLevels[Math.min(zIdx, zLevels.length - 1)]?.ordinate_m ?? 0;

  const jointMap = new Map(model.joints.map((j) => [j.id, j]));
  const dcrMap = new Map(sniReport?.members.map((d) => [d.member_id, d.governing_dcr]) ?? []);

  const strokeFor = (id: string, role: keyof typeof ROLE_STROKE) => {
    if (id === selectedMemberId) return "#0EA5E9";
    if (showDcrHeatmap && dcrMap.has(id)) return dcrColorHex(dcrMap.get(id)!);
    return ROLE_STROKE[role];
  };

  // Bounds for XZ Elevation & XY Plan
  const minX = Math.min(...model.joints.map((j) => j.x), 0);
  const maxX = Math.max(...model.joints.map((j) => j.x), 6);
  const minY = Math.min(...model.joints.map((j) => j.y), 0);
  const maxY = Math.max(...model.joints.map((j) => j.y), 5);
  const minZ = Math.min(...model.joints.map((j) => j.z), 0);
  const maxZ = Math.max(...model.joints.map((j) => j.z), 4);

  const spanX = Math.max(maxX - minX, 1);
  const spanY = Math.max(maxY - minY, 1);
  const spanZ = Math.max(maxZ - minZ, 1);

  const xzMembers = model.members.filter((m) => {
    const ja = jointMap.get(m.start_joint_id);
    const jb = jointMap.get(m.end_joint_id);
    return ja && jb && Math.abs(ja.y - yTarget) < 0.05 && Math.abs(jb.y - yTarget) < 0.05;
  });

  const xyMembers = model.members.filter((m) => {
    const ja = jointMap.get(m.start_joint_id);
    const jb = jointMap.get(m.end_joint_id);
    return ja && jb && Math.abs(ja.z - zTarget) < 0.05 && Math.abs(jb.z - zTarget) < 0.05;
  });

  const xyCols = model.joints.filter((j) => Math.abs(j.z - zTarget) < 0.05);

  return (
    <div className="cad-grid-bg grid h-full w-full grid-cols-1 lg:grid-cols-2 gap-3 p-3 pt-16 pb-20 pl-[264px] pr-[316px]">
      {/* Left Pane: SIDE Y · X–Z Elevation */}
      <div className="glass-panel flex flex-col overflow-hidden rounded-[14px]">
        <div className="flex items-center justify-between border-b border-slate-200/80 px-3.5 py-2">
          <div className="text-[11px] font-semibold text-slate-800 tracking-wide">
            SIDE Y · X–Z Elevation @ Y = {yTarget.toFixed(2)} m
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={yIdx <= 0}
              onClick={() => setYIdx((i) => Math.max(0, i - 1))}
              className="rounded border border-slate-300 bg-white p-0.5 text-slate-600 disabled:opacity-35 cursor-pointer"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
            <span className="font-mono text-[10px] font-semibold text-slate-600 w-6 text-center">
              {yLevels[Math.min(yIdx, yLevels.length - 1)]?.label}
            </span>
            <button
              type="button"
              disabled={yIdx >= yLevels.length - 1}
              onClick={() => setYIdx((i) => Math.min(yLevels.length - 1, i + 1))}
              className="rounded border border-slate-300 bg-white p-0.5 text-slate-600 disabled:opacity-35 cursor-pointer"
            >
              <ChevronUp className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <div className="flex-1 p-3">
          <svg viewBox="0 0 480 420" className="h-full w-full">
            {(() => {
              const pad = 48;
              const s = Math.min((480 - pad * 2) / spanX, (420 - pad * 2) / spanZ);
              const ox = (480 - spanX * s) / 2;
              const oy = (420 + spanZ * s) / 2;
              const px = (x: number) => ox + (x - minX) * s;
              const pz = (z: number) => oy - (z - minZ) * s;
              return (
                <>
                  {/* Grid lines */}
                  {model.grid.x.map((g) => (
                    <g key={`xg-${g.label}`}>
                      <line x1={px(g.ordinate_m)} y1={pz(maxZ) - 18} x2={px(g.ordinate_m)} y2={pz(minZ) + 18} stroke="#CBD5E1" strokeDasharray="4 4" />
                      <circle cx={px(g.ordinate_m)} cy={pz(minZ) + 30} r={10} fill="#FFFFFF" stroke="#94A3B8" />
                      <text x={px(g.ordinate_m)} y={pz(minZ) + 33.5} textAnchor="middle" fontSize="10" fontWeight="700" fill="#334155">{g.label}</text>
                    </g>
                  ))}
                  {model.grid.z.map((g) => (
                    <g key={`zg-${g.label}`}>
                      <line x1={px(minX) - 18} y1={pz(g.ordinate_m)} x2={px(maxX) + 18} y2={pz(g.ordinate_m)} stroke="#CBD5E1" strokeDasharray="4 4" />
                      <text x={px(minX) - 24} y={pz(g.ordinate_m) + 3} textAnchor="end" fontSize="9.5" fontFamily="JetBrains Mono" fill="#64748B">{g.label}</text>
                    </g>
                  ))}
                  {/* Frame members */}
                  {xzMembers.map((m) => {
                    const ja = jointMap.get(m.start_joint_id)!;
                    const jb = jointMap.get(m.end_joint_id)!;
                    const mx = (px(ja.x) + px(jb.x)) / 2;
                    const mz = (pz(ja.z) + pz(jb.z)) / 2;
                    const dcr = dcrMap.get(m.id);
                    return (
                      <g key={m.id} className="cursor-pointer" onClick={() => selectMember(m.id)}>
                        <line x1={px(ja.x)} y1={pz(ja.z)} x2={px(jb.x)} y2={pz(jb.z)} stroke="transparent" strokeWidth={12} />
                        <line x1={px(ja.x)} y1={pz(ja.z)} x2={px(jb.x)} y2={pz(jb.z)} stroke={strokeFor(m.id, m.role)} strokeWidth={m.id === selectedMemberId ? 6 : 4.2} strokeLinecap="round" />
                        {(showLabels || showDcrHeatmap) && (
                          <text x={mx} y={mz - 6} textAnchor="middle" fontSize="9" fontFamily="JetBrains Mono" fontWeight="700" fill="#0F172A">
                            {showDcrHeatmap && dcr !== undefined ? dcr.toFixed(2) : m.id}
                          </text>
                        )}
                      </g>
                    );
                  })}
                  {/* Base supports */}
                  {model.joints.filter((j) => Math.abs(j.y - yTarget) < 0.05 && j.restraint.uz).map((j) => (
                    <rect key={j.id} x={px(j.x) - 7} y={pz(j.z) - 2} width={14} height={8} rx={1.5} fill="#0F172A" />
                  ))}
                </>
              );
            })()}
          </svg>
        </div>
      </div>

      {/* Right Pane: TOP · X–Y Plan View */}
      <div className="glass-panel flex flex-col overflow-hidden rounded-[14px]">
        <div className="flex items-center justify-between border-b border-slate-200/80 px-3.5 py-2">
          <div className="text-[11px] font-semibold text-slate-800 tracking-wide">
            TOP · X–Y Plan View @ Z = {zTarget.toFixed(2)} m
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={zIdx <= 0}
              onClick={() => setZIdx((i) => Math.max(0, i - 1))}
              className="rounded border border-slate-300 bg-white p-0.5 text-slate-600 disabled:opacity-35 cursor-pointer"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
            <span className="font-mono text-[10px] font-semibold text-slate-600 w-6 text-center">
              {zLevels[Math.min(zIdx, zLevels.length - 1)]?.label}
            </span>
            <button
              type="button"
              disabled={zIdx >= zLevels.length - 1}
              onClick={() => setZIdx((i) => Math.min(zLevels.length - 1, i + 1))}
              className="rounded border border-slate-300 bg-white p-0.5 text-slate-600 disabled:opacity-35 cursor-pointer"
            >
              <ChevronUp className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <div className="flex-1 p-3">
          <svg viewBox="0 0 480 420" className="h-full w-full">
            {(() => {
              const pad = 50;
              const s = Math.min((480 - pad * 2) / spanX, (420 - pad * 2) / spanY);
              const ox = (480 - spanX * s) / 2;
              const oy = (420 + spanY * s) / 2;
              const px = (x: number) => ox + (x - minX) * s;
              const py = (y: number) => oy - (y - minY) * s;
              return (
                <>
                  {model.grid.x.map((g) => (
                    <g key={`px-${g.label}`}>
                      <line x1={px(g.ordinate_m)} y1={py(maxY) - 18} x2={px(g.ordinate_m)} y2={py(minY) + 18} stroke="#CBD5E1" strokeDasharray="4 4" />
                      <circle cx={px(g.ordinate_m)} cy={py(minY) + 30} r={10} fill="#FFFFFF" stroke="#94A3B8" />
                      <text x={px(g.ordinate_m)} y={py(minY) + 33.5} textAnchor="middle" fontSize="10" fontWeight="700" fill="#334155">{g.label}</text>
                    </g>
                  ))}
                  {model.grid.y.map((g) => (
                    <g key={`py-${g.label}`}>
                      <line x1={px(minX) - 18} y1={py(g.ordinate_m)} x2={px(maxX) + 18} y2={py(g.ordinate_m)} stroke="#CBD5E1" strokeDasharray="4 4" />
                      <circle cx={px(minX) - 30} cy={py(g.ordinate_m)} r={10} fill="#FFFFFF" stroke="#94A3B8" />
                      <text x={px(minX) - 30} y={py(g.ordinate_m) + 3.5} textAnchor="middle" fontSize="10" fontWeight="700" fill="#334155">{g.label}</text>
                    </g>
                  ))}
                  {xyMembers.map((m) => {
                    const ja = jointMap.get(m.start_joint_id)!;
                    const jb = jointMap.get(m.end_joint_id)!;
                    const mx = (px(ja.x) + px(jb.x)) / 2;
                    const my = (py(ja.y) + py(jb.y)) / 2;
                    const dcr = dcrMap.get(m.id);
                    return (
                      <g key={m.id} className="cursor-pointer" onClick={() => selectMember(m.id)}>
                        <line x1={px(ja.x)} y1={py(ja.y)} x2={px(jb.x)} y2={py(jb.y)} stroke="transparent" strokeWidth={12} />
                        <line x1={px(ja.x)} y1={py(ja.y)} x2={px(jb.x)} y2={py(jb.y)} stroke={strokeFor(m.id, m.role)} strokeWidth={m.id === selectedMemberId ? 6 : 4.2} strokeLinecap="round" />
                        {(showLabels || showDcrHeatmap) && (
                          <text x={mx} y={my - 6} textAnchor="middle" fontSize="9" fontFamily="JetBrains Mono" fontWeight="700" fill="#0F172A">
                            {showDcrHeatmap && dcr !== undefined ? dcr.toFixed(2) : m.id}
                          </text>
                        )}
                      </g>
                    );
                  })}
                  {xyCols.map((j) => (
                    <rect key={j.id} x={px(j.x) - 6} y={py(j.y) - 6} width={12} height={12} rx={2} fill="#16A34A" stroke="#0F172A" strokeWidth="1.2" />
                  ))}
                </>
              );
            })()}
          </svg>
        </div>
      </div>
    </div>
  );
}
