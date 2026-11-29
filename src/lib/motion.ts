"use client";

/** Matches --dur-exit in globals.css (drawers use their own, longer exit). */
export const EXIT_MS = 150;
export const DRAWER_EXIT_MS = 230;

/**
 * A closed <dialog> plays its exit transition before the component unmounts it:
 * call the parent's onClose once the animation has finished.
 */
export function afterExit(fn: () => void, ms = EXIT_MS) {
  window.setTimeout(fn, ms);
}
