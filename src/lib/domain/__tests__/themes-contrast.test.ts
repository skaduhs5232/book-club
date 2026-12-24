import { describe, expect, it } from "vitest";
import { THEMES } from "@/lib/themes";

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").slice(0, 6);
  const num = Number.parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

describe("WCAG 2.1 AA contrast compliance across all 5 editorial themes", () => {
  for (const theme of THEMES) {
    it(`meets >= 4.5:1 text & button contrast and >= 4.5:1 roulette label contrast in "${theme.id}"`, () => {
      const { tokens } = theme;

      expect(contrastRatio(tokens.text, tokens.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(tokens.text, tokens.surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(tokens.text, tokens.surfaceAlt)).toBeGreaterThanOrEqual(4.5);

      expect(contrastRatio(tokens.textMuted, tokens.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(tokens.textMuted, tokens.surface)).toBeGreaterThanOrEqual(4.5);

      expect(
        contrastRatio(tokens.accentContrast, tokens.accent)
      ).toBeGreaterThanOrEqual(4.5);

      expect(
        contrastRatio(tokens.accentText, tokens.surface)
      ).toBeGreaterThanOrEqual(4.5);

      expect(
        contrastRatio(tokens.secondaryContrast, tokens.secondary)
      ).toBeGreaterThanOrEqual(4.5);

      for (const sliceColor of tokens.wheelPalette) {
        expect(
          contrastRatio(tokens.wheelInk, sliceColor)
        ).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
});
