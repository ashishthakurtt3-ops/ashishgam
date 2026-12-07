import { mulberry32 } from "../game/rng";
import type { ChapterTheme, SceneConfig, ShelfStyle } from "../game/themes";

/* ---------- sky & underwater atmospheric layers ---------- */

function Cloud({
  top,
  scale,
  duration,
  delay,
  opacity,
  color,
  shade,
  staticMode,
}: {
  top: string;
  scale: number;
  duration: number;
  delay: number;
  opacity: number;
  color: string;
  shade: string;
  staticMode: boolean;
}) {
  return (
    <div
      className="pointer-events-none absolute left-0"
      style={{
        top,
        animation: staticMode ? undefined : `cloud-drift ${duration}s linear ${delay}s infinite`,
        transform: staticMode ? `translateX(${((Math.abs(delay) * 4) % 68) + 8}vw)` : undefined,
        opacity: opacity * 0.56,
      }}
    >
      <svg width={180 * scale} viewBox="0 0 220 90" aria-hidden="true">
        {/* Soft underside shadow */}
        <ellipse cx="110" cy="68" rx="74" ry="13" fill={shade} opacity="0.58" />
        {/* Main painterly cloud puffs */}
        <g fill={color}>
          <circle cx="52" cy="54" r="22" />
          <circle cx="84" cy="40" r="28" />
          <circle cx="122" cy="36" r="31" />
          <circle cx="158" cy="48" r="23" />
          <ellipse cx="108" cy="60" rx="74" ry="19" />
        </g>
        {/* Warm sunlit top rim highlight */}
        <path
          d="M66 32 Q 86 15 110 20 Q 132 10 152 29"
          fill="none"
          stroke="rgba(255,255,255,0.72)"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        {/* Tinted lower belly */}
        <ellipse cx="110" cy="65" rx="64" ry="8.5" fill={shade} opacity="0.48" />
      </svg>
    </div>
  );
}

function AuroraRibbons({
  accent,
  accent2,
  staticMode,
}: {
  accent: string;
  accent2: string;
  staticMode: boolean;
}) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 h-[58%] overflow-hidden" aria-hidden="true">
      <svg
        className={`absolute -left-[12%] top-[4%] h-full w-[124%] ${staticMode ? "opacity-20" : "aurora-drift"}`}
        viewBox="0 0 800 360"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="aurora-a" x1="0" y1="0" x2="1" y2="0.4">
            <stop offset="0%" stopColor={accent} stopOpacity="0" />
            <stop offset="32%" stopColor={accent} stopOpacity="0.6" />
            <stop offset="68%" stopColor={accent2} stopOpacity="0.45" />
            <stop offset="100%" stopColor={accent2} stopOpacity="0" />
          </linearGradient>
          <linearGradient id="aurora-b" x1="1" y1="0" x2="0" y2="0.6">
            <stop offset="0%" stopColor={accent2} stopOpacity="0" />
            <stop offset="40%" stopColor={accent2} stopOpacity="0.5" />
            <stop offset="75%" stopColor={accent} stopOpacity="0.35" />
            <stop offset="100%" stopColor={accent} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M -40 165 Q 190 45 410 135 T 840 95 L 840 210 Q 610 265 400 195 T -40 245 Z"
          fill="url(#aurora-a)"
        />
        <path
          d="M -40 230 Q 220 140 460 215 T 840 175 L 840 285 Q 580 325 380 260 T -40 305 Z"
          fill="url(#aurora-b)"
          opacity="0.72"
        />
      </svg>
    </div>
  );
}

function UnderwaterBubbles({
  color,
  seed,
  staticMode,
}: {
  color: string;
  seed: number;
  staticMode: boolean;
}) {
  if (staticMode) return null;
  const rng = mulberry32(seed * 733 + 29);
  const bubbles = Array.from({ length: 10 }, () => ({
    left: 6 + rng() * 88,
    size: 4 + rng() * 6.5,
    dur: 12 + rng() * 12,
    delay: -rng() * 18,
  }));
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {bubbles.map((b, i) => (
        <div
          key={i}
          className="scene-bubble absolute -bottom-4 rounded-full"
          style={{
            left: `${b.left}%`,
            width: b.size,
            height: b.size,
            border: `1.2px solid ${color}`,
            background: `radial-gradient(circle at 32% 30%, rgba(255,255,255,0.75), ${color}28 65%, transparent 100%)`,
            animationDuration: `${b.dur}s`,
            animationDelay: `${b.delay}s`,
          }}
        />
      ))}
    </div>
  );
}

function SparkleField({
  color,
  seed,
  staticMode,
}: {
  color: string;
  seed: number;
  staticMode: boolean;
}) {
  const rng = mulberry32(seed * 419 + 11);
  const glints = Array.from({ length: 12 }, () => ({
    x: 8 + rng() * 84,
    y: 12 + rng() * 68,
    size: 8 + rng() * 7,
    delay: rng() * 3.4,
    dur: 2.6 + rng() * 2.2,
  }));
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {glints.map((g, i) => (
        <svg
          key={i}
          width={g.size}
          height={g.size}
          viewBox="-10 -10 20 20"
          className={`absolute ${staticMode ? "opacity-45" : "hero-sparkle"}`}
          style={{
            left: `${g.x}%`,
            top: `${g.y}%`,
            animationDelay: `${g.delay}s`,
            animationDuration: `${g.dur}s`,
          }}
        >
          <path
            d="M0 -9 Q 1.4 -1.4 9 0 Q 1.4 1.4 0 9 Q -1.4 1.4 -9 0 Q -1.4 -1.4 0 -9 Z"
            fill={color}
          />
        </svg>
      ))}
    </div>
  );
}

