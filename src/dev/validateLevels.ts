/**
 * DEVELOPMENT-ONLY level validator.
 *
 * Runs the full quality pipeline over the entire 1,500-level campaign and
 * produces a pass/fail report. Trigger it in a dev build with:
 *
 *     index.html?validate            (full 1–1500 run)
 *     index.html?validate=1-150      (subset)
 *     window.__validatePourfect()    (from the console)
 *
 * It is never part of the normal gameplay path — players load levels from
 * the level database, they never run the validator.
 */

import { getLevelDef } from "../game/levelDatabase";
import {
  TOTAL_LEVELS,
  TIER_BANDS,
  tierForLevel,
  type Tier,
} from "../game/difficulty";
import { fingerprintOf } from "../game/levelGenerator";

export interface ValidationReport {
  total: number;
  checked: number;
  valid: number;
  solvable: number;
  tierCompliant: number;
  duplicates: number[];
  fallbacks: number;
  errors: string[];
  perTier: Record<string, { count: number; parMin: number; parMax: number; avgPar: number }>;
  done: boolean;
}

export function emptyReport(): ValidationReport {
  return {
    total: TOTAL_LEVELS,
    checked: 0,
    valid: 0,
    solvable: 0,
    tierCompliant: 0,
    duplicates: [],
    fallbacks: 0,
    errors: [],
    perTier: {},
    done: false,
  };
}

const TRIVIAL_FINGERPRINTS = [
  // the forbidden trivial fallback shape must never appear
  "4:0101/4:1010/4:",
];

export async function validateLevels(
  from = 1,
  to = TOTAL_LEVELS,
  onProgress?: (r: ValidationReport) => void,
): Promise<ValidationReport> {
  const report = emptyReport();
  report.total = to - from + 1;
  const fingerprints = new Map<string, number>();

  for (let id = from; id <= to; id++) {
    const tier = tierForLevel(id);
    try {
      const def = await getLevelDef(id);

      report.checked++;

      // structure
      let ok = true;
      for (const b of def.deal) {
        if (b.capacity < 1 || b.capacity > 4 || b.units.length > b.capacity) {
          report.errors.push(`L${id}: bad bottle (cap ${b.capacity}, units ${b.units.length})`);
          ok = false;
        }
      }
      const counts = new Map<number, number>();
      for (const b of def.deal) for (const u of b.units) counts.set(u, (counts.get(u) ?? 0) + 1);
      for (const [c, n] of counts) {
        if (n !== 4) {
          report.errors.push(`L${id}: color ${c} has ${n} units`);
          ok = false;
        }
      }
      if (def.deal.length > 15) {
        report.errors.push(`L${id}: ${def.deal.length} bottles — unreadable layout`);
        ok = false;
      }

      // solvability + par
      if (def.par > 0) report.solvable++;
      else {
        report.errors.push(`L${id}: not proven solvable (par=${def.par})`);
        ok = false;
      }

      // tier compliance
      if (tier !== "tutorial") {
        const band = TIER_BANDS[tier as Exclude<Tier, "tutorial">];
        const lo = Math.round(band.par[0] * 0.75);
        const hi = Math.round(band.par[1] * 1.25);
        if (def.par >= lo && def.par <= hi) report.tierCompliant++;
        else {
          report.errors.push(`L${id}: par ${def.par} outside ${tier} band [${band.par[0]}–${band.par[1]}]`);
          ok = false;
        }
      } else {
        report.tierCompliant++;
        if (def.par > 12) {
          report.errors.push(`L${id}: tutorial par ${def.par} too high`);
          ok = false;
        }
      }

      // trivial fallback detection
      const fp = fingerprintOf(def.deal);
      if (TRIVIAL_FINGERPRINTS.includes(fp)) {
        report.fallbacks++;
        report.errors.push(`L${id}: trivial fallback board detected`);
        ok = false;
      }

      // duplicate detection
      const prev = fingerprints.get(fp);
      if (prev !== undefined) {
        report.duplicates.push(id);
        report.errors.push(`L${id}: duplicate of L${prev}`);
        ok = false;
      } else {
        fingerprints.set(fp, id);
      }

      if (ok) report.valid++;

      // per-tier stats
      const t = report.perTier[tier] ?? { count: 0, parMin: Infinity, parMax: 0, avgPar: 0 };
      t.count++;
      t.parMin = Math.min(t.parMin, def.par);
      t.parMax = Math.max(t.parMax, def.par);
      t.avgPar = Math.round(((t.avgPar * (t.count - 1) + def.par) / t.count) * 10) / 10;
      report.perTier[tier] = t;
    } catch (e) {
      report.errors.push(`L${id}: generation failed — ${(e as Error).message}`);
      report.checked++;
    }

    if (id % 5 === 0 || id === to) {
      onProgress?.({ ...report });
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  report.done = true;
  onProgress?.({ ...report });
  return report;
}

if (typeof window !== "undefined") {
  (window as unknown as Record<string, unknown>).__validatePourfect = (from?: number, to?: number) =>
    validateLevels(from, to).then((r) => {
      // eslint-disable-next-line no-console
      console.table({
        valid: `${r.valid}/${r.total}`,
        solvable: `${r.solvable}/${r.total}`,
        tierCompliant: `${r.tierCompliant}/${r.total}`,
        fallbacks: r.fallbacks,
        duplicates: r.duplicates.length,
        errors: r.errors.length,
      });
      return r;
    });
}
