import { useId } from "react";

export type NaturalCloudVariant = "a" | "b" | "c";

interface CloudShapeSpec {
  outline: string;
  highlights: Array<{ cx: number; cy: number; rx: number; ry: number; opacity: number }>;
  bellies: Array<{ cx: number; cy: number; rx: number; ry: number; opacity: number }>;
  crease: { cx: number; cy: number; rx: number; ry: number; opacity: number };
}

const CLOUD_SHAPES: Record<NaturalCloudVariant, CloudShapeSpec> = {
  // Rising sunlit main dome left-of-center with gentle cascading right shoulder & soft wisp
  a: {
    outline:
      "M 36 82 C 22 81, 15 69, 21 57 C 26 48, 36 45, 44 48 C 47 29, 63 18, 82 20 C 101 22, 113 33, 116 45 C 125 38, 139 36, 150 43 C 157 48, 160 54, 161 59 C 173 56, 189 60, 195 70 C 200 79, 192 87, 179 87 C 166 88, 154 85, 141 87 C 123 89, 102 91, 82 88 C 65 90, 49 87, 36 82 Z",
    highlights: [
      { cx: 79, cy: 35, rx: 30, ry: 18, opacity: 0.94 },
      { cx: 138, cy: 49, rx: 21, ry: 13, opacity: 0.84 },
      { cx: 36, cy: 59, rx: 16, ry: 11, opacity: 0.78 },
      { cx: 175, cy: 70, rx: 15, ry: 9, opacity: 0.72 },
    ],
    bellies: [
      { cx: 108, cy: 89, rx: 82, ry: 16, opacity: 0.84 },
      { cx: 76, cy: 83, rx: 44, ry: 13, opacity: 0.54 },
      { cx: 152, cy: 84, rx: 36, ry: 12, opacity: 0.52 },
    ],
    crease: { cx: 112, cy: 69, rx: 25, ry: 10, opacity: 0.24 },
  },
  // Soft leading left wisp rising into broad luminous cumulus crown on the right
  b: {
    outline:
      "M 30 84 C 18 82, 16 70, 26 63 C 34 57, 45 57, 53 60 C 56 46, 68 38, 83 39 C 91 40, 97 43, 101 47 C 107 28, 124 17, 143 20 C 162 23, 173 35, 175 49 C 188 49, 201 58, 200 71 C 199 82, 190 88, 177 88 C 159 91, 136 91, 115 88 C 95 90, 74 89, 55 86 C 46 87, 37 86, 30 84 Z",
    highlights: [
      { cx: 137, cy: 35, rx: 32, ry: 19, opacity: 0.94 },
      { cx: 78, cy: 51, rx: 21, ry: 13, opacity: 0.84 },
      { cx: 182, cy: 63, rx: 16, ry: 11, opacity: 0.78 },
      { cx: 40, cy: 70, rx: 14, ry: 9, opacity: 0.72 },
    ],
    bellies: [
      { cx: 114, cy: 90, rx: 84, ry: 16, opacity: 0.84 },
      { cx: 146, cy: 84, rx: 44, ry: 13, opacity: 0.54 },
      { cx: 68, cy: 84, rx: 36, ry: 12, opacity: 0.5 },
    ],
    crease: { cx: 103, cy: 70, rx: 24, ry: 10, opacity: 0.24 },
  },
  // Balanced drifting twin-dome cumulus for open gameplay skies
  c: {
    outline:
      "M 32 83 C 19 81, 16 69, 25 60 C 33 52, 46 51, 56 54 C 62 34, 80 24, 99 27 C 110 29, 118 36, 122 44 C 132 32, 152 30, 165 41 C 173 48, 176 56, 177 61 C 188 59, 200 65, 200 75 C 200 84, 191 88, 178 88 C 157 90, 133 90, 108 88 C 84 90, 56 89, 32 83 Z",
    highlights: [
      { cx: 94, cy: 41, rx: 27, ry: 16, opacity: 0.92 },
      { cx: 149, cy: 47, rx: 23, ry: 14, opacity: 0.86 },
      { cx: 41, cy: 65, rx: 16, ry: 10, opacity: 0.76 },
      { cx: 181, cy: 73, rx: 14, ry: 8, opacity: 0.72 },
    ],
    bellies: [
      { cx: 110, cy: 89, rx: 82, ry: 16, opacity: 0.84 },
      { cx: 88, cy: 84, rx: 42, ry: 12, opacity: 0.52 },
      { cx: 146, cy: 84, rx: 38, ry: 12, opacity: 0.52 },
    ],
    crease: { cx: 122, cy: 69, rx: 24, ry: 9, opacity: 0.22 },
  },
};

