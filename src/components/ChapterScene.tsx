import { mulberry32 } from "../game/rng";
import type { ChapterTheme, SceneConfig } from "../game/themes";

/* ---------- sky travellers ---------- */

function Cloud({ top, scale, duration, delay, opacity, color, shade }: { top: string; scale: number; duration: number; delay: number; opacity: number; color: string; shade: string }) {
  return (
    <div className="pointer-events-none absolute left-0" style={{ top, animation: `cloud-drift ${duration}s linear ${delay}s infinite`, opacity }}>
      <svg width={190 * scale} viewBox="0 0 200 80">
        <g fill={color}>
          <circle cx="55" cy="48" r="24" />
          <circle cx="90" cy="35" r="29" />
          <circle cx="128" cy="45" r="22" />
          <ellipse cx="92" cy="56" rx="64" ry="18" />
        </g>
        <ellipse cx="92" cy="62" rx="52" ry="9" fill={shade} opacity="0.85" />
      </svg>
    </div>
  );
}

function Balloon({ left, color, dark, duration, delay }: { left: string; color: string; dark: string; duration: number; delay: number }) {
  return (
    <div className="pointer-events-none absolute bottom-0" style={{ left, animation: `balloon-rise ${duration}s linear ${delay}s infinite`, opacity: 0.9 }}>
      <svg width="52" viewBox="0 0 60 115">
        <path d="M30 64 q7 16 -3 30 q-7 10 3 16" stroke="#241030" strokeWidth="1.8" fill="none" opacity="0.45" />
        <ellipse cx="30" cy="34" rx="23" ry="29" fill={color} stroke="#241030" strokeWidth="3" />
        <path d="M23.5 61 L30 70 L36.5 61 Z" fill={dark} stroke="#241030" strokeWidth="2.4" strokeLinejoin="round" />
        <ellipse cx="21.5" cy="26" rx="6.5" ry="10.5" fill="rgba(255,255,255,0.5)" transform="rotate(-16 21.5 26)" />
      </svg>
    </div>
  );
}

function Gulls({ color }: { color: string }) {
  return (
    <>
      {[
        { top: "12%", dur: 34, delay: -8, s: 1 },
        { top: "20%", dur: 46, delay: -26, s: 0.7 },
        { top: "8%", dur: 40, delay: -18, s: 0.55 },
      ].map((g, i) => (
        <div key={i} className="pointer-events-none absolute left-0" style={{ top: g.top, animation: `cloud-drift ${g.dur}s linear ${g.delay}s infinite` }}>
          <svg width={34 * g.s} viewBox="0 0 34 14" style={{ animation: "gull-bob 1.6s ease-in-out infinite" }}>
            <path d="M2 10 Q 9 1 16 9 Q 23 1 31 10" stroke={color} strokeWidth="2.6" fill="none" strokeLinecap="round" opacity="0.75" />
          </svg>
        </div>
      ))}
    </>
  );
}

function Fish({ color }: { color: string }) {
  const schools = [
    { top: "34%", dur: 42, delay: -10, s: 1, flip: false },
    { top: "52%", dur: 56, delay: -30, s: 1.35, flip: true },
    { top: "68%", dur: 48, delay: -20, s: 0.8, flip: false },
  ];
  return (
    <>
      {schools.map((f, i) => (
        <div
          key={i}
          className="pointer-events-none absolute left-0"
          style={{
            top: f.top,
            animation: `fish-swim-${f.flip ? "l" : "r"} ${f.dur}s linear ${f.delay}s infinite`,
          }}
        >
          <svg width={46 * f.s} viewBox="0 0 46 20" style={{ animation: "gull-bob 2.4s ease-in-out infinite", transform: f.flip ? "scaleX(-1)" : undefined }}>
            <path d="M2 10 Q 10 1 24 5 Q 33 8 37 10 Q 33 12 24 15 Q 10 19 2 10 Z" fill={color} opacity="0.55" />
            <path d="M37 10 L45 4 L45 16 Z" fill={color} opacity="0.55" />
            <circle cx="9" cy="9" r="1.6" fill="#04121c" opacity="0.8" />
          </svg>
        </div>
      ))}
    </>
  );
}

