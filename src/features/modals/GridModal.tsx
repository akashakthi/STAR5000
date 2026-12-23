import { useMemo, useState } from "react";
import { Grid3X3, Minus, Plus } from "lucide-react";
import { tauriClient } from "../../api/tauriClient";
import { Button } from "../../components/UiPrimitives";
import { useModelStore } from "../../stores/useModelStore";
import { useResultsStore } from "../../stores/useResultsStore";
import { useUiStore } from "../../stores/useUiStore";
import { ModalShell } from "./ModalShell";
import { convertLength, getUnitSpec, lengthToSi, lengthUnitLabel } from "../../utils/units";

function toSpacings(ords: number[], convert: (m: number) => number, digits: number): number[] {
  const out: number[] = [];
  for (let i = 1; i < ords.length; i++) {
    out.push(Number(convert(ords[i] - ords[i - 1]).toFixed(digits)));
  }
  return out;
}

export function GridModal() {
  const model = useModelStore((s) => s.model)!;
  const replaceModelFromGrid = useModelStore((s) => s.replaceModelFromGrid);
  const clearResults = useResultsStore((s) => s.clearResults);
  const unitSystem = useUiStore((s) => s.unitSystem);
  const closeModal = useUiStore((s) => s.closeModal);
  const showToast = useUiStore((s) => s.showToast);

  const spec = getUnitSpec(unitSystem);
  const lenUnit = lengthUnitLabel(unitSystem);
  const minSpacing = Math.max(0.01, Number(convertLength(0.5, unitSystem).toFixed(spec.lengthDigits)));

  const [xSpacings, setXSpacings] = useState<number[]>(() =>
    Math.max(0, model.grid.x.length - 1) > 0
      ? toSpacings(model.grid.x.map((g) => g.ordinate_m), (m) => convertLength(m, unitSystem), spec.lengthDigits)
      : [Number(convertLength(6, unitSystem).toFixed(spec.lengthDigits))],
  );
  const [ySpacings, setYSpacings] = useState<number[]>(() =>
    toSpacings(model.grid.y.map((g) => g.ordinate_m), (m) => convertLength(m, unitSystem), spec.lengthDigits),
  );
  const [zHeights, setZHeights] = useState<number[]>(() =>
    Math.max(0, model.grid.z.length - 1) > 0
      ? toSpacings(model.grid.z.map((g) => g.ordinate_m), (m) => convertLength(m, unitSystem), spec.lengthDigits)
      : [Number(convertLength(4, unitSystem).toFixed(spec.lengthDigits))],
  );
  const [fixedBase, setFixedBase] = useState(() => {
    const first = model.joints[0]?.restraint;
    return first ? first.rx && first.ry && first.rz : true;
  });
  const [colSecId, setColSecId] = useState(() => {
    const col = model.members.find((m) => m.role === "column");
    return col?.section_id ?? model.sections[0]?.id ?? "";
  });
  const [beamSecId, setBeamSecId] = useState(() => {
    const bm = model.members.find((m) => m.role !== "column");
    return bm?.section_id ?? model.sections[0]?.id ?? "";
  });
  const [busy, setBusy] = useState(false);
  const [reset, setReset] = useState(false);

  const totalX = useMemo(() => xSpacings.reduce((a, b) => a + b, 0), [xSpacings]);
  const totalY = useMemo(() => ySpacings.reduce((a, b) => a + b, 0), [ySpacings]);
  const totalZ = useMemo(() => zHeights.reduce((a, b) => a + b, 0), [zHeights]);

  const handleApply = async () => {
    const mat = model.materials[0];
    const colSec = model.sections.find((s) => s.id === colSecId) ?? model.sections[0];
    const beamSec = model.sections.find((s) => s.id === beamSecId) ?? model.sections[0];
    if (!mat || !colSec || !beamSec) return;
    setBusy(true);
    try {
      const next = await tauriClient.rebuildFromGrid({
        name: model.name,
        xSpacings: xSpacings.map((v) => lengthToSi(v, unitSystem)),
        ySpacings: ySpacings.map((v) => lengthToSi(v, unitSystem)),
        zHeights: zHeights.map((v) => lengthToSi(v, unitSystem)),
        material: mat,
        columnSection: colSec,
        beamSection: beamSec,
        fixedBase,
      });
      // Grid generation replaces the frame. Keep the user's patterns and combinations
      // together so that imported pattern references cannot silently change meaning.
      next.load_patterns = model.load_patterns;
      next.combinations = model.combinations;
      next.materials = model.materials;
      next.sections = model.sections;
      next.member_loads = next.member_loads.filter((load) =>
        model.load_patterns.some((p) => p.id === load.pattern_id));
      replaceModelFromGrid(next);
      useModelStore.getState().clearSelection();
      clearResults();
      closeModal();
      showToast(
        `Generated ${next.joints.length} joints · ${next.members.length} members`,
        "success",
      );
    } catch (err) {
      showToast(String(err), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell
      title="Define Grid System Data"
      subtitle="Configure bays (X / Y) and story heights (Z) to regenerate the 3D steel frame."
      icon={<Grid3X3 className="h-4.5 w-4.5" />}
      widthClass="max-w-[820px]"
      onClose={closeModal}
      footer={
        <>
          <Button variant="secondary" onClick={closeModal}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleApply} disabled={busy || (model.members.length > 0 && !reset)}>
            {busy ? "Generating..." : "OK · Generate Frame"}
          </Button>
        </>
      }
    >
      {model.members.length > 0 && (
        <label className="mb-4 flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-[12px] text-amber-950">
          <input type="checkbox" className="mt-0.5" checked={reset} onChange={(e) => setReset(e.target.checked)} />
          Rebuild members and supports, clear joint loads (including wind) and replace frame loads with defaults.
          Combinations are kept. Review loads before analysis.
        </label>
      )}
      <div className="grid grid-cols-1 md:grid-cols-[1.3fr_0.9fr] gap-5">
        <div className="space-y-4">
          <AxisEditor
            title={`X Bays (Length, ${lenUnit})`}
            prefix="Bay"
            values={xSpacings}
            minCount={1}
            minVal={minSpacing}
            defaultVal={Number(convertLength(6.0, unitSystem).toFixed(spec.lengthDigits))}
            onChange={setXSpacings}
          />
          <AxisEditor
            title={`Y Bays (Width, ${lenUnit}) — 0 for 2D Frame`}
            prefix="Bay"
            values={ySpacings}
            minCount={0}
            minVal={minSpacing}
            defaultVal={Number(convertLength(5.0, unitSystem).toFixed(spec.lengthDigits))}
            onChange={setYSpacings}
          />
          <AxisEditor
            title={`Z Stories (Height, ${lenUnit})`}
            prefix="Story"
            values={zHeights}
            minCount={1}
            minVal={minSpacing}
            defaultVal={Number(convertLength(4.0, unitSystem).toFixed(spec.lengthDigits))}
            onChange={setZHeights}
          />

          <div className="grid grid-cols-3 gap-2.5 pt-1">
            <label className="space-y-1">
              <span className="text-[11px] font-medium text-slate-500">Base Support</span>
              <select
                className="input-inset w-full rounded-lg px-2 py-1.5 text-[12px]"
                value={fixedBase ? "fixed" : "pinned"}
                onChange={(e) => setFixedBase(e.target.value === "fixed")}
              >
                <option value="fixed">Fixed</option>
                <option value="pinned">Pinned</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-medium text-slate-500">Column Section</span>
              <select
                className="input-inset w-full rounded-lg px-2 py-1.5 font-mono text-[11px]"
                value={colSecId}
                onChange={(e) => setColSecId(e.target.value)}
              >
                {model.sections.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-medium text-slate-500">Beam Section</span>
              <select
                className="input-inset w-full rounded-lg px-2 py-1.5 font-mono text-[11px]"
                value={beamSecId}
                onChange={(e) => setBeamSecId(e.target.value)}
              >
                {model.sections.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* Live 2D Elevation Preview */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex flex-col justify-between">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400">
              Elevation Preview (X–Z)
            </div>
            <svg viewBox="0 0 240 210" className="mt-2 w-full">
              {(() => {
                const pad = 26;
                const w = Math.max(totalX, 1);
                const h = Math.max(totalZ, 1);
                const scale = Math.min((240 - pad * 2) / w, (186 - pad) / h);
                const ox = (240 - w * scale) / 2;
                const oy = 182;

                const xs = [0];
                xSpacings.forEach((s) => xs.push(xs[xs.length - 1] + s));
                const zs = [0];
                zHeights.forEach((s) => zs.push(zs[zs.length - 1] + s));

                return (
                  <>
                    {/* Columns */}
                    {xs.map((x, i) => (
                      <line
                        key={`c-${i}`}
                        x1={ox + x * scale}
                        y1={oy}
                        x2={ox + x * scale}
                        y2={oy - totalZ * scale}
                        stroke="#16A34A"
                        strokeWidth="2.6"
                      />
                    ))}
                    {/* Beams */}
                    {zs.slice(1).map((z, i) => (
                      <line
                        key={`b-${i}`}
                        x1={ox}
                        y1={oy - z * scale}
                        x2={ox + totalX * scale}
                        y2={oy - z * scale}
                        stroke="#2563EB"
                        strokeWidth="2.6"
                      />
                    ))}
                    {/* Supports */}
                    {xs.map((x, i) => (
                      <rect
                        key={`s-${i}`}
                        x={ox + x * scale - 4}
                        y={oy - 2}
                        width={8}
                        height={5}
                        rx={1}
                        fill={fixedBase ? "#0F172A" : "#15803D"}
                      />
                    ))}
                    {/* Grid Labels */}
                    {xs.map((x, i) => (
                      <text
                        key={`xl-${i}`}
                        x={ox + x * scale}
                        y={oy + 18}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="600"
                        fill="#475569"
                      >
                        {i + 1}
                      </text>
                    ))}
                    {zs.map((z, i) => (
                      <text
                        key={`zl-${i}`}
                        x={ox - 12}
                        y={oy - z * scale + 3}
                        textAnchor="end"
                        fontSize="9"
                        fontWeight="600"
                        fill="#64748B"
                      >
                        Z{i + 1}
                      </text>
                    ))}
                  </>
                );
              })()}
            </svg>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-2.5 font-mono text-[11px] text-slate-600 grid grid-cols-3 gap-1 text-center">
            <div><div className="text-[9px] text-slate-400">TOTAL X</div><b>{totalX.toFixed(spec.lengthDigits)} {lenUnit}</b></div>
            <div><div className="text-[9px] text-slate-400">TOTAL Y</div><b>{totalY.toFixed(spec.lengthDigits)} {lenUnit}</b></div>
            <div><div className="text-[9px] text-slate-400">HEIGHT Z</div><b>{totalZ.toFixed(spec.lengthDigits)} {lenUnit}</b></div>
          </div>
        </div>
      </div>
    </ModalShell>
  );
}

function AxisEditor({
  title,
  prefix,
  values,
  minCount,
  minVal,
  defaultVal,
  onChange,
}: {
  title: string;
  prefix: string;
  values: number[];
  minCount: number;
  minVal: number;
  defaultVal: number;
  onChange: (next: number[]) => void;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          {title}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={values.length <= minCount}
            onClick={() => onChange(values.slice(0, -1))}
            className="flex h-6 w-6 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-35 cursor-pointer"
          >
            <Minus className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => onChange([...values, values[values.length - 1] ?? defaultVal])}
            className="flex h-6 w-6 items-center justify-center rounded-md border border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100 cursor-pointer"
          >
            <Plus className="h-3 w-3" />
          </button>
        </div>
      </div>
      {values.length === 0 ? (
        <div className="text-[11px] text-slate-400 italic">2D planar frame mode (no Y bays).</div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {values.map((v, i) => (
            <label key={i} className="flex flex-col gap-0.5 w-[74px]">
              <span className="text-[10px] font-medium text-slate-500">{prefix} {i + 1}</span>
              <input
                type="number"
                step="any"
                min={minVal}
                className="input-inset rounded-md px-2 py-1 font-mono text-[12px] tabular-nums"
                value={v}
                onChange={(e) => {
                  const next = [...values];
                  next[i] = Math.max(minVal, Number(e.target.value) || minVal);
                  onChange(next);
                }}
              />
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
