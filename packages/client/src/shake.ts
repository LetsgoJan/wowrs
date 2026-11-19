/** Maximum visual offset of a shaking ball, in world units. */
export const SHAKE_AMPLITUDE = 2.5;

/** Stable per-id phase, so balls fighting each other do not shake in sync. */
function phaseFor(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return (hash >>> 0) % 1000;
}

/**
 * Visual-only offset for a ball that is fighting. Does not change its real position.
 * `timeMs` is the render time.
 */
export function shakeOffset(id: string, timeMs: number): { x: number; y: number } {
  const t = timeMs + phaseFor(id);
  return {
    x: Math.sin(t * 0.09) * SHAKE_AMPLITUDE,
    y: Math.cos(t * 0.113) * SHAKE_AMPLITUDE,
  };
}