function Jellies({ color }: { color: string }) {
  return (
    <>
      {[
        { left: "10%", top: "30%", s: 1, dur: 6.5, delay: 0 },
        { left: "82%", top: "44%", s: 0.7, dur: 7.8, delay: 1.4 },
        { left: "70%", top: "20%", s: 0.5, dur: 8.6, delay: 2.6 },
      ].map((j, i) => (
        <div key={i} className="pointer-events-none absolute" style={{ left: j.left, top: j.top, animation: `jelly-bob ${j.dur}s ease-in-out ${j.delay}s infinite` }}>
          <svg width={54 * j.s} viewBox="0 0 54 70" style={{ filter: `drop-shadow(0 0 12px ${color}55)` }}>
            <path d="M4 26 Q 4 2 27 2 Q 50 2 50 26 Q 38 33 27 30 Q 16 33 4 26 Z" fill={color} opacity="0.4" stroke={color} strokeOpacity="0.5" strokeWidth="1.6" />
            {[12, 20, 28, 36, 43].map((x, k) => (
              <path key={k} d={`M${x} 32 q 3 12 -2 22 q -3 8 2 14`} stroke={color} strokeOpacity="0.4" strokeWidth="1.8" fill="none" strokeLinecap="round" />
            ))}
            <circle cx="18" cy="16" r="3.5" fill="#ffffff" opacity="0.5" />
          </svg>
        </div>
      ))}
    </>
  );
}

function KelpStrands({ color }: { color: string }) {
  const strands = [
    { left: "4%", h: 190, dur: 5.2, delay: 0, w: 11 },
    { left: "12%", h: 150, dur: 6.4, delay: 0.8, w: 9 },
    { left: "26%", h: 215, dur: 5.8, delay: 1.5, w: 12 },
    { left: "58%", h: 170, dur: 6.9, delay: 0.4, w: 10 },
    { left: "78%", h: 225, dur: 5.4, delay: 2.1, w: 12 },
    { left: "90%", h: 160, dur: 6.2, delay: 1.1, w: 9 },
  ];
  return (
    <>
      {strands.map((s, i) => (
        <svg
          key={i}
          className="pointer-events-none absolute bottom-0"
          style={{
            left: s.left,
            height: s.h,
            transformOrigin: "50% 100%",
            animation: `kelp-sway ${s.dur}s ease-in-out ${s.delay}s infinite alternate`,
          }}
          width={s.w * 3}
          viewBox="0 0 36 240"
        >
          <path
            d="M18 240 C 8 200, 28 165, 16 125 C 6 90, 26 55, 18 8"
            stroke={color}
            strokeWidth={s.w}
            fill="none"
            strokeLinecap="round"
            opacity="0.8"
          />
          <path d="M18 240 C 8 200, 28 165, 16 125 C 6 90, 26 55, 18 8" stroke="#ffffff" strokeOpacity="0.18" strokeWidth={Math.max(2, s.w * 0.3)} fill="none" strokeLinecap="round" />
        </svg>
      ))}
    </>
  );
}

function Fireflies({ color, seed }: { color: string; seed: number }) {
  const rng = mulberry32(seed * 911 + 17);
  const flies = Array.from({ length: 8 }, () => ({
    x: 4 + rng() * 92,
    y: 12 + rng() * 66,
    dur: 2.6 + rng() * 2.4,
    delay: rng() * 4,
    s: 3 + rng() * 3.5,
  }));
  return (
    <>
      {flies.map((f, i) => (
        <div
          key={i}
          className="pointer-events-none absolute rounded-full"
          style={{
            left: `${f.x}%`,
            top: `${f.y}%`,
            width: f.s,
            height: f.s,
            background: color,
            boxShadow: `0 0 ${f.s * 3}px ${f.s * 0.8}px ${color}66`,
            animation: `firefly ${f.dur}s ease-in-out ${f.delay}s infinite`,
          }}
        />
      ))}
    </>
  );
}

