import { useLayoutEffect } from 'react';

const easeInOut = (t) => (1 - Math.cos(Math.PI * t)) / 2;

// After a swipe the page walks on by itself to the next place worth looking at.
// It keeps the direction of the swipe, never pulls back, and any touch ends it.
// `getStops` returns page positions in pixels, from top to bottom.
export default function useStops(enabled, getStops) {
  // A layout effect, so a walk in progress ends before another page is shown.
  useLayoutEffect(() => {
    if (!enabled) return undefined;
    let touching = false;
    let touched = false;
    let last = window.scrollY;
    let direction = 1;
    let timer = 0;
    let frame = 0;
    let halted = false;

    const cancel = () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      frame = 0;
    };

    const walk = (to) => {
      const from = window.scrollY;
      const distance = to - from;
      if (Math.abs(distance) < 2) return;
      const duration = Math.min(360 + Math.abs(distance) * 0.75, 1250);
      const start = performance.now();
      const step = (now) => {
        const t = Math.min((now - start) / duration, 1);
        window.scrollTo({ top: from + distance * easeInOut(t), behavior: 'instant' });
        frame = t < 1 ? window.requestAnimationFrame(step) : 0;
      };
      frame = window.requestAnimationFrame(step);
    };

    const settle = () => {
      if (touching || !touched || frame) return;
      touched = false;
      const stops = getStops();
      const y = window.scrollY;
      const near = window.innerHeight * 0.14;
      if (y < stops[0] - near || y > stops[stops.length - 1] + near) return;
      const close = stops.find((stop) => Math.abs(stop - y) < near);
      const ahead = direction > 0 ? stops.find((stop) => stop > y) : stops.findLast((stop) => stop < y);
      const target = close ?? ahead;
      if (target !== undefined) walk(target);
    };

    const handleScroll = () => {
      const y = window.scrollY;
      if (y !== last) direction = Math.sign(y - last);
      last = y;
      if (frame) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(settle, 110);
    };
    const handleStart = () => {
      halted = frame !== 0;
      cancel();
      touching = true;
      touched = true;
    };
    const handleEnd = (event) => {
      touching = event.touches.length > 0;
      window.clearTimeout(timer);
      timer = window.setTimeout(settle, 110);
    };

    // A touch that stops the walk is not a tap on whatever was passing by.
    const handleClick = (event) => {
      if (!halted) return;
      halted = false;
      event.preventDefault();
      event.stopPropagation();
    };

    window.addEventListener('click', handleClick, true);
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('touchstart', handleStart, { passive: true });
    window.addEventListener('touchend', handleEnd, { passive: true });
    window.addEventListener('touchcancel', handleEnd, { passive: true });
    window.addEventListener('wheel', cancel, { passive: true });
    window.addEventListener('keydown', cancel);
    return () => {
      cancel();
      window.removeEventListener('click', handleClick, true);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('touchstart', handleStart);
      window.removeEventListener('touchend', handleEnd);
      window.removeEventListener('touchcancel', handleEnd);
      window.removeEventListener('wheel', cancel);
      window.removeEventListener('keydown', cancel);
    };
  }, [enabled, getStops]);
}
