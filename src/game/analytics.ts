/**
 * Offline-only analytics stub.
 * Zero external network calls or third-party telemetry fire during gameplay.
 */

export interface AnalyticsEvent {
  name: string;
  props?: Record<string, string | number | boolean>;
  ts: number;
}

const buffer: AnalyticsEvent[] = [];
const MAX = 200;

export function track(name: string, props?: Record<string, string | number | boolean>) {
  buffer.push({ name, props, ts: Date.now() });
  if (buffer.length > MAX) buffer.shift();
}

export function getEvents(): AnalyticsEvent[] {
  return [...buffer];
}