function AnglerLure({ color }: { color: string }) {
  return (
    <div className="pointer-events-none absolute right-[8%] top-0" style={{ animation: "lure-sway 5.5s ease-in-out infinite", transformOrigin: "50% 0%" }}>
      <svg width="120" height="250" viewBox="0 0 120 250">
        <path d="M60 0 C 40 60, 85 110, 60 170" stroke="#2c4a58" strokeWidth="3" fill="none" opacity="0.7" />
        <circle cx="60" cy="185" r="15" fill={color} opacity="0.16" />
        <circle cx="60" cy="185" r="8.5" fill={color} opacity="0.85" style={{ animation: "glow-pulse 2.4s ease-in-out infinite" }} />
        <circle cx="57" cy="182" r="2.6" fill="#ffffff" opacity="0.9" />
        <path d="M50 199 l4 7 M60 202 l1 8 M70 199 l-3 7" stroke="#cfeef0" strokeWidth="1.6" opacity="0.5" strokeLinecap="round" />
      </svg>
    </div>
  );
}

/* ---------- celestials & sky furniture ---------- */

function Sun({ color, low }: { color: string; low: boolean }) {
  if (low) {
    return (
      <div className="pointer-events-none absolute right-[7%] top-[11%] h-32 w-32 sm:h-40 sm:w-40">
        <svg className="sun-breathe absolute inset-0 h-full w-full" viewBox="0 0 120 120">
          <defs>
            <radialGradient id="sun-low-glow">
              <stop offset="0%" stopColor={color} stopOpacity="0.7" />
              <stop offset="50%" stopColor={color} stopOpacity="0.28" />
              <stop offset="100%" stopColor={color} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="60" cy="60" r="58" fill="url(#sun-low-glow)" />
        </svg>
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="28" fill={color} stroke="#c97a10" strokeWidth="3" />
          <ellipse cx="51" cy="51" rx="9" ry="5.5" fill="rgba(255,255,255,0.5)" transform="rotate(-20 51 51)" />
        </svg>
      </div>
    );
  }
  return (
    <div className="pointer-events-none absolute right-4 top-[8%] h-[80px] w-[80px] sm:right-8 sm:top-[6%] sm:h-[116px] sm:w-[116px]">
      {/* soft breathing halo */}
      <svg className="sun-breathe absolute inset-0 h-full w-full" viewBox="0 0 120 120">
        <defs>
          <radialGradient id="sun-halo">
            <stop offset="0%" stopColor="#fffbe6" stopOpacity="0.95" />
            <stop offset="38%" stopColor={color} stopOpacity="0.42" />
            <stop offset="72%" stopColor={color} stopOpacity="0.12" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="60" cy="60" r="58" fill="url(#sun-halo)" />
      </svg>
      {/* clean glowing disc */}
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 120 120">
        <defs>
          <radialGradient id="sun-body" cx="0.42" cy="0.38" r="0.85">
            <stop offset="0%" stopColor="#fffdf2" />
            <stop offset="52%" stopColor="#ffe9a0" />
            <stop offset="100%" stopColor={color} />
          </radialGradient>
        </defs>
        <circle cx="60" cy="60" r="23" fill="url(#sun-body)" />
        <circle cx="60" cy="60" r="23" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1.5" />
      </svg>
    </div>
  );
}

function Moon({ color, left }: { color: string; left: boolean }) {
  return (
    <div className={`pointer-events-none absolute top-[7%] ${left ? "left-[7%]" : "right-[7%]"}`}>
      <div className="absolute -inset-8 rounded-full" style={{ background: `radial-gradient(circle, ${color}44 0%, transparent 68%)` }} />
      <svg width="74" height="74" viewBox="0 0 74 74">
        <circle cx="37" cy="37" r="26" fill={color} />
        <circle cx="47" cy="31" r="22" fill="#00000000" />
        <circle cx="30" cy="30" r="4" fill="#00000018" />
        <circle cx="42" cy="44" r="3" fill="#00000015" />
        <circle cx="34" cy="48" r="2" fill="#00000012" />
        <path d="M55 18 A 26 26 0 0 1 55 56 A 32 32 0 0 0 55 18 Z" fill="#04101c" opacity="0.45" />
      </svg>
    </div>
  );
}

