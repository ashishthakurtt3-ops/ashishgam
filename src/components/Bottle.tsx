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
  /** powered hint: source gets golden spotlight, badge 1, and tapping hand */
  hintSource?: boolean;
  /** powered hint: destination gets emerald spotlight, badge 2, and downward chevrons */
  hintTarget?: boolean;
  /** true when hintSource is already selected and target bottle is ready to receive pour */
  hintReadyToPour?: boolean;
  /** true on inactive non-hint bottles while a Spotlight Hint is active */
  hintDimmed?: boolean;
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
}

export default function Bottle({
  data,
  visualFill,
  visualUnits,
  selected,
  hintSource = false,
  hintTarget = false,
  hintReadyToPour = false,
  hintDimmed = false,
  tiltDir = 0,
  pourShift = null,
  bubbling = false,
  celebrate = false,
  completed = false,
  completeSignal = 0,
  gulpSignal = 0,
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
}: BottleProps) {
  const [hover, setHover] = useState(false);

  const isShort = data.capacity === 3;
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
  const rimStroke = completed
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
      data-selected={selected ? "true" : "false"}
      className={cn(
        "relative -m-2 select-none rounded-[1.8rem] outline-none focus-visible:ring-2 focus-visible:ring-sun/75",
        interactive && "cursor-pointer",
        shakeSignal > 0 && !reducedMotion && "anim-shake",
      )}
      style={{
        zIndex: pourShift ? 40 : hintSource || hintTarget ? 35 : selected ? 20 : hintDimmed ? 5 : undefined,
        opacity: hintDimmed ? 0.4 : 1,
        filter: hintDimmed ? "saturate(0.72) brightness(0.86)" : undefined,
        transition: "opacity 0.22s ease, filter 0.22s ease",
        padding: 8,
        touchAction: "none",
      }}
      onPointerDown={
        interactive && onTap
          ? (e) => {
              if (e.pointerType === "mouse" && e.button !== 0) return;
              if (document.activeElement instanceof HTMLElement) {
                document.activeElement.blur();
              }
              onTap(index, e);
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
            }${isShort ? " (3-unit short)" : ""}`
          : undefined
      }
    >
      {/* ---------- SOURCE BOTTLE "1": Golden Spotlight Aura + Shelf Ring + Badge "1" + Cartoon Tap Hand ---------- */}
      {hintSource && (
        <>
          {/* Radiant golden feathered starburst halo behind Bottle 1 */}
          <svg
            aria-hidden="true"
            viewBox="0 0 200 280"
            className={cn(
              "pointer-events-none absolute -inset-x-[48%] -inset-y-[18%] z-0 h-[136%] w-[196%] overflow-visible",
              !reducedMotion && "anim-hint-aura",
            )}
          >
            <defs>
              <radialGradient id={`gold-spot-${data.id}`} cx="50%" cy="52%" r="50%">
                <stop offset="0%" stopColor="#fff8c4" stopOpacity="0.9" />
                <stop offset="34%" stopColor="#ffd447" stopOpacity="0.52" />
                <stop offset="68%" stopColor="#ffae1f" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#ffae1f" stopOpacity="0" />
              </radialGradient>
              <radialGradient id={`gold-ray-${data.id}`} cx="100" cy="146" r="96" gradientUnits="userSpaceOnUse">
                <stop offset="14%" stopColor="#fff7bf" stopOpacity="0.52" />
                <stop offset="56%" stopColor="#ffd84d" stopOpacity="0.22" />
                <stop offset="96%" stopColor="#ffb824" stopOpacity="0" />
              </radialGradient>
            </defs>
            <ellipse cx="100" cy="146" rx="92" ry="122" fill={`url(#gold-spot-${data.id})`} />
            {/* Soft feather-faded golden sunbeams */}
            <g fill={`url(#gold-ray-${data.id})`}>
              <polygon points="100,146 6,96 18,74" />
              <polygon points="100,146 2,148 5,124" />
              <polygon points="100,146 12,196 26,214" />
              <polygon points="100,146 46,42 68,30" />
              <polygon points="100,146 154,42 132,30" />
              <polygon points="100,146 194,96 182,74" />
              <polygon points="100,146 198,148 195,124" />
              <polygon points="100,146 188,196 174,214" />
            </g>
            {/* Subtle warm golden sparkles */}
            <g fill="#fffbe0" opacity="0.88">
              <path d="M28 118 L30 123 L35 125 L30 127 L28 132 L26 127 L21 125 L26 123 Z" />
              <path d="M172 104 L173.8 108.2 L178 110 L173.8 111.8 L172 116 L170.2 111.8 L166 110 L170.2 108.2 Z" />
              <circle cx="38" cy="176" r="2.2" />
              <circle cx="164" cy="166" r="2" />
            </g>
          </svg>

          {/* Golden glowing concentric ellipse ring on the shelf directly beneath Bottle 1 */}
          <svg
            aria-hidden="true"
            viewBox="0 0 120 30"
            className={cn(
              "pointer-events-none absolute inset-x-[-8%] -bottom-2.5 z-10 mx-auto h-[18px] w-[116%] overflow-visible",
              !reducedMotion && "anim-hint-halo",
            )}
          >
            <defs>
              <radialGradient id={`gold-ring-glow-${data.id}`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ffe47a" stopOpacity="0.46" />
                <stop offset="70%" stopColor="#ffc82c" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#ffc82c" stopOpacity="0" />
              </radialGradient>
            </defs>
            <ellipse cx="60" cy="15" rx="55" ry="11.5" fill={`url(#gold-ring-glow-${data.id})`} />
            <ellipse
              cx="60"
              cy="15"
              rx="49"
              ry="9"
              fill="none"
              stroke="#ffd84d"
              strokeWidth="2.3"
              opacity="0.96"
            />
            <ellipse
              cx="60"
              cy="15"
              rx="35"
              ry="5.8"
              fill="none"
              stroke="#fff4a8"
              strokeWidth="1.5"
              opacity="0.82"
            />
          </svg>

          {/* Glowing golden circular badge "1" anchored near lower base */}
          <div
            data-hint-badge="source"
            className="pointer-events-none absolute bottom-2.5 left-1/2 z-30 -translate-x-1/2"
          >
            <span
              className="font-display inline-flex h-[28px] w-[28px] items-center justify-center rounded-full text-[14.5px] leading-none font-black"
              style={{
                background: selected
                  ? "linear-gradient(180deg, #c2ffe4 0%, #3ee296 55%, #12a666 100%)"
                  : "linear-gradient(180deg, #fff9c4 0%, #ffd23f 54%, #e5930b 100%)",
                color: selected ? "#05331d" : "#3a1b04",
                border: "2.3px solid #fffdf0",
                boxShadow: selected
                  ? "0 0 15px rgba(72,240,164,0.96), 0 2px 6px rgba(10,36,24,0.52)"
                  : "0 0 16px rgba(255,214,68,0.98), 0 2px 6px rgba(42,16,8,0.5)",
              }}
            >
              {selected ? "✓" : "1"}
            </span>
          </div>

          {/* Cute white cartoon tapping hand pointing at lower-right rim of badge "1" (hides once bottle is picked up) */}
          {!selected && (
            <div
              data-hint-hand="true"
              className={cn(
                "pointer-events-none absolute -bottom-3.5 left-[55%] z-[38]",
                !reducedMotion && "anim-hint-tap-hand",
              )}
            >
              <svg
                width="44"
                height="46"
                viewBox="0 0 56 58"
                fill="none"
                aria-hidden="true"
                style={{ filter: "drop-shadow(0 3px 6px rgba(15,23,42,0.48))" }}
              >
                {/* Cute curved tap-motion arcs above pointing fingertip */}
                <path
                  d="M14 5 C19 4, 24 7, 26 12"
                  stroke="#ffffff"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  opacity="0.92"
                />
                <path
                  d="M19 2 C25 2, 30 6, 31 11"
                  stroke="#fff5b8"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  opacity="0.72"
                />
                {/* Crisp white cartoon glove/hand with index finger pointing up-left */}
                <path
                  d="M13 13 C11.2 14.8, 11.4 17.6, 13.4 19.6 L21.5 27.4 L17.4 27.6 C14.6 27.8, 13.2 30.8, 15 33.2 L23.2 44.2 C26.6 48.8, 33.4 50.6, 39 48.2 C44.6 45.8, 47.4 39.2, 44.8 33.4 L40.2 23.4 C39 20.8, 36.2 20, 34 21.2 L33.2 21.7 C32.6 19.2, 29.8 18.2, 27.6 19.4 L26.9 19.8 L19.2 12.6 C17.3 10.8, 14.6 11.4, 13 13 Z"
                  fill="#ffffff"
                  stroke="#2a1742"
                  strokeWidth="3.2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                {/* Subtle soft shading + finger crease lines */}
                <path
                  d="M27.2 20.6 L32 28.4 M33.4 22.4 L37.6 30"
                  stroke="#c8c2de"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                />
                <path
                  d="M25.5 44.5 C29.5 47.2, 35.8 47.4, 40.4 44.4"
                  stroke="#dcd8ed"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          )}
        </>
      )}

      {/* ---------- DESTINATION BOTTLE "2": Emerald Spotlight Aura + Bouncing Double Chevrons + Badge "2" + Shelf Ring ---------- */}
      {hintTarget && (
        <>
          {/* Vibrant emerald-green feathered starburst halo & twinkling sparkles behind Bottle 2 */}
          <svg
            aria-hidden="true"
            viewBox="0 0 200 280"
            className={cn(
              "pointer-events-none absolute -inset-x-[48%] -inset-y-[18%] z-0 h-[136%] w-[196%] overflow-visible",
              !reducedMotion && "anim-hint-aura",
            )}
          >
            <defs>
              <radialGradient id={`emerald-spot-${data.id}`} cx="50%" cy="54%" r="50%">
                <stop offset="0%" stopColor="#b0ffdc" stopOpacity={hintReadyToPour ? "0.94" : "0.84"} />
                <stop offset="36%" stopColor="#32e390" stopOpacity={hintReadyToPour ? "0.54" : "0.44"} />
                <stop offset="70%" stopColor="#14b86e" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#14b86e" stopOpacity="0" />
              </radialGradient>
              <radialGradient id={`emerald-ray-${data.id}`} cx="100" cy="150" r="96" gradientUnits="userSpaceOnUse">
                <stop offset="14%" stopColor="#b8ffe0" stopOpacity="0.48" />
                <stop offset="56%" stopColor="#34e895" stopOpacity="0.2" />
                <stop offset="96%" stopColor="#14b86e" stopOpacity="0" />
              </radialGradient>
            </defs>
            <ellipse cx="100" cy="150" rx="92" ry="122" fill={`url(#emerald-spot-${data.id})`} />
            {/* Soft feather-faded emerald light rays */}
            <g fill={`url(#emerald-ray-${data.id})`}>
              <polygon points="100,150 6,100 18,78" />
              <polygon points="100,150 2,152 5,128" />
              <polygon points="100,150 12,200 26,218" />
              <polygon points="100,150 46,46 68,34" />
              <polygon points="100,150 154,46 132,34" />
              <polygon points="100,150 194,100 182,78" />
              <polygon points="100,150 198,152 195,128" />
              <polygon points="100,150 188,200 174,218" />
            </g>
            {/* Twinkling emerald 4-point sparkles */}
            <g fill="#dcffef" opacity="0.92">
              <path d="M26 154 L28.2 159.8 L34 162 L28.2 164.2 L26 170 L23.8 164.2 L18 162 L23.8 159.8 Z" />
              <path d="M174 132 L176.4 138.6 L183 141 L176.4 143.4 L174 150 L171.6 143.4 L165 141 L171.6 138.6 Z" />
              <circle cx="38" cy="112" r="2.2" />
              <circle cx="164" cy="182" r="2.4" />
              <circle cx="168" cy="100" r="1.8" />
            </g>
          </svg>

          {/* Glowing, bouncing stacked double downward emerald chevrons snugly above the open bottle neck */}
          <div
            data-hint-chevron="true"
            className={cn(
              "pointer-events-none absolute -top-7 left-1/2 z-30 -translate-x-1/2",
              !reducedMotion && "anim-hint-chevron",
            )}
          >
            <svg
              width="30"
              height="28"
              viewBox="0 0 32 30"
              fill="none"
              aria-hidden="true"
              style={{
                filter: hintReadyToPour
                  ? "drop-shadow(0 0 8px rgba(100,255,186,0.98)) drop-shadow(0 2px 4px rgba(6,40,24,0.55))"
                  : "drop-shadow(0 0 6px rgba(72,240,164,0.92)) drop-shadow(0 2px 4px rgba(6,40,24,0.45))",
              }}
            >
              {/* Upper chevron */}
              <path
                d="M7 5 L16 13.5 L25 5"
                stroke="#8effcb"
                strokeWidth="4.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.78"
              />
              {/* Lower brighter glowing chevron */}
              <path
                d="M6.5 15 L16 24.5 L25.5 15"
                stroke="#36ea96"
                strokeWidth="4.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M7.5 15.2 L16 23.4 L24.5 15.2"
                stroke="#e0fff0"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.92"
              />
            </svg>
          </div>

          {/* Emerald-green glowing concentric ellipse ring on the shelf directly beneath Bottle 2 */}
          <svg
            aria-hidden="true"
            viewBox="0 0 120 30"
            className={cn(
              "pointer-events-none absolute inset-x-[-8%] -bottom-2.5 z-10 mx-auto h-[18px] w-[116%] overflow-visible",
              !reducedMotion && "anim-hint-halo",
            )}
            style={{ animationDelay: "0.25s" }}
          >
            <defs>
              <radialGradient id={`emerald-ring-glow-${data.id}`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#68ffb8" stopOpacity="0.48" />
                <stop offset="70%" stopColor="#26d986" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#26d986" stopOpacity="0" />
              </radialGradient>
            </defs>
            <ellipse cx="60" cy="15" rx="55" ry="11.5" fill={`url(#emerald-ring-glow-${data.id})`} />
            <ellipse
              cx="60"
              cy="15"
              rx="49"
              ry="9"
              fill="none"
              stroke="#46f09e"
              strokeWidth="2.3"
              opacity="0.96"
            />
            <ellipse
              cx="60"
              cy="15"
              rx="35"
              ry="5.8"
              fill="none"
              stroke="#c2ffe3"
              strokeWidth="1.5"
              opacity="0.82"
            />
          </svg>

          {/* Glowing emerald-green circular badge "2" anchored near lower base */}
          <div
            data-hint-badge="target"
            className="pointer-events-none absolute bottom-2.5 left-1/2 z-30 -translate-x-1/2"
          >
            <span
              className="font-display inline-flex h-[28px] w-[28px] items-center justify-center rounded-full text-[14.5px] leading-none font-black"
              style={{
                background: hintReadyToPour
                  ? "linear-gradient(180deg, #ccffe8 0%, #42eb9c 52%, #11a866 100%)"
                  : "linear-gradient(180deg, #b8ffe0 0%, #3be095 54%, #139e62 100%)",
                color: "#04331d",
                border: "2.3px solid #ecfff7",
                boxShadow: hintReadyToPour
                  ? "0 0 18px rgba(72,255,174,0.98), 0 2px 6px rgba(6,40,24,0.52)"
                  : "0 0 16px rgba(58,235,152,0.94), 0 2px 6px rgba(6,40,24,0.5)",
              }}
            >
              2
            </span>
          </div>
        </>
      )}

      {/* subtle selection ground pulse (suppressed when hintSource shelf spotlight is already active) */}
      {selected && !hintSource && (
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
          "bottle-wrap relative z-10",
          selected && !reducedMotion && "anim-bob",
          selected && reducedMotion && "-translate-y-4",
          !selected && hintSource && !pourShift && !reducedMotion && "anim-hint-float",
          !selected && hintSource && !pourShift && reducedMotion && "-translate-y-2",
          celebrate && !reducedMotion && "anim-celebrate",
          completeSignal > 0 && !celebrate && !reducedMotion && "anim-lock-pop",
          !selected && !hintSource && !pourShift && hover && "-translate-y-2",
        )}
        style={{
          filter: hintSource
            ? selected
              ? "drop-shadow(0 0 7px rgba(140,255,204,0.95)) drop-shadow(0 0 20px rgba(34,218,136,0.72))"
              : "drop-shadow(0 0 7px rgba(255,244,170,0.96)) drop-shadow(0 0 22px rgba(255,198,42,0.82))"
            : hintTarget
              ? hintReadyToPour
                ? "drop-shadow(0 0 8px rgba(154,255,212,0.98)) drop-shadow(0 0 24px rgba(38,236,146,0.88))"
                : "drop-shadow(0 0 7px rgba(140,255,204,0.95)) drop-shadow(0 0 20px rgba(32,224,136,0.78))"
              : selected && topColor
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
                        {h >= 15 && (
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
                  stroke="rgba(233,242,247,0.28)"
                  strokeWidth={1.5}
                  strokeLinecap="round"
                />
              );
            })}

            {/* glass body with chunky outline */}
            <path
              d={geom.outer}
              fill={`url(#glass-${data.id})`}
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
          </svg>

          {/* pour-hint chevron (suppressed when hintSource badge is already displayed) */}
          {selected && !hintSource && (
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
