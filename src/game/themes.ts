/**
 * One crafted visual world per chapter (30 total) + a dedicated Daily world.
 * The campaign is a descent: sunny candy shores → twilight reefs → storm-lit
 * shelves → the bioluminescent hadal deep. Each theme drives the sky, horizon
 * silhouettes, ambient life, particle weather AND the in-game UI tinting.
 */

import { CHAPTER_NAMES } from "./difficulty";

export type Horizon =
  | "hills"
  | "waves"
  | "dunes"
  | "reef"
  | "crystals"
  | "ridge"
  | "teeth"
  | "cavern"
  | "tentacles";

export type Deco =
  | "balloons"
  | "gulls"
  | "fish"
  | "jellies"
  | "kelp"
  | "fireflies"
  | "lure"
  | "none";

export type ParticleKind = "sprinkle" | "dot" | "ember" | "flake";

export interface SceneConfig {
  celestial: "sun" | "sunLow" | "moon" | "none";
  celestialColor: string;
  moonLeft?: boolean;
  clouds?: { color: string; shade: string; opacity: number; count: number };
  stars?: boolean;
  beams?: { color: string };
  flash?: boolean;
  horizon: Horizon;
  horizonA: string;
  horizonAHi: string;
  horizonB: string;
  horizonBHi: string;
  gumdrops?: Array<{ c: string; d: string }>;
  deco: Deco;
  decoColor: string;
  particles: { palette: string[]; kind: ParticleKind };
  sparkles?: boolean;
  sparkleColor?: string;
}

export type ShelfStyle = "cloud" | "dock" | "coral" | "crystal" | "obsidian";
export type AmbienceKind = "meadow" | "coast" | "cave" | "abyss";

export interface ChapterTheme {
  name: string;
  sky: string;
  accent: string;
  accent2: string;
  chipHi: string;
  chipLo: string;
  chipLine: string;
  chipShadow: string;
  panelHi: string;
  panelLo: string;
  panelLine: string;
  bar: string;
  barLine: string;
  vig: string;
  shelf: ShelfStyle;
  darkMode: boolean;
  ambience: AmbienceKind;
  scene: SceneConfig;
}