function Stars({ seed }: { seed: number }) {
  const rng = mulberry32(seed * 1337 + 5);
  const stars = Array.from({ length: 46 }, () => ({
    x: rng() * 100,
    y: rng() * 62,
    r: 0.5 + rng() * 1.3,
    tw: rng() < 0.4,
    delay: rng() * 3,
  }));
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
      {stars.map((s, i) => (
        <circle
          key={i}
          cx={s.x}
          cy={s.y}
          r={s.r * 0.18}
          fill="#ffffff"
          opacity={s.tw ? undefined : 0.55}
          className={s.tw ? "star-tw" : undefined}
          style={s.tw ? { animationDelay: `${s.delay}s` } : undefined}
        />
      ))}
    </svg>
  );
}

/* ---------- horizon silhouettes ---------- */

const HORIZONS: Record<string, { back: string; front: string }> = {
  hills: {
    back: "M-40 250 C 140 96, 430 70, 660 138 C 850 194, 1030 168, 1240 78 L1240 250 Z",
    front: "M-40 250 C 210 158, 500 140, 770 194 C 980 236, 1110 208, 1240 162 L1240 250 Z",
  },
  waves: {
    back: "M-40 250 L-40 168 Q 60 128 160 168 T 360 168 T 560 168 T 760 168 T 960 168 T 1160 168 T 1360 168 L1360 250 Z",
    front: "M-40 250 L-40 202 Q 80 162 200 202 T 440 202 T 680 202 T 920 202 T 1160 202 T 1400 202 L1400 250 Z",
  },
  dunes: {
    back: "M-40 250 C 200 120, 500 190, 750 150 C 950 118, 1100 160, 1240 130 L1240 250 Z",
    front: "M-40 250 C 150 190, 420 225, 700 195 C 940 170, 1120 210, 1240 185 L1240 250 Z",
  },
  reef: {
    back: "M-40 250 L-40 175 Q 10 110 60 165 Q 110 215 170 150 Q 230 90 300 160 Q 360 215 430 155 Q 500 100 570 165 Q 640 220 710 150 Q 780 95 850 165 Q 920 220 990 155 Q 1060 105 1130 170 Q 1190 215 1240 175 L1240 250 Z",
    front: "M-40 250 L-40 205 Q 40 160 110 200 Q 180 235 260 190 Q 340 150 420 200 Q 500 240 590 195 Q 680 155 760 205 Q 840 245 930 200 Q 1010 160 1090 205 Q 1170 240 1240 210 L1240 250 Z",
  },
  crystals: {
    back: "M-40 250 L60 120 L150 250 L240 80 L330 250 L440 140 L540 250 L650 60 L770 250 L870 130 L960 250 L1070 90 L1170 250 L1240 160 L1240 250 Z",
    front: "M-40 250 L30 190 L120 250 L210 160 L310 250 L420 185 L530 250 L640 150 L760 250 L880 180 L990 250 L1100 165 L1200 250 L1240 220 L1240 250 Z",
  },
  ridge: {
    back: "M-40 250 L80 130 L190 198 L310 105 L430 190 L570 115 L710 200 L850 125 L990 195 L1130 135 L1240 180 L1240 250 Z",
    front: "M-40 250 L100 185 L240 225 L400 170 L560 220 L720 175 L880 225 L1040 180 L1180 220 L1240 200 L1240 250 Z",
  },
  teeth: {
    back: "M-40 250 L30 120 L90 250 L160 90 L230 250 L310 130 L380 250 L460 85 L540 250 L620 125 L700 250 L780 95 L860 250 L940 130 L1020 250 L1100 100 L1180 250 L1240 170 L1240 250 Z",
    front: "M-40 250 L20 175 L75 250 L140 150 L205 250 L275 180 L340 250 L415 155 L485 250 L555 185 L625 250 L700 160 L770 250 L840 185 L910 250 L985 165 L1055 250 L1125 190 L1200 250 L1240 215 L1240 250 Z",
  },
  cavern: {
    back: "M-40 250 L-40 40 L40 130 L110 30 L190 120 L270 20 L350 115 L440 35 L530 125 L620 25 L710 118 L800 40 L890 128 L980 30 L1070 120 L1150 45 L1240 110 L1240 250 Z",
    front: "M-40 250 L-40 190 C 120 150, 260 210, 420 185 C 580 160, 700 215, 860 190 C 1000 168, 1130 205, 1240 185 L1240 250 Z",
  },
  tentacles: {
    back: "M-40 250 Q 40 240 62 168 Q 78 112 56 76 Q 98 92 96 150 Q 94 212 152 240 L 210 250 Q 275 235 296 170 Q 314 118 292 82 Q 336 98 332 156 Q 328 214 388 240 L 450 250 Q 515 232 536 165 Q 554 110 532 74 Q 576 90 572 150 Q 568 212 628 240 L 690 250 Q 755 234 776 168 Q 794 114 772 78 Q 816 94 812 152 Q 808 212 868 240 L 930 250 Q 995 233 1016 166 Q 1034 112 1012 76 Q 1056 92 1052 150 Q 1048 212 1108 240 L 1240 250 Z",
    front: "M-40 250 C 100 225, 240 245, 400 228 C 560 212, 720 240, 880 225 C 1020 212, 1150 235, 1240 222 L1240 250 Z",
  },
};

