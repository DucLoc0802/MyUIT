export function isReducedMotion() {
  return (
    document.documentElement.dataset.reducedMotion === 'true' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function motionDurationMillis(value: string) {
  const token = value.trim();
  const amount = Number.parseFloat(token);
  if (!Number.isFinite(amount) || amount < 0) return 0;
  if (token.endsWith('ms')) return amount;
  if (token.endsWith('s')) return Math.round(amount * 1000);
  return 0;
}

export function playMotion(
  element: HTMLElement,
  keyframes: Keyframe[],
  durationToken: string,
  easingToken = '--motion-ease-out',
) {
  if (isReducedMotion() || typeof element.animate !== 'function') return;
  const style = getComputedStyle(element);
  const duration = motionDurationMillis(style.getPropertyValue(durationToken));
  if (!(duration > 0)) return;
  return element.animate(keyframes, {
    duration,
    easing: style.getPropertyValue(easingToken).trim() || 'ease-out',
    fill: 'backwards',
  });
}