export interface NaturalCloudProps {
  variant?: NaturalCloudVariant;
  /** Sunlit crown / body top tint */
  topColor?: string;
  /** Mid-body atmospheric tint */
  midColor?: string;
  /** Soft shaded underside tint */
  shadeColor?: string;
  /** Whisper-soft drop shadow color */
  shadowColor?: string;
  shadowOpacity?: number;
  className?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
}

/**
 * Unified painterly cumulus cloud used across the StartScreen and all Chapter
 * skies. Built from a single organic cubic-Bezier silhouette with clipped,
 * softly airbrushed internal volume so every cloud in the game shares one
 * cohesive, natural, storybook-painted look with zero circle seams.
 */
export function NaturalCloud({
  variant = "a",
  topColor = "#ffffff",
  midColor = "#f4faff",
  shadeColor = "#c4e1fa",
  shadowColor = "#3b95de",
  shadowOpacity = 0.16,
  className,
  x,
  y,
  width,
  height,
}: NaturalCloudProps) {
  const rawId = useId();
  const uid = `nc-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const spec = CLOUD_SHAPES[variant];

  return (
    <svg
      aria-hidden="true"
      x={x}
      y={y}
      width={width}
      height={height}
      viewBox="0 0 220 110"
      className={className}
      fill="none"
    >
      <defs>
        <clipPath id={`${uid}-clip`}>
          <path d={spec.outline} />
        </clipPath>

        {/* Smooth atmospheric body gradient from sunlit crown to pastel sky-shaded base */}
        <linearGradient id={`${uid}-body`} x1="0" y1="18" x2="0" y2="92" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={topColor} />
          <stop offset="48%" stopColor={midColor} />
          <stop offset="82%" stopColor={shadeColor} stopOpacity="0.92" />
          <stop offset="100%" stopColor={shadeColor} />
        </linearGradient>

        {/* Soft airbrushed internal blurs for natural volumetric depth */}
        <filter id={`${uid}-hi`} x="-35%" y="-35%" width="170%" height="170%">
          <feGaussianBlur stdDeviation="6.2" />
        </filter>
        <filter id={`${uid}-shade`} x="-30%" y="-35%" width="160%" height="170%">
          <feGaussianBlur stdDeviation="7.5" />
        </filter>

        {/* Velvety painted silhouette edge + whisper-soft sky drop shadow */}
        <filter id={`${uid}-soft`} x="-14%" y="-16%" width="128%" height="140%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="1.2" result="softEdge" />
          <feDropShadow
            in="softEdge"
            dx="0"
            dy="3"
            stdDeviation="3.4"
            floodColor={shadowColor}
            floodOpacity={shadowOpacity}
          />
        </filter>
      </defs>

      <g filter={`url(#${uid}-soft)`}>
        <g clipPath={`url(#${uid}-clip)`}>
          {/* Unified organic cloud body */}
          <path d={spec.outline} fill={`url(#${uid}-body)`} />

          {/* Soft airbrushed shaded underside cushion */}
          <g filter={`url(#${uid}-shade)`}>
            {spec.bellies.map((b, idx) => (
              <ellipse
                key={`b-${idx}`}
                cx={b.cx}
                cy={b.cy}
                rx={b.rx}
                ry={b.ry}
                fill={shadeColor}
                opacity={b.opacity}
              />
            ))}
            <ellipse
              cx={spec.crease.cx}
              cy={spec.crease.cy}
              rx={spec.crease.rx}
              ry={spec.crease.ry}
              fill={shadeColor}
              opacity={spec.crease.opacity}
            />
          </g>

          {/* Soft sunlit cotton-billow crown highlights */}
          <g filter={`url(#${uid}-hi)`}>
            {spec.highlights.map((h, idx) => (
              <ellipse
                key={`h-${idx}`}
                cx={h.cx}
                cy={h.cy}
                rx={h.rx}
                ry={h.ry}
                fill={topColor}
                opacity={h.opacity}
              />
            ))}
          </g>
        </g>
      </g>
    </svg>
  );
}
