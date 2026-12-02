"use client";

import { LazyMotion, domAnimation, m, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

// Based on Magic UI's Blur Fade registry component. Keep the reveal short
// and apply it only to demo image changes, away from the initial hero paint.
export function BlurFade({ children }: { children: ReactNode }) {
  const reducedMotion = useReducedMotion();
  return (
    <LazyMotion features={domAnimation}>
      <m.div
        initial={
          reducedMotion ? false : { opacity: 0.65, y: 5, filter: "blur(3px)" }
        }
        animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
        transition={{ duration: 0.24, ease: "easeOut" }}
      >
        {children}
      </m.div>
    </LazyMotion>
  );
}