function Balloon({
  left,
  color,
  dark,
  duration,
  delay,
  staticMode,
}: {
  left: string;
  color: string;
  dark: string;
  duration: number;
  delay: number;
  staticMode: boolean;
}) {
  if (staticMode) return null;
  return (
    <div
      className="pointer-events-none absolute bottom-0"
      style={{ left, animation: `balloon-rise ${duration}s linear ${delay}s infinite`, opacity: 0.36 }}
    >
      <svg width="38" viewBox="0 0 60 115" aria-hidden="true">
        <path d="M30 64 q7 16 -3 30 q-7 10 3 16" stroke="#241030" strokeWidth="1.8" fill="none" opacity="0.42" />
        <ellipse cx="30" cy="34" rx="23" ry="29" fill={color} stroke="#241030" strokeWidth="3" />
        <path d="M23.5 61 L30 70 L36.5 61 Z" fill={dark} stroke="#241030" strokeWidth="2.4" strokeLinejoin="round" />
        <ellipse cx="21.5" cy="26" rx="6.5" ry="10.5" fill="rgba(255,255,255,0.52)" transform="rotate(-16 21.5 26)" />
      </svg>
    </div>
  );
}

function Gulls({ color, staticMode }: { color: string; staticMode: boolean }) {
  if (staticMode) return null;
  return (
    <>
      {[
        { top: "13%", dur: 34, delay: -8, s: 0.95 },
        { top: "21%", dur: 46, delay: -26, s: 0.68 },
        { top: "9%", dur: 40, delay: -18, s: 0.52 },
      ].map((g, i) => (
        <div
          key={i}
          className="pointer-events-none absolute left-0"
          style={{ top: g.top, animation: `cloud-drift ${g.dur}s linear ${g.delay}s infinite` }}
        >
          <svg
            width={34 * g.s}
            viewBox="0 0 34 14"
            style={{ animation: "gull-bob 1.6s ease-in-out infinite" }}
            aria-hidden="true"
          >
            <path
              d="M2 10 Q 9 1 16 9 Q 23 1 31 10"
              stroke={color}
              strokeWidth="2.4"
              fill="none"
              strokeLinecap="round"
              opacity="0.65"
            />
          </svg>
        </div>
      ))}
    </>
  );
}

function Fish({ color, staticMode }: { color: string; staticMode: boolean }) {
  if (staticMode) return null;
  const schools = [
    { top: "30%", dur: 44, delay: -10, s: 0.95, flip: false },
    { top: "54%", dur: 58, delay: -30, s: 1.25, flip: true },
    { top: "70%", dur: 50, delay: -20, s: 0.78, flip: false },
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
          <svg
            width={46 * f.s}
            viewBox="0 0 46 20"
            style={{
              animation: "gull-bob 2.4s ease-in-out infinite",
              transform: f.flip ? "scaleX(-1)" : undefined,
            }}
            aria-hidden="true"
          >
            <path d="M2 10 Q 10 1 24 5 Q 33 8 37 10 Q 33 12 24 15 Q 10 19 2 10 Z" fill={color} opacity="0.45" />
            <path d="M37 10 L45 4 L45 16 Z" fill={color} opacity="0.45" />
            <circle cx="9" cy="9" r="1.5" fill="#04121c" opacity="0.7" />
          </svg>
        </div>
      ))}
    </>
  );
}

function Jellies({ color, staticMode }: { color: string; staticMode: boolean }) {
  return (
    <>
      {[
        { left: "8%", top: "26%", s: 0.95, dur: 6.5, delay: 0 },
        { left: "80%", top: "42%", s: 0.68, dur: 7.8, delay: 1.4 },
        { left: "68%", top: "18%", s: 0.52, dur: 8.6, delay: 2.6 },
      ].map((j, i) => (
        <div
          key={i}
          className="pointer-events-none absolute"
          style={{
            left: j.left,
            top: j.top,
            animation: staticMode ? undefined : `jelly-bob ${j.dur}s ease-in-out ${j.delay}s infinite`,
          }}
        >
          <svg width={54 * j.s} viewBox="0 0 54 70" aria-hidden="true">
            <ellipse cx="27" cy="18" rx="22" ry="14" fill={color} opacity="0.16" />
            <path
              d="M4 26 Q 4 2 27 2 Q 50 2 50 26 Q 38 33 27 30 Q 16 33 4 26 Z"
              fill={color}
              opacity="0.34"
              stroke={color}
              strokeOpacity="0.52"
              strokeWidth="1.6"
            />
            {[12, 20, 28, 36, 43].map((x, k) => (
              <path
                key={k}
                d={`M${x} 32 q 3 12 -2 22 q -3 8 2 14`}
                stroke={color}
                strokeOpacity="0.36"
                strokeWidth="1.7"
                fill="none"
                strokeLinecap="round"
              />
            ))}
            <circle cx="18" cy="16" r="3.4" fill="#ffffff" opacity="0.48" />
          </svg>
        </div>
      ))}
    </>
  );
}