function HorizonSvg({ scene }: { scene: SceneConfig }) {
  const h = HORIZONS[scene.horizon];
  const gumdropPos = [
    { x: 240, y: 108 }, { x: 520, y: 106 }, { x: 900, y: 152 },
    { x: 150, y: 196 }, { x: 430, y: 168 }, { x: 730, y: 196 }, { x: 1030, y: 200 },
  ];
  return (
    <svg
      className="pointer-events-none absolute inset-x-0 bottom-0 w-full"
      viewBox="0 0 1200 250"
      preserveAspectRatio="xMidYMax slice"
      style={{ height: "min(24vh, 210px)" }}
    >
      <path d={h.back} fill={scene.horizonA} />
      <path d={h.back} fill="none" stroke={scene.horizonAHi} strokeWidth="7" strokeLinecap="round" opacity="0.55" />
      <path d={h.front} fill={scene.horizonB} />
      <path d={h.front} fill="none" stroke={scene.horizonBHi} strokeWidth="8" strokeLinecap="round" opacity="0.6" />
      {/* candy-meadow props: swirled lollipops + flowers planted on the crest */}
      {scene.gumdrops?.map((gdot, i) => {
        const p = gumdropPos[i];
        const s = i % 2 === 0 ? 1 : 0.85;
        return (
          <g key={i} transform={`translate(${p.x} ${p.y}) scale(${s})`}>
            {i % 2 === 0 ? (
              /* lollipop */
              <g>
                <ellipse cx="0" cy="2" rx="8" ry="2.8" fill="rgba(46,12,50,0.15)" />
                <rect x="-1.7" y="-30" width="3.4" height="31" rx="1.7" fill="#fdf3f7" stroke="#241030" strokeWidth="1.5" />
                <circle cx="0" cy="-39" r="11" fill={gdot.c} stroke="#241030" strokeWidth="2.4" />
                <path
                  d="M 6 -39 A 6 6 0 1 1 -6 -39 A 4 4 0 1 1 2 -39 A 2 2 0 1 1 -2 -39"
                  fill="none"
                  stroke="rgba(255,255,255,0.8)"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <circle cx="-4" cy="-43.5" r="2" fill="rgba(255,255,255,0.85)" />
              </g>
            ) : (
              /* flower */
              <g>
                <ellipse cx="0" cy="1.5" rx="6.5" ry="2.4" fill="rgba(46,12,50,0.14)" />
                <path d="M0 0 C -1.5 -8 1.5 -15 0 -21" stroke="#2f9e58" strokeWidth="2.6" fill="none" strokeLinecap="round" />
                <path d="M0 -9 C -5 -11 -8 -8 -9 -5 C -5 -4 -2 -6 0 -9 Z" fill="#3fae62" stroke="#241030" strokeWidth="1.2" />
                {Array.from({ length: 6 }, (_, k) => (
                  <ellipse
                    key={k}
                    cx="0"
                    cy="-31"
                    rx="3.6"
                    ry="5.6"
                    fill={gdot.c}
                    stroke="#241030"
                    strokeWidth="1.4"
                    transform={`rotate(${k * 60} 0 -25)`}
                  />
                ))}
                <circle cx="0" cy="-25" r="3.8" fill="#ffd23f" stroke="#241030" strokeWidth="1.4" />
              </g>
            )}
            {/* grass tuft beside the prop */}
            <path
              d={`M${i % 2 === 0 ? 14 : -13} 1 q-1.5 -7 -4.5 -9 M${i % 2 === 0 ? 16 : -11} 1 q0.5 -8 1.5 -11 M${i % 2 === 0 ? 18 : -9} 1 q3 -6 5.5 -8`}
              stroke="rgba(24,92,56,0.4)"
              strokeWidth="2"
              fill="none"
              strokeLinecap="round"
            />
          </g>
        );
      })}
    </svg>
  );
}