/** #rrggbb + alpha → rgba() */
function a(hex: string, al: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${al})`;
}

interface Surfaces {
  chipHi: string; chipLo: string; chipLine: string; chipShadow: string;
  panelHi: string; panelLo: string; panelLine: string;
  bar: string; barLine: string; vig: string;
}

function surfaces(uiA: string, uiB: string, line: string, vigBase: string): Surfaces {
  return {
    chipHi: a(uiA, 0.95),
    chipLo: a(uiB, 0.95),
    chipLine: line,
    chipShadow: "rgba(0,0,0,0.42)",
    panelHi: uiA,
    panelLo: uiB,
    panelLine: line,
    bar: a(uiB, 0.9),
    barLine: line,
    vig: a(vigBase, 0.62),
  };
}

type ThemeInput = Omit<ChapterTheme, "name" | "shelf" | "darkMode" | "ambience" | keyof Surfaces> & {
  ui: [string, string, string, string]; // uiA, uiB, line, vigBase
};

function shelfFor(index: number, scene: SceneConfig): ShelfStyle {
  if (index === 0) return "cloud";
  if (scene.horizon === "crystals") return "crystal";
  if (index === 1 || index === 2 || index === 6) return "dock";
  if (scene.horizon === "reef" || index === 3 || index === 4 || index === 5 || index === 9) return "coral";
  return "obsidian";
}

function ambienceFor(index: number, scene: SceneConfig): AmbienceKind {
  if (index === 0) return "meadow";
  if (index <= 2 || index === 6) return "coast";
  if (scene.horizon === "crystals" || scene.horizon === "cavern" || index === 7 || index === 17) return "cave";
  return "abyss";
}

function mk(i: number, o: ThemeInput): ChapterTheme {
  const darkMode = i >= 10 || i === 8;
  return {
    name: CHAPTER_NAMES[i],
    shelf: shelfFor(i, o.scene),
    darkMode,
    ambience: ambienceFor(i, o.scene),
    ...surfaces(...o.ui),
    ...o,
  };
}

const W = "#ffffff";

export const THEMES: ChapterTheme[] = [
  /* ── 1 · First Pours — sunrise over the candy meadow (tutorial) ── */
  mk(0, {
    sky: "radial-gradient(42rem 28rem at 90% 74%, rgba(255,190,105,0.5), transparent 62%), radial-gradient(34rem 22rem at 92% 60%, rgba(255,224,150,0.45), transparent 58%), radial-gradient(36rem 22rem at 6% -8%, rgba(255,255,255,0.45), transparent 55%), linear-gradient(180deg, #4aa9ec 0%, #7fc6f2 30%, #b9e4f8 56%, #ffe6c2 82%, #ffd6a0 100%)",
    accent: "#ff5ea8", accent2: "#ffd23f", ui: ["#54206a", "#2e1044", "#230c30", "#482a5c"],
    scene: {
      celestial: "sun", celestialColor: "#ffd23f",
      beams: { color: "rgba(255,214,140,0.2)" },
      clouds: { color: W, shade: "#c6e2fa", opacity: 0.96, count: 3 },
      horizon: "hills", horizonA: "#ff9ec7", horizonAHi: "#ffc2dd", horizonB: "#7fd6a4", horizonBHi: "#a9e7c3",
      gumdrops: [
        { c: "#ffd23f", d: "#c99a00" }, { c: "#7ee0f0", d: "#2ba3bd" }, { c: "#a4e63d", d: "#6aa312" },
        { c: "#ff5ea8", d: "#c22f72" }, { c: "#ff8a3d", d: "#c25a12" }, { c: "#ffd23f", d: "#c99a00" }, { c: "#ff5ea8", d: "#c22f72" },
      ],
      deco: "balloons", decoColor: "#ff5ea8",
      particles: { palette: ["#ff5ea8", "#f5ad16", "#6aa312", "#e86a1a", "#2ba3bd", "#d94f8f", "#8a5bd6", "#ffffff"], kind: "sprinkle" },
    },
  }),

  /* ── 2 · Splash Bay — bright morning coast ── */
  mk(1, {
    sky: "radial-gradient(40rem 24rem at 84% 70%, rgba(255,214,130,0.4), transparent 60%), radial-gradient(34rem 20rem at 8% -8%, rgba(255,255,255,0.4), transparent 55%), linear-gradient(180deg, #2fb0ee 0%, #6fd0f4 40%, #bceaf8 70%, #ffe9c6 100%)",
    accent: "#12b3c9", accent2: "#ffd23f", ui: ["#0e5e6e", "#083c47", "#052a32", "#062e37"],
    scene: {
      celestial: "sun", celestialColor: "#ffe58a",
      beams: { color: "rgba(255,232,170,0.16)" },
      clouds: { color: W, shade: "#c4e3fa", opacity: 0.92, count: 3 },
      horizon: "waves", horizonA: "#4fd0e0", horizonAHi: "#a9eff7", horizonB: "#2bb3c9", horizonBHi: "#7fe0ec",
      deco: "gulls", decoColor: "#0c4552",
      particles: { palette: ["#bdeef7", "#ffe58a", "#7fe0ec", "#ffffff"], kind: "sprinkle" },
    },
  }),

  /* ── 3 · Tide Pools — low morning sun ── */
  mk(2, {
    sky: "radial-gradient(38rem 24rem at 80% 72%, rgba(255,205,120,0.42), transparent 60%), radial-gradient(32rem 20rem at 8% -8%, rgba(255,255,255,0.38), transparent 55%), linear-gradient(180deg, #2fb7d9 0%, #7fdcec 42%, #c4efec 72%, #ffe3b8 100%)",
    accent: "#12a878", accent2: "#ffd23f", ui: ["#0c5c50", "#073c34", "#042a24", "#06332c"],
    scene: {
      celestial: "sunLow", celestialColor: "#ffd98a",
      beams: { color: "rgba(255,222,150,0.15)" },
      clouds: { color: W, shade: "#c2e6f5", opacity: 0.9, count: 2 },
      horizon: "waves", horizonA: "#45c9b4", horizonAHi: "#a3ecdd", horizonB: "#23a48e", horizonBHi: "#6fd6c2",
      deco: "gulls", decoColor: "#0b4a40",
      particles: { palette: ["#c9f2ea", "#ffe58a", "#8fe0cd", "#ffffff"], kind: "dot" },
    },
  }),

  /* ── 4 · Ripple Reef — first underwater world ── */
  mk(3, {
    sky: "radial-gradient(50rem 30rem at 50% -12%, rgba(160,235,255,0.5), transparent 60%), linear-gradient(180deg, #0f8fc0 0%, #0a6392 42%, #07405f 76%, #052a40 100%)",
    accent: "#ff8a3d", accent2: "#ffd23f", ui: ["#0b3c5c", "#072740", "#041a2c", "#04202f"],
    scene: {
      celestial: "none", celestialColor: W,
      beams: { color: "rgba(190,240,255,0.2)" },
      horizon: "reef", horizonA: "#0d5578", horizonAHi: "#1a7aa6", horizonB: "#083a55", horizonBHi: "#0f5a7e",
      deco: "fish", decoColor: "#ff8a3d",
      particles: { palette: ["#bfe9ff", "#8fd6f2", "#ffffff"], kind: "dot" },
    },
  }),

  /* ── 5 · Kelp Maze ── */
  mk(4, {
    sky: "radial-gradient(48rem 28rem at 50% -12%, rgba(190,255,214,0.4), transparent 60%), linear-gradient(180deg, #0d7a62 0%, #085248 44%, #04302c 80%, #021c1a 100%)",
    accent: "#a4e63d", accent2: "#ffd23f", ui: ["#0c4a3c", "#072e25", "#041e18", "#05271f"],
    scene: {
      celestial: "none", celestialColor: W,
      beams: { color: "rgba(200,255,220,0.16)" },
      horizon: "ridge", horizonA: "#0a5d4c", horizonAHi: "#148a6e", horizonB: "#063d33", horizonBHi: "#0c5f4d",
      deco: "kelp", decoColor: "#1d9c74",
      particles: { palette: ["#c9f7d9", "#9fe8b9", "#ffffff"], kind: "dot" },
    },
  }),

  /* ── 6 · Current Bend ── */
  mk(5, {
    sky: "radial-gradient(48rem 28rem at 50% -12%, rgba(170,235,255,0.42), transparent 60%), linear-gradient(180deg, #0f93b5 0%, #0a6585 44%, #06425c 80%, #032434 100%)",
    accent: "#7ee0f0", accent2: "#ffd23f", ui: ["#0a4a63", "#062e40", "#031e2b", "#04283a"],
    scene: {
      celestial: "none", celestialColor: W,
      beams: { color: "rgba(190,245,255,0.18)" },
      horizon: "waves", horizonA: "#0c5f7d", horizonAHi: "#1a8fb4", horizonB: "#083f55", horizonBHi: "#106a8a",
      deco: "fish", decoColor: "#7ee0f0",
      particles: { palette: ["#bfeef7", "#8fdcf0", "#ffffff"], kind: "dot" },
    },
  }),

  /* ── 7 · Driftwood Shallows — dusk ── */
  mk(6, {
    sky: "radial-gradient(46rem 28rem at 70% 30%, rgba(255,190,110,0.55), transparent 62%), linear-gradient(180deg, #6a4a8a 0%, #c96a72 36%, #f0975e 62%, #ffd494 86%, #ffe9bd 100%)",
    accent: "#ffd23f", accent2: "#ff8a3d", ui: ["#5c2a44", "#3a1730", "#280e21", "#331228"],
    scene: {
      celestial: "sunLow", celestialColor: "#ffb45e",
      clouds: { color: "#ffe3c2", shade: "#e8a98a", opacity: 0.85, count: 3 },
      horizon: "dunes", horizonA: "#7a4468", horizonAHi: "#b06a86", horizonB: "#4a2547", horizonBHi: "#7c3f66",
      deco: "gulls", decoColor: "#3a1730",
      particles: { palette: ["#ffd9a0", "#ff9e6a", "#f2c090", "#ffffff"], kind: "sprinkle" },
    },
  }),

  /* ── 8 · Salt Caves ── */
  mk(7, {
    sky: "radial-gradient(40rem 30rem at 50% -10%, rgba(255,255,255,0.55), transparent 60%), linear-gradient(180deg, #b8a8d8 0%, #8a7ab8 40%, #5f4f92 74%, #3c2f63 100%)",
    accent: "#c9a2ff", accent2: "#ffffff", ui: ["#3c2a5c", "#251743", "#170d2e", "#221341"],
    scene: {
      celestial: "none", celestialColor: W,
      beams: { color: "rgba(255,255,255,0.3)" },
      horizon: "crystals", horizonA: "#d8c8f0", horizonAHi: "#f2eaff", horizonB: "#a890d0", horizonBHi: "#cdbbee",
      deco: "none", decoColor: W,
      sparkles: true, sparkleColor: "#f5edff",
      particles: { palette: ["#ffffff", "#efe6ff", "#d8c8f0"], kind: "flake" },
    },
  }),

  /* ── 9 · Undertow ── */
  mk(8, {
    sky: "radial-gradient(48rem 28rem at 50% -12%, rgba(140,220,245,0.3), transparent 60%), linear-gradient(180deg, #0a5c74 0%, #073a52 46%, #041f30 82%, #02101c 100%)",
    accent: "#35d6e6", accent2: "#9beef5", ui: ["#0a3a4f", "#062434", "#03151f", "#04202e"],
    scene: {
      celestial: "none", celestialColor: W,
      beams: { color: "rgba(160,235,250,0.13)" },
      horizon: "waves", horizonA: "#09485e", horizonAHi: "#12708c", horizonB: "#052c3d", horizonBHi: "#0b4c63",
      deco: "none", decoColor: W,
      particles: { palette: ["#9fdcec", "#6fb9cf", "#d5f2f8"], kind: "dot" },
    },
  }),

  /* ── 10 · Coral Steps — sunset reef ── */
  mk(9, {
    sky: "radial-gradient(46rem 28rem at 68% 24%, rgba(255,170,120,0.5), transparent 60%), linear-gradient(180deg, #ff9e6a 0%, #e05a7a 42%, #93306a 74%, #4d1a4a 100%)",
    accent: "#ff5ea8", accent2: "#ffd23f", ui: ["#5c1f3c", "#3a1126", "#270a19", "#33102a"],
    scene: {
      celestial: "sunLow", celestialColor: "#ffc97e",
      horizon: "reef", horizonA: "#a63d68", horizonAHi: "#e06a8e", horizonB: "#6e2449", horizonBHi: "#a64470",
      deco: "fish", decoColor: "#ffd23f",
      particles: { palette: ["#ffc9a0", "#ff9ec7", "#ffe58a"], kind: "dot" },
    },
  }),

  /* ── 11 · Abyss Gate ── */
  mk(10, {
    sky: "radial-gradient(44rem 26rem at 24% 6%, rgba(126,224,240,0.22), transparent 55%), linear-gradient(180deg, #0a2a4a 0%, #061a33 46%, #030d1c 82%, #01060e 100%)",
    accent: "#7ee0f0", accent2: "#4d8dff", ui: ["#101f38", "#091325", "#050b17", "#0a1626"],
    scene: {
      celestial: "moon", celestialColor: "#cfe8ff", moonLeft: true, stars: true,
      horizon: "cavern", horizonA: "#0c2138", horizonAHi: "#1a3f5e", horizonB: "#071526", horizonBHi: "#102b44",
      deco: "fireflies", decoColor: "#7ee0f0",
      particles: { palette: ["#9fd8f0", "#5f9ec9", "#cfeeff"], kind: "dot" },
    },
  }),

  /* ── 12 · Pressure Ridge ── */
  mk(11, {
    sky: "linear-gradient(180deg, #082848 0%, #051a33 48%, #020c1a 84%, #01060d 100%)",
    accent: "#4d8dff", accent2: "#7ee0f0", ui: ["#0c2440", "#071628", "#040d19", "#081a2e"],
    scene: {
      celestial: "none", celestialColor: W, stars: true,
      beams: { color: "rgba(150,200,255,0.1)" },
      horizon: "ridge", horizonA: "#0b2c4c", horizonAHi: "#174a75", horizonB: "#061a30", horizonBHi: "#0e3252",
      deco: "none", decoColor: W,
      particles: { palette: ["#8fb9e8", "#5f8fc4", "#cfe0f7"], kind: "dot" },
    },
  }),

  /* ── 13 · Brine Hollow ── */
  mk(12, {
    sky: "radial-gradient(42rem 26rem at 50% -10%, rgba(140,255,200,0.16), transparent 58%), linear-gradient(180deg, #0a5c52 0%, #063d38 48%, #03201e 84%, #01100f 100%)",
    accent: "#4fe3a3", accent2: "#a4e63d", ui: ["#0c3c34", "#07251f", "#041712", "#062a23"],
    scene: {
      celestial: "none", celestialColor: W,
      beams: { color: "rgba(160,255,210,0.12)" },
      horizon: "cavern", horizonA: "#0a4a40", horizonAHi: "#147a64", horizonB: "#06302a", horizonBHi: "#0c5748",
      deco: "fireflies", decoColor: "#4fe3a3",
      particles: { palette: ["#9fe8c9", "#5fc49a", "#d5f7e4"], kind: "dot" },
    },
  }),

  /* ── 14 · Storm Shelf ── */
  mk(13, {
    sky: "linear-gradient(180deg, #3a3a5c 0%, #262640 44%, #14142a 78%, #0a0a18 100%)",
    accent: "#9beef5", accent2: "#c3d5f0", ui: ["#2b2b47", "#191930", "#0f0f20", "#14142a"],
    scene: {
      celestial: "none", celestialColor: W,
      clouds: { color: "#4a4a6e", shade: "#2c2c48", opacity: 0.95, count: 4 },
      flash: true,
      horizon: "waves", horizonA: "#2c2c4c", horizonAHi: "#4a4a75", horizonB: "#1b1b33", horizonBHi: "#32325a",
      deco: "none", decoColor: W,
      particles: { palette: ["#aab2d5", "#7d86b0", "#d0d6ee"], kind: "sprinkle" },
    },
  }),

  /* ── 15 · Midnight Trench ── */
  mk(14, {
    sky: "radial-gradient(40rem 24rem at 76% 8%, rgba(110,150,255,0.16), transparent 55%), linear-gradient(180deg, #061a33 0%, #030d1c 50%, #01050c 86%, #000204 100%)",
    accent: "#4d8dff", accent2: "#7ee0f0", ui: ["#0c1830", "#070e1f", "#040812", "#081120"],
    scene: {
      celestial: "moon", celestialColor: "#bcd8ff", stars: true,
      horizon: "ridge", horizonA: "#0a1c36", horizonAHi: "#173a60", horizonB: "#050f20", horizonBHi: "#0d2440",
      deco: "fireflies", decoColor: "#6fa8ff",
      particles: { palette: ["#7f9fd4", "#4f6fa8", "#b0c8ec"], kind: "dot" },
    },
  }),

  /* ── 16 · Ghost Currents ── */
  mk(15, {
    sky: "linear-gradient(180deg, #5a6a8a 0%, #41506e 40%, #2a3550 72%, #161e33 100%)",
    accent: "#c3d5f0", accent2: "#9beef5", ui: ["#33405c", "#20293f", "#141a2b", "#1c2438"],
    scene: {
      celestial: "none", celestialColor: W,
      beams: { color: "rgba(220,235,255,0.16)" },
      horizon: "waves", horizonA: "#3c4a68", horizonAHi: "#5f7092", horizonB: "#27324a", horizonBHi: "#425170",
      deco: "jellies", decoColor: "#d5e4f7",
      particles: { palette: ["#dfe8f7", "#b0bfd8", "#ffffff"], kind: "flake" },
    },
  }),

  /* ── 17 · Iron Reef ── */
  mk(16, {
    sky: "linear-gradient(180deg, #3c3040 0%, #291f2e 46%, #161019 82%, #0a070c 100%)",
    accent: "#ff8a3d", accent2: "#ffd23f", ui: ["#332638", "#201726", "#140e18", "#1c1420"],
    scene: {
      celestial: "none", celestialColor: W,
      horizon: "reef", horizonA: "#332636", horizonAHi: "#8a4a2a", horizonB: "#201722", horizonBHi: "#5c3420",
      deco: "fireflies", decoColor: "#ff9e4d",
      particles: { palette: ["#c9a06a", "#9a6a44", "#e8c490"], kind: "dot" },
    },
  }),

  /* ── 18 · Siren Vault ── */
  mk(17, {
    sky: "radial-gradient(40rem 26rem at 50% 22%, rgba(255,210,63,0.2), transparent 58%), linear-gradient(180deg, #4a2a6a 0%, #2f1a49 46%, #190d2b 82%, #0c0517 100%)",
    accent: "#ffd23f", accent2: "#c9a2ff", ui: ["#3a2158", "#241240", "#170a2b", "#201038"],
    scene: {
      celestial: "moon", celestialColor: "#f5e2b8", moonLeft: true, stars: true,
      horizon: "cavern", horizonA: "#3a2158", horizonAHi: "#6a3f92", horizonB: "#241240", horizonBHi: "#452a68",
      deco: "none", decoColor: W,
      sparkles: true, sparkleColor: "#ffe58a",
      particles: { palette: ["#d8b8f0", "#a87fd0", "#f0dcff"], kind: "flake" },
    },
  }),

  /* ── 19 · Blackwater Drop ── */
  mk(18, {
    sky: "linear-gradient(180deg, #0a1f2c 0%, #06121c 48%, #030a11 84%, #010407 100%)",
    accent: "#7ee0f0", accent2: "#35d6e6", ui: ["#0f2230", "#091520", "#050c13", "#081822"],
    scene: {
      celestial: "none", celestialColor: W,
      beams: { color: "rgba(180,240,255,0.14)" },
      horizon: "waves", horizonA: "#0c2434", horizonAHi: "#1a4a60", horizonB: "#071723", horizonBHi: "#103448",
      deco: "none", decoColor: W,
      particles: { palette: ["#bfe9f5", "#8fc4d8", "#e0f4fb"], kind: "sprinkle" },
    },
  }),

  /* ── 20 · Leviathan's Teeth ── */
  mk(19, {
    sky: "radial-gradient(42rem 24rem at 70% 10%, rgba(155,238,245,0.1), transparent 55%), linear-gradient(180deg, #101c30 0%, #0a1220 50%, #05090f 86%, #020305 100%)",
    accent: "#9beef5", accent2: "#c3d5f0", ui: ["#182638", "#0e1726", "#080e18", "#0f1a28"],
    scene: {
      celestial: "moon", celestialColor: "#d5ecf5", stars: true,
      horizon: "teeth", horizonA: "#22384e", horizonAHi: "#3f607c", horizonB: "#152435", horizonBHi: "#2b4560",
      deco: "fireflies", decoColor: "#9beef5",
      particles: { palette: ["#9fb9cf", "#6a8aa5", "#cfe0ec"], kind: "flake" },
    },
  }),

  /* ── 21 · Kraken's Coil — God tier begins ── */
  mk(20, {
    sky: "radial-gradient(44rem 26rem at 30% -6%, rgba(201,162,255,0.16), transparent 55%), linear-gradient(180deg, #2c1440 0%, #1c0b2c 48%, #0e051a 84%, #05020c 100%)",
    accent: "#c9a2ff", accent2: "#ff5ea8", ui: ["#2e1546", "#1c0b2e", "#120620", "#180a28"],
    scene: {
      celestial: "none", celestialColor: W, stars: true,
      horizon: "tentacles", horizonA: "#3c1d58", horizonAHi: "#6a3a8a", horizonB: "#271140", horizonBHi: "#452359",
      deco: "jellies", decoColor: "#c9a2ff",
      particles: { palette: ["#c9a2f0", "#8f5fc4", "#e4ccff"], kind: "dot" },
    },
  }),

  /* ── 22 · The Maelstrom ── */
  mk(21, {
    sky: "linear-gradient(180deg, #0a3d4a 0%, #062530 48%, #03131c 84%, #01080d 100%)",
    accent: "#35d6e6", accent2: "#7ee0f0", ui: ["#0c3340", "#071f28", "#041218", "#06222c"],
    scene: {
      celestial: "none", celestialColor: W,
      beams: { color: "rgba(140,235,245,0.1)" },
      horizon: "waves", horizonA: "#0b3944", horizonAHi: "#176a78", horizonB: "#07242c", horizonBHi: "#0e4a56",
      deco: "none", decoColor: W,
      particles: { palette: ["#8fdce8", "#5fb0c0", "#c0f0f5"], kind: "dot" },
    },
  }),

  /* ── 23 · Hadal Depths ── */
  mk(22, {
    sky: "linear-gradient(180deg, #050d18 0%, #03070e 52%, #010306 88%, #000102 100%)",
    accent: "#35d6e6", accent2: "#4fe3a3", ui: ["#0c1622", "#070d15", "#04080d", "#060d16"],
    scene: {
      celestial: "none", celestialColor: W, stars: true,
      horizon: "ridge", horizonA: "#08111e", horizonAHi: "#122840", horizonB: "#050b14", horizonBHi: "#0c1c30",
      deco: "fireflies", decoColor: "#35d6e6",
      particles: { palette: ["#5f8fa8", "#3a6278", "#8fb9cc"], kind: "dot" },
    },
  }),

  /* ── 24 · Crushed Light ── */
  mk(23, {
    sky: "linear-gradient(180deg, #0d1f33 0%, #08131f 50%, #040a12 86%, #010305 100%)",
    accent: "#9beef5", accent2: "#ffffff", ui: ["#122134", "#0b1420", "#060c14", "#0a1826"],
    scene: {
      celestial: "none", celestialColor: W,
      beams: { color: "rgba(210,245,255,0.24)" },
      horizon: "cavern", horizonA: "#0e2136", horizonAHi: "#1e4560", horizonB: "#081526", horizonBHi: "#14324a",
      deco: "none", decoColor: W,
      particles: { palette: ["#d5ecf7", "#a0c4d8", "#ffffff"], kind: "flake" },
    },
  }),

  /* ── 25 · The Still Deep ── */
  mk(24, {
    sky: "linear-gradient(180deg, #071527 0%, #040c18 54%, #02060d 88%, #000204 100%)",
    accent: "#4d8dff", accent2: "#9beef5", ui: ["#0d1a2c", "#08101d", "#050a12", "#071322"],
    scene: {
      celestial: "none", celestialColor: W, stars: true,
      horizon: "waves", horizonA: "#0a1a2e", horizonAHi: "#153150", horizonB: "#061120", horizonBHi: "#0e2440",
      deco: "none", decoColor: W,
      particles: { palette: ["#6f8fc4", "#4a6895", "#a0b8e0"], kind: "flake" },
    },
  }),

  /* ── 26 · Angler's Lure ── */
  mk(25, {
    sky: "radial-gradient(30rem 22rem at 72% 30%, rgba(79,227,163,0.12), transparent 55%), linear-gradient(180deg, #04090f 0%, #02050a 56%, #010204 100%)",
    accent: "#4fe3a3", accent2: "#35d6e6", ui: ["#0b141d", "#060c12", "#04070c", "#060e15"],
    scene: {
      celestial: "none", celestialColor: W, stars: true,
      horizon: "ridge", horizonA: "#071018", horizonAHi: "#102636", horizonB: "#040a10", horizonBHi: "#0b1c2a",
      deco: "lure", decoColor: "#4fe3a3",
      particles: { palette: ["#4f7f6a", "#336050", "#7fb09a"], kind: "dot" },
    },
  }),

  /* ── 27 · Bone Reef ── */
  mk(26, {
    sky: "linear-gradient(180deg, #1c2333 0%, #121826 50%, #0a0e18 86%, #04060c 100%)",
    accent: "#9beef5", accent2: "#c3d5f0", ui: ["#20293c", "#141a29", "#0d111c", "#121a28"],
    scene: {
      celestial: "moon", celestialColor: "#e8e4da", moonLeft: true, stars: true,
      horizon: "reef", horizonA: "#3c4454", horizonAHi: "#9aa0a8", horizonB: "#272e3c", horizonBHi: "#6a7078",
      deco: "none", decoColor: W,
      particles: { palette: ["#d8d4c8", "#a8a498", "#efece2"], kind: "flake" },
    },
  }),

  /* ── 28 · Titan's Throat ── */
  mk(27, {
    sky: "radial-gradient(42rem 26rem at 50% 108%, rgba(255,107,94,0.3), transparent 60%), linear-gradient(180deg, #33121a 0%, #20090f 50%, #10040a 86%, #060204 100%)",
    accent: "#ff6b5e", accent2: "#ffd23f", ui: ["#381520", "#220b13", "#16060c", "#1e0a10"],
    scene: {
      celestial: "none", celestialColor: W,
      horizon: "cavern", horizonA: "#4a1a22", horizonAHi: "#8a3a34", horizonB: "#2c0e14", horizonBHi: "#5c2424",
      deco: "none", decoColor: W,
      particles: { palette: ["#ff8a5c", "#e85c3a", "#ffc07e", "#ff5040"], kind: "ember" },
    },
  }),

  /* ── 29 · The Last Current ── */
  mk(28, {
    sky: "radial-gradient(46rem 20rem at 50% 56%, rgba(53,214,230,0.14), transparent 60%), linear-gradient(180deg, #04101c 0%, #020a12 56%, #010509 100%)",
    accent: "#35d6e6", accent2: "#7ee0f0", ui: ["#0a1c2a", "#06111c", "#040b12", "#061420"],
    scene: {
      celestial: "none", celestialColor: W,
      beams: { color: "rgba(80,225,240,0.16)" },
      horizon: "waves", horizonA: "#082030", horizonAHi: "#124858", horizonB: "#051521", horizonBHi: "#0c3444",
      deco: "none", decoColor: W,
      particles: { palette: ["#35d6e6", "#7ee0f0", "#b0f0f7"], kind: "sprinkle" },
    },
  }),

  /* ── 30 · Poseidon's Lock ── */
  mk(29, {
    sky: "radial-gradient(40rem 26rem at 50% 18%, rgba(255,210,63,0.24), transparent 56%), linear-gradient(180deg, #0a2540 0%, #071a30 48%, #040f1e 84%, #020710 100%)",
    accent: "#ffd23f", accent2: "#35d6e6", ui: ["#122c44", "#0b1c2e", "#06111d", "#0a2036"],
    scene: {
      celestial: "moon", celestialColor: "#ffe9a8", stars: true,
      beams: { color: "rgba(255,220,120,0.18)" },
      horizon: "cavern", horizonA: "#123152", horizonAHi: "#2a5f8a", horizonB: "#0b1f38", horizonBHi: "#1c4468",
      deco: "none", decoColor: W,
      sparkles: true, sparkleColor: "#ffe58a",
      particles: { palette: ["#ffd970", "#c9a83f", "#fff0bd"], kind: "flake" },
    },
  }),
];

/** The Daily Challenge world — its own golden-tide identity. */
export const DAILY_THEME: ChapterTheme = {
  name: "Daily · Golden Tide",
  shelf: "dock",
  darkMode: false,
  ambience: "coast",
  ...surfaces("#5c3a14", "#3a230c", "#271604", "#33200a"),
  sky: "radial-gradient(48rem 28rem at 72% 16%, rgba(255,235,160,0.75), transparent 60%), linear-gradient(180deg, #f5a623 0%, #f0785a 42%, #c95a72 72%, #7a3a68 100%)",
  accent: "#ffd23f",
  accent2: "#ff8a3d",
  scene: {
    celestial: "sunLow", celestialColor: "#ffe58a",
    clouds: { color: "#ffe9c4", shade: "#f0b48a", opacity: 0.85, count: 3 },
    horizon: "waves", horizonA: "#e8875e", horizonAHi: "#ffc08e", horizonB: "#b85a68", horizonBHi: "#e88a86",
    deco: "gulls", decoColor: "#5c2a44",
    particles: { palette: ["#ffe58a", "#ffc97e", "#fff0bd", "#ffffff"], kind: "sprinkle" },
  },
};

export function themeForChapter(index: number): ChapterTheme {
  return THEMES[Math.max(0, Math.min(THEMES.length - 1, index - 1))];
}
