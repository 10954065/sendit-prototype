export const STORY_THEME_IDS = [
  "gradient",
  "minimal",
  "dark",
  "light",
  "colourful",
  "romantic",
  "playful",
  "bold",
] as const;
export type StoryThemeId = (typeof STORY_THEME_IDS)[number];

export type Background =
  | { kind: "solid"; color: string }
  | { kind: "linear"; angle: number; stops: ReadonlyArray<readonly [number, string]> }
  | { kind: "radial"; stops: ReadonlyArray<readonly [number, string]> };

export type Decoration = "none" | "blobs" | "confetti" | "hearts" | "grid" | "stripes" | "sparkles";

/**
 * How a theme dresses an uploaded photo: the theme background washes over a blurred
 * copy of the photo, the photo itself gets a colour grade, and the frame can tilt.
 */
export interface PhotoStyle {
  /** Opacity of the theme background painted over the blurred photo backdrop (0 to 1). */
  tint: number;
  /** Colour grade blended onto the sharp photo; null keeps the photo untouched. */
  grade: { color: string; mode: "soft-light" | "multiply" | "screen" | "overlay"; alpha: number } | null;
  /** Frame rotation in degrees. */
  tilt: number;
}

export interface StoryTheme {
  id: StoryThemeId;
  label: string;
  background: Background;
  decoration: Decoration;
  decorationColors: readonly string[];
  card: { fill: string; text: string; label: string; shadow: boolean };
  answer: { text: string; weight: number };
  cta: { fill: string; text: string; subtext: string };
  brand: { mark: "color" | "mono"; text: string };
  /** Swatch for the theme picker. */
  swatch: string;
  photo: PhotoStyle;
}