function KelpStrands({ color, staticMode }: { color: string; staticMode: boolean }) {
  const strands = [
    { left: "3%", h: 175, dur: 5.2, delay: 0, w: 10 },
    { left: "13%", h: 138, dur: 6.4, delay: 0.8, w: 8.5 },
    { left: "26%", h: 185, dur: 5.8, delay: 1.5, w: 11 },
    { left: "62%", h: 150, dur: 6.9, delay: 0.4, w: 9.5 },
    { left: "80%", h: 195, dur: 5.4, delay: 2.1, w: 11 },
    { left: "91%", h: 142, dur: 6.2, delay: 1.1, w: 8.5 },
  ];
  return (
    <>
      {strands.map((s, i) => (
        <svg
          key={i}
          className="pointer-events-none absolute bottom-0"
          style={{
            left: s.left,
            height: `min(${s.h}px, 26vh)`,
            transformOrigin: "50% 100%",
            animation: staticMode ? undefined : `kelp-sway ${s.dur}s ease-in-out ${s.delay}s infinite alternate`,
          }}
          width={s.w * 3}
          viewBox="0 0 36 240"
          aria-hidden="true"
        >
          <path
            d="M18 240 C 8 200, 28 165, 16 125 C 6 90, 26 55, 18 8"
            stroke={color}
            strokeWidth={s.w}
            fill="none"
            strokeLinecap="round"
            opacity="0.72"
          />
          <path
            d="M18 240 C 8 200, 28 165, 16 125 C 6 90, 26 55, 18 8"
            stroke="#ffffff"
            strokeOpacity="0.18"
            strokeWidth={Math.max(2, s.w * 0.28)}
            fill="none"
            strokeLinecap="round"
          />
        </svg>
      ))}
    </>
  );
}

function Fireflies({ color, seed, staticMode }: { color: string; seed: number; staticMode: boolean }) {
  const rng = mulberry32(seed * 911 + 17);
  const flies = Array.from({ length: 10 }, () => ({
    x: 6 + rng() * 88,
    y: 16 + rng() * 64,
    dur: 2.8 + rng() * 2.6,
    delay: rng() * 4,
    s: 3 + rng() * 3.2,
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
            boxShadow: `0 0 ${f.s * 2.8}px ${f.s * 0.7}px ${color}66`,
            opacity: staticMode ? 0.45 : undefined,
            animation: staticMode ? undefined : `firefly ${f.dur}s ease-in-out ${f.delay}s infinite`,
          }}
        />
      ))}
    </>
  );
}

function AnglerLure({ color, staticMode }: { color: string; staticMode: boolean }) {
  return (
    <div
      className="pointer-events-none absolute right-[6%] top-0"
      style={{
        animation: staticMode ? undefined : "lure-sway 5.5s ease-in-out infinite",
        transformOrigin: "50% 0%",
      }}
    >
      <svg width="106" height="215" viewBox="0 0 120 250" aria-hidden="true">
        <path d="M60 0 C 40 60, 85 110, 60 170" stroke="#2c4a58" strokeWidth="3" fill="none" opacity="0.7" />
        <circle cx="60" cy="185" r="24" fill={color} opacity="0.1" />
        <circle cx="60" cy="185" r="14" fill={color} opacity="0.22" />
        <circle cx="60" cy="185" r="8.2" fill={color} opacity="0.88" />
        <circle cx="57" cy="182" r="2.6" fill="#ffffff" opacity="0.95" />
        <path d="M50 199 l4 7 M60 202 l1 8 M70 199 l-3 7" stroke="#cfeef0" strokeWidth="1.6" opacity="0.5" strokeLinecap="round" />
      </svg>
    </div>
  );
}

/* ---------- celestials & sky furniture ---------- */

function Sun({ color, low, staticMode }: { color: string; low: boolean; staticMode: boolean }) {
  if (low) {
    return (
      <div
        className="pointer-events-none absolute right-[6%] h-28 w-28 sm:h-36 sm:w-36"
        style={{ top: "max(64px, 11%)" }}
      >
        <svg
          className={staticMode ? "absolute inset-0 h-full w-full" : "sun-breathe absolute inset-0 h-full w-full"}
          viewBox="0 0 140 140"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="sun-low-glow">
              <stop offset="0%" stopColor="#fff8d6" stopOpacity="0.9" />
              <stop offset="35%" stopColor={color} stopOpacity="0.48" />
              <stop offset="72%" stopColor={color} stopOpacity="0.14" />
              <stop offset="100%" stopColor={color} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="70" cy="70" r="68" fill="url(#sun-low-glow)" />
        </svg>
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 140 140" aria-hidden="true">
          <defs>
            <radialGradient id="sun-low-body" cx="0.42" cy="0.38" r="0.85">
              <stop offset="0%" stopColor="#fffbe8" />
              <stop offset="56%" stopColor={color} />
              <stop offset="100%" stopColor="#e58c1c" />
            </radialGradient>
          </defs>
          <circle cx="70" cy="70" r="30" fill="url(#sun-low-body)" />
          <circle cx="70" cy="70" r="30" fill="none" stroke="rgba(255,255,255,0.48)" strokeWidth="1.8" />
          <ellipse cx="60" cy="60" rx="9" ry="5.5" fill="rgba(255,255,255,0.45)" transform="rotate(-20 60 60)" />
        </svg>
      </div>
    );
  }
  return (
    <div
      className="pointer-events-none absolute right-3 h-[84px] w-[84px] sm:right-8 sm:h-[116px] sm:w-[116px]"
      style={{ top: "max(62px, 6.5%)" }}
    >
      <svg
        className={staticMode ? "absolute inset-0 h-full w-full" : "sun-breathe absolute inset-0 h-full w-full"}
        viewBox="0 0 140 140"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="sun-halo">
            <stop offset="0%" stopColor="#fffdf0" stopOpacity="0.95" />
            <stop offset="34%" stopColor={color} stopOpacity="0.45" />
            <stop offset="70%" stopColor={color} stopOpacity="0.13" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="70" cy="70" r="68" fill="url(#sun-halo)" />
      </svg>
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 140 140" aria-hidden="true">
        <defs>
          <radialGradient id="sun-body" cx="0.42" cy="0.38" r="0.85">
            <stop offset="0%" stopColor="#fffef5" />
            <stop offset="52%" stopColor="#ffecaa" />
            <stop offset="100%" stopColor={color} />
          </radialGradient>
        </defs>
        <circle cx="70" cy="70" r="24" fill="url(#sun-body)" />
        <circle cx="70" cy="70" r="24" fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="1.6" />
      </svg>
    </div>
  );
}

