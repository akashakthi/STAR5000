import { useEffect, useState } from "react";
import { Box } from "lucide-react";
import { tauriClient } from "../../api/tauriClient";
import { SteelSectionIcon } from "../../components/SteelSectionIcon";
import { Button } from "../../components/UiPrimitives";
import { useModelStore } from "../../stores/useModelStore";
import { useUiStore } from "../../stores/useUiStore";
import type { SectionProperties, SectionShape, SteelSection } from "../../types/structural";
import { ModalShell } from "./ModalShell";

const SHAPE_TABS: { kind: SectionShape["kind"]; label: string; sample: SectionShape }[] = [
  { kind: "wide_flange", label: "WF / H", sample: { kind: "wide_flange", d: 0.3, bf: 0.15, tw: 0.0065, tf: 0.009, r: 0.013 } },
  { kind: "hollow_rect", label: "RHS / SHS", sample: { kind: "hollow_rect", d: 0.2, b: 0.15, t: 0.006 } },
  { kind: "pipe", label: "Pipe CHS", sample: { kind: "pipe", d: 0.2, t: 0.006 } },
  { kind: "channel", label: "Channel C", sample: { kind: "channel", d: 0.2, bf: 0.08, tw: 0.006, tf: 0.009 } },
  { kind: "angle", label: "Angle L", sample: { kind: "angle", d: 0.1, b: 0.1, t: 0.01 } },
];

