export type LiquidSymbol =
  | "dot"
  | "diamond"
  | "triangle"
  | "cross"
  | "ring"
  | "wave"
  | "square"
  | "star"
  | "bar"
  | "chevron";

export interface Liquid {
  name: string;
  color: string;
  deep: string;
  light: string;
  pastel: string;
  pastelDeep: string;
  neon: string;
  symbol: LiquidSymbol;
}

/**
 * The liquid palette — indexed by unit values stored on bottles.
 * Every color carries a distinct geometric symbol + high-contrast luminance/hue
 * separation so all 10 liquids stay unmistakable in color-blind or low-brightness play.
 */
export const LIQUIDS: Liquid[] = [
  { name: "Crimson", color: "#ff465a", deep: "#a3152c", light: "#ff9ea9", pastel: "#ff8c9b", pastelDeep: "#cc5263", neon: "#ff2a55", symbol: "dot" },
  { name: "Tangerine", color: "#ff8c2b", deep: "#b04c06", light: "#ffc68f", pastel: "#ffb570", pastelDeep: "#cc7b33", neon: "#ff7700", symbol: "triangle" },
  { name: "Citrine", color: "#ffd936", deep: "#b08a00", light: "#fff09c", pastel: "#ffe885", pastelDeep: "#cca828", neon: "#ffee00", symbol: "star" },
  { name: "Lime", color: "#8ee024", deep: "#4d8507", light: "#c9f584", pastel: "#b8ed72", pastelDeep: "#76ad2f", neon: "#9dff00", symbol: "diamond" },
  { name: "Mint", color: "#2be89b", deep: "#068250", light: "#9effd4", pastel: "#7ef5c4", pastelDeep: "#36b380", neon: "#00ffaa", symbol: "wave" },
  { name: "Lagoon", color: "#24cde0", deep: "#08798a", light: "#96eef7", pastel: "#7de2ed", pastelDeep: "#359eab", neon: "#00eeff", symbol: "ring" },
  { name: "Azure", color: "#4280ff", deep: "#1842a8", light: "#a3c2ff", pastel: "#8cb3ff", pastelDeep: "#456ec2", neon: "#2e7bff", symbol: "square" },
  { name: "Violet", color: "#9b5eff", deep: "#5524ad", light: "#ceb3ff", pastel: "#be9cff", pastelDeep: "#7a52bd", neon: "#b24dff", symbol: "cross" },
  { name: "Magenta", color: "#ff54c0", deep: "#a31470", light: "#ffade2", pastel: "#ff99d9", pastelDeep: "#c44d96", neon: "#ff26c9", symbol: "chevron" },
  { name: "Cola", color: "#c47f3d", deep: "#693c12", light: "#ebbc8a", pastel: "#d9a979", pastelDeep: "#966538", neon: "#ff9e42", symbol: "bar" },
];