function Moon({ color, left }: { color: string; left: boolean }) {
  return (
    <div
      className={`pointer-events-none absolute ${left ? "left-[7%]" : "right-[7%]"}`}
      style={{ top: "max(62px, 7%)" }}
    >
      <div
        className="absolute -inset-10 rounded-full"
        style={{ background: `radial-gradient(circle, ${color}46 0%, ${color}16 42%, transparent 72%)` }}
      />
      <svg width="66" height="66" viewBox="0 0 74 74" aria-hidden="true">
        <defs>
          <radialGradient id="moon-body" cx="0.38" cy="0.35" r="0.82">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="58%" stopColor={color} />
            <stop offset="100%" stopColor={color} stopOpacity="0.86" />
          </radialGradient>
        </defs>
        <circle cx="37" cy="37" r="25" fill="url(#moon-body)" />
        <circle cx="29" cy="29" r="4.2" fill="#00000016" />
        <circle cx="42" cy="44" r="3.2" fill="#00000014" />
        <circle cx="33" cy="48" r="2.2" fill="#00000012" />
        <path d="M54 18 A 25 25 0 0 1 54 56 A 31 31 0 0 0 54 18 Z" fill="#04101c" opacity="0.48" />
      </svg>
    </div>
  );
}

/**
 * Aspect-preserving circular starfield so stars stay razor-round on tall 9:19–9:32 mobile phones.
 */
function Stars({ seed, staticMode }: { seed: number; staticMode: boolean }) {
  const rng = mulberry32(seed * 1337 + 5);
  const stars = Array.from({ length: 58 }, () => ({
    x: rng() * 600,
    y: rng() * 440,
    r: 0.7 + rng() * 1.45,
    diamond: rng() < 0.14,
    tw: rng() < 0.45,
    delay: rng() * 3.4,
    opacity: 0.38 + rng() * 0.5,
  }));
  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full"
      viewBox="0 0 600 600"
      preserveAspectRatio="xMidYMin slice"
      aria-hidden="true"
    >
      {stars.map((s, i) =>
        s.diamond ? (
          <path
            key={i}
            d={`M${s.x} ${s.y - s.r * 3.2} Q ${s.x + 0.5} ${s.y - 0.5} ${s.x + s.r * 3.2} ${s.y} Q ${s.x + 0.5} ${s.y + 0.5} ${s.x} ${s.y + s.r * 3.2} Q ${s.x - 0.5} ${s.y + 0.5} ${s.x - s.r * 3.2} ${s.y} Q ${s.x - 0.5} ${s.y - 0.5} ${s.x} ${s.y - s.r * 3.2} Z`}
            fill="#ffffff"
            opacity={staticMode || !s.tw ? s.opacity : undefined}
            className={!staticMode && s.tw ? "star-tw" : undefined}
            style={!staticMode && s.tw ? { animationDelay: `${s.delay}s` } : undefined}
          />
        ) : (
          <circle
            key={i}
            cx={s.x}
            cy={s.y}
            r={s.r}
            fill="#ffffff"
            opacity={staticMode || !s.tw ? s.opacity : undefined}
            className={!staticMode && s.tw ? "star-tw" : undefined}
            style={!staticMode && s.tw ? { animationDelay: `${s.delay}s` } : undefined}
          />
        ),
      )}
    </svg>
  );
}

/* ---------- 3-tier portrait-centered depth horizon silhouettes ---------- */

