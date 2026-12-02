"use client";

import { LazyMotion, MotionConfig, domAnimation, m } from "motion/react";

export default function Countdown({ remaining }: { remaining: number }) {
  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="user">
        <span className="countdown" role="status" aria-live="assertive">
          <m.span
            key={remaining}
            initial={{ opacity: 0.65, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.18 }}
          >
            {remaining}
          </m.span>
        </span>
      </MotionConfig>
    </LazyMotion>
  );
}
