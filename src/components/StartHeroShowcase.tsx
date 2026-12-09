import { NaturalCloud } from "./NaturalCloud";

/**
 * StartScreen hero artwork & MascotMark:
 * - Embeds the shared 3:4 Pourfect: Water Sort illustration directly
 *   (`/assets/aistudio/image_c8c8ddee.png`) with feathered edges and exact
 *   sampled sky gradient stops so it blends seamlessly edge-to-edge on every
 *   desktop and mobile aspect ratio without seams, boxes, or clashing overlays.
 * - Preserves `MascotMark` for compact UI badges and boot branding.
 */

export const START_HERO_ART_SRC = "/assets/aistudio/image_c8c8ddee.png";

/**
 * Exact vertical sky gradient sampled from `/public/assets/aistudio/image_c8c8ddee.png`
 * and mapped to the 844px logical stage so every pixel along the artwork edges
 * matches the full-bleed viewport backdrop seamlessly.
 */
export const START_SKY_GRADIENT =
  "linear-gradient(180deg, #51b1ed 0%, #54b4f1 8.5%, #5bbaf0 15.5%, #70c4f3 25.5%, #7eccf3 32.5%, #8cd0f3 39.2%, #9dd9f5 46%, #b0def5 52.8%, #c3e5ee 59.6%, #cfe9ea 63%, #d7e8e2 66.5%, #dce6df 70%, #e1eae3 85%, #e6efe8 100%)";

export function MascotMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 74"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <filter id="mascot-shadow" x="-20%" y="-15%" width="145%" height="145%">
          <feDropShadow dx="0" dy="4" stdDeviation="3.2" floodColor="#183266" floodOpacity="0.34" />
        </filter>
        <clipPath id="mascot-inner-clip">
          <path d="M25 13.5 H39 V21 C39 25.5 51 28 51 37.5 V54 C51 60.5 46 65 39.5 65 H24.5 C18 65 13 60.5 13 54 V37.5 C13 28 25 25.5 25 21 Z" />
        </clipPath>
        <linearGradient id="mascot-glass-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#e8f6ff" stopOpacity="0.72" />
          <stop offset="50%" stopColor="#c4e4ff" stopOpacity="0.36" />
          <stop offset="100%" stopColor="#a7c4f0" stopOpacity="0.58" />
        </linearGradient>
        <linearGradient id="mascot-pink" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#e63587" />
          <stop offset="38%" stopColor="#ff63ad" />
          <stop offset="72%" stopColor="#ff4c9c" />
          <stop offset="100%" stopColor="#d92979" />
        </linearGradient>
        <radialGradient id="mascot-lime" cx="46%" cy="54%" r="58%">
          <stop offset="0%" stopColor="#d4ff5e" />
          <stop offset="58%" stopColor="#86e835" />
          <stop offset="100%" stopColor="#4ec219" />
        </radialGradient>
        <linearGradient id="mascot-rim-stroke" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="45%" stopColor="#b5d3f8" stopOpacity="0.88" />
          <stop offset="100%" stopColor="#6c82bd" stopOpacity="0.82" />
        </linearGradient>
      </defs>

      <g filter="url(#mascot-shadow)">
        {/* Translucent glass backing */}
        <path
          d="M24 12.5 H40 V20.5 C40 25.5 52.5 28 52.5 38 V54.5 C52.5 61.8 46.8 66.5 39.5 66.5 H24.5 C17.2 66.5 11.5 61.8 11.5 54.5 V38 C11.5 28 24 25.5 24 20.5 Z"
          fill="url(#mascot-glass-bg)"
        />

        {/* Liquids inside crystal bottle */}
        <g clipPath="url(#mascot-inner-clip)">
          <rect x="10" y="38" width="44" height="30" fill="url(#mascot-lime)" />
          <rect x="10" y="29" width="44" height="12" fill="url(#mascot-pink)" />
          <ellipse cx="32" cy="29.5" rx="20" ry="3.6" fill="#ff94c8" />
          <ellipse cx="32" cy="29.2" rx="13" ry="1.8" fill="#ffd1e9" opacity="0.8" />
          <ellipse cx="32" cy="40.5" rx="21" ry="3.2" fill="#b4ff5c" opacity="0.82" />

          {/* Kawaii face */}
          <circle cx="25.2" cy="49.5" r="2.7" fill="#1e1430" />
          <circle cx="38.8" cy="49.5" r="2.7" fill="#1e1430" />
          <circle cx="24.2" cy="48.5" r="1.0" fill="#ffffff" />
          <circle cx="37.8" cy="48.5" r="1.0" fill="#ffffff" />
          <ellipse cx="19.8" cy="53.6" rx="2.7" ry="1.6" fill="#ff5b9e" opacity="0.65" />
          <ellipse cx="44.2" cy="53.6" rx="2.7" ry="1.6" fill="#ff5b9e" opacity="0.65" />
          <path
            d="M27.4 54.4 C29.4 58.2 34.6 58.2 36.6 54.4"
            stroke="#1e1430"
            strokeWidth="2.4"
            strokeLinecap="round"
            fill="none"
          />

          {/* Soft inner glass reflection streaks */}
          <path
            d="M16.5 34 C15.8 42 15.8 51 17 57"
            stroke="rgba(255,255,255,0.68)"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M47.5 36 C48.2 44 48.2 51 47 56.5"
            stroke="rgba(255,255,255,0.42)"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>

        {/* Crystal outer contour + specular highlights */}
        <path
          d="M24 12.5 H40 V20.5 C40 25.5 52.5 28 52.5 38 V54.5 C52.5 61.8 46.8 66.5 39.5 66.5 H24.5 C17.2 66.5 11.5 61.8 11.5 54.5 V38 C11.5 28 24 25.5 24 20.5 Z"
          stroke="url(#mascot-rim-stroke)"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path
          d="M16 36 C16 30 22 27 25.5 22.5"
          stroke="rgba(255,255,255,0.88)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M20 62.5 Q32 65.5 44 62.5"
          stroke="rgba(255,255,255,0.72)"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <rect
          x="20.5"
          y="7"
          width="23"
          height="6.2"
          rx="3.1"
          fill="rgba(235,248,255,0.72)"
          stroke="url(#mascot-rim-stroke)"
          strokeWidth="1.8"
        />
        <ellipse cx="32" cy="8.8" rx="9" ry="1.6" fill="rgba(255,255,255,0.9)" />
      </g>
    </svg>
  );
}

