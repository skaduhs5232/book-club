"use client";

import confetti from "canvas-confetti";

export function fireCelebrationConfetti(reducedMotion = false): void {
  if (reducedMotion || typeof window === "undefined") return;
  try {
    confetti({
      particleCount: 70,
      spread: 72,
      startVelocity: 34,
      origin: { y: 0.65 },
    });
    window.setTimeout(() => {
      try {
        confetti({
          particleCount: 40,
          angle: 60,
          spread: 55,
          origin: { x: 0.15, y: 0.65 },
        });
        confetti({
          particleCount: 40,
          angle: 120,
          spread: 55,
          origin: { x: 0.85, y: 0.65 },
        });
      } catch {
        // ignore canvas errors
      }
    }, 180);
  } catch {
    // ignore canvas errors in headless environments
  }
}
