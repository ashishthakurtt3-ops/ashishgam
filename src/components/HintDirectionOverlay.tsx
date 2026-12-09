import { useEffect, useState } from "react";
import type { MutableRefObject, RefObject } from "react";
import type { Hint } from "../game/hintManager";

export interface HintArcGeometry {
  sx: number;
  sy: number;
  cx: number;
  cy: number;
  tx: number;
  ty: number;
  /** Shortened endpoint where the ribbon stops neatly at the base of the arrowhead */
  shaftEndX: number;
  shaftEndY: number;
  /** Arrowhead angle in degrees pointing into the target bottle lip */
  arrowAngleDeg: number;
  /** Full quadratic Bezier path from source lip to target lip */
  fullPathD: string;
  /** Slightly trimmed path stopping cleanly at the arrowhead base */
  shaftPathD: string;
  /** Approximate arc length for crisp stroke-dash pacing */
  approxLength: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function evalQuad(p0: number, p1: number, p2: number, t: number): number {
  const u = 1 - t;
  return u * u * p0 + 2 * u * t * p1 + t * t * p2;
}

/**
 * Pure stage-space Bezier geometry for the Hint directional arrow inside the
 * 430x844 logical game stage. Handles same-row (L->R, R->L, adjacent, wide)
 * and cross-row (top->bottom, bottom->top, vertical, diagonal) layouts while
 * keeping the arc safely below the top HUD and inside stage edges.
 */
export function computeHintArcGeometry(params: {
  fromRect: { left: number; top: number; width: number; height: number };
  toRect: { left: number; top: number; width: number; height: number };
  stageRect: { left: number; top: number };
  stageScale: number;
  sourceLifted: boolean;
}): HintArcGeometry {
  const s = params.stageScale || 1;
  const ox = params.stageRect.left;
  const oy = params.stageRect.top;

  const sx = (params.fromRect.left - ox + params.fromRect.width / 2) / s;
  const syBase = (params.fromRect.top - oy) / s;
  const sy = Math.max(88, syBase - (params.sourceLifted ? 56 : 52));

  const tx = (params.toRect.left - ox + params.toRect.width / 2) / s;
  const ty = Math.max(88, (params.toRect.top - oy) / s - 54);

  const dx = tx - sx;
  const dy = ty - sy;
  const dist = Math.hypot(dx, dy);

  let cx: number;
  let cy: number;

  if (Math.abs(dy) < 28) {
    // Same-row pour: graceful overhead arch clearing both 1·TAP and 2·POUR badges
    cx = (sx + tx) / 2;
    const lift = clamp(34 + dist * 0.2, 38, 86);
    cy = Math.max(82, Math.min(sy, ty) - lift);
  } else if (Math.abs(dx) < 38) {
    // Nearly vertical cross-row pour: bow smoothly toward stage center so direction is unmistakable
    const bowDir = sx <= 215 ? 1 : -1;
    cx = clamp((sx + tx) / 2 + bowDir * 56, 28, 402);
    cy = Math.max(82, (sy + ty) / 2 - 14);
  } else {
    // Diagonal cross-row pour: curve clearly above the chord and dip down onto target badge/mouth
    cx = clamp((sx + tx) / 2 + (dy > 0 ? dx * 0.08 : -dx * 0.08), 28, 402);
    const lift = dy > 0 ? clamp(dist * 0.14, 20, 48) : clamp(dist * 0.18, 28, 60);
    cy = Math.max(82, Math.min(sy, ty) - lift);
  }

  // Approximate Bezier length via 8 chord samples
  let approxLength = 0;
  let prevX = sx;
  let prevY = sy;
  for (let i = 1; i <= 8; i++) {
    const t = i / 8;
    const x = evalQuad(sx, cx, tx, t);
    const y = evalQuad(sy, cy, ty, t);
    approxLength += Math.hypot(x - prevX, y - prevY);
    prevX = x;
    prevY = y;
  }

  // Pull back shaft end by ~12px so the glossy ribbon seats neatly inside the plump arrowhead base
  const tShaft = clamp(1 - 12 / Math.max(approxLength, 24), 0.72, 0.96);
  const shaftEndX = evalQuad(sx, cx, tx, tShaft);
  const shaftEndY = evalQuad(sy, cy, ty, tShaft);

  // Tangent right at the target end (t -> 1) points from control point (cx, cy) to (tx, ty)
  const tangX = tx - cx;
  const tangY = ty - cy;
  const arrowAngleDeg = (Math.atan2(tangY, tangX) * 180) / Math.PI;

  // Sub-Bezier control point for [0, tShaft] via De Casteljau subdivision
  const subCx = sx + (cx - sx) * tShaft;
  const subCy = sy + (cy - sy) * tShaft;

  return {
    sx,
    sy,
    cx,
    cy,
    tx,
    ty,
    shaftEndX,
    shaftEndY,
    arrowAngleDeg,
    fullPathD: `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)}`,
    shaftPathD: `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${subCx.toFixed(1)} ${subCy.toFixed(1)} ${shaftEndX.toFixed(1)} ${shaftEndY.toFixed(1)}`,
    approxLength,
  };
}

export default function HintDirectionOverlay({
  hint,
  selected,
  stageRef,
  bottleEls,
  stageScale,
  layoutKey,
  reducedMotion,
  liquidColor,
  liquidLight,
}: {
  hint: Hint | null;
  selected: number | null;
  stageRef: RefObject<HTMLDivElement | null>;
  bottleEls: MutableRefObject<Array<HTMLDivElement | null>>;
  stageScale: number;
  layoutKey: string;
  reducedMotion: boolean;
  /** Actual top liquid color of the hinted source bottle for a Pourfect-native stream cue */
  liquidColor?: string;
  liquidLight?: string;
}) {
  const [arc, setArc] = useState<HintArcGeometry | null>(null);
  const sourceLifted = hint !== null && selected === hint.from;

  useEffect(() => {
    if (!hint) {
      setArc(null);
      return;
    }

    let rafId = 0;
    const measure = () => {
      const fromEl = bottleEls.current[hint.from];
      const toEl = bottleEls.current[hint.to];
      const stEl = stageRef.current;
      if (!fromEl || !toEl || !stEl) {
        setArc(null);
        return;
      }
      const next = computeHintArcGeometry({
        fromRect: fromEl.getBoundingClientRect(),
        toRect: toEl.getBoundingClientRect(),
        stageRect: stEl.getBoundingClientRect(),
        stageScale,
        sourceLifted,
      });
      setArc(next);
    };

    measure();
    // Re-measure one frame later in case bottle entrance / lift layout settles
    rafId = window.requestAnimationFrame(measure);
    return () => window.cancelAnimationFrame(rafId);
  }, [hint, sourceLifted, stageScale, layoutKey, bottleEls, stageRef]);

  if (!hint || !arc) return null;

  const startTint = liquidColor ?? "#ffd23f";
  const midTint = liquidLight ?? "#fff199";

  return (
    <svg
      data-hint-arrow="true"
      viewBox="0 0 430 844"
      className="pointer-events-none absolute inset-0 z-[36] h-full w-full overflow-visible"
      aria-hidden="true"
    >
      <defs>
        {/* Juicy liquid-to-mint stream gradient bridging the exact poured color to Bottle 2 */}
        <linearGradient
          id="hint-arc-ribbon"
          gradientUnits="userSpaceOnUse"
          x1={arc.sx}
          y1={arc.sy}
          x2={arc.tx}
          y2={arc.ty}
        >
          <stop offset="0%" stopColor={startTint} />
          <stop offset="36%" stopColor={midTint} />
          <stop offset="72%" stopColor="#8affcb" />
          <stop offset="100%" stopColor="#32d98e" />
        </linearGradient>

        <linearGradient id="hint-head-gloss" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#b8ffe0" />
          <stop offset="52%" stopColor="#45e69a" />
          <stop offset="100%" stopColor="#19b571" />
        </linearGradient>

        <filter id="hint-arc-glow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="3.8" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Soft sunlit atmospheric aura behind the pouring arc */}
      <path
        d={arc.shaftPathD}
        fill="none"
        stroke="url(#hint-arc-ribbon)"
        strokeWidth={14}
        strokeLinecap="round"
        opacity={sourceLifted ? 0.44 : 0.3}
        filter="url(#hint-arc-glow)"
      />

      {/* Chunky deep-plum 3D game outline matching POURFECT & bottle silhouettes */}
      <path
        d={arc.shaftPathD}
        fill="none"
        stroke="#2b0c40"
        strokeWidth={11.2}
        strokeLinecap="round"
        opacity={0.94}
      />

      {/* Plump glossy liquid pour ribbon */}
      <path
        d={arc.shaftPathD}
        fill="none"
        stroke="url(#hint-arc-ribbon)"
        strokeWidth={6.6}
        strokeLinecap="round"
      />

      {/* Glossy liquid top specular sheen + animated flowing droplets */}
      <path
        d={arc.shaftPathD}
        fill="none"
        stroke="#ffffff"
        strokeWidth={2.2}
        strokeLinecap="round"
        opacity={0.45}
      />
      {!reducedMotion && (
        <path
          d={arc.shaftPathD}
          fill="none"
          stroke="#ffffff"
          strokeWidth={2.8}
          strokeLinecap="round"
          strokeDasharray="10 16"
          opacity={0.94}
          className="hint-arc-flow"
        />
      )}

      {/* Glossy liquid-colored origin droplet crest above Source bottle */}
      <g transform={`translate(${arc.sx.toFixed(1)} ${arc.sy.toFixed(1)})`}>
        <circle
          r={6.2}
          fill={sourceLifted ? "#48eb9f" : startTint}
          stroke="#2b0c40"
          strokeWidth={2.6}
        />
        <circle cx={-1.8} cy={-2} r={2} fill="#ffffff" opacity={0.85} />
      </g>

      {/* Gliding glossy liquid droplet + 4-point sparkle travelling along the pour curve */}
      {!reducedMotion && (
        <g>
          <g>
            <circle r={6} fill={startTint} stroke="#2b0c40" strokeWidth={2.2} />
            <circle cx={-1.8} cy={-1.8} r={2} fill="#ffffff" opacity={0.9} />
            <animateMotion
              dur="1.25s"
              repeatCount="indefinite"
              path={arc.fullPathD}
              keyPoints="0;0.93"
              keyTimes="0;1"
              calcMode="spline"
              keySplines="0.32 0 0.68 1"
            />
          </g>
          {/* Trailing 4-point Pourfect star sparkle */}
          <path
            d="M 0 -5.5 L 1.4 -1.4 L 5.5 0 L 1.4 1.4 L 0 5.5 L -1.4 1.4 L -5.5 0 L -1.4 -1.4 Z"
            fill="#fffbe0"
            stroke="#2b0c40"
            strokeWidth={1.1}
            strokeLinejoin="round"
          >
            <animateMotion
              dur="1.25s"
              begin="-0.62s"
              repeatCount="indefinite"
              path={arc.fullPathD}
              keyPoints="0;0.92"
              keyTimes="0;1"
              calcMode="spline"
              keySplines="0.32 0 0.68 1"
            />
          </path>
        </g>
      )}

      {/* Inviting landing splash ripple when Step 1 is picked and ready to pour */}
      {sourceLifted && !reducedMotion && (
        <circle
          cx={arc.tx}
          cy={arc.ty}
          r={11}
          fill="none"
          stroke="#a8ffda"
          strokeWidth={2.2}
          opacity={0.8}
          className="anim-ring"
        />
      )}

      {/* Plump rounded glossy candy-bevel arrowhead pointing cleanly into Bottle 2 */}
      <g
        transform={`translate(${arc.tx.toFixed(1)} ${arc.ty.toFixed(1)}) rotate(${arc.arrowAngleDeg.toFixed(1)})`}
        filter="url(#hint-arc-glow)"
      >
        <path
          d="M 6.5 0 C 3.5 -3.2, -5.5 -9.5, -12.5 -10.8 C -14.8 -11.2, -16 -9.4, -14.8 -7.4 L -10.6 0 L -14.8 7.4 C -16 9.4, -14.8 11.2, -12.5 10.8 C -5.5 9.5, 3.5 3.2, 6.5 0 Z"
          fill="url(#hint-head-gloss)"
          stroke="#2b0c40"
          strokeWidth={2.8}
          strokeLinejoin="round"
        />
        {/* Crisp top gloss reflection on the arrowhead */}
        <path
          d="M 2.2 -0.6 C -1 -2.8, -6.2 -6.2, -10.4 -6.8 L -8.4 -1.4 Z"
          fill="#ffffff"
          opacity={0.68}
        />
      </g>
    </svg>
  );
}