export function StartHeroArtwork({
  chapterIndex,
  chapterName,
}: {
  chapterIndex: number;
  chapterName: string;
}) {
  return (
    <div
      data-start-hero-art="true"
      className="relative mt-[14px] h-[573px] w-[430px] shrink-0 select-none"
    >
      <h1 className="sr-only">POURFECT: Water Sort</h1>
      <span data-start-subtitle="true" className="sr-only">
        WATER SORT · Ch. {chapterIndex} · {chapterName}
      </span>

      <div
        className="relative z-10 h-full w-full overflow-hidden"
        style={{
          maskImage:
            "linear-gradient(90deg, transparent 0%, #000 4.5%, #000 95.5%, transparent 100%), linear-gradient(180deg, transparent 0%, #000 2%, #000 91%, transparent 100%)",
          WebkitMaskImage:
            "linear-gradient(90deg, transparent 0%, #000 4.5%, #000 95.5%, transparent 100%), linear-gradient(180deg, transparent 0%, #000 2%, #000 91%, transparent 100%)",
          maskComposite: "intersect",
          WebkitMaskComposite: "source-in",
        }}
      >
        <img
          src={START_HERO_ART_SRC}
          alt="Pourfect: Water Sort — Crystal bottles pouring golden liquid"
          draggable={false}
          decoding="async"
          fetchPriority="high"
          referrerPolicy="no-referrer"
          className="pointer-events-none block h-full w-full object-cover"
        />

        {/* Exact vertical sky-matched patches cleanly remove the cropped side half-clouds & blurry top cloud without touching confetti, stars, or logo outline */}
        <svg
          aria-hidden="true"
          viewBox="0 0 430 573"
          className="pointer-events-none absolute inset-0 h-full w-full"
          fill="none"
        >
          <defs>
            <linearGradient id="sky-patch-top" x1="0" y1="10" x2="0" y2="60" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#53b2ef" />
              <stop offset="56%" stopColor="#53b3f0" />
              <stop offset="82%" stopColor="#57b4f1" />
              <stop offset="100%" stopColor="#59b6f2" />
            </linearGradient>
            <linearGradient id="sky-patch-left" x1="0" y1="134" x2="0" y2="202" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#61bff3" />
              <stop offset="32%" stopColor="#64c0f3" />
              <stop offset="56%" stopColor="#67c3f4" />
              <stop offset="78%" stopColor="#6dc3f4" />
              <stop offset="100%" stopColor="#72c4f3" />
            </linearGradient>
            <linearGradient id="sky-patch-right" x1="0" y1="160" x2="0" y2="232" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#65c1f3" />
              <stop offset="36%" stopColor="#6dc3f4" />
              <stop offset="62%" stopColor="#72c4f3" />
              <stop offset="82%" stopColor="#75c6f3" />
              <stop offset="100%" stopColor="#7ac8ef" />
            </linearGradient>
            <filter id="sky-patch-feather" x="-15%" y="-15%" width="130%" height="130%">
              <feGaussianBlur stdDeviation="2.6" />
            </filter>
            {/* Exact hairline contour hugging the upper purple rim of R·F·E·C in POURFECT (keeps every logo pixel untouched while tucking the top cloud naturally behind) */}
            <clipPath id="above-logo-clip">
              <path d="M 204 0 L 355 0 L 355 54.4 L 352 54.1 L 348 53.6 L 344 53.6 L 340 54.1 L 336 55.1 L 332 57.1 L 328 59.1 L 324 55.6 L 320 54.1 L 296 54.1 L 292 55.1 L 290 56.1 L 288 54.6 L 284 54.1 L 262 54.1 L 258 55.1 L 256 56.6 L 254 58.6 L 252 59.1 L 248 56.6 L 244 55.1 L 240 54.1 L 224 54.1 L 220 55.6 L 218 56.6 L 216 55.1 L 212 54.1 L 204 53.8 Z" />
            </clipPath>
          </defs>

          {/* Top cloud replacement: cleanly erases the old blurry top cloud & renders a matching NaturalCloud tucked behind POURFECT */}
          <g clipPath="url(#above-logo-clip)">
            <rect
              x="212"
              y="10"
              width="138"
              height="52"
              rx="10"
              fill="url(#sky-patch-top)"
            />
            <g className="hero-live-cloud-top">
              <NaturalCloud
                variant="b"
                x={208}
                y={9}
                width={146}
                height={73}
              />
            </g>
          </g>

          {/* Left half-cloud cover (strictly x=0..71, y=138..198 — clears orange confetti at x=73..87 & star at y=206) */}
          <path
            d="M -6 138 L 42 138 C 56 138 66 156 72 172 C 76 184 72 197 58 198 L -6 198 Z"
            fill="url(#sky-patch-left)"
            filter="url(#sky-patch-feather)"
          />

          {/* Right half-cloud cover (strictly x=344..436, y=164..230 — clears teal confetti at x=372..384, y=156..163) */}
          <path
            d="M 436 162 L 398 162 C 388 162 384 172 372 178 C 356 185 344 196 345 208 C 346 221 360 229 382 229 L 436 229 Z"
            fill="url(#sky-patch-right)"
            filter="url(#sky-patch-feather)"
          />
        </svg>

        {/* Live atmospheric & fluid motion layer — pixel-aligned to the painted bottles, pour arc, stars, and crystal shelf */}
        <svg
          data-hero-live="true"
          aria-hidden="true"
          viewBox="0 0 430 573"
          className="pointer-events-none absolute inset-0 h-full w-full"
          fill="none"
        >
          <defs>
            <radialGradient id="hero-splash-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fffde0" stopOpacity="0.92" />
              <stop offset="48%" stopColor="#ffd94a" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#ffae1a" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="hero-star-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
              <stop offset="45%" stopColor="#fff7b8" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#fff7b8" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="hero-shelf-sweep-grad" x1="0" y1="0" x2="1" y2="0.25">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
              <stop offset="45%" stopColor="#ffffff" stopOpacity="0.52" />
              <stop offset="55%" stopColor="#e8f9ff" stopOpacity="0.62" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="hero-green-sheen" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#d4ffdf" stopOpacity="0.55" />
              <stop offset="50%" stopColor="#86ffaa" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#d4ffdf" stopOpacity="0" />
            </linearGradient>
            {/* Clip masks matching each bottle's exact liquid interior + crystal shelf */}
            <clipPath id="hero-center-liquid-clip">
              <rect x="190" y="356" width="49" height="114" rx="16" />
            </clipPath>
            <clipPath id="hero-green-liquid-clip">
              <rect x="311" y="362" width="49" height="106" rx="16" />
            </clipPath>
            <clipPath id="hero-left-liquid-clip">
              <polygon points="62,286 128,318 89,401 31,372" />
            </clipPath>
            <clipPath id="hero-shelf-clip">
              <path d="M 56 462 L 374 462 L 392 486 C 394 493 389 500 380 500 L 50 500 C 41 500 36 493 38 486 Z" />
            </clipPath>
            <clipPath id="hero-pill-clip">
              <rect x="118" y="121" width="194" height="35" rx="17.5" />
            </clipPath>
          </defs>

          {/* 0. SUBTLE WATER SORT PILL LIGHT SWEEP */}
          <g clipPath="url(#hero-pill-clip)" style={{ mixBlendMode: "screen" }}>
            <polygon
              points="115,118 145,118 131,158 101,158"
              fill="url(#hero-shelf-sweep-grad)"
              className="hero-live-pill-sweep"
            />
          </g>

          {/* 1. ACTIVE SPLASH CROWN, EXPANDING MENISCUS RIPPLES & BOUNCING GOLDEN DROPLETS */}
          <g>
            {/* Pulsing luminous splash glow at impact point */}
            <ellipse
              cx="215"
              cy="360"
              rx="18"
              ry="7.5"
              fill="url(#hero-splash-glow)"
              className="hero-live-crown-pulse"
              style={{ mixBlendMode: "screen" }}
            />
            {/* Two staggered expanding meniscus ripple rings on the yellow liquid surface */}
            <ellipse
              cx="214.5"
              cy="362"
              rx="20"
              ry="4.4"
              stroke="#fffbe0"
              strokeWidth="1.6"
              className="hero-live-ripple-out"
              style={{ mixBlendMode: "screen" }}
            />
            <ellipse
              cx="214.5"
              cy="362"
              rx="20"
              ry="4.4"
              stroke="#ffe77a"
              strokeWidth="1.4"
              className="hero-live-ripple-out"
              style={{ animationDelay: "0.75s", mixBlendMode: "screen" }}
            />
            {/* Tiny animated splash droplets popping upward from the splash crown */}
            <g className="hero-live-drop-l">
              <circle cx="209" cy="356" r="2.2" fill="#ffe156" stroke="#fff7c4" strokeWidth="0.7" />
            </g>
            <g className="hero-live-drop-r" style={{ animationDelay: "0.42s" }}>
              <circle cx="221" cy="356" r="2.1" fill="#ffd840" stroke="#fff7c4" strokeWidth="0.7" />
            </g>
            <g className="hero-live-drop-up" style={{ animationDelay: "0.85s" }}>
              <circle cx="216" cy="354" r="1.7" fill="#fff5b0" />
            </g>
            <g className="hero-live-drop-l" style={{ animationDelay: "0.95s" }}>
              <circle cx="212" cy="355" r="1.5" fill="#fff8cc" />
            </g>
          </g>

          {/* 3. RISING EFFERVESCENT MICRO-BUBBLES INSIDE CENTER BOTTLE (Red -> Blue -> Yellow) */}
          <g clipPath="url(#hero-center-liquid-clip)">
            {[
              { cx: 202, cy: 454, r: 2.3, dur: "3.3s", delay: "0s", cls: "hero-live-bubble-rise" },
              { cx: 224, cy: 448, r: 2.8, dur: "3.8s", delay: "0.7s", cls: "hero-live-bubble-rise" },
              { cx: 213, cy: 432, r: 2.0, dur: "2.9s", delay: "1.4s", cls: "hero-live-bubble-rise" },
              { cx: 230, cy: 416, r: 2.4, dur: "3.1s", delay: "0.35s", cls: "hero-live-bubble-short" },
              { cx: 199, cy: 408, r: 1.9, dur: "2.7s", delay: "1.8s", cls: "hero-live-bubble-short" },
              { cx: 218, cy: 396, r: 2.2, dur: "2.5s", delay: "2.2s", cls: "hero-live-bubble-short" },
            ].map((b, i) => (
              <g
                key={`cb-${i}`}
                className={b.cls}
                style={{ animationDuration: b.dur, animationDelay: b.delay }}
              >
                <circle
                  cx={b.cx}
                  cy={b.cy}
                  r={b.r}
                  fill="rgba(255,255,255,0.28)"
                  stroke="rgba(255,255,255,0.78)"
                  strokeWidth="0.9"
                />
                <circle cx={b.cx - b.r * 0.32} cy={b.cy - b.r * 0.32} r={b.r * 0.28} fill="#ffffff" />
              </g>
            ))}
          </g>

          {/* 4. RISING EMERALD BUBBLES & LIVING SURFACE MENISCUS INSIDE RIGHT GREEN BOTTLE */}
          <g clipPath="url(#hero-green-liquid-clip)">
            {[
              { cx: 325, cy: 458, r: 2.5, dur: "3.9s", delay: "0.2s", cls: "hero-live-bubble-rise" },
              { cx: 344, cy: 452, r: 2.1, dur: "3.5s", delay: "1.3s", cls: "hero-live-bubble-rise" },
              { cx: 334, cy: 434, r: 2.9, dur: "4.2s", delay: "2.1s", cls: "hero-live-bubble-rise" },
              { cx: 350, cy: 414, r: 1.9, dur: "3.1s", delay: "0.8s", cls: "hero-live-bubble-short" },
              { cx: 322, cy: 406, r: 2.2, dur: "3.3s", delay: "2.5s", cls: "hero-live-bubble-short" },
            ].map((b, i) => (
              <g
                key={`gb-${i}`}
                className={b.cls}
                style={{ animationDuration: b.dur, animationDelay: b.delay }}
              >
                <circle
                  cx={b.cx}
                  cy={b.cy}
                  r={b.r}
                  fill="rgba(218,255,230,0.34)"
                  stroke="rgba(235,255,242,0.82)"
                  strokeWidth="0.9"
                />
                <circle cx={b.cx - b.r * 0.32} cy={b.cy - b.r * 0.32} r={b.r * 0.28} fill="#ffffff" />
              </g>
            ))}
            {/* Soft breathing sunlit vertical reflection inside green bottle */}
            <rect
              x="317"
              y="368"
              width="7"
              height="86"
              rx="3.5"
              fill="url(#hero-green-sheen)"
              className="hero-live-glass-breathe"
              style={{ mixBlendMode: "screen" }}
            />
          </g>
          {/* Gentle emerald meniscus glint */}
          <ellipse
            cx="336"
            cy="365"
            rx="19"
            ry="3.2"
            stroke="#d4ffe2"
            strokeWidth="1.5"
            className="hero-live-glass-breathe"
            style={{ animationDuration: "3.4s", mixBlendMode: "screen" }}
          />

          {/* 5. RISING MICRO-BUBBLES INSIDE LEFT TILTED BOTTLE (Red -> Yellow) */}
          <g clipPath="url(#hero-left-liquid-clip)">
            {[
              { cx: 64, cy: 378, r: 2.2, dur: "3.4s", delay: "0.4s" },
              { cx: 82, cy: 368, r: 2.5, dur: "3.9s", delay: "1.5s" },
              { cx: 96, cy: 344, r: 2.0, dur: "3.1s", delay: "0.9s" },
              { cx: 108, cy: 330, r: 1.8, dur: "2.8s", delay: "2.1s" },
            ].map((b, i) => (
              <g
                key={`lb-${i}`}
                className="hero-live-bubble-short"
                style={{ animationDuration: b.dur, animationDelay: b.delay }}
              >
                <circle
                  cx={b.cx}
                  cy={b.cy}
                  r={b.r}
                  fill="rgba(255,255,255,0.28)"
                  stroke="rgba(255,255,255,0.78)"
                  strokeWidth="0.9"
                />
                <circle cx={b.cx - b.r * 0.32} cy={b.cy - b.r * 0.32} r={b.r * 0.28} fill="#ffffff" />
              </g>
            ))}
          </g>

          {/* 6. CRYSTAL SHELF SUNLIGHT SWEEP */}
          <g clipPath="url(#hero-shelf-clip)" style={{ mixBlendMode: "screen" }}>
            <polygon
              points="0,456 58,456 26,506 -32,506"
              fill="url(#hero-shelf-sweep-grad)"
              className="hero-live-shelf-sweep"
            />
          </g>

          {/* 7. TWINKLING STAR FLARES ALIGNED DIRECTLY ON THE EXISTING PAINTED 4-POINT STARS & LOGO FLARE */}
          <g style={{ mixBlendMode: "screen" }}>
            {[
              { x: 83.4, y: 219.5, r: 19, dur: "2.9s", delay: "0s" },
              { x: 281.5, y: 228.3, r: 14, dur: "3.4s", delay: "0.9s" },
              { x: 266.1, y: 340.1, r: 10.5, dur: "2.6s", delay: "1.6s" },
              { x: 368.4, y: 504.4, r: 16.5, dur: "3.7s", delay: "0.5s" },
              { x: 396.3, y: 60.0, r: 13.5, dur: "3.2s", delay: "1.2s" },
              { x: 64.5, y: 80.5, r: 9.5, dur: "3.9s", delay: "2.1s" },
            ].map((s, i) => (
              <g
                key={`st-${i}`}
                className="hero-live-star"
                style={{ animationDuration: s.dur, animationDelay: s.delay }}
              >
                <circle cx={s.x} cy={s.y} r={s.r} fill="url(#hero-star-glow)" />
                <path
                  d={`M ${s.x} ${s.y - s.r * 0.85} L ${s.x + s.r * 0.16} ${s.y - s.r * 0.16} L ${s.x + s.r * 0.85} ${s.y} L ${s.x + s.r * 0.16} ${s.y + s.r * 0.16} L ${s.x} ${s.y + s.r * 0.85} L ${s.x - s.r * 0.16} ${s.y + s.r * 0.16} L ${s.x - s.r * 0.85} ${s.y} L ${s.x - s.r * 0.16} ${s.y - s.r * 0.16} Z`}
                  fill="#ffffff"
                  opacity="0.9"
                />
              </g>
            ))}
          </g>

          {/* 8. DELICATE FLOATING SUNLIT MAGIC MOTES AROUND THE POUR & BOTTLES */}
          <g style={{ mixBlendMode: "screen" }}>
            {[
              { cx: 164, cy: 226, r: 2.0, dur: "4.6s", delay: "0.2s" },
              { cx: 196, cy: 222, r: 1.7, dur: "5.2s", delay: "1.4s" },
              { cx: 152, cy: 368, r: 2.1, dur: "6.0s", delay: "0.8s" },
              { cx: 282, cy: 410, r: 1.9, dur: "5.6s", delay: "2.2s" },
              { cx: 382, cy: 392, r: 1.8, dur: "6.4s", delay: "1.1s" },
            ].map((m, i) => (
              <circle
                key={`mt-${i}`}
                cx={m.cx}
                cy={m.cy}
                r={m.r}
                fill="#fffbe0"
                className="hero-live-mote"
                style={{ animationDuration: m.dur, animationDelay: m.delay }}
              />
            ))}
          </g>

          {/* 9. GENTLE DRIFTING AMBIENT CONFETTI RIBBONS ON OUTER MARGINS (matches exact painted candy palette) */}
          <g>
            {[
              { x: 34, y: 248, fill: "#ffd23f", dur: "6.8s", delay: "0s" },
              { x: 394, y: 240, fill: "#ff7a45", dur: "7.4s", delay: "1.8s" },
              { x: 26, y: 376, fill: "#4dc3ff", dur: "7.1s", delay: "3.1s" },
              { x: 400, y: 368, fill: "#5ce082", dur: "6.5s", delay: "0.9s" },
              { x: 304, y: 246, fill: "#d966ff", dur: "7.8s", delay: "2.4s" },
            ].map((c, i) => (
              <rect
                key={`cf-${i}`}
                x={c.x}
                y={c.y}
                width="9"
                height="4.6"
                rx="1.2"
                fill={c.fill}
                className="hero-live-confetti"
                style={{ animationDuration: c.dur, animationDelay: c.delay }}
              />
            ))}
          </g>
        </svg>
      </div>

      {/* Unified natural painterly cumulus clouds with gentle dreamy drift */}
      <NaturalCloud
        variant="a"
        className="hero-live-cloud-a pointer-events-none absolute -left-[28px] top-[134px] z-20 h-[62px] w-[124px]"
      />
      <NaturalCloud
        variant="b"
        className="hero-live-cloud-b pointer-events-none absolute -right-[28px] top-[156px] z-20 h-[68px] w-[136px]"
      />

      {/* Preserve native artwork typography on Chapter 1; swap cleanly for Chapter 2+ */}
      {chapterIndex > 1 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-[16%] z-20 flex w-[68%] items-center justify-center rounded-full"
          style={{
            top: "28.4%",
            height: "5.2%",
            background: "linear-gradient(180deg, #69bff2 0%, #70c4f3 100%)",
            boxShadow: "0 0 10px 6px #6dc2f3",
          }}
        >
          <span
            className="font-display text-[15px] leading-none font-bold tracking-wide text-white"
            style={{
              textShadow:
                "0 2px 4px rgba(16, 46, 98, 0.52), 0 1px 0 rgba(16, 46, 98, 0.36)",
            }}
          >
            Ch. {chapterIndex} · {chapterName}
          </span>
        </div>
      )}
    </div>
  );
}