export const STORY_THEMES: Record<StoryThemeId, StoryTheme> = {
  gradient: {
    id: "gradient",
    label: "Gradient",
    background: { kind: "linear", angle: 155, stops: [[0, "#FF5B37"], [0.55, "#FF3D7F"], [1, "#7B3CFF"]] },
    decoration: "blobs",
    decorationColors: ["rgba(255,246,234,0.16)", "rgba(200,245,96,0.22)"],
    card: { fill: "#FFF6EA", text: "#16121F", label: "#FF5B37", shadow: true },
    answer: { text: "#FFF6EA", weight: 800 },
    cta: { fill: "#16121F", text: "#FFF6EA", subtext: "#C8F560" },
    brand: { mark: "color", text: "#FFF6EA" },
    swatch: "linear-gradient(155deg,#FF5B37,#FF3D7F 55%,#7B3CFF)",
    photo: { tint: 0.72, grade: { color: "#FF3D7F", mode: "soft-light", alpha: 0.45 }, tilt: -2 },
  },
  minimal: {
    id: "minimal",
    label: "Minimal",
    background: { kind: "solid", color: "#F4F1EC" },
    decoration: "none",
    decorationColors: [],
    card: { fill: "#FFFFFF", text: "#16121F", label: "#8A8296", shadow: true },
    answer: { text: "#16121F", weight: 700 },
    cta: { fill: "#16121F", text: "#FFFFFF", subtext: "#BDB6C8" },
    brand: { mark: "color", text: "#16121F" },
    swatch: "#F4F1EC",
    photo: { tint: 0.88, grade: null, tilt: 0 },
  },
  dark: {
    id: "dark",
    label: "Dark",
    background: { kind: "radial", stops: [[0, "#2A2140"], [1, "#0D0B13"]] },
    decoration: "sparkles",
    decorationColors: ["rgba(200,245,96,0.85)", "rgba(255,91,55,0.8)"],
    card: { fill: "#1E1830", text: "#FFF6EA", label: "#C8F560", shadow: false },
    answer: { text: "#FFF6EA", weight: 800 },
    cta: { fill: "#C8F560", text: "#16121F", subtext: "#16121F" },
    brand: { mark: "color", text: "#FFF6EA" },
    swatch: "radial-gradient(#2A2140,#0D0B13)",
    photo: { tint: 0.8, grade: { color: "#2A2140", mode: "multiply", alpha: 0.35 }, tilt: 0 },
  },
  light: {
    id: "light",
    label: "Light",
    background: { kind: "linear", angle: 180, stops: [[0, "#FFF6EA"], [1, "#FFE3CC"]] },
    decoration: "grid",
    decorationColors: ["rgba(22,18,31,0.06)"],
    card: { fill: "#16121F", text: "#FFF6EA", label: "#FF8A6B", shadow: true },
    answer: { text: "#16121F", weight: 800 },
    cta: { fill: "#FF5B37", text: "#16121F", subtext: "#16121F" },
    brand: { mark: "color", text: "#16121F" },
    swatch: "linear-gradient(#FFF6EA,#FFE3CC)",
    photo: { tint: 0.86, grade: { color: "#FFE3CC", mode: "soft-light", alpha: 0.5 }, tilt: 1.5 },
  },
  colourful: {
    id: "colourful",
    label: "Colourful",
    background: { kind: "linear", angle: 135, stops: [[0, "#00C2A8"], [0.35, "#2F7BFF"], [0.7, "#B44CFF"], [1, "#FF4FA3"]] },
    decoration: "confetti",
    decorationColors: ["#C8F560", "#FFD23F", "#FFF6EA", "#FF5B37"],
    card: { fill: "#FFFFFF", text: "#16121F", label: "#2F7BFF", shadow: true },
    answer: { text: "#FFFFFF", weight: 800 },
    cta: { fill: "#FFD23F", text: "#16121F", subtext: "#16121F" },
    brand: { mark: "color", text: "#FFFFFF" },
    swatch: "linear-gradient(135deg,#00C2A8,#2F7BFF,#B44CFF,#FF4FA3)",
    photo: { tint: 0.7, grade: { color: "#B44CFF", mode: "soft-light", alpha: 0.45 }, tilt: 3 },
  },
  romantic: {
    id: "romantic",
    label: "Romantic",
    background: { kind: "linear", angle: 170, stops: [[0, "#FFD1DC"], [0.6, "#FF8FAB"], [1, "#E0457B"]] },
    decoration: "hearts",
    decorationColors: ["rgba(255,255,255,0.55)", "rgba(224,69,123,0.35)"],
    card: { fill: "#FFF5F7", text: "#4A1530", label: "#E0457B", shadow: true },
    answer: { text: "#4A1530", weight: 800 },
    cta: { fill: "#4A1530", text: "#FFF5F7", subtext: "#FFD1DC" },
    brand: { mark: "color", text: "#4A1530" },
    swatch: "linear-gradient(170deg,#FFD1DC,#FF8FAB,#E0457B)",
    photo: { tint: 0.74, grade: { color: "#FF8FAB", mode: "soft-light", alpha: 0.55 }, tilt: -2.5 },
  },
  playful: {
    id: "playful",
    label: "Playful",
    background: { kind: "solid", color: "#C8F560" },
    decoration: "blobs",
    decorationColors: ["#FF5B37", "#7B3CFF", "#16121F"],
    card: { fill: "#FFFFFF", text: "#16121F", label: "#7B3CFF", shadow: false },
    answer: { text: "#16121F", weight: 800 },
    cta: { fill: "#7B3CFF", text: "#FFFFFF", subtext: "#E6DBFF" },
    brand: { mark: "color", text: "#16121F" },
    swatch: "#C8F560",
    photo: { tint: 0.82, grade: { color: "#C8F560", mode: "soft-light", alpha: 0.35 }, tilt: 3 },
  },
  bold: {
    id: "bold",
    label: "Bold",
    background: { kind: "solid", color: "#16121F" },
    decoration: "stripes",
    decorationColors: ["#FF5B37"],
    card: { fill: "#FF5B37", text: "#16121F", label: "#16121F", shadow: false },
    answer: { text: "#FFF6EA", weight: 800 },
    cta: { fill: "#FFF6EA", text: "#16121F", subtext: "#FF5B37" },
    brand: { mark: "color", text: "#FFF6EA" },
    swatch: "#16121F",
    photo: { tint: 0.84, grade: { color: "#FF5B37", mode: "overlay", alpha: 0.22 }, tilt: 0 },
  },
};

export function getStoryTheme(id: string): StoryTheme {
  return (STORY_THEMES as Record<string, StoryTheme>)[id] ?? STORY_THEMES.gradient;
}