/* ---------- the whole scene ---------- */

export default function ChapterScene({ theme, seed }: { theme: ChapterTheme; seed: number }) {
  const s = theme.scene;
  return (
    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
      {s.stars && <Stars seed={seed} />}
      {s.celestial === "sun" && <Sun color={s.celestialColor} low={false} />}
      {s.celestial === "sunLow" && <Sun color={s.celestialColor} low />}
      {s.celestial === "moon" && <Moon color={s.celestialColor} left={!!s.moonLeft} />}

      {s.beams && (
        <>
          <div className="absolute left-[12%] top-[-20%] h-[80%] w-24" style={{ background: `linear-gradient(180deg, ${s.beams.color}, transparent)`, transform: "rotate(16deg)", filter: "blur(14px)", animation: "beam-sway 9s ease-in-out infinite" }} />
          <div className="absolute right-[16%] top-[-20%] h-[70%] w-16" style={{ background: `linear-gradient(180deg, ${s.beams.color}, transparent)`, transform: "rotate(15deg)", filter: "blur(12px)", animation: "beam-sway 12s ease-in-out infinite 1.5s" }} />
        </>
      )}

      {s.clouds &&
        Array.from({ length: s.clouds.count }, (_, i) => (
          <Cloud
            key={i}
            top={`${5 + i * 9}%`}
            scale={1.15 - i * 0.22}
            duration={85 + i * 28}
            delay={-(18 + i * 24)}
            opacity={s.clouds!.opacity - i * 0.1}
            color={s.clouds!.color}
            shade={s.clouds!.shade}
          />
        ))}

      {s.deco === "balloons" && (
        <>
          <Balloon left="4%" color="#ff5ea8" dark="#c22f72" duration={52} delay={-14} />
          <Balloon left="91%" color="#a4e63d" dark="#6aa312" duration={64} delay={-40} />
        </>
      )}
      {s.deco === "gulls" && <Gulls color={s.decoColor} />}
      {s.deco === "fish" && <Fish color={s.decoColor} />}
      {s.deco === "jellies" && <Jellies color={s.decoColor} />}
      {s.deco === "kelp" && <KelpStrands color={s.decoColor} />}
      {s.deco === "fireflies" && <Fireflies color={s.decoColor} seed={seed} />}
      {s.deco === "lure" && <AnglerLure color={s.decoColor} />}

      <HorizonSvg scene={s} />

      {s.flash && <div className="storm-flash absolute inset-0 bg-white" />}
    </div>
  );
}