const HORIZONS: Record<string, { far: string; back: string; front: string }> = {
  hills: {
    far: "M-40 320 C 120 140, 320 92, 520 148 C 660 186, 770 110, 960 132 C 1090 148, 1180 112, 1240 94 L1240 320 Z",
    back: "M-40 320 C 140 166, 390 128, 610 184 C 770 226, 940 158, 1240 134 L1240 320 Z",
    front: "M-40 320 C 200 228, 430 198, 660 236 C 860 268, 1050 228, 1240 206 L1240 320 Z",
  },
  waves: {
    far: "M-40 320 L-40 186 Q 90 148 220 184 T 480 180 T 740 182 T 1000 180 T 1260 184 L1260 320 Z",
    back: "M-40 320 L-40 222 Q 70 182 180 220 T 400 218 T 620 220 T 840 218 T 1060 220 T 1280 218 L1280 320 Z",
    front: "M-40 320 L-40 258 Q 85 224 210 256 T 460 254 T 710 256 T 960 254 T 1260 256 L1260 320 Z",
  },
  dunes: {
    far: "M-40 320 C 170 158, 410 198, 620 156 C 800 120, 990 174, 1240 142 L1240 320 Z",
    back: "M-40 320 C 200 188, 450 238, 690 198 C 880 166, 1080 212, 1240 186 L1240 320 Z",
    front: "M-40 320 C 160 248, 430 282, 680 246 C 910 214, 1110 264, 1240 242 L1240 320 Z",
  },
  reef: {
    far: "M-40 320 L-40 204 Q 70 130 170 184 Q 260 228 360 162 Q 460 108 560 174 Q 650 224 750 156 Q 850 104 950 176 Q 1060 222 1160 164 L1240 192 L1240 320 Z",
    back: "M-40 320 L-40 232 Q 40 168 120 218 Q 200 264 290 198 Q 380 148 470 212 Q 560 264 650 196 Q 740 146 830 214 Q 920 264 1010 200 Q 1100 154 1190 216 L1240 230 L1240 320 Z",
    front: "M-40 320 L-40 266 Q 60 218 150 258 Q 240 294 340 248 Q 440 210 540 256 Q 630 292 730 248 Q 830 210 930 258 Q 1030 294 1130 252 L1240 272 L1240 320 Z",
  },
  crystals: {
    far: "M-40 320 L70 162 L175 320 L275 112 L385 320 L485 138 L585 320 L660 88 L765 320 L860 134 L970 320 L1080 116 L1185 320 L1240 180 L1240 320 Z",
    back: "M-40 320 L50 198 L145 320 L245 154 L345 320 L455 186 L555 320 L655 138 L770 320 L875 180 L975 320 L1085 156 L1185 320 L1240 220 L1240 320 Z",
    front: "M-40 320 L35 248 L125 320 L225 224 L325 320 L435 244 L540 320 L645 210 L765 320 L880 238 L990 320 L1100 226 L1200 320 L1240 270 L1240 320 Z",
  },
  ridge: {
    far: "M-40 320 L95 156 L220 226 L360 124 L485 212 L615 112 L750 214 L885 132 L1015 216 L1145 148 L1240 198 L1240 320 Z",
    back: "M-40 320 L80 194 L200 256 L330 168 L460 246 L595 174 L735 256 L870 184 L1005 248 L1140 192 L1240 232 L1240 320 Z",
    front: "M-40 320 L110 246 L250 286 L410 234 L570 280 L725 236 L885 284 L1045 240 L1185 280 L1240 262 L1240 320 Z",
  },
  teeth: {
    far: "M-40 320 L40 148 L110 320 L195 112 L270 320 L360 156 L435 320 L525 104 L605 320 L685 138 L765 320 L850 112 L935 320 L1020 154 L1105 320 L1185 128 L1240 220 L1240 320 Z",
    back: "M-40 320 L30 188 L95 320 L170 156 L240 320 L320 194 L390 320 L475 152 L555 320 L635 188 L715 320 L795 158 L875 320 L955 194 L1035 320 L1115 162 L1190 320 L1240 236 L1240 320 Z",
    front: "M-40 320 L25 242 L80 320 L150 218 L215 320 L285 246 L350 320 L425 222 L495 320 L565 250 L635 320 L710 226 L780 320 L850 250 L920 320 L995 230 L1065 320 L1135 254 L1205 320 L1240 278 L1240 320 Z",
  },
  cavern: {
    far: "M-40 320 L-40 110 L55 184 L140 96 L230 176 L330 88 L425 174 L525 94 L625 178 L720 92 L820 180 L915 102 L1015 182 L1110 98 L1240 166 L1240 320 Z",
    back: "M-40 320 L-40 192 C 110 156, 260 216, 430 188 C 590 162, 710 220, 870 192 C 1010 168, 1140 208, 1240 186 L1240 320 Z",
    front: "M-40 320 L-40 248 C 140 220, 300 268, 470 244 C 630 222, 770 272, 930 246 C 1070 224, 1160 258, 1240 242 L1240 320 Z",
  },
  tentacles: {
    far: "M-40 320 Q 75 280 105 198 Q 124 142 100 108 Q 144 126 138 184 Q 134 248 195 284 L 285 320 Q 380 278 408 192 Q 428 134 402 98 Q 448 118 442 178 Q 436 244 498 282 L 585 320 Q 675 276 704 188 Q 726 130 700 94 Q 748 114 742 176 Q 736 244 798 282 L 885 320 Q 980 278 1008 194 Q 1028 136 1002 100 Q 1048 118 1042 180 Q 1036 246 1098 284 L 1240 320 Z",
    back: "M-40 320 Q 50 296 76 226 Q 92 172 72 138 Q 112 154 108 212 Q 106 270 162 296 L 240 320 Q 315 292 338 224 Q 356 174 334 142 Q 376 158 372 214 Q 368 272 426 296 L 510 320 Q 585 290 608 220 Q 626 168 604 134 Q 648 150 644 210 Q 640 270 698 296 L 780 320 Q 855 292 878 224 Q 896 172 874 138 Q 918 154 914 212 Q 910 270 968 296 L 1050 320 Q 1125 292 1148 226 Q 1166 174 1144 140 Q 1186 156 1182 214 L 1240 320 Z",
    front: "M-40 320 C 110 278, 250 300, 410 280 C 570 262, 730 296, 890 278 C 1030 262, 1150 290, 1240 274 L1240 320 Z",
  },
};

