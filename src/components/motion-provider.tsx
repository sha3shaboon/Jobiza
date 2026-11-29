"use client";

import { MotionConfig } from "motion/react";

/** Motion's JS animations follow the system's reduced-motion setting too (CSS alone doesn't cover them). */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </MotionConfig>
  );
}
