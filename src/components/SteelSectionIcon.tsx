import type { SectionShape } from "../types/structural";

export function SteelSectionIcon({
  shape,
  size = 44,
  stroke = "#2563EB",
}: {
  shape: SectionShape;
  size?: number;
  stroke?: string;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      {shape.kind === "wide_flange" && (
        <path
          d="M10 8H38V13H27V35H38V40H10V35H21V13H10V8Z"
          fill={stroke}
          fillOpacity="0.16"
          stroke={stroke}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      )}
      {shape.kind === "hollow_rect" && (
        <>
          <rect
            x="10"
            y="8"
            width="28"
            height="32"
            rx="2"
            fill={stroke}
            fillOpacity="0.14"
            stroke={stroke}
            strokeWidth="2.4"
          />
          <rect x="16" y="14" width="16" height="20" rx="1" fill="#FFFFFF" stroke={stroke} strokeWidth="2" />
        </>
      )}
      {shape.kind === "pipe" && (
        <>
          <circle cx="24" cy="24" r="15" fill={stroke} fillOpacity="0.14" stroke={stroke} strokeWidth="2.4" />
          <circle cx="24" cy="24" r="9.5" fill="#FFFFFF" stroke={stroke} strokeWidth="2" />
        </>
      )}
      {shape.kind === "channel" && (
        <path
          d="M14 8H34V13H19.5V35H34V40H14V8Z"
          fill={stroke}
          fillOpacity="0.16"
          stroke={stroke}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      )}
      {shape.kind === "angle" && (
        <path
          d="M13 8H19V34H36V40H13V8Z"
          fill={stroke}
          fillOpacity="0.16"
          stroke={stroke}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}