function HorizonSvg({
  scene,
  accent,
  accent2,
  darkMode,
  staticMode,
}: {
  scene: SceneConfig;
  accent: string;
  accent2: string;
  darkMode: boolean;
  staticMode: boolean;
}) {
  const h = HORIZONS[scene.horizon];
  // Carefully distributed so 4 props sit inside the 9:16 mobile portrait center window (x=420..780)
  // while the outer 3 balance desktop & ultrawide screens.
  const gumdropPos = [
    { x: 432, y: 192 },
    { x: 526, y: 204 },
    { x: 676, y: 214 },
    { x: 766, y: 220 },
    { x: 256, y: 202 },
    { x: 924, y: 212 },
    { x: 1068, y: 196 },
  ];

  const crystalFacets = [
    { pts: "485,138 518,248 485,248" },
    { pts: "660,88 708,256 660,256" },
    { pts: "655,138 692,278 655,278" },
    { pts: "275,112 315,248 275,248" },
    { pts: "860,134 898,258 860,258" },
  ];

  return (
    <svg
      className="pointer-events-none absolute inset-x-0 bottom-0 w-full overflow-visible"
      viewBox="0 0 1200 320"
      preserveAspectRatio="xMidYMax slice"
      style={{ height: "clamp(124px, 34vh, 295px)" }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="hor-far" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={scene.horizonAHi} stopOpacity={darkMode ? "0.42" : "0.52"} />
          <stop offset="100%" stopColor={scene.horizonA} stopOpacity={darkMode ? "0.24" : "0.34"} />
        </linearGradient>
        <linearGradient id="hor-back" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={scene.horizonAHi} />
          <stop offset="32%" stopColor={scene.horizonA} />
          <stop offset="100%" stopColor={scene.horizonA} />
        </linearGradient>
        <linearGradient id="hor-front" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={scene.horizonBHi} />
          <stop offset="30%" stopColor={scene.horizonB} />
          <stop offset="100%" stopColor={scene.horizonB} />
        </linearGradient>
        <linearGradient id="crystal-facet" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.46" />
          <stop offset="65%" stopColor={scene.horizonAHi} stopOpacity="0.16" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Tier 1: Far atmospheric depth silhouette */}
      <path d={h.far} fill="url(#hor-far)" />

      {/* Tier 2: Mid-ground gradient terrain + soft top rim */}
      <path d={h.back} fill="url(#hor-back)" />
      <path
        d={h.back}
        fill="none"
        stroke={darkMode ? accent : scene.horizonAHi}
        strokeWidth={darkMode ? "4.5" : "6.5"}
        strokeLinecap="round"
        opacity={darkMode ? "0.38" : "0.62"}
      />

      {/* Faceted specular bevels on crystal spires */}
      {scene.horizon === "crystals" &&
        crystalFacets.map((f, i) => <polygon key={i} points={f.pts} fill="url(#crystal-facet)" />)}

      {/* Shimmering sun reflection ripples on coastal wave worlds */}
      {scene.horizon === "waves" && (
        <g opacity="0.68">
          {[
            { cx: 615, cy: 234, rx: 46, d: "0s" },
            { cx: 602, cy: 254, rx: 62, d: "0.9s" },
            { cx: 628, cy: 274, rx: 38, d: "1.8s" },
            { cx: 488, cy: 244, rx: 32, d: "1.3s" },
            { cx: 742, cy: 248, rx: 34, d: "2.1s" },
          ].map((r, i) => (
            <ellipse
              key={i}
              cx={r.cx}
              cy={r.cy}
              rx={r.rx}
              ry="3.2"
              fill={scene.celestial === "sunLow" ? accent2 : "#ffffff"}
              className={staticMode ? undefined : "water-glint"}
              style={staticMode ? { opacity: 0.42 } : { animationDelay: r.d }}
            />
          ))}
        </g>
      )}

      {/* Tier 3: Foreground grounded contour + luminous top rim */}
      <path d={h.front} fill="url(#hor-front)" />
      <path
        d={h.front}
        fill="none"
        stroke={scene.horizonBHi}
        strokeWidth="7"
        strokeLinecap="round"
        opacity={darkMode ? "0.42" : "0.68"}
      />

      {/* Delicate reef sea-fans grounded low along coral shelves */}
      {scene.horizon === "reef" && (
        <g opacity="0.48" stroke={accent2} strokeWidth="2.8" fill="none" strokeLinecap="round">
          {[
            { x: 468, y: 264, s: 0.9 },
            { x: 608, y: 276, s: 1.05 },
            { x: 742, y: 262, s: 0.85 },
          ].map((c, i) => (
            <g key={i} transform={`translate(${c.x} ${c.y}) scale(${c.s})`}>
              <path d="M0 0 C -2 -14 -10 -22 -16 -28 M0 -6 C 2 -18 10 -24 15 -30 M0 -10 L 0 -32" />
            </g>
          ))}
        </g>
      )}

      {/* Candy meadow lollipops & wildflowers (anchored low, swaying softly in breeze) */}
      {scene.gumdrops?.map((gdot, i) => {
        const p = gumdropPos[i];
        if (!p) return null;
        const s = i % 2 === 0 ? 0.96 : 0.84;
        return (
          <g key={i} transform={`translate(${p.x} ${p.y}) scale(${s})`}>
            <g className={staticMode ? undefined : "flora-sway"} style={{ animationDelay: `${i * 0.55}s` }}>
              {i % 2 === 0 ? (
                <g>
                  <ellipse cx="0" cy="2" rx="8" ry="2.6" fill="rgba(46,12,50,0.16)" />
                  <rect x="-1.7" y="-29" width="3.4" height="30" rx="1.7" fill="#fdf3f7" stroke="#241030" strokeWidth="1.5" />
                  <circle cx="0" cy="-38" r="10.8" fill={gdot.c} stroke="#241030" strokeWidth="2.3" />
                  <path
                    d="M 5.8 -38 A 5.8 5.8 0 1 1 -5.8 -38 A 3.8 3.8 0 1 1 2 -38 A 1.8 1.8 0 1 1 -1.8 -38"
                    fill="none"
                    stroke="rgba(255,255,255,0.82)"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                  />
                  <circle cx="-3.8" cy="-42.2" r="1.9" fill="rgba(255,255,255,0.88)" />
                </g>
              ) : (
                <g>
                  <ellipse cx="0" cy="1.5" rx="6.5" ry="2.2" fill="rgba(46,12,50,0.14)" />
                  <path d="M0 0 C -1.5 -8 1.5 -15 0 -21" stroke="#2f9e58" strokeWidth="2.6" fill="none" strokeLinecap="round" />
                  <path d="M0 -9 C -5 -11 -8 -8 -9 -5 C -5 -4 -2 -6 0 -9 Z" fill="#3fae62" stroke="#241030" strokeWidth="1.2" />
                  {Array.from({ length: 6 }, (_, k) => (
                    <ellipse
                      key={k}
                      cx="0"
                      cy="-31"
                      rx="3.5"
                      ry="5.4"
                      fill={gdot.c}
                      stroke="#241030"
                      strokeWidth="1.4"
                      transform={`rotate(${k * 60} 0 -25)`}
                    />
                  ))}
                  <circle cx="0" cy="-25" r="3.6" fill="#ffd23f" stroke="#241030" strokeWidth="1.4" />
                </g>
              )}
            </g>
          </g>
        );
      })}
    </svg>
  );
}

