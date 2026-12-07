export interface BottleData {
  id: number;
  /** total segments the bottle can hold */
  capacity: number;
  /** stack of liquid units, index 0 = bottom; each value is an index into LIQUIDS */
  units: number[];
  /** sink bottles accept pours but can never be lifted */
  sink: boolean;
}

export type Deal = BottleData[];

export function cloneDeal(deal: Deal): Deal {
  return deal.map((b) => ({ ...b, units: [...b.units] }));
}

export function isSolved(deal: Deal): boolean {
  return deal.every(
    (b) => b.sink || b.units.length === 0 || b.units.every((u) => u === b.units[0]),
  );
}

export function topRun(b: BottleData): { color: number; len: number } | null {
  if (b.units.length === 0) return null;
  const color = b.units[b.units.length - 1];
  let len = 1;
  for (let i = b.units.length - 2; i >= 0 && b.units[i] === color; i--) len++;
  return { color, len };
}
