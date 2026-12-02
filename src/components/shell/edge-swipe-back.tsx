"use client";

import { ChevronLeft } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useSwipe } from "@/lib/use-swipe";

/** Bottom-nav destinations: there is nothing "behind" these, so the gesture is off there. */
const TOP_LEVEL = new Set(["/home", "/inbox", "/answers", "/notifications", "/me"]);
const EDGE_PX = 28;
const TRIGGER_PX = 90;

/**
 * Swipe in from the left edge to go back, like a native app. Home-screen apps on iPhone
 * lose Safari's own back gesture, so this restores it. A chevron follows the finger.
 */
export function EdgeSwipeBack({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const area = useRef<HTMLDivElement>(null);
  const [pull, setPull] = useState(0);
  const enabled = !TOP_LEVEL.has(pathname);

  useSwipe(area, {
    edge: EDGE_PX,
    threshold: TRIGGER_PX,
    enabled,
    onMove: (dx) => setPull(Math.max(0, Math.min(120, dx))),
    onSwipe: (dir) => {
      if (dir !== "right") return;
      if (window.history.length > 1) router.back();
      else router.push("/home");
    },
  });

  const progress = Math.min(1, pull / TRIGGER_PX);
  return (
    <div ref={area} className="relative">
      {pull > 0 ? (
        <span
          aria-hidden="true"
          className="pointer-events-none fixed left-0 top-1/2 z-50 inline-flex size-11 items-center justify-center rounded-full border-2 border-ink bg-lime text-[#16121F] shadow-pop"
          style={{ transform: `translate(${pull * 0.6 - 30}px, -50%) scale(${0.7 + progress * 0.3})`, opacity: 0.4 + progress * 0.6 }}
        >
          <ChevronLeft className="size-6" />
        </span>
      ) : null}
      {children}
    </div>
  );
}