/* ---------- theme-matched bottle shelf ---------- */

export function BiomeShelf({ style, accent }: { style: ShelfStyle; accent: string }) {
  if (style === "dock") {
    return (
      <div className="pointer-events-none flex w-full max-w-xl flex-col items-center">
        <div
          className="h-2.5 w-[82%] rounded-full border-2 border-[#382010]"
          style={{
            background: "linear-gradient(180deg, #c28452 0%, #8c552b 58%, #633818 100%)",
            boxShadow: "0 4px 12px rgba(10,4,14,0.34), inset 0 1px 0 rgba(255,226,184,0.45)",
          }}
        />
      </div>
    );
  }
  if (style === "coral") {
    return (
      <div className="pointer-events-none flex w-full max-w-xl flex-col items-center">
        <div
          className="h-2.5 w-[82%] rounded-full border-2"
          style={{
            borderColor: "rgba(10,36,48,0.7)",
            background: `linear-gradient(180deg, ${accent}62 0%, rgba(12,56,74,0.86) 100%)`,
            boxShadow: "0 5px 14px rgba(2,12,20,0.4), inset 0 1px 0 rgba(255,255,255,0.32)",
          }}
        />
      </div>
    );
  }
  if (style === "crystal") {
    return (
      <div className="pointer-events-none flex w-full max-w-xl flex-col items-center">
        <div
          className="h-2.5 w-[82%] rounded-full border-2"
          style={{
            borderColor: "rgba(224,205,255,0.6)",
            background:
              "linear-gradient(90deg, rgba(168,144,208,0.48), rgba(246,240,255,0.72), rgba(168,144,208,0.48))",
            boxShadow: "0 5px 14px rgba(18,8,36,0.4), inset 0 1px 0 rgba(255,255,255,0.72)",
          }}
        />
      </div>
    );
  }
  if (style === "obsidian") {
    return (
      <div className="pointer-events-none flex w-full max-w-xl flex-col items-center">
        <div
          className="h-2.5 w-[82%] rounded-full border-2"
          style={{
            borderColor: `${accent}5a`,
            background: "linear-gradient(180deg, rgba(30,48,68,0.92) 0%, rgba(10,16,26,0.96) 100%)",
            boxShadow: `0 5px 14px rgba(0,0,0,0.6), inset 0 1px 0 ${accent}52`,
          }}
        />
      </div>
    );
  }
  // cloud shelf (Chapter 1 Candy Meadow)
  return (
    <div className="pointer-events-none flex w-full max-w-xl flex-col items-center">
      <div className="h-2.5 w-[78%] rounded-full bg-white/46 shadow-[0_5px_12px_rgba(32,12,48,0.14),inset_0_1px_0_rgba(255,255,255,0.75)]" />
    </div>
  );
}

/* ---------- the whole mobile-first atmospheric scene ---------- */

