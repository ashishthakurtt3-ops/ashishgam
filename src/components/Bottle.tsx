import { memo, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import { LIQUIDS } from "../game/levels";
import type { BottleData } from "../game/types";
import { cn } from "../utils/cn";

const BODY_TOP = 84;
const BODY_BOTTOM = 221;

const OUTER =
  "M36 10 L64 10 L64 38 C64 52 82 57 82 78 L82 206 C82 220 72 228 60 228 L40 228 C28 228 18 220 18 206 L18 78 C18 57 36 52 36 38 Z";
const INNER =
  "M41 16 L59 16 L59 40 C59 56 76 62 76 80 L76 204 C76 214 69 221 60 221 L40 221 C31 221 24 214 24 204 L24 80 C24 62 41 56 41 40 Z";

interface BottleProps {
  data: BottleData;
  visualUnits?: number;
  selected: boolean;
  /** soft pulsing ring — shown on legal pour targets while a bottle is lifted */
  hint?: boolean;
  /** powered hint: source glows sky with a bouncing arrow */
  hintSource?: boolean;
  /** powered hint: destination glows mint */
  hintTarget?: boolean;
  tiltDir?: -1 | 0 | 1;
  pourShift?: { dx: number; dy: number; dir: -1 | 1 } | null;
  bubbling?: boolean;
  celebrate?: boolean;
  /** increments per liquid unit landed — plays a gulp recoil */
  gulpSignal?: number;
  flashSignal?: number;
  shakeSignal?: number;
  interactive?: boolean;
  sloshing?: boolean;
  index?: number;
  onTap?: (i: number, e: ReactPointerEvent<HTMLDivElement>) => void;
}

export default function Bottle({
  data,
  visualUnits,
  selected,
  hint = false,
  hintSource = false,
  hintTarget = false,
  tiltDir = 0,
  pourShift = null,
  bubbling = false,
  celebrate = false,
  gulpSignal = 0,
  flashSignal = 0,
  shakeSignal = 0,
  interactive = true,
  sloshing = false,
  index = 0,
  onTap,
}: BottleProps) {
  const [hover, setHover] = useState(false);
  const count = visualUnits ?? data.units.length;
  const shown = data.units.slice(0, count);
  const bandH = (BODY_BOTTOM - BODY_TOP) / data.capacity;
  const gid = `clip-${data.id}`;
  const topColor = shown.length > 0 ? LIQUIDS[shown[shown.length - 1]] : null;

  let svgStyle: CSSProperties = {};
  if (pourShift) {
    svgStyle = {
      transform: `translate(${pourShift.dx}px, ${pourShift.dy}px) rotate(${pourShift.dir * 52}deg)`,
      transformOrigin: "50% 8%",
      transition: "transform 0.3s cubic-bezier(0.34, 1.3, 0.5, 1)",
    };
  } else if (tiltDir !== 0) {
    svgStyle = { transform: `rotate(${tiltDir * 30}deg)` };
  }

  const outline = "#241030";

  return (
    <div
      key={`root-${shakeSignal}`}
      className={cn(
        "relative -m-2 select-none outline-none",
        interactive && "cursor-pointer",
        shakeSignal > 0 && "anim-shake",
      )}
      style={{ zIndex: pourShift ? 30 : selected ? 20 : hint ? 15 : undefined, padding: 8 }}
      onPointerDown={interactive && onTap ? (e) => onTap(index, e) : undefined}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      role={interactive ? "button" : undefined}
    >
      {/* legal-target hint ring */}
      {hint && !selected && (
        <div
          className="anim-ring pointer-events-none absolute inset-[2%] rounded-[1.8rem]"
          style={{ border: "2.5px solid rgba(255,210,63,0.8)", boxShadow: "0 0 18px rgba(255,210,63,0.4)" }}
        />
      )}

      {/* powered hint — source */}
      {hintSource && (
        <>
          <div
            className="anim-ring pointer-events-none absolute inset-[1%] rounded-[1.8rem]"
            style={{ border: "3px solid rgba(255,210,63,0.95)", boxShadow: "0 0 22px rgba(255,210,63,0.6)" }}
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
          style={{ border: "3px solid rgba(164,230,61,0.95)", boxShadow: "0 0 22px rgba(164,230,61,0.6)", animationDelay: "0.3s" }}
        />
      )}

      {/* selection halo */}
      {selected && topColor && (
        <div
          className="pointer-events-none absolute inset-[-16%] rounded-full blur-2xl"
          style={{ background: topColor.color, opacity: 0.3 }}
        />
      )}
      {/* ground pulse ring when selected */}
      {selected && (
        <div
          className="anim-ring pointer-events-none absolute -bottom-3 left-1/2 h-4 w-[74%] -translate-x-1/2 rounded-[50%]"
          style={{ border: `2.5px solid ${topColor?.color ?? "#ffb454"}`, boxShadow: `0 0 14px ${topColor?.color ?? "#ffb454"}` }}
        />
      )}

      <div
        className={cn(
          "bottle-wrap",
          selected && "anim-bob",
          celebrate && "anim-celebrate",
          !selected && !pourShift && hover && "-translate-y-2",
        )}
        style={{
          // drop-shadow filters force full repaints on every slosh frame —
          // only the single selected bottle pays that cost
          filter: selected && topColor ? `drop-shadow(0 0 16px ${topColor.color})` : undefined,
          animationDelay: celebrate ? `${(index * 80) % 640}ms` : undefined,
        }}
      >
        <div key={`svg-${gulpSignal}`} className={cn("bottle-svg", gulpSignal > 0 && "anim-gulp")} style={svgStyle}>
          <svg viewBox="0 0 100 240" className="block h-auto w-full">
            <defs>
              <clipPath id={gid}>
                <path d={INNER} />
              </clipPath>
              <linearGradient id={`glass-${data.id}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="rgba(255,216,240,0.3)" />
                <stop offset="0.3" stopColor="rgba(255,216,240,0.08)" />
                <stop offset="0.72" stopColor="rgba(255,216,240,0.05)" />
                <stop offset="1" stopColor="rgba(255,216,240,0.22)" />
              </linearGradient>
              <linearGradient id={`dark-${data.id}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#232c38" />
                <stop offset="1" stopColor="#0b0f15" />
              </linearGradient>
              <linearGradient id={`shimmer-${data.id}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="rgba(255,255,255,0)" />
                <stop offset="0.5" stopColor="rgba(255,255,255,0.3)" />
                <stop offset="1" stopColor="rgba(255,255,255,0)" />
              </linearGradient>
            </defs>

            {/* liquid */}
            <g clipPath={`url(#${gid})`}>
              <g className={sloshing ? "anim-slosh" : undefined}>
                {shown.map((u, i) => {
                  const liq = LIQUIDS[u];
                  const y = BODY_BOTTOM - bandH * (i + 1);
                  const isTop = i === shown.length - 1;
                  return (
                    <g key={`${i}-${u}`}>
                      <rect x={12} y={y} width={76} height={bandH + 1.5} fill={liq.color} />
                      <rect x={12} y={y} width={76} height={4} fill={liq.deep} opacity={0.8} />
                      <rect x={12} y={y + bandH - 5} width={76} height={5} fill={liq.light} opacity={0.2} />
                      {isTop && (
                        <>
                          <ellipse cx={50} cy={y + 3} rx={25} ry={3.4} fill={liq.light} opacity={0.65} />
                          <ellipse cx={43} cy={y + 2.4} rx={9} ry={1.4} fill="#ffffff" opacity={0.35} />
                        </>
                      )}
                    </g>
                  );
                })}

                {/* rising bubbles while filling */}
                {bubbling &&
                  [0, 1, 2].map((k) => (
                    <circle
                      key={k}
                      cx={38 + k * 12}
                      cy={BODY_BOTTOM - 10 - k * 8}
                      r={2.4 - k * 0.5}
                      fill="rgba(255,255,255,0.75)"
                      style={{
                        animation: `bubble-rise ${0.9 + k * 0.25}s ease-in ${k * 0.18}s infinite`,
                      }}
                    />
                  ))}

                {/* glossy sheen */}
                <rect x={30} y={BODY_TOP - 8} width={7} height={BODY_BOTTOM - BODY_TOP + 8} rx={3.5} fill="rgba(255,255,255,0.32)" />
                <rect x={41} y={BODY_TOP + 2} width={3} height={BODY_BOTTOM - BODY_TOP - 14} rx={1.5} fill="rgba(255,255,255,0.14)" />
                <rect x={66} y={BODY_TOP + 6} width={3.4} height={BODY_BOTTOM - BODY_TOP - 24} rx={1.7} fill="rgba(255,255,255,0.12)" />
              </g>

              {/* base shading — grounds the liquid in the glass */}
              <ellipse cx={50} cy={BODY_BOTTOM - 1} rx={27} ry={5} fill="rgba(10,4,16,0.22)" />

              {/* slow specular sweep across the liquid */}
              <rect
                x={-20}
                y={BODY_TOP - 10}
                width={22}
                height={BODY_BOTTOM - BODY_TOP + 20}
                fill={`url(#shimmer-${data.id})`}
                className="anim-shimmer"
                style={{ animationDelay: `${(data.id * 0.55) % 4.2}s` }}
              />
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
                  stroke={data.sink ? "rgba(233,242,247,0.1)" : "rgba(233,242,247,0.22)"}
                  strokeWidth={1.4}
                  strokeLinecap="round"
                />
              );
            })}

            {/* glass body with chunky outline */}
            <path
              d={OUTER}
              fill={data.sink ? `url(#dark-${data.id})` : `url(#glass-${data.id})`}
              stroke={outline}
              strokeWidth={5}
              strokeLinejoin="round"
            />
            <path
              d={OUTER}
              fill="none"
              stroke={data.sink ? "rgba(122,140,163,0.5)" : "rgba(255,216,240,0.55)"}
              strokeWidth={1.8}
              strokeLinejoin="round"
              transform="translate(0 0)"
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
                <circle cx={50} cy={182} r={7.5} fill="#10161e" stroke="#58626f" strokeWidth={1.8} />
                <circle cx={50} cy={182} r={2.4} fill="#58626f" />
                {/* lock */}
                <g stroke="#7c8794" strokeWidth={2} fill="none" strokeLinecap="round">
                  <rect x={43} y={197} width={14} height={10.5} rx={2.5} fill="#1a222c" />
                  <path d="M46 197 v-3.4 a4 4 0 0 1 8 0 v3.4" />
                </g>
                <rect x={31} y={3} width={38} height={9} rx={4.5} fill="#33414f" stroke={outline} strokeWidth={3.4} />
              </g>
            ) : (
              <g>
                <rect x={31} y={3} width={38} height={9} rx={4.5} fill="rgba(255,216,240,0.24)" stroke={outline} strokeWidth={3.4} />
                <path d="M40 17 C40 31 39 41 35.5 50" stroke="rgba(255,255,255,0.5)" strokeWidth={2.6} fill="none" strokeLinecap="round" />
                {/* soft shoulder specular + crisp glint */}
                <ellipse cx={64} cy={84} rx={5} ry={9} fill="rgba(255,255,255,0.16)" transform="rotate(14 64 84)" />
                <circle cx={44} cy={63} r={2.2} fill="rgba(255,255,255,0.55)" />
                <circle cx={47.5} cy={58} r={1.1} fill="rgba(255,255,255,0.7)" />
              </g>
            )}
          </svg>

          {/* pour-hint chevron */}
          {selected && (
            <div className="anim-hint pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2">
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
              style={{ boxShadow: "0 0 0 3.5px #ff4d5e, 0 0 30px rgba(255,77,94,0.65)" }}
            />
          )}
        </div>
      </div>

      {/* ground shadow */}
      <div
        className="pointer-events-none absolute -bottom-2.5 left-1/2 h-3.5 w-[88%] -translate-x-1/2 rounded-[100%]"
        style={{
          background: "radial-gradient(50% 50% at 50% 50%, rgba(2,8,13,0.6) 0%, transparent 70%)",
          transform: selected || pourShift ? "translateX(-50%) scale(0.78)" : undefined,
          opacity: selected || pourShift ? 0.7 : 1,
          transition: "transform 0.22s ease, opacity 0.22s ease",
        }}
      />
    </div>
  );
}

export const MemoBottle = memo(Bottle);
