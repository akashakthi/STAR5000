import { useRef } from "react";
import type { CameraPreset, ProjectionMode } from "../types/structural";

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface AxisGizmoProps {
  right: Vec3;
  up: Vec3;
  forward: Vec3;
  projection: ProjectionMode;
  onSelectPreset: (preset: CameraPreset) => void;
  onToggleProjection: () => void;
  onDragOrbit: (dx: number, dy: number) => void;
}

interface HandleDef {
  id: string;
  label: string;
  dir: Vec3;
  color: string;
  preset: CameraPreset;
  isPos: boolean;
}

const HANDLES: HandleDef[] = [
  { id: "px", label: "X", dir: { x: 1, y: 0, z: 0 }, color: "#EF4444", preset: "side_x", isPos: true },
  { id: "nx", label: "-X", dir: { x: -1, y: 0, z: 0 }, color: "#EF4444", preset: "back_x", isPos: false },
  { id: "py", label: "Y", dir: { x: 0, y: 1, z: 0 }, color: "#22C55E", preset: "side_y", isPos: true },
  { id: "ny", label: "-Y", dir: { x: 0, y: -1, z: 0 }, color: "#22C55E", preset: "front", isPos: false },
  { id: "pz", label: "Z", dir: { x: 0, y: 0, z: 1 }, color: "#3B82F6", preset: "top", isPos: true },
  { id: "nz", label: "-Z", dir: { x: 0, y: 0, z: -1 }, color: "#3B82F6", preset: "bottom", isPos: false },
];

const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;

/**
 * Unity / Roblox Studio / Unreal-style corner 3D Axis Gizmo:
 * - Syncs live with the Three.js camera basis vectors.
 * - Click axis spheres to snap directly to Top (XY), Side X (YZ), Side Y (XZ), Front.
 * - Hold & drag anywhere on the gizmo ring to manually orbit the 3D viewport.
 */
export function AxisGizmo({
  right,
  up,
  forward,
  projection,
  onSelectPreset,
  onToggleProjection,
  onDragOrbit,
}: AxisGizmoProps) {
  const dragRef = useRef<{ x: number; y: number; moved: boolean; preset?: CameraPreset } | null>(null);

  const cx = 56;
  const cy = 54;
  const arm = 33;

  const projected = HANDLES.map((h) => {
    const sx = cx + dot(h.dir, right) * arm;
    const sy = cy - dot(h.dir, up) * arm;
    // Camera looks along -forward, so larger dot(dir, forward) means closer to viewer.
    const depth = dot(h.dir, forward);
    return { ...h, sx, sy, depth };
  }).sort((a, b) => a.depth - b.depth);

  return (
    <div className="dark-glass-gizmo select-none rounded-2xl p-2 text-white w-[128px] flex flex-col items-center gap-1.5">
      <div className="w-full flex items-center justify-between px-1">
        <span className="text-[9px] font-semibold uppercase tracking-[0.12em] text-slate-400">
          View Gizmo
        </span>
        <button
          type="button"
          onClick={() => onSelectPreset("iso")}
          className="text-[9px] font-semibold text-blue-300 hover:text-white cursor-pointer"
          title="Reset to 3D Isometric view"
        >
          ISO
        </button>
      </div>

      <svg
        width="112"
        height="104"
        viewBox="0 0 112 104"
        className="cursor-grab active:cursor-grabbing touch-none"
        onPointerDown={(e) => {
          const preset = (e.target as Element).closest("g")?.getAttribute("data-preset") as CameraPreset | null;
          dragRef.current = { x: e.clientX, y: e.clientY, moved: false, preset: preset ?? undefined };
          (e.currentTarget as Element).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!dragRef.current) return;
          const dx = e.clientX - dragRef.current.x;
          const dy = e.clientY - dragRef.current.y;
          if (!dragRef.current.moved && Math.hypot(dx, dy) < 4) return;
          dragRef.current.moved = true;
          dragRef.current.x = e.clientX;
          dragRef.current.y = e.clientY;
          onDragOrbit(dx, dy);
        }}
        onPointerCancel={() => { dragRef.current = null; }}
        onPointerUp={() => {
          if (dragRef.current?.preset && !dragRef.current.moved) onSelectPreset(dragRef.current.preset);
          dragRef.current = null;
        }}
      >
        {/* Subtle circular orbit ring */}
        <circle
          cx={cx}
          cy={cy}
          r={43}
          fill="rgba(15, 23, 42, 0.42)"
          stroke="rgba(148, 163, 184, 0.22)"
          strokeWidth="1"
        />
        <circle cx={cx} cy={cy} r={3.5} fill="#E2E8F0" />

        {projected.map((h) => {
          const isFront = h.depth >= -0.05;
          const opacity = isFront ? 1 : 0.42;
          return (
            <g
              key={h.id}
              opacity={opacity}
              className="cursor-pointer"
              data-preset={h.preset}
            >
              <line
                x1={cx}
                y1={cy}
                x2={h.sx}
                y2={h.sy}
                stroke={h.color}
                strokeWidth={h.isPos ? 2.4 : 1.4}
                strokeLinecap="round"
              />
              <circle
                cx={h.sx}
                cy={h.sy}
                r={h.isPos ? 10.5 : 7}
                fill={h.isPos ? h.color : "rgba(15, 23, 42, 0.9)"}
                stroke={h.isPos ? "rgba(255,255,255,0.65)" : h.color}
                strokeWidth={h.isPos ? 1.2 : 1.4}
              />
              {h.isPos ? (
                <text
                  x={h.sx}
                  y={h.sy + 3.5}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="9.5"
                  fontWeight="700"
                  fontFamily="Inter, system-ui, sans-serif"
                  style={{ pointerEvents: "none" }}
                >
                  {h.label}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>

      <div className="w-full flex items-center justify-between gap-1 px-0.5">
        <button
          type="button"
          onClick={onToggleProjection}
          className="w-full rounded-lg border border-slate-600/60 bg-slate-800/80 px-2 py-1 text-[10px] font-semibold text-slate-100 hover:bg-slate-700/90 transition-colors cursor-pointer"
          title="Toggle Perspective / Orthographic camera"
        >
          {projection === "perspective" ? "Persp" : "Ortho"} · Drag
        </button>
      </div>
    </div>
  );
}
