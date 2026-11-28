/*
 * Clicks and taps release packets, at most a few per second.
 */

const windowMs = 1000;
const releasesPerSecond = 4;

// Whether a call at nowMs is allowed: at most maxPerSecond in any second
export const createRateLimiter = (
  maxPerSecond: number
): ((nowMs: number) => boolean) => {
  const accepted: number[] = [];
  return (nowMs) => {
    while (accepted.length > 0 && nowMs - accepted[0] >= windowMs) {
      accepted.shift();
    }
    if (accepted.length >= maxPerSecond) {
      return false;
    }
    accepted.push(nowMs);
    return true;
  };
};

// Calls handler with the pointer's position in CSS pixels; returns a remover
export const onRelease = (
  target: HTMLElement,
  handler: (cssX: number, cssY: number) => void
): (() => void) => {
  const allow = createRateLimiter(releasesPerSecond);
  const listener = (event: PointerEvent): void => {
    if (!allow(event.timeStamp)) {
      return;
    }
    const bounds = target.getBoundingClientRect();
    handler(event.clientX - bounds.left, event.clientY - bounds.top);
  };
  target.addEventListener("pointerdown", listener);
  return () => target.removeEventListener("pointerdown", listener);
};
