"use client";

import { useEffect, useRef, type RefObject } from "react";

export type SwipeDirection = "left" | "right" | "up" | "down";

export interface SwipeOptions {
  /** Pixels the finger must travel along the main axis before it counts. */
  threshold?: number;
  /** Which axis to track. Horizontal swipes never fight vertical scrolling, and vice versa. */
  axis?: "x" | "y";
  /** Only start when the touch begins within this many px of the left edge (edge-swipe-back). */
  edge?: number;
  /** Ignore touches that start within this many px of the left edge (that zone belongs to another gesture). */
  ignoreEdge?: number;
  /** Live drag offset along the axis, for follow-the-finger feedback. 0 when released. */
  onMove?: (delta: number) => void;
  onSwipe: (direction: SwipeDirection) => void;
  enabled?: boolean;
}

const INTERACTIVE = "input, textarea, select, [contenteditable='true'], [data-no-swipe]";

/** True when the touch started on something that scrolls sideways itself (chip rows, carousels). */
function insideHorizontalScroller(target: EventTarget | null, root: HTMLElement): boolean {
  let el = target instanceof HTMLElement ? target : null;
  while (el && el !== root.parentElement) {
    if (el.scrollWidth > el.clientWidth + 2) {
      const overflow = getComputedStyle(el).overflowX;
      if (overflow === "auto" || overflow === "scroll") return true;
    }
    el = el.parentElement;
  }
  return false;
}

/**
 * Touch swipe detection. Touch events keep flowing while the page scrolls (pointer events
 * get cancelled), so we decide the gesture's axis after a few px and simply ignore
 * gestures on the other axis: ordinary scrolling is never blocked. Form fields and
 * inner sideways scrollers are left alone. Reports a live offset to follow the finger.
 */
export function useSwipe<T extends HTMLElement>(ref: RefObject<T | null>, options: SwipeOptions): void {
  const latest = useRef(options);
  useEffect(() => {
    latest.current = options;
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let start: { x: number; y: number } | null = null;
    let locked: "x" | "y" | null = null;
    let last = { dx: 0, dy: 0 };

    const reset = () => {
      if (locked) latest.current.onMove?.(0);
      start = null;
      locked = null;
    };

    const onStart = (e: TouchEvent) => {
      const o = latest.current;
      const t = e.touches[0];
      if (o.enabled === false || !t || e.touches.length > 1) return;
      if (e.target instanceof Element && e.target.closest(INTERACTIVE)) return;
      if (o.edge !== undefined && t.clientX > o.edge) return;
      if (o.ignoreEdge !== undefined && t.clientX <= o.ignoreEdge) return;
      if ((o.axis ?? "x") === "x" && insideHorizontalScroller(e.target, el)) return;
      start = { x: t.clientX, y: t.clientY };
      locked = null;
      last = { dx: 0, dy: 0 };
    };

    const onMoveTouch = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!start || !t) return;
      const dx = t.clientX - start.x;
      const dy = t.clientY - start.y;
      last = { dx, dy };
      const axis = latest.current.axis ?? "x";
      if (!locked) {
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
        locked = Math.abs(dx) > Math.abs(dy) * 1.2 ? "x" : "y";
        if (locked !== axis) {
          start = null;
          locked = null;
          return;
        }
      }
      latest.current.onMove?.(axis === "x" ? dx : dy);
    };

    const onEnd = () => {
      if (!start) return;
      const o = latest.current;
      const axis = o.axis ?? "x";
      const wasLocked = locked === axis;
      const { dx, dy } = last;
      reset();
      if (!wasLocked) return;
      const threshold = o.threshold ?? 60;
      if (axis === "x" && Math.abs(dx) >= threshold) o.onSwipe(dx < 0 ? "left" : "right");
      if (axis === "y" && Math.abs(dy) >= threshold) o.onSwipe(dy < 0 ? "up" : "down");
    };

    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMoveTouch, { passive: true });
    el.addEventListener("touchend", onEnd, { passive: true });
    el.addEventListener("touchcancel", reset, { passive: true });
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMoveTouch);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", reset);
    };
  }, [ref]);
}
