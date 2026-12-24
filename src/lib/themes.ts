import type { ThemeId } from "@/types/club";

export interface ThemeDefinition {
  id: ThemeId;
  /** Accessible label for screen readers only (not rendered visibly as text) */
  ariaLabel: string;
  isDark: boolean;
  /** Primary visual swatch color for the pure color dot */
  swatchPrimary: string;
  /** Secondary inner/ring tint so each dot has an unmistakable signature */
  swatchSecondary: string;
  tokens: {
    bg: string;
    surface: string;
    surfaceAlt: string;
    text: string;
    textMuted: string;
    accent: string;
    accentContrast: string;
    accentText: string;
    secondary: string;
    secondaryContrast: string;
    border: string;
    radius: string;
    wheelPalette: [string, string, string, string, string, string];
    wheelInk: string;
  };
}

export const DEFAULT_THEME_ID: ThemeId = "biblioteca-classica";

export const THEMES: ThemeDefinition[] = [
  {
    id: "biblioteca-classica",
    ariaLabel: "Tema creme e terracota clássico",
    isDark: false,
    swatchPrimary: "#B85038",
    swatchSecondary: "#FAF5EC",
    tokens: {
      bg: "#FAF5EC",
      surface: "#FFFDF9",
      surfaceAlt: "#EFE6D8",
      text: "#2B2118",
      textMuted: "#655344",
      accent: "#B85038",
      accentContrast: "#FFFDF9",
      accentText: "#9D3F29",
      secondary: "#4A6B53",
      secondaryContrast: "#FFFFFF",
      border: "#DECFC0",
      radius: "0.875rem",
      wheelPalette: [
        "#F3D1C5",
        "#D8E5DA",
        "#F2DFC1",
        "#E5D6CE",
        "#DCE2CC",
        "#EED5DC",
      ],
      wheelInk: "#2B2118",
    },
  },
  {
    id: "cafe-literario",
    ariaLabel: "Tema sépia e caramelo café",
    isDark: false,
    swatchPrimary: "#8C4B20",
    swatchSecondary: "#EADCC9",
    tokens: {
      bg: "#EFE5D8",
      surface: "#FAF4EC",
      surfaceAlt: "#E3D5C3",
      text: "#231A15",
      textMuted: "#56473D",
      accent: "#8C4B20",
      accentContrast: "#FFFFFF",
      accentText: "#7C4019",
      secondary: "#555B47",
      secondaryContrast: "#FFFFFF",
      border: "#D2C2AE",
      radius: "0.75rem",
      wheelPalette: [
        "#EBCFB8",
        "#D8DDD0",
        "#EEDCC0",
        "#E1CFC4",
        "#D3DAD0",
        "#E8D5C0",
      ],
      wheelInk: "#231A15",
    },
  },
  {
    id: "jardim-botanico",
    ariaLabel: "Tema verde botânico e sálvia",
    isDark: false,
    swatchPrimary: "#2F6F4E",
    swatchSecondary: "#DCECE0",
    tokens: {
      bg: "#ECF5EE",
      surface: "#FFFFFF",
      surfaceAlt: "#DCEBE0",
      text: "#16291D",
      textMuted: "#3F5746",
      accent: "#2F6F4E",
      accentContrast: "#FFFFFF",
      accentText: "#24583D",
      secondary: "#C68B2C",
      secondaryContrast: "#16291D",
      border: "#C3D8C8",
      radius: "1.25rem",
      wheelPalette: [
        "#CEE5D6",
        "#F3E0BE",
        "#D8E9D5",
        "#E8DFC8",
        "#CBE1DE",
        "#E3E8CC",
      ],
      wheelInk: "#16291D",
    },
  },
  {
    id: "noite-de-leitura",
    ariaLabel: "Tema noturno azul-ardósia e âmbar",
    isDark: true,
    swatchPrimary: "#161E31",
    swatchSecondary: "#E5A94C",
    tokens: {
      bg: "#0D121F",
      surface: "#161E31",
      surfaceAlt: "#202B44",
      text: "#F3EFE8",
      textMuted: "#B6BFCE",
      accent: "#E5A94C",
      accentContrast: "#0D121F",
      accentText: "#EEB965",
      secondary: "#9D90C7",
      secondaryContrast: "#0D121F",
      border: "#2C3957",
      radius: "1rem",
      wheelPalette: [
        "#3A2A1E",
        "#272342",
        "#1E3538",
        "#3B2433",
        "#23324A",
        "#2E3624",
      ],
      wheelInk: "#F3EFE8",
    },
  },
  {
    id: "caderno-minimal",
    ariaLabel: "Tema minimalista branco pontilhado e azul-tinta",
    isDark: false,
    swatchPrimary: "#2554C7",
    swatchSecondary: "#FFFFFF",
    tokens: {
      bg: "#F7F8FA",
      surface: "#FFFFFF",
      surfaceAlt: "#ECEFF4",
      text: "#18181B",
      textMuted: "#52525B",
      accent: "#2554C7",
      accentContrast: "#FFFFFF",
      accentText: "#1E46AA",
      secondary: "#E06D53",
      secondaryContrast: "#18181B",
      border: "#DCE0E8",
      radius: "0.45rem",
      wheelPalette: [
        "#D8E2FA",
        "#FADAD2",
        "#E2E8F0",
        "#F5E4CA",
        "#D7EFE8",
        "#E8DEF8",
      ],
      wheelInk: "#18181B",
    },
  },
  {
    id: "lavanda-poetica",
    ariaLabel: "Tema lavanda e ameixa poético",
    isDark: false,
    swatchPrimary: "#6D44B8",
    swatchSecondary: "#F4F0FA",
    tokens: {
      bg: "#F4F0FA",
      surface: "#FFFFFF",
      surfaceAlt: "#E7DFF3",
      text: "#231B33",
      textMuted: "#52476B",
      accent: "#6D44B8",
      accentContrast: "#FFFFFF",
      accentText: "#5A33A0",
      secondary: "#B4527A",
      secondaryContrast: "#FFFFFF",
      border: "#D8CCEB",
      radius: "1rem",
      wheelPalette: ["#E3D8F5", "#F5D9E5", "#D9E4F5", "#EEDDF0", "#DDEBE6", "#F3E5D4"],
      wheelInk: "#231B33",
    },
  },
  {
    id: "oceano-profundo",
    ariaLabel: "Tema azul-petróleo e coral oceânico",
    isDark: false,
    swatchPrimary: "#0E6F82",
    swatchSecondary: "#E0794F",
    tokens: {
      bg: "#EAF4F6",
      surface: "#FFFFFF",
      surfaceAlt: "#D6EAEE",
      text: "#0F2A33",
      textMuted: "#3C5963",
      accent: "#0E6F82",
      accentContrast: "#FFFFFF",
      accentText: "#0B5A6B",
      secondary: "#E0794F",
      secondaryContrast: "#0F2A33",
      border: "#BCD8DE",
      radius: "0.75rem",
      wheelPalette: ["#CBE6EC", "#F7DACB", "#D6E8E2", "#E5E0F0", "#F3E6C8", "#CFE0F0"],
      wheelInk: "#0F2A33",
    },
  },
  {
    id: "rose-vintage",
    ariaLabel: "Tema rosa vintage e verde-sálvia",
    isDark: false,
    swatchPrimary: "#A63D58",
    swatchSecondary: "#FBF0F1",
    tokens: {
      bg: "#FBF0F1",
      surface: "#FFFDFD",
      surfaceAlt: "#F3DEE1",
      text: "#33191F",
      textMuted: "#6B4750",
      accent: "#A63D58",
      accentContrast: "#FFFFFF",
      accentText: "#8F2F49",
      secondary: "#4F6F5B",
      secondaryContrast: "#FFFFFF",
      border: "#E8CDD2",
      radius: "1.1rem",
      wheelPalette: ["#F5D3DA", "#D9E6DC", "#F6E3C9", "#E9D6E6", "#D6E3EE", "#F0DCD0"],
      wheelInk: "#33191F",
    },
  },
  {
    id: "floresta-noturna",
    ariaLabel: "Tema noturno verde-floresta e dourado",
    isDark: true,
    swatchPrimary: "#16251C",
    swatchSecondary: "#7FD08F",
    tokens: {
      bg: "#0E1812",
      surface: "#16251C",
      surfaceAlt: "#1F3427",
      text: "#EDF3EA",
      textMuted: "#AEC2B3",
      accent: "#7FD08F",
      accentContrast: "#0E1812",
      accentText: "#93DBA1",
      secondary: "#E0B15A",
      secondaryContrast: "#0E1812",
      border: "#2B4535",
      radius: "0.9rem",
      wheelPalette: ["#1F3A2A", "#2A2F45", "#3A2F22", "#2F3A2A", "#1E3A3A", "#3A2A33"],
      wheelInk: "#EDF3EA",
    },
  },
];

export function getThemeById(id?: string | null): ThemeDefinition {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}
