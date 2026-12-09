/**
 * Compatibility facade bridging legacy `src/game/audio.ts` imports
 * (`adManager.ts`, `Overlays.tsx`, and existing compliance tests) to the
 * unified relaxing Web Audio engine in `src/utils/audioManager.ts`.
 *
 * Ensures strictly ONE shared AudioContext and unified mute / pause / ad state
 * across the entire application.
 */

import {
  audioManager,
  BIOME_AMBIENCE_SPECS,
  type AmbienceBiome,
  type BiomeAmbienceSpec,
} from "../utils/audioManager";

export { BIOME_AMBIENCE_SPECS, type AmbienceBiome, type BiomeAmbienceSpec };

export function isHostAudioMuted(): boolean {
  return audioManager.isHostAudioMuted();
}

export function isEffectivelyMuted(): boolean {
  return audioManager.isEffectivelyMuted();
}

export function setAudioMuted(m: boolean): void {
  audioManager.setMuted(m, false);
}

export function setAmbienceEnabled(on: boolean): void {
  audioManager.setBgmEnabled(on);
}

export function setPlatformAudioEnabled(enabled: boolean): void {
  audioManager.setPlatformAudioEnabled(enabled);
}

export function setVisibilityAudioPaused(hidden: boolean): void {
  audioManager.setVisibilityPaused(hidden);
}

export function setAdAudioPaused(paused: boolean): void {
  audioManager.setAdPaused(paused);
}

export function unlockAudioFromGesture(): void {
  audioManager.init();
}

export function installAudioUnlockListeners(): () => void {
  return audioManager.installUnlockListeners();
}

export const sfx = {
  ui: () => audioManager.playTap(),
  lift: () => audioManager.playTap(),
  drop: () => audioManager.playDeselect(),
  pourStart: (durationMs = 450, progressFactor = 0) => audioManager.playPour(durationMs, progressFactor),
  glug: (fill = 0, step = 0) => audioManager.playPourGlug(fill, step),
  sinkDrain: () => audioManager.playSinkDrain(),
  bottleComplete: (completedIndex = 0) => audioManager.playBottleComplete(completedIndex),
  splash: () => audioManager.playSplash(),
  bubble: () => audioManager.playBubble(),
  invalid: () => audioManager.playError(),
  locked: () => audioManager.playError(),
  undo: () => audioManager.playUndo(),
  star: (i = 0) => audioManager.playStar(i),
  powerup: () => audioManager.playPowerup(),
  bossIntro: (isGod = false) => audioManager.playBossIntro(isGod),
  win: () => audioManager.playLevelWin(),
};

export function stopPourStream(): void {
  audioManager.stopPour();
}

export function startAmbience(biome?: AmbienceBiome): void {
  audioManager.startBGM(biome);
}

export function setAmbienceBiome(biome: AmbienceBiome): void {
  audioManager.setBiome(biome);
}

export function disposeAudio(): void {
  audioManager.dispose();
}

export function _resetAudioForTests(): void {
  audioManager._resetForTests();
}
