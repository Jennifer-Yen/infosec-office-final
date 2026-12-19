import { performance } from 'node:perf_hooks';

export const SCENE_LEASE_MS = 20_000;
type ClockScene = { id: string; elapsed_ms: number; started_at: Date | null };
const anchors = new Map<string, { checkpoint: number; elapsed: number; monotonic: number }>();

export function anchorScene(scene: ClockScene, monotonic = performance.now()) {
  if (!scene.started_at) { anchors.delete(scene.id); return; }
  if (anchors.size >= 5000) anchors.delete(anchors.keys().next().value!);
  anchors.set(scene.id, { checkpoint: +new Date(scene.started_at), elapsed: scene.elapsed_ms, monotonic });
}

function sinceCheckpoint(scene: ClockScene, wallTime: number) {
  if (!scene.started_at) return 0;
  const checkpoint = +new Date(scene.started_at);
  const anchor = anchors.get(scene.id);
  // Across workers/restarts, only the persisted bounded checkpoint is available.
  // Within this process, wall clock adjustments cannot change elapsed time.
  return Math.max(0, anchor?.checkpoint === checkpoint && anchor.elapsed === scene.elapsed_ms
    ? performance.now() - anchor.monotonic : wallTime - checkpoint);
}

export function sceneExpired(scene: ClockScene, wallTime: number) {
  if (scene.started_at && +new Date(scene.started_at) > wallTime) {
    const anchor = anchors.get(scene.id);
    if (anchor?.checkpoint !== +new Date(scene.started_at) || anchor.elapsed !== scene.elapsed_ms) return true;
  }
  return !!scene.started_at && sinceCheckpoint(scene, wallTime) > SCENE_LEASE_MS;
}

export function sceneElapsedMs(scene: ClockScene, wallTime: number) {
  return Math.min(2147483647, Math.floor(scene.elapsed_ms + Math.min(SCENE_LEASE_MS, sinceCheckpoint(scene, wallTime))));
}