export default function ChapterScene({
  theme,
  seed,
  reducedMotion = false,
}: {
  theme: ChapterTheme;
  seed: number;
  reducedMotion?: boolean;
}) {
  const s = theme.scene;
  const isUnderwater =
    theme.ambience === "abyss" ||
    s.horizon === "reef" ||
    s.deco === "fish" ||
    s.deco === "kelp" ||
    s.deco === "jellies";
  const isEmberWorld = s.particles.kind === "ember";
  const showSparkles = Boolean(s.sparkles || s.horizon === "crystals");

  return (
    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
      {/* Crisp aspect-safe starfield */}
      {s.stars && <Stars seed={seed} staticMode={reducedMotion} />}

      {/* Soft bioluminescent aurora wash on dark & deep biomes */}
      {theme.darkMode && (
        <AuroraRibbons accent={theme.accent} accent2={theme.accent2} staticMode={reducedMotion} />
      )}

      {/* Celestials */}
      {s.celestial === "sun" && <Sun color={s.celestialColor} low={false} staticMode={reducedMotion} />}
      {s.celestial === "sunLow" && <Sun color={s.celestialColor} low staticMode={reducedMotion} />}
      {s.celestial === "moon" && <Moon color={s.celestialColor} left={!!s.moonLeft} />}

      {/* Feathered volumetric sunlight / underwater caustic shafts */}
      {s.beams && (
        <>
          <div
            className="absolute left-[6%] top-[-18%] h-[78%] w-28"
            style={{
              background: `linear-gradient(90deg, transparent 0%, ${s.beams.color} 48%, transparent 100%)`,
              maskImage: "linear-gradient(180deg, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.45) 58%, transparent 100%)",
              WebkitMaskImage: "linear-gradient(180deg, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.45) 58%, transparent 100%)",
              transform: "rotate(16deg)",
              opacity: 0.72,
              animation: reducedMotion ? undefined : "beam-sway 9.5s ease-in-out infinite",
            }}
          />
          <div
            className="absolute left-[42%] top-[-20%] h-[72%] w-24"
            style={{
              background: `linear-gradient(90deg, transparent 0%, ${s.beams.color} 50%, transparent 100%)`,
              maskImage: "linear-gradient(180deg, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.35) 55%, transparent 100%)",
              WebkitMaskImage: "linear-gradient(180deg, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.35) 55%, transparent 100%)",
              transform: "rotate(14deg)",
              opacity: 0.56,
              animation: reducedMotion ? undefined : "beam-sway 13s ease-in-out infinite 2.4s",
            }}
          />
          <div
            className="absolute right-[10%] top-[-18%] h-[68%] w-20"
            style={{
              background: `linear-gradient(90deg, transparent 0%, ${s.beams.color} 50%, transparent 100%)`,
              maskImage: "linear-gradient(180deg, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.4) 55%, transparent 100%)",
              WebkitMaskImage: "linear-gradient(180deg, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.4) 55%, transparent 100%)",
              transform: "rotate(15deg)",
              opacity: 0.64,
              animation: reducedMotion ? undefined : "beam-sway 11.5s ease-in-out infinite 1.2s",
            }}
          />
        </>
      )}

      {/* Multi-puff painterly clouds in upper sky */}
      {s.clouds &&
        Array.from({ length: s.clouds.count }, (_, i) => (
          <Cloud
            key={i}
            top={`${6 + i * 8}%`}
            scale={1.06 - i * 0.2}
            duration={88 + i * 28}
            delay={-(18 + i * 26)}
            opacity={s.clouds!.opacity - i * 0.1}
            color={s.clouds!.color}
            shade={s.clouds!.shade}
            staticMode={reducedMotion}
          />
        ))}

      {/* Subtle atmospheric horizon mist glow bridging tall portrait sky to terrain */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-[10%] h-[30%]"
        style={{
          background: isEmberWorld
            ? `radial-gradient(85% 90% at 50% 100%, ${theme.accent}42 0%, transparent 72%)`
            : theme.darkMode
              ? `radial-gradient(90% 88% at 50% 100%, ${theme.accent}24 0%, transparent 74%)`
              : `radial-gradient(95% 88% at 50% 100%, ${s.horizonAHi}48 0%, transparent 76%)`,
        }}
      />

      {/* Ambient underwater pearl bubbles */}
      {isUnderwater && (
        <UnderwaterBubbles
          color={theme.darkMode ? theme.accent : "#ffffff"}
          seed={seed}
          staticMode={reducedMotion}
        />
      )}

      {/* Crystal / vault twinkling mineral glints */}
      {showSparkles && (
        <SparkleField
          color={s.sparkleColor ?? theme.accent2}
          seed={seed}
          staticMode={reducedMotion}
        />
      )}

      {/* Biome-specific ambient wildlife / props */}
      {s.deco === "balloons" && (
        <>
          <Balloon left="2%" color="#ff5ea8" dark="#c22f72" duration={58} delay={-14} staticMode={reducedMotion} />
          <Balloon left="91%" color="#a4e63d" dark="#6aa312" duration={70} delay={-40} staticMode={reducedMotion} />
        </>
      )}
      {s.deco === "gulls" && <Gulls color={s.decoColor} staticMode={reducedMotion} />}
      {s.deco === "fish" && <Fish color={s.decoColor} staticMode={reducedMotion} />}
      {s.deco === "jellies" && <Jellies color={s.decoColor} staticMode={reducedMotion} />}
      {s.deco === "kelp" && <KelpStrands color={s.decoColor} staticMode={reducedMotion} />}
      {s.deco === "fireflies" && <Fireflies color={s.decoColor} seed={seed} staticMode={reducedMotion} />}
      {s.deco === "lure" && <AnglerLure color={s.decoColor} staticMode={reducedMotion} />}

      {/* 3-tier portrait-centered depth horizon */}
      <HorizonSvg
        scene={s}
        accent={theme.accent}
        accent2={theme.accent2}
        darkMode={theme.darkMode}
        staticMode={reducedMotion}
      />

      {/* Lightning flash on storm shelves (respects reducedMotion) */}
      {s.flash && !reducedMotion && <div className="storm-flash absolute inset-0 bg-white" />}
    </div>
  );
}
