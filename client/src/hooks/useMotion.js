const REDUCED = '(prefers-reduced-motion: reduce)';
const FINE_POINTER = '(hover: hover) and (pointer: fine)';

export const prefersReducedMotion = () => window.matchMedia(REDUCED).matches;
export const hasFinePointer = () => window.matchMedia(FINE_POINTER).matches;
