import { memo, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import { LIQUIDS, type LiquidSymbol } from "../game/levels";
import type { BottleData } from "../game/types";
import type { BottleShapeId, CapStyleId, LiquidStyleId } from "../game/cosmetics";
import { cn } from "../utils/cn";

const BODY_BOTTOM = 221;

interface BottleGeometry {
  outer: string;
  inner: string;
  neckTop: number;
  bodyTop: number;
  lipY: number;
  lipW: number;
  lipX: number;
}

/**
 * 5 unlockable silhouettes, each with a full 4-unit profile AND a visibly
 * shorter, squatter 3-unit profile so players immediately read capacity at a glance.
 */
function getGeometry(shape: BottleShapeId, isShort: boolean): BottleGeometry {
  const dy = isShort ? 34 : 0; // visibly shorter silhouette for 3-unit bottles
  const bodyTop = 84 + dy;
  const neckTop = 10 + dy;
  const lipY = 3 + dy;

  switch (shape) {
    case "testtube": {
      const top = 16 + dy;
      return {
        outer: `M24 ${top} L76 ${top} L76 196 C76 218 66 228 50 228 C34 228 24 218 24 196 Z`,
        inner: `M30 ${top + 6} L70 ${top + 6} L70 195 C70 212 62 221 50 221 C38 221 30 212 30 195 Z`,
        neckTop: top,
        bodyTop: top + 34,
        lipY: top - 7,
        lipX: 20,
        lipW: 60,
      };
    }
    case "potion": {
      const sh = 66 + dy;
      return {
        outer: `M38 ${neckTop} L62 ${neckTop} L62 ${neckTop + 26} C62 ${sh - 6} 86 ${sh + 8} 86 ${sh + 42} C86 ${sh + 68} 78 ${sh + 86} 82 204 C82 220 71 228 50 228 C29 228 18 220 18 204 C22 ${sh + 86} 14 ${sh + 68} 14 ${sh + 42} C14 ${sh + 8} 38 ${sh - 6} 38 ${neckTop + 26} Z`,
        inner: `M43 ${neckTop + 6} L57 ${neckTop + 6} L57 ${neckTop + 28} C57 ${sh - 2} 80 ${sh + 11} 80 ${sh + 42} C80 ${sh + 65} 72 ${sh + 84} 76 203 C76 214 67 221 50 221 C33 221 24 214 24 203 C28 ${sh + 84} 20 ${sh + 65} 20 ${sh + 42} C20 ${sh + 11} 43 ${sh - 2} 43 ${neckTop + 28} Z`,
        neckTop,
        bodyTop,
        lipY,
        lipX: 33,
        lipW: 34,
      };
    }
    case "crystal": {
      const sh = 58 + dy;
      return {
        outer: `M37 ${neckTop} L63 ${neckTop} L63 ${neckTop + 24} L84 ${sh + 18} L84 206 L66 228 L34 228 L16 206 L16 ${sh + 18} L37 ${neckTop + 24} Z`,
        inner: `M42 ${neckTop + 6} L58 ${neckTop + 6} L58 ${neckTop + 27} L78 ${sh + 21} L78 203 L63 221 L37 221 L22 203 L22 ${sh + 21} L42 ${neckTop + 27} Z`,
        neckTop,
        bodyTop,
        lipY,
        lipX: 32,
        lipW: 36,
      };
    }
    case "mason": {
      const sh = 52 + dy;
      return {
        outer: `M28 ${neckTop + 4} L72 ${neckTop + 4} L72 ${neckTop + 24} C72 ${sh - 4} 84 ${sh + 4} 84 ${sh + 20} L84 208 C84 221 75 228 62 228 L38 228 C25 228 16 221 16 208 L16 ${sh + 20} C16 ${sh + 4} 28 ${sh - 4} 28 ${neckTop + 24} Z`,
        inner: `M34 ${neckTop + 10} L66 ${neckTop + 10} L66 ${neckTop + 26} C66 ${sh} 78 ${sh + 7} 78 ${sh + 22} L78 205 C78 215 71 221 61 221 L39 221 C29 221 22 215 22 205 L22 ${sh + 22} C22 ${sh + 7} 34 ${sh} 34 ${neckTop + 26} Z`,
        neckTop: neckTop + 4,
        bodyTop: bodyTop - 4,
        lipY: lipY + 4,
        lipX: 23,
        lipW: 54,
      };
    }
    default: {
      const sh = 52 + dy;
      return {
        outer: `M36 ${neckTop} L64 ${neckTop} L64 ${neckTop + 28} C64 ${sh} 82 ${sh + 5} 82 ${sh + 26} L82 206 C82 220 72 228 60 228 L40 228 C28 228 18 220 18 206 L18 ${sh + 26} C18 ${sh + 5} 36 ${sh} 36 ${neckTop + 28} Z`,
        inner: `M41 ${neckTop + 6} L59 ${neckTop + 6} L59 ${neckTop + 30} C59 ${sh + 4} 76 ${sh + 10} 76 ${sh + 28} L76 204 C76 214 69 221 60 221 L40 221 C31 221 24 214 24 204 L24 ${sh + 28} C24 ${sh + 10} 41 ${sh + 4} 41 ${neckTop + 30} Z`,
        neckTop,
        bodyTop,
        lipY,
        lipX: 31,
        lipW: 38,
      };
    }
  }
}

function LiquidSymbolMark({
  symbol,
  cx,
  cy,
  size,
  strong,
}: {
  symbol: LiquidSymbol;
  cx: number;
  cy: number;
  size: number;
  strong: boolean;
}) {
  const s = Math.max(4.5, Math.min(7.5, size));
  const stroke = strong ? "rgba(24,8,34,0.65)" : "rgba(24,8,34,0.22)";
  const fill = strong ? "rgba(255,255,255,0.95)" : "rgba(255,255,255,0.42)";
  const sw = strong ? 1.7 : 1.1;

  switch (symbol) {
    case "dot":
      return <circle cx={cx} cy={cy} r={s * 0.65} fill={fill} stroke={stroke} strokeWidth={sw} />;
    case "diamond":
      return (
        <polygon
          points={`${cx},${cy - s} ${cx + s},${cy} ${cx},${cy + s} ${cx - s},${cy}`}
          fill={fill}
          stroke={stroke}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
      );
    case "triangle":
      return (
        <polygon
          points={`${cx},${cy - s * 0.9} ${cx + s * 0.95},${cy + s * 0.78} ${cx - s * 0.95},${cy + s * 0.78}`}
          fill={fill}
          stroke={stroke}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
      );
    case "cross":
      return (
        <g stroke={fill} strokeWidth={strong ? 2.6 : 2} strokeLinecap="round">
          <line x1={cx - s * 0.7} y1={cy} x2={cx + s * 0.7} y2={cy} />
          <line x1={cx} y1={cy - s * 0.7} x2={cx} y2={cy + s * 0.7} />
        </g>
      );
    case "ring":
      return (
        <circle
          cx={cx}
          cy={cy}
          r={s * 0.72}
          fill="none"
          stroke={fill}
          strokeWidth={strong ? 2.4 : 1.8}
        />
      );
    case "wave":
      return (
        <path
          d={`M ${cx - s} ${cy + 1} Q ${cx - s * 0.5} ${cy - s * 0.65}, ${cx} ${cy + 1} T ${cx + s} ${cy + 1}`}
          fill="none"
          stroke={fill}
          strokeWidth={strong ? 2.4 : 1.8}
          strokeLinecap="round"
        />
      );
    case "square":
      return (
        <rect
          x={cx - s * 0.68}
          y={cy - s * 0.68}
          width={s * 1.36}
          height={s * 1.36}
          rx={1.5}
          fill={fill}
          stroke={stroke}
          strokeWidth={sw}
        />
      );
    case "star":
      return (
        <polygon
          points={`${cx},${cy - s} ${cx + s * 0.28},${cy - s * 0.28} ${cx + s},${cy} ${cx + s * 0.28},${cy + s * 0.28} ${cx},${cy + s} ${cx - s * 0.28},${cy + s * 0.28} ${cx - s},${cy} ${cx - s * 0.28},${cy - s * 0.28}`}
          fill={fill}
          stroke={stroke}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
      );
    case "bar":
      return (
        <rect
          x={cx - s * 0.95}
          y={cy - s * 0.34}
          width={s * 1.9}
          height={s * 0.68}
          rx={s * 0.34}
          fill={fill}
          stroke={stroke}
          strokeWidth={sw}
        />
      );
    case "chevron":
      return (
        <path
          d={`M ${cx - s * 0.8} ${cy + s * 0.3} L ${cx} ${cy - s * 0.55} L ${cx + s * 0.8} ${cy + s * 0.3}`}
          fill="none"
          stroke={fill}
          strokeWidth={strong ? 2.5 : 1.9}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
  }
}

function CapStopper({
  style,
  lipY,
  outline,
}: {
  style: CapStyleId;
  lipY: number;
  outline: string;
}) {
  const y = lipY - 11;
  switch (style) {
    case "gold":
      return (
        <g className="anim-cork">
          <path
            d={`M35 ${y + 12} L38 ${y + 2} L44 ${y + 7} L50 ${y - 2} L56 ${y + 7} L62 ${y + 2} L65 ${y + 12} Z`}
            fill="#ffd23f"
            stroke={outline}
            strokeWidth={2.6}
            strokeLinejoin="round"
          />
          <rect x={36} y={y + 11} width={28} height={6} rx={3} fill="#f5ad16" stroke={outline} strokeWidth={2.4} />
          <circle cx={50} cy={y + 5} r={2.2} fill="#fff8d6" />
        </g>
      );
    case "coral":
      return (
        <g className="anim-cork">
          <path
            d={`M50 ${y - 2} L54 ${y + 6} L63 ${y + 7} L56 ${y + 12} L58 ${y + 20} L50 ${y + 15} L42 ${y + 20} L44 ${y + 12} L37 ${y + 7} L46 ${y + 6} Z`}
            fill="#ff6b5e"
            stroke={outline}
            strokeWidth={2.4}
            strokeLinejoin="round"
          />
          <circle cx={50} cy={y + 9} r={2.4} fill="#ffd23f" />
        </g>
      );
    case "crystal":
      return (
        <g className="anim-cork">
          <polygon
            points={`50,${y - 4} 64,${y + 6} 58,${y + 18} 42,${y + 18} 36,${y + 6}`}
            fill="#7ee0f0"
            stroke={outline}
            strokeWidth={2.6}
            strokeLinejoin="round"
          />
          <polygon points={`50,${y - 2} 57,${y + 6} 50,${y + 14} 43,${y + 6}`} fill="#ffffff" opacity={0.55} />
        </g>
      );
    default:
      return (
        <g className="anim-cork">
          <path
            d={`M37 ${y + 3} L63 ${y + 3} L60 ${y + 18} L40 ${y + 18} Z`}
            fill="#d49557"
            stroke={outline}
            strokeWidth={2.6}
            strokeLinejoin="round"
          />
          <line x1={42} y1={y + 7} x2={56} y2={y + 7} stroke="#8c5422" strokeWidth={1.6} strokeLinecap="round" opacity={0.6} />
          <line x1={44} y1={y + 12} x2={54} y2={y + 12} stroke="#8c5422" strokeWidth={1.6} strokeLinecap="round" opacity={0.45} />
        </g>
      );
  }
}

export interface BottleProps {
  data: BottleData;
  /** smooth fractional fill level (0..capacity) during pour animation */
  visualFill?: number;
  visualUnits?: number;
  selected: boolean;
  /** soft pulsing ring — shown on legal pour targets while a bottle is lifted */
  hint?: boolean;
  /** highlighted during drag-to-pour hover */
  dragTarget?: boolean;
  /** powered hint: source glows sky with a bouncing arrow */
  hintSource?: boolean;
  /** powered hint: destination glows mint */
  hintTarget?: boolean;
  tiltDir?: -1 | 0 | 1;
  pourShift?: { dx: number; dy: number; dir: -1 | 1 } | null;
  bubbling?: boolean;
  celebrate?: boolean;
  /** completed full single-color bottle */
  completed?: boolean;
  /** increments when a bottle just became completed */
  completeSignal?: number;
  /** increments per liquid unit landed — plays a gulp recoil */
  gulpSignal?: number;
  /** increments when a sink swallows liquid */
  sinkSwirlSignal?: number;
  flashSignal?: number;
  shakeSignal?: number;
  interactive?: boolean;
  sloshing?: boolean;
  darkTheme?: boolean;
  colorBlind?: boolean;
  reducedMotion?: boolean;
  bottleShape?: BottleShapeId;
  liquidStyle?: LiquidStyleId;
  capStyle?: CapStyleId;
  keyLabel?: string;
  index?: number;
  onTap?: (i: number, e: ReactPointerEvent<HTMLDivElement>) => void;
  onDragStart?: (i: number, e: ReactPointerEvent<HTMLDivElement>) => void;
}

export default function Bottle({
  data,
  visualFill,
  visualUnits,
  selected,
  hint = false,
  dragTarget = false,
  hintSource = false,
  hintTarget = false,
  tiltDir = 0,
  pourShift = null,
  bubbling = false,
  celebrate = false,
  completed = false,
  completeSignal = 0,
  gulpSignal = 0,
  sinkSwirlSignal = 0,
  flashSignal = 0,
  shakeSignal = 0,
  interactive = true,
  sloshing = false,
  darkTheme = false,
  colorBlind = false,
  reducedMotion = false,
  bottleShape = "classic",
  liquidStyle = "glossy",
  capStyle = "wooden",
  keyLabel,
  index = 0,
  onTap,
  onDragStart,
}: BottleProps) {
  const [hover, setHover] = useState(false);

  const isShort = !data.sink && data.capacity === 3;
  const geom = getGeometry(bottleShape, isShort);

  const exactFill = visualFill ?? visualUnits ?? data.units.length;
  const fullCount = Math.min(data.units.length, Math.ceil(exactFill - 0.001));
  const shown = data.units.slice(0, Math.max(0, fullCount));
  const bandH = (BODY_BOTTOM - geom.bodyTop) / data.capacity;
  const gid = `clip-${data.id}`;
  const topColorIdx = shown.length > 0 ? shown[shown.length - 1] : null;
  const topColor = topColorIdx !== null ? LIQUIDS[topColorIdx] : null;

  let svgStyle: CSSProperties = {};
  if (pourShift) {
    svgStyle = {
      transform: `translate(${pourShift.dx}px, ${pourShift.dy}px) rotate(${pourShift.dir * 52}deg)`,
      transformOrigin: "50% 8%",
      transition: "transform 0.28s cubic-bezier(0.34, 1.25, 0.5, 1)",
    };
  } else if (tiltDir !== 0) {
    svgStyle = { transform: `rotate(${tiltDir * 30}deg)` };
  }

  // Dark abyssal themes get a crisp luminous glass rim so silhouettes never vanish
  const outline = darkTheme ? "#121928" : "#241030";
  const rimStroke = data.sink
    ? darkTheme
      ? "rgba(155,190,220,0.62)"
      : "rgba(122,140,163,0.52)"
    : completed
      ? "rgba(255,226,110,0.9)"
      : darkTheme
        ? "rgba(195,235,255,0.62)"
        : "rgba(255,216,240,0.58)";

  // Gravity-leveled counter-tilt inside the pouring bottle
  const liquidLevelTransform = pourShift
    ? `rotate(${-pourShift.dir * 18} 50 ${BODY_BOTTOM - Math.max(1, exactFill) * bandH * 0.5})`
    : undefined;

  return (
    <div
      key={`root-${shakeSignal}`}
      data-bottle-index={index}
      className={cn(
        "relative -m-2 select-none rounded-[1.8rem] outline-none focus-visible:ring-2 focus-visible:ring-sun/75",
        interactive && "cursor-pointer",
        shakeSignal > 0 && !reducedMotion && "anim-shake",
      )}
      style={{
        zIndex: pourShift ? 30 : selected ? 20 : dragTarget ? 18 : hint ? 15 : undefined,
        padding: 8,
        touchAction: "none",
      }}
      onPointerDown={
        interactive
          ? (e) => {
              if (document.activeElement instanceof HTMLElement) {
                document.activeElement.blur();
              }
              if (onDragStart) onDragStart(index, e);
              else if (onTap) onTap(index, e);
            }
          : undefined
      }
      onKeyDown={
        interactive && onTap
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onTap(index, e as unknown as ReactPointerEvent<HTMLDivElement>);
              }
            }
          : undefined
      }
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={
        interactive
          ? `Bottle ${index + 1}, ${
              data.units.length === 0
                ? "empty"
                : completed
                  ? "sorted"
                  : `${data.units.length} of ${data.capacity}`
            }${data.sink ? " (sink)" : isShort ? " (3-unit short)" : ""}`
          : undefined
      }
    >
      {/* legal-target hint ring OR drag-hover target ring */}
      {(hint || dragTarget) && !selected && (
        <div
          className={cn("pointer-events-none absolute inset-[2%] rounded-[1.8rem]", !reducedMotion && "anim-ring")}
          style={{
            border: dragTarget ? "3px solid rgba(79,227,163,0.98)" : "2.5px solid rgba(255,210,63,0.8)",
            boxShadow: dragTarget
              ? "0 0 22px rgba(79,227,163,0.55)"
              : "0 0 16px rgba(255,210,63,0.38)",
          }}
        />
      )}

      {/* powered hint — source */}
      {hintSource && (
        <>
          <div
            className="anim-ring pointer-events-none absolute inset-[1%] rounded-[1.8rem]"
            style={{ border: "3px solid rgba(255,210,63,0.95)", boxShadow: "0 0 20px rgba(255,210,63,0.55)" }}
          />
          <div className="anim-hint pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2">
            <svg width="24" height="15" viewBox="0 0 24 15" fill="none">
              <path d="M2.5 2 L12 12 L21.5 2" stroke="#ffd23f" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </>
      )}

      {/* powered hint — destination */}
      {hintTarget && (
        <div
          className="anim-ring pointer-events-none absolute inset-[1%] rounded-[1.8rem]"
          style={{ border: "3px solid rgba(164,230,61,0.95)", boxShadow: "0 0 20px rgba(164,230,61,0.55)", animationDelay: "0.3s" }}
        />
      )}

      {/* subtle selection ground pulse (no heavy blur halo for mobile 60fps) */}
      {selected && (
        <div
          className={cn("pointer-events-none absolute -bottom-3 left-1/2 h-4 w-[74%] -translate-x-1/2 rounded-[50%]", !reducedMotion && "anim-ring")}
          style={{
            border: `2.5px solid ${topColor?.color ?? "#ffb454"}`,
            boxShadow: `0 0 12px ${topColor?.color ?? "#ffb454"}`,
          }}
        />
      )}

      <div
        key={completeSignal > 0 ? `done-${completeSignal}` : "idle"}
        className={cn(
          "bottle-wrap",
          selected && !reducedMotion && "anim-bob",
          selected && reducedMotion && "-translate-y-4",
          celebrate && !reducedMotion && "anim-celebrate",
          completeSignal > 0 && !celebrate && !reducedMotion && "anim-lock-pop",
          !selected && !pourShift && hover && "-translate-y-2",
        )}
        style={{
          filter:
            selected && topColor
              ? `drop-shadow(0 0 14px ${topColor.color})`
              : completed && topColor
                ? `drop-shadow(0 0 10px ${topColor.color}88)`
                : undefined,
          animationDelay: celebrate ? `${(index * 80) % 640}ms` : undefined,
        }}
      >
        <div key={`svg-${gulpSignal}`} className={cn("bottle-svg", gulpSignal > 0 && !reducedMotion && "anim-gulp")} style={svgStyle}>
          <svg viewBox="0 0 100 240" className="block h-auto w-full overflow-visible">
            <defs>
              <clipPath id={gid}>
                <path d={geom.inner} />
              </clipPath>
              <linearGradient id={`glass-${data.id}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor={darkTheme ? "rgba(190,230,255,0.28)" : "rgba(255,216,240,0.3)"} />
                <stop offset="0.3" stopColor={darkTheme ? "rgba(180,220,255,0.08)" : "rgba(255,216,240,0.08)"} />
                <stop offset="0.72" stopColor="rgba(255,255,255,0.04)" />
                <stop offset="1" stopColor={darkTheme ? "rgba(190,230,255,0.22)" : "rgba(255,216,240,0.22)"} />
              </linearGradient>
              <linearGradient id={`dark-${data.id}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#26303d" />
                <stop offset="1" stopColor="#0a0e14" />
              </linearGradient>
              <linearGradient id={`shimmer-${data.id}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="rgba(255,255,255,0)" />
                <stop offset="0.5" stopColor="rgba(255,255,255,0.28)" />
                <stop offset="1" stopColor="rgba(255,255,255,0)" />
              </linearGradient>
            </defs>

            {/* liquid */}
            <g clipPath={`url(#${gid})`}>
              <g transform={liquidLevelTransform}>
                <g className={sloshing && !reducedMotion && !completed ? "anim-slosh" : undefined}>
                  {shown.map((u, i) => {
                    const liq = LIQUIDS[u];
                    const isTop = i === shown.length - 1;
                    // Smooth fractional height on the top band during drain/fill!
                    const unitFraction = isTop ? Math.max(0.06, Math.min(1, exactFill - i)) : 1;
                    const h = bandH * unitFraction;
                    const y = BODY_BOTTOM - bandH * i - h;
                    const prevDifferent = i > 0 && shown[i - 1] !== u;

                    const fillMain =
                      liquidStyle === "pastel"
                        ? liq.pastel
                        : liquidStyle === "neon"
                          ? liq.neon
                          : liq.color;
                    const fillDeep =
                      liquidStyle === "pastel" ? liq.pastelDeep : liq.deep;

                    return (
                      <g key={`${i}-${u}`}>
                        <rect
                          x={8}
                          y={y}
                          width={84}
                          height={h + 1.6}
                          fill={fillMain}
                        />
                        <rect x={8} y={y} width={84} height={Math.min(4, h)} fill={fillDeep} opacity={0.72} />
                        <rect
                          x={8}
                          y={y + Math.max(0, h - 5)}
                          width={84}
                          height={Math.min(5, h)}
                          fill={liq.light}
                          opacity={liquidStyle === "neon" ? 0.36 : 0.22}
                        />
                        {/* crisp divider between adjacent distinct colors */}
                        {prevDifferent && (
                          <line
                            x1={14}
                            x2={86}
                            y1={BODY_BOTTOM - bandH * i}
                            y2={BODY_BOTTOM - bandH * i}
                            stroke="rgba(18,6,28,0.42)"
                            strokeWidth={1.6}
                          />
                        )}
                        {/* Elixir metallic glitter flecks */}
                        {liquidStyle === "elixir" && h > 12 && (
                          <g fill="#ffffff" opacity={0.75}>
                            <circle cx={34 + ((i * 11) % 10)} cy={y + h * 0.36} r={1.4} />
                            <circle cx={63 - ((i * 7) % 10)} cy={y + h * 0.68} r={1.1} />
                            <polygon
                              points={`${50 + ((i * 9) % 14) - 7},${y + h * 0.22} ${50 + ((i * 9) % 14) - 5},${y + h * 0.32} ${50 + ((i * 9) % 14) - 7},${y + h * 0.42} ${50 + ((i * 9) % 14) - 9},${y + h * 0.32}`}
                              fill="#fff7cc"
                              opacity={0.85}
                            />
                          </g>
                        )}
                        {/* Color-blind & low-brightness geometric symbol */}
                        {h >= 15 && !data.sink && (
                          <LiquidSymbolMark
                            symbol={liq.symbol}
                            cx={50}
                            cy={y + h * 0.54}
                            size={Math.min(bandH * 0.22, 7.2)}
                            strong={colorBlind}
                          />
                        )}
                        {/* Live surface meniscus */}
                        {isTop && (
                          <>
                            <ellipse cx={50} cy={y + 2.5} rx={27} ry={3.4} fill={liq.light} opacity={liquidStyle === "neon" ? 0.85 : 0.68} />
                            <ellipse cx={43} cy={y + 2} rx={9} ry={1.4} fill="#ffffff" opacity={0.42} />
                          </>
                        )}
                      </g>
                    );
                  })}

                  {/* rising bubbles while filling */}
                  {bubbling && !reducedMotion &&
                    [0, 1, 2].map((k) => (
                      <circle
                        key={k}
                        cx={38 + k * 12}
                        cy={BODY_BOTTOM - 10 - k * 8}
                        r={2.4 - k * 0.5}
                        fill="rgba(255,255,255,0.78)"
                        style={{
                          animation: `bubble-rise ${0.85 + k * 0.22}s ease-in ${k * 0.16}s infinite`,
                        }}
                      />
                    ))}

                  {/* glossy glass sheen */}
                  <rect x={30} y={geom.bodyTop - 6} width={6.5} height={BODY_BOTTOM - geom.bodyTop + 6} rx={3.25} fill="rgba(255,255,255,0.3)" />
                  <rect x={41} y={geom.bodyTop + 4} width={2.8} height={Math.max(10, BODY_BOTTOM - geom.bodyTop - 16)} rx={1.4} fill="rgba(255,255,255,0.14)" />
                  <rect x={66} y={geom.bodyTop + 8} width={3.2} height={Math.max(10, BODY_BOTTOM - geom.bodyTop - 24)} rx={1.6} fill="rgba(255,255,255,0.12)" />
                </g>
              </g>

              {/* base shading */}
              <ellipse cx={50} cy={BODY_BOTTOM - 1} rx={27} ry={5} fill="rgba(10,4,16,0.22)" />

              {/* slow specular sweep across the liquid */}
              {!reducedMotion && (
                <rect
                  x={-20}
                  y={geom.bodyTop - 10}
                  width={22}
                  height={BODY_BOTTOM - geom.bodyTop + 20}
                  fill={`url(#shimmer-${data.id})`}
                  className="anim-shimmer"
                  style={{ animationDelay: `${(data.id * 0.55) % 4.2}s` }}
                />
              )}
            </g>

            {/* segment ticks */}
            {Array.from({ length: data.capacity - 1 }, (_, k) => {
              const y = BODY_BOTTOM - bandH * (k + 1);
              return (
                <line
                  key={k}
                  x1={63}
                  x2={73}
                  y1={y}
                  y2={y}
                  stroke={data.sink ? "rgba(233,242,247,0.14)" : "rgba(233,242,247,0.28)"}
                  strokeWidth={1.5}
                  strokeLinecap="round"
                />
              );
            })}

            {/* glass body with chunky outline */}
            <path
              d={geom.outer}
              fill={data.sink ? `url(#dark-${data.id})` : `url(#glass-${data.id})`}
              stroke={outline}
              strokeWidth={5}
              strokeLinejoin="round"
            />
            <path
              d={geom.outer}
              fill="none"
              stroke={rimStroke}
              strokeWidth={darkTheme || completed ? 2.2 : 1.8}
              strokeLinejoin="round"
            />

            {data.sink ? (
              <g>
                {/* hazard stripes */}
                <g clipPath={`url(#${gid})`}>
                  <rect x={10} y={92} width={80} height={7} fill="#f5b62e" opacity={0.85} transform="skewX(-18)" />
                  <rect x={10} y={103} width={80} height={7} fill="#f5b62e" opacity={0.85} transform="skewX(-18)" />
                </g>
                {/* drain grate */}
                {[128, 143, 158].map((y) => (
                  <rect key={y} x={35} y={y} width={30} height={5.5} rx={2.75} fill="#04070b" stroke="#3a4350" strokeWidth={1.2} />
                ))}
                {/* vortex swirl when swallowing liquid */}
                {sinkSwirlSignal > 0 && !reducedMotion && (
                  <g key={`swirl-${sinkSwirlSignal}`} className="anim-sink-swirl">
                    <path
                      d="M50 124 A 16 16 0 1 1 36 146 M50 130 A 10 10 0 1 1 42 145"
                      fill="none"
                      stroke="#7ee0f0"
                      strokeWidth={3}
                      strokeLinecap="round"
                    />
                  </g>
                )}
                {/* live sink fill counter */}
                <rect x={31} y={171} width={38} height={17} rx={6} fill="#0c121a" stroke="#4f5f70" strokeWidth={1.4} />
                <text
                  x={50}
                  y={183}
                  textAnchor="middle"
                  fill={data.units.length >= data.capacity ? "#ff6b5e" : "#cfe4f5"}
                  fontSize={10.5}
                  fontWeight={800}
                  fontFamily="var(--font-display)"
                >
                  {data.units.length}/{data.capacity}
                </text>
                {/* lock */}
                <g stroke="#8a96a6" strokeWidth={2} fill="none" strokeLinecap="round">
                  <rect x={43} y={197} width={14} height={10.5} rx={2.5} fill="#1a222c" />
                  <path d="M46 197 v-3.4 a4 4 0 0 1 8 0 v3.4" />
                </g>
                <rect x={geom.lipX} y={geom.lipY} width={geom.lipW} height={9} rx={4.5} fill="#33414f" stroke={outline} strokeWidth={3.4} />
              </g>
            ) : (
              <g>
                {/* Bottle lip */}
                <rect
                  x={geom.lipX}
                  y={geom.lipY}
                  width={geom.lipW}
                  height={9}
                  rx={4.5}
                  fill={darkTheme ? "rgba(195,235,255,0.28)" : "rgba(255,216,240,0.26)"}
                  stroke={outline}
                  strokeWidth={3.4}
                />
                {/* Cork / Cap micro-celebration when bottle is completely sorted! */}
                {completed && <CapStopper style={capStyle} lipY={geom.lipY} outline={outline} />}
                {/* shoulder glint */}
                <circle cx={44} cy={geom.bodyTop - 14} r={2.2} fill="rgba(255,255,255,0.55)" />
                <circle cx={47.5} cy={geom.bodyTop - 19} r={1.1} fill="rgba(255,255,255,0.72)" />
              </g>
            )}
          </svg>

          {/* pour-hint chevron */}
          {selected && (
            <div className={cn("pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2", !reducedMotion && "anim-hint")}>
              <svg width="24" height="15" viewBox="0 0 24 15" fill="none">
                <path d="M2.5 2 L12 12 L21.5 2" stroke="#ffb454" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          )}

          {/* invalid flash ring */}
          {flashSignal > 0 && (
            <div
              key={`f-${flashSignal}`}
              className="anim-flash pointer-events-none absolute inset-[-7%] rounded-[2rem]"
              style={{ boxShadow: "0 0 0 3.5px #ff4d5e, 0 0 24px rgba(255,77,94,0.6)" }}
            />
          )}
        </div>
      </div>

      {/* optional desktop keyboard hint */}
      {keyLabel && (
        <span className="pointer-events-none absolute -bottom-4 left-1/2 -translate-x-1/2 font-display text-[9px] font-bold text-foam/45">
          {keyLabel}
        </span>
      )}

      {/* ground shadow */}
      <div
        className="pointer-events-none absolute -bottom-2 left-1/2 h-3 w-[86%] -translate-x-1/2 rounded-[100%]"
        style={{
          background: "radial-gradient(50% 50% at 50% 50%, rgba(2,8,13,0.55) 0%, transparent 70%)",
          transform: selected || pourShift ? "translateX(-50%) scale(0.78)" : undefined,
          opacity: selected || pourShift ? 0.65 : 1,
          transition: "transform 0.2s ease, opacity 0.2s ease",
        }}
      />
    </div>
  );
}

export const MemoBottle = memo(Bottle);
