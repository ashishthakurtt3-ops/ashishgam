/**
 * Lightweight, privacy-respecting analytics bus.
 * Events stay on-device (ring buffer + console) — no personal data is
 * collected or transmitted. Swap `emit` for your provider's SDK call
 * (Firebase / Adjust / GameAnalytics) in store builds.
 */

export interface AnalyticsEvent {
  name: string;
  props?: Record<string, string | number | boolean>;
  ts: number;
}

const buffer: AnalyticsEvent[] = [];
const MAX = 500;

function emit(ev: AnalyticsEvent) {
  buffer.push(ev);
  if (buffer.length > MAX) buffer.shift();
  // eslint-disable-next-line no-console
  console.debug(`[pourfect:analytics] ${ev.name}`, ev.props ?? "");
}

export function track(name: string, props?: Record<string, string | number | boolean>) {
  emit({ name, props, ts: Date.now() });
}

export function getEvents(): AnalyticsEvent[] {
  return [...buffer];
}

if (typeof window !== "undefined") {
  (window as unknown as Record<string, unknown>).__pourfectAnalytics = { getEvents };
}