export function SectionModal() {
  const model = useModelStore((s) => s.model)!;
  const upsertSection = useModelStore((s) => s.upsertSection);
  const assignSectionByRole = useModelStore((s) => s.assignSectionByRole);
  const closeModal = useUiStore((s) => s.closeModal);
  const showToast = useUiStore((s) => s.showToast);

  const [presets, setPresets] = useState<SteelSection[]>([]);
  const [secId, setSecId] = useState(() => model.sections[0]?.id ?? "SEC-CUSTOM");
  const [secName, setSecName] = useState(() => model.sections[0]?.name ?? "WF 300x150x6.5x9");
  const [shape, setShape] = useState<SectionShape>(() => model.sections[0]?.shape ?? SHAPE_TABS[0].sample);
  const [props, setProps] = useState<SectionProperties | null>(() => model.sections[0]?.props ?? null);

  useEffect(() => {
    tauriClient.getCatalogPresets().then((p) => setPresets(p.sections)).catch(() => {});
  }, []);

  useEffect(() => {
    let alive = true;
    setProps(null);
    tauriClient
      .computeSectionProperties(shape)
      .then((res) => {
        if (alive) setProps(res);
      })
      .catch(() => { if (alive) showToast("Could not compute section properties", "error"); });
    return () => {
      alive = false;
    };
  }, [shape]);

  const buildSection = (): SteelSection | null => {
    if (!props) return null;
    return { id: secId.trim() || `SEC-${Date.now()}`, name: secName.trim() || "Custom Section", shape, props };
  };

  const handleSave = () => {
    const s = buildSection();
    if (!s) return;
    upsertSection(s);
    showToast(`Saved section ${s.name}`, "success");
    closeModal();
  };

  const handleAssign = (role: "column" | "primary_beam") => {
    const s = buildSection();
    if (!s) return;
    upsertSection(s);
    assignSectionByRole(role, s.id);
    showToast(`Assigned ${s.name} to all ${role === "column" ? "columns" : "beams"}`, "success");
    closeModal();
  };

  const pickPreset = (p: SteelSection) => {
    setSecId(p.id);
    setSecName(p.name);
    setShape(p.shape);
    setProps(p.props);
  };

  return (
    <ModalShell
      title="Steel Frame Section Property"
      subtitle="Pick an SNI/JIS catalog profile or enter custom dimensions (mm)."
      icon={<Box className="h-4.5 w-4.5" />}
      widthClass="max-w-[820px]"
      onClose={closeModal}
      footer={
        <>
          <Button disabled={!props} variant="secondary" onClick={() => handleAssign("column")}>
            Assign to Columns
          </Button>
          <Button disabled={!props} variant="secondary" onClick={() => handleAssign("primary_beam")}>
            Assign to Beams
          </Button>
          <Button disabled={!props} variant="primary" onClick={handleSave}>
            Save Section
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <label className="flex items-center gap-3 text-[11px] font-medium text-slate-600">
          Project sections
          <select className="input-inset flex-1 min-w-0 rounded-lg p-1.5" value={model.sections.some(s => s.id === secId) ? secId : ""}
            onChange={e => {const sec = model.sections.find(s => s.id === e.target.value); if (sec) pickPreset(sec);}}>
            <option disabled value="">New section</option>
            {model.sections.map(s => <option key={s.id} value={s.id}>{s.name} · {s.id} · {model.members.filter(m => m.section_id === s.id).length} members</option>)}
          </select>
        </label>
        {/* Visual Shape Picker */}
        <div className="grid grid-cols-5 gap-2">
          {SHAPE_TABS.map((tab) => {
            const active = shape.kind === tab.kind;
            return (
              <button
                key={tab.kind}
                type="button"
                onClick={() => {
                  setShape(tab.sample);
                  let i = 1;
                  const prefix = "SEC-" + tab.kind.toUpperCase() + "-";
                  while (model.sections.some(s => s.id === prefix + i || s.name === "Custom " + tab.label + " " + i)) i++;
                  setSecId(prefix + i);
                  setSecName("Custom " + tab.label + " " + i);
                }}
                className={`flex flex-col items-center gap-1.5 rounded-xl border p-2.5 text-[11px] font-semibold transition-all cursor-pointer ${
                  active
                    ? "border-blue-500 bg-blue-50 text-blue-800 shadow-[0_2px_10px_rgba(37,99,235,0.16)]"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                <SteelSectionIcon shape={tab.sample} size={32} stroke={active ? "#2563EB" : "#475569"} />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Preset chips */}
        <div className="flex flex-wrap gap-1.5">
          {presets.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => pickPreset(p)}
              className={`rounded-md border px-2 py-1 font-mono text-[10px] font-medium cursor-pointer transition-colors ${
                secId === p.id
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-400"
              }`}
            >
              {p.name}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[1.2fr_0.9fr] gap-5 pt-1">
          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-slate-500">Section Name</span>
              <input
                type="text"
                className="input-inset w-full rounded-lg px-3 py-1.5 font-mono text-[12px]"
                value={secName}
                onChange={(e) => setSecName(e.target.value)}
              />
            </label>

            {/* Parametric dimension inputs in mm */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {shape.kind === "wide_flange" && (
                <>
                  <MmInput label="Depth d" value={shape.d} onChange={(v) => setShape({ ...shape, d: v })} />
                  <MmInput label="Flange bf" value={shape.bf} onChange={(v) => setShape({ ...shape, bf: v })} />
                  <MmInput label="Web tw" value={shape.tw} onChange={(v) => setShape({ ...shape, tw: v })} />
                  <MmInput label="Flange tf" value={shape.tf} onChange={(v) => setShape({ ...shape, tf: v })} />
                  <MmInput label="Fillet r" value={shape.r} onChange={(v) => setShape({ ...shape, r: v })} />
                </>
              )}
              {shape.kind === "hollow_rect" && (
                <>
                  <MmInput label="Depth d" value={shape.d} onChange={(v) => setShape({ ...shape, d: v })} />
                  <MmInput label="Width b" value={shape.b} onChange={(v) => setShape({ ...shape, b: v })} />
                  <MmInput label="Thick t" value={shape.t} onChange={(v) => setShape({ ...shape, t: v })} />
                </>
              )}
              {shape.kind === "pipe" && (
                <>
                  <MmInput label="Diameter d" value={shape.d} onChange={(v) => setShape({ ...shape, d: v })} />
                  <MmInput label="Wall t" value={shape.t} onChange={(v) => setShape({ ...shape, t: v })} />
                </>
              )}
              {shape.kind === "channel" && (
                <>
                  <MmInput label="Depth d" value={shape.d} onChange={(v) => setShape({ ...shape, d: v })} />
                  <MmInput label="Flange bf" value={shape.bf} onChange={(v) => setShape({ ...shape, bf: v })} />
                  <MmInput label="Web tw" value={shape.tw} onChange={(v) => setShape({ ...shape, tw: v })} />
                  <MmInput label="Flange tf" value={shape.tf} onChange={(v) => setShape({ ...shape, tf: v })} />
                </>
              )}
              {shape.kind === "angle" && (
                <>
                  <MmInput label="Leg d" value={shape.d} onChange={(v) => setShape({ ...shape, d: v })} />
                  <MmInput label="Leg b" value={shape.b} onChange={(v) => setShape({ ...shape, b: v })} />
                  <MmInput label="Thick t" value={shape.t} onChange={(v) => setShape({ ...shape, t: v })} />
                </>
              )}
            </div>
          </div>

          {/* Live Section Properties Readout (Rust-computed) */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex flex-col items-center gap-3">
            <SteelSectionIcon shape={shape} size={86} />
            {props && (
              <div className="w-full grid grid-cols-2 gap-x-3 gap-y-1 font-mono text-[11px] tabular-nums">
                <PropRow label="A" val={`${(props.area * 1e4).toFixed(2)} cm²`} />
                <PropRow label="J" val={`${(props.j * 1e8).toFixed(1)} cm⁴`} />
                <PropRow label="Ix" val={`${(props.ix * 1e8).toFixed(0)} cm⁴`} />
                <PropRow label="Iy" val={`${(props.iy * 1e8).toFixed(0)} cm⁴`} />
                <PropRow label="Zx" val={`${(props.zx * 1e6).toFixed(1)} cm³`} />
                <PropRow label="Zy" val={`${(props.zy * 1e6).toFixed(1)} cm³`} />
                <PropRow label="rx" val={`${(props.rx * 1e3).toFixed(1)} mm`} />
                <PropRow label="ry" val={`${(props.ry * 1e3).toFixed(1)} mm`} />
              </div>
            )}
          </div>
        </div>
      </div>
    </ModalShell>
  );
}

function MmInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (meters: number) => void;
}) {
  return (
    <label className="space-y-1">
      <span className="text-[11px] font-medium text-slate-500">{label} (mm)</span>
      <input
        type="number"
        step="0.5"
        min="1"
        className="input-inset w-full rounded-lg px-2.5 py-1.5 font-mono text-[12px] tabular-nums"
        value={Number((value * 1000).toFixed(2))}
        onChange={(e) => onChange(Math.max(0.001, (Number(e.target.value) || 1) / 1000))}
      />
    </label>
  );
}

function PropRow({ label, val }: { label: string; val: string }) {
  return (
    <div className="flex items-center justify-between border-b border-slate-200/70 py-0.5">
      <span className="text-slate-500">{label}</span>
      <span className="font-semibold text-slate-800">{val}</span>
    </div>
  );
}
