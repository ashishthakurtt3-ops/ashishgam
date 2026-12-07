export interface Liquid {
  name: string;
  color: string;
  deep: string;
  light: string;
}

/** The liquid palette — indexed by unit values stored on bottles. */
export const LIQUIDS: Liquid[] = [
  { name: "Crimson", color: "#ff4d5e", deep: "#a81b30", light: "#ff9aa5" },
  { name: "Tangerine", color: "#ff8a3d", deep: "#b3520e", light: "#ffc093" },
  { name: "Citrine", color: "#ffd93d", deep: "#b39200", light: "#ffeda0" },
  { name: "Lime", color: "#a4e63d", deep: "#5f9110", light: "#d2f695" },
  { name: "Mint", color: "#3dffa8", deep: "#0b8f58", light: "#a8ffd6" },
  { name: "Lagoon", color: "#35d6e6", deep: "#0c8395", light: "#9beef5" },
  { name: "Azure", color: "#4d8dff", deep: "#1d4fb5", light: "#a9c6ff" },
  { name: "Violet", color: "#a06bff", deep: "#5f2fb8", light: "#d2baff" },
  { name: "Magenta", color: "#ff5ec8", deep: "#a81c78", light: "#ffb3e5" },
  { name: "Cola", color: "#c98a4b", deep: "#6e431a", light: "#ecc08f" },
];
