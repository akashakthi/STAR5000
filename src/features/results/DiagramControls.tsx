import { peakRatio, ratioBands, ratioColor } from "../../utils/frameStress";
import { ToggleSwitch } from "../../components/UiPrimitives";
import { useViewportStore, type DiagramType } from "../../stores/useViewportStore";
import { useUiStore } from "../../stores/useUiStore";
import type { MemberResult } from "../../types/structural";
import { formatLength, formatStressValueMpa, stressUnitLabel } from "../../utils/units";

export function stressRange({ stations }: MemberResult) {
  const valid = stations.filter((s) => s.s11_min_mpa != null && s.s11_max_mpa != null);
  const min = valid.length ? valid.reduce((a, b) => a.s11_min_mpa! < b.s11_min_mpa! ? a : b) : null;
  const max = valid.length ? valid.reduce((a, b) => a.s11_max_mpa! > b.s11_max_mpa! ? a : b) : null;
  const axial = stations.map((s) => s.axial_mpa);
  return { min, max, axialMin: Math.min(...axial), axialMax: Math.max(...axial) };
}

export function StressSummary({ result, fyPa }: { result: MemberResult; fyPa: number }) {
  const unitSystem = useUiStore((s) => s.unitSystem);
  const r = peakRatio(result, fyPa);
  const { min, max, axialMin, axialMax } = stressRange(result);
  return <div className="rounded-xl bg-blue-50 p-3 space-y-1 text-[11px] text-blue-950">
    <strong>Normal stress · {stressUnitLabel(unitSystem)}</strong>
    <p className="flex items-center gap-1"><span className="size-2.5 rounded-full" style={{background:ratioColor(r)}}/>Peak |S11| / Fy · {r?.toFixed(3) ?? "N/A"}</p>
    <p>Axial {formatStressValueMpa(axialMin, unitSystem)} to {formatStressValueMpa(axialMax, unitSystem)}</p>
    {min && max ? <>
      <p>S11 min {min.s11_min_mpa != null ? formatStressValueMpa(min.s11_min_mpa, unitSystem) : "N/A"} at {formatLength(min.x_m, unitSystem)}</p>
      <p>S11 max {max.s11_max_mpa != null ? formatStressValueMpa(max.s11_max_mpa, unitSystem) : "N/A"} at {formatLength(max.x_m, unitSystem)}</p>
    </> : <p>Combined S11 unavailable for this section.</p>}
  </div>;
}

const choices: [DiagramType, string][] = [
  ["m3","M3-3"], ["m2","M2-2"], ["v2","V2-2"], ["v3","V3-3"], ["n","Axial N"], ["t","Torsion"],
  ["axial_mpa","Axial N/A"], ["s11_min_mpa","S11 min"], ["s11_max_mpa","S11 max"],
];

export function DiagramControls() {
  const unitSystem = useUiStore((s) => s.unitSystem);
  const { activeDiagram, setDiagramScale, diagramScale, toggleFlag, fillDiagram, showPeaks } = useViewportStore();
  const choose = (id: DiagramType) => {
    useViewportStore.setState({ activeDiagram: id, showDeformed: false, animateDeform: false });
    useUiStore.getState().setNavMode(id === "none" ? "model" : "results");
  };
  return <div className="space-y-2 rounded-xl border border-slate-200 p-2.5">
    <div className="flex justify-between items-center font-semibold text-slate-800">Show Forces/Stresses
      <button className="text-xs cursor-pointer text-blue-700" onClick={() => choose("none")}>Clear</button>
    </div>
    {["Forces", `Normal stress · ${stressUnitLabel(unitSystem)}`].map((title, group) => <div key={group}>
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">{title}</div>
      <div className="grid grid-cols-3 gap-1">
        {choices.slice(group ? 6 : 0, group ? 9 : 6).map(([id, label]) =>
          <button key={id} aria-pressed={activeDiagram === id} onClick={() => choose(id)}
            className={"rounded-md py-1.5 text-[11px] font-semibold cursor-pointer " + (activeDiagram === id ? "bg-blue-600 text-white" : "bg-slate-100 hover:bg-blue-50")}>{label}</button>)}
      </div>
    </div>)}
    <button className={"w-full rounded-lg py-2 text-[11px] cursor-pointer font-semibold " + (activeDiagram === "ratio" ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-800")}
      aria-pressed={activeDiagram === "ratio"} onClick={() => choose(activeDiagram === "ratio" ? "none" : "ratio")}>
      <span className="inline-block h-2 w-9 mr-1 rounded" style={{background:"linear-gradient(90deg,#2563eb,#16a34a,#f59e0b,#ef233c)"}}/> Frame colors · |S11| / Fy
    </button>
    {activeDiagram === "ratio" ? <>
      <div className="grid grid-cols-2 gap-1 text-[11px]">{ratioBands.map(b =>
        <span key={b.label} className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm" style={{background:b.color}}/>{b.label}</span>)}</div>
      <p className="text-[11px] text-slate-600">Peak per member · active combination. Elastic stress only. No buckling or capacity check. C/L unavailable.</p>
    </> : activeDiagram !== "none" && <>
      {activeDiagram.endsWith("_mpa") && <p className="text-[10px] text-slate-600">+ tension / − compression · Sampled stations<br/>C and L sections support axial stress only.</p>}
      <label className="flex items-center gap-2 text-[11px]">Scale
        <input className="flex-1 min-w-0 accent-blue-600" type="range" min={0.2} max={3} step={0.1} value={diagramScale} onChange={(e) => setDiagramScale(Number(e.target.value))}/>
        {diagramScale.toFixed(1)}×</label>
      <ToggleSwitch label="Fill diagram" checked={fillDiagram} onChange={() => toggleFlag("fillDiagram")}/>
      <ToggleSwitch label="Show peak values" checked={showPeaks} onChange={() => toggleFlag("showPeaks")}/>
      <div className="flex justify-between text-[10px] font-medium"><span className="text-blue-700">● Positive</span><span className="text-orange-700">● Negative</span></div>
    </>}
  </div>;
}
