"use client";

import { MARK } from "@/components/brand/mark-paths";
import { WORDMARK_HEIGHT, WORDMARK_PATH, WORDMARK_WIDTH } from "@/components/brand/wordmark-path";
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  computeCardLayout,
  computePhotoPromptLayout,
  computePromptLayout,
  coverCrop,
  type Measure,
  type Rect,
  type PhotoPromptCardLayout,
  type PromptCardLayout,
} from "./layout";
import { getStoryTheme, type Background, type StoryTheme } from "./themes";

export interface StoryCardInput {
  /** The post the question replied to: drawn as "↪ post" above the card (the whole conversation). */
  context?: string | null;
  question: string;
  answer: string;
  themeId: string;
  /** Adds the "🔗 Lowkie ›" link pill under the answer. */
  showCta: boolean;
}

export interface Fonts {
  display: string;
  body: string;
}

export function resolveFonts(): Fonts {
  const styles = getComputedStyle(document.documentElement);
  const display = styles.getPropertyValue("--font-display").trim() || "system-ui";
  const body = styles.getPropertyValue("--font-body").trim() || "system-ui";
  return { display, body };
}

export async function ensureFontsLoaded(fonts: Fonts): Promise<void> {
  if (!("fonts" in document)) return;
  await Promise.all([
    document.fonts.load(`800 64px ${fonts.display}`),
    document.fonts.load(`600 48px ${fonts.body}`),
    document.fonts.load(`700 48px ${fonts.body}`),
  ]).catch(() => undefined);
}

/** Deterministic PRNG so decorations are stable between preview and export. */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

export function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) h = Math.imul(h ^ input.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function paintBackground(ctx: CanvasRenderingContext2D, bg: Background): void {
  if (bg.kind === "solid") {
    ctx.fillStyle = bg.color;
  } else if (bg.kind === "linear") {
    const rad = ((bg.angle - 90) * Math.PI) / 180;
    const cx = CARD_WIDTH / 2;
    const cy = CARD_HEIGHT / 2;
    const len = Math.abs(CARD_WIDTH * Math.cos(rad)) / 2 + Math.abs(CARD_HEIGHT * Math.sin(rad)) / 2;
    const g = ctx.createLinearGradient(cx - Math.cos(rad) * len, cy - Math.sin(rad) * len, cx + Math.cos(rad) * len, cy + Math.sin(rad) * len);
    bg.stops.forEach(([o, c]) => g.addColorStop(o, c));
    ctx.fillStyle = g;
  } else {
    const g = ctx.createRadialGradient(CARD_WIDTH / 2, CARD_HEIGHT * 0.35, 80, CARD_WIDTH / 2, CARD_HEIGHT / 2, CARD_HEIGHT * 0.75);
    bg.stops.forEach(([o, c]) => g.addColorStop(o, c));
    ctx.fillStyle = g;
  }
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
}

function heartPath(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.3);
  ctx.bezierCurveTo(x, y, x - s * 0.5, y, x - s * 0.5, y + s * 0.3);
  ctx.bezierCurveTo(x - s * 0.5, y + s * 0.6, x, y + s * 0.8, x, y + s);
  ctx.bezierCurveTo(x, y + s * 0.8, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3);
  ctx.bezierCurveTo(x + s * 0.5, y, x, y, x, y + s * 0.3);
  ctx.fill();
}

export function paintDecorations(ctx: CanvasRenderingContext2D, theme: StoryTheme, seed: number): void {
  const rand = seeded(seed);
  const colors = theme.decorationColors;
  const pick = () => colors[Math.floor(rand() * colors.length)] ?? "transparent";
  ctx.save();
  switch (theme.decoration) {
    case "blobs": {
      const spots: Array<[number, number, number]> = [
        [CARD_WIDTH * 0.95, 180, 300],
        [40, CARD_HEIGHT * 0.62, 260],
        [CARD_WIDTH * 0.8, CARD_HEIGHT * 0.95, 230],
      ];
      spots.forEach(([x, y, r], i) => {
        ctx.fillStyle = colors[i % colors.length] ?? "transparent";
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    }
    case "confetti": {
      for (let i = 0; i < 70; i++) {
        ctx.fillStyle = pick();
        ctx.save();
        ctx.translate(rand() * CARD_WIDTH, rand() * CARD_HEIGHT);
        ctx.rotate(rand() * Math.PI);
        ctx.fillRect(-10, -4, 20 + rand() * 16, 8);
        ctx.restore();
      }
      break;
    }
    case "hearts": {
      for (let i = 0; i < 22; i++) {
        ctx.fillStyle = pick();
        heartPath(ctx, rand() * CARD_WIDTH, rand() * CARD_HEIGHT, 40 + rand() * 70);
      }
      break;
    }
    case "grid": {
      ctx.strokeStyle = pick();
      ctx.lineWidth = 2;
      for (let x = 0; x <= CARD_WIDTH; x += 72) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, CARD_HEIGHT);
        ctx.stroke();
      }
      for (let y = 0; y <= CARD_HEIGHT; y += 72) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(CARD_WIDTH, y);
        ctx.stroke();
      }
      break;
    }
    case "stripes": {
      ctx.fillStyle = pick();
      ctx.globalAlpha = 0.9;
      for (let i = -4; i < 3; i++) {
        ctx.save();
        ctx.translate(CARD_WIDTH, i * 90 + 120);
        ctx.rotate(-Math.PI / 5);
        ctx.fillRect(-60, 0, 520, 26);
        ctx.restore();
      }
      break;
    }
    case "sparkles": {
      for (let i = 0; i < 28; i++) {
        ctx.fillStyle = pick();
        const x = rand() * CARD_WIDTH;
        const y = rand() * CARD_HEIGHT;
        const s = 6 + rand() * 18;
        ctx.beginPath();
        ctx.moveTo(x, y - s);
        ctx.quadraticCurveTo(x, y, x + s, y);
        ctx.quadraticCurveTo(x, y, x, y + s);
        ctx.quadraticCurveTo(x, y, x - s, y);
        ctx.quadraticCurveTo(x, y, x, y - s);
        ctx.fill();
      }
      break;
    }
    case "none":
      break;
  }
  ctx.restore();
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radius: number): void {
  // arcTo misbehaves when the radius exceeds half the box; clamp to get true pills.
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function paintBrand(ctx: CanvasRenderingContext2D, theme: StoryTheme, y: number): void {
  const markSize = 84;
  const wordHeight = 50;
  const wordScale = wordHeight / WORDMARK_HEIGHT;
  const wordWidth = WORDMARK_WIDTH * wordScale;
  const total = markSize + 20 + wordWidth;
  const x = (CARD_WIDTH - total) / 2;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(markSize / MARK.size, markSize / MARK.size);
  ctx.fillStyle = "#FF5B37";
  roundRect(ctx, 0, 0, MARK.size, MARK.size, MARK.radius);
  ctx.fill();
  ctx.fillStyle = "#FFF6EA";
  ctx.fill(new Path2D(MARK.bubble));
  ctx.strokeStyle = "#16121F";
  ctx.lineCap = "round";
  ctx.lineWidth = 26;
  ctx.stroke(new Path2D(MARK.closedEye));
  ctx.lineWidth = 20;
  ctx.stroke(new Path2D(MARK.smile));
  ctx.fillStyle = "#16121F";
  ctx.beginPath();
  ctx.arc(MARK.openEye.cx, MARK.openEye.cy, MARK.openEye.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#C8F560";
  ctx.fill(new Path2D(MARK.sparkle));
  ctx.restore();

  ctx.save();
  ctx.translate(x + markSize + 20, y + (markSize - wordHeight) / 2 + 2);
  ctx.scale(wordScale, wordScale);
  ctx.fillStyle = theme.brand.text;
  ctx.fill(new Path2D(WORDMARK_PATH));
  ctx.restore();
}

/**
 * Permanent watermark: just the Lowkie logo, small and quiet, centred in the bottom strip.
 * Shown on every exported card so viewers on any platform know where it came from.
 */
export function paintWatermark(ctx: CanvasRenderingContext2D, theme: StoryTheme, y: number, wordColor: string = theme.brand.text): void {
  const markSize = 44;
  const gap = 12;
  const wordHeight = 28;
  const wordScale = wordHeight / WORDMARK_HEIGHT;
  const wordWidth = WORDMARK_WIDTH * wordScale;
  const x = (CARD_WIDTH - (markSize + gap + wordWidth)) / 2;
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.translate(x, y - markSize / 2);
  ctx.scale(markSize / MARK.size, markSize / MARK.size);
  ctx.fillStyle = "#FF5B37";
  roundRect(ctx, 0, 0, MARK.size, MARK.size, MARK.radius);
  ctx.fill();
  ctx.fillStyle = "#FFF6EA";
  ctx.fill(new Path2D(MARK.bubble));
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.translate(x + markSize + gap, y - wordHeight / 2 + 1);
  ctx.scale(wordScale, wordScale);
  ctx.fillStyle = wordColor;
  ctx.fill(new Path2D(WORDMARK_PATH));
  ctx.restore();
}

// Lucide "paperclip" and "chevron-right" (24×24 viewBox), drawn as strokes.
const PAPERCLIP_PATH = "m16 6-8.414 8.586a2 2 0 0 0 2.829 2.829l8.414-8.586a4 4 0 1 0-5.657-5.657l-8.379 8.551a6 6 0 1 0 8.485 8.485l8.379-8.551";
const CHEVRON_PATH = "m9 18 6-6-6-6";
export const LINK_CHIP_LABEL = "Lowkie";

function strokeIcon(ctx: CanvasRenderingContext2D, path: string, x: number, y: number, size: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 24, size / 24);
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke(new Path2D(path));
  ctx.restore();
}

/**
 * The "🔗 Lowkie ›" pill under a post, in the style of the link pill Snapchat and Instagram
 * show on Spotify shares, instead of a long printed URL. Frosted dark glass reads on any
 * theme or photo. The real link rides along as the story's link sticker / attachment.
 */
export function paintLinkChip(ctx: CanvasRenderingContext2D, fonts: Fonts, row: Rect, label: string = LINK_CHIP_LABEL): void {
  const icon = 46;
  const chevron = 36;
  const padX = 38;
  const gap = 18;
  ctx.font = `700 44px ${fonts.body}`;
  const textWidth = Math.min(ctx.measureText(label).width, row.width - padX * 2 - icon - chevron - gap * 2);
  const width = padX * 2 + icon + gap + textWidth + gap * 0.7 + chevron;
  const x = row.x + (row.width - width) / 2;
  const midY = row.y + row.height / 2;
  ctx.save();
  ctx.shadowColor = "rgba(22,18,31,0.25)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = "rgba(22,18,31,0.55)";
  roundRect(ctx, x, row.y, width, row.height, row.height / 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(255,255,255,0.32)";
  roundRect(ctx, x + 1.5, row.y + 1.5, width - 3, row.height - 3, (row.height - 3) / 2);
  ctx.stroke();
  ctx.strokeStyle = "#FFFFFF";
  strokeIcon(ctx, PAPERCLIP_PATH, x + padX, midY - icon / 2, icon);
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x + padX + icon + gap, midY + 2, textWidth);
  strokeIcon(ctx, CHEVRON_PATH, x + padX + icon + gap + textWidth + gap * 0.7, midY - chevron / 2, chevron);
  ctx.restore();
}

export function paintLines(ctx: CanvasRenderingContext2D, lines: string[], x: number, y: number, lh: number, align: CanvasTextAlign): void {
  ctx.textAlign = align;
  ctx.textBaseline = "top";
  lines.forEach((line, i) => ctx.fillText(line, x, y + i * lh));
}

/** Draws the story card on a 1080×1920 canvas and returns it. */
export async function renderStoryCard(input: StoryCardInput, canvas?: HTMLCanvasElement): Promise<HTMLCanvasElement> {
  const fonts = resolveFonts();
  await ensureFontsLoaded(fonts);
  const theme = getStoryTheme(input.themeId);
  const el = canvas ?? document.createElement("canvas");
  el.width = CARD_WIDTH;
  el.height = CARD_HEIGHT;
  const ctx = el.getContext("2d");
  if (!ctx) throw new Error("Canvas is not supported on this device");

  const measure: Measure = (text, size, weight) => {
    ctx.font = `${weight} ${size}px ${weight >= 800 ? fonts.display : fonts.body}`;
    return ctx.measureText(text).width;
  };
  const layout = computeCardLayout(
    { context: input.context, question: input.question, answer: input.answer, showCta: input.showCta, answerWeight: theme.answer.weight },
    measure,
  );

  paintBackground(ctx, theme.background);
  paintDecorations(ctx, theme, hashString(input.themeId + input.question.length));
  paintBrand(ctx, theme, layout.brand.y);

  // "MY POST" card above the reply, when this answers a reply to a post: dark with a light
  // edge so it stands out on every style.
  if (layout.context) {
    const pc = layout.context.card;
    ctx.save();
    ctx.shadowColor = "rgba(22,18,31,0.3)";
    ctx.shadowBlur = 36;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = "#16121F";
    roundRect(ctx, pc.x, pc.y, pc.width, pc.height, 40);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = "rgba(255,246,234,0.55)";
    ctx.lineWidth = 4;
    roundRect(ctx, pc.x, pc.y, pc.width, pc.height, 40);
    ctx.stroke();
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.fillStyle = "#C8F560";
    ctx.font = `800 28px ${fonts.body}`;
    ctx.fillText("MY POST", pc.x + pc.padding, pc.labelY);
    ctx.fillStyle = "#FFF6EA";
    ctx.font = `800 ${layout.context.text.fontSize}px ${fonts.display}`;
    paintLines(ctx, layout.context.text.lines, pc.x + pc.padding, pc.textY, layout.context.text.lineHeightPx, "left");
    ctx.restore();
  }

  // Question card
  const qc = layout.questionCard;
  ctx.save();
  if (theme.card.shadow) {
    ctx.shadowColor = "rgba(22,18,31,0.25)";
    ctx.shadowBlur = 50;
    ctx.shadowOffsetY = 18;
  }
  ctx.fillStyle = theme.card.fill;
  roundRect(ctx, qc.x, qc.y, qc.width, qc.height, 48);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = theme.card.label;
  ctx.font = `800 30px ${fonts.body}`;
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillText(input.context ? "ANONYMOUS REPLY" : "ANONYMOUS MESSAGE", qc.x + qc.padding, qc.labelY);

  ctx.fillStyle = theme.card.text;
  ctx.font = input.context ? `800 ${layout.question.fontSize}px ${fonts.display}` : `600 ${layout.question.fontSize}px ${fonts.body}`;
  paintLines(ctx, layout.question.lines, qc.x + qc.padding, qc.textY, layout.question.lineHeightPx, "left");

  // Answer
  if (layout.answerLabelY !== null) {
    ctx.save();
    ctx.fillStyle = theme.answer.text;
    ctx.globalAlpha = 0.9;
    ctx.font = `800 30px ${fonts.body}`;
    ctx.textBaseline = "top";
    ctx.textAlign = "center";
    ctx.fillText("MY REPLY", CARD_WIDTH / 2, layout.answerLabelY);
    ctx.restore();
  }
  ctx.fillStyle = theme.answer.text;
  const answerFont = theme.answer.weight >= 800 ? fonts.display : fonts.body;
  ctx.font = `${theme.answer.weight} ${layout.answer.fontSize}px ${answerFont}`;
  paintLines(ctx, layout.answer.lines, CARD_WIDTH / 2, layout.answer.y, layout.answer.lineHeightPx, "center");

  if (layout.cta) paintLinkChip(ctx, fonts, layout.cta);
  paintWatermark(ctx, theme, layout.watermarkY);
  return el;
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not create image"))), "image/png");
  });
}

/** A decoded photo ready to draw. `key` changes whenever the photo does (drives preview redraws). */
export interface CardPhoto {
  source: CanvasImageSource;
  width: number;
  height: number;
  key: string;
}

export interface PromptCardInput {
  text: string;
  themeId: string;
  /** e.g. "@ama asks" */
  label: string;
  /** Optional photo; the chosen theme styles it (tint, colour grade, tilted frame). */
  photo?: CardPhoto | null;
}

/** Cheap, universal blur: shrink the photo to a few pixels, then let smoothing stretch it back. */
function paintPhotoBackdrop(ctx: CanvasRenderingContext2D, photo: CardPhoto, theme: StoryTheme): void {
  const tiny = document.createElement("canvas");
  tiny.width = 27;
  tiny.height = 48;
  const t = tiny.getContext("2d");
  if (t) {
    const c = coverCrop(photo.width, photo.height, tiny.width, tiny.height, 0.5);
    t.drawImage(photo.source, c.sx, c.sy, c.sw, c.sh, 0, 0, tiny.width, tiny.height);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(tiny, 0, 0, CARD_WIDTH, CARD_HEIGHT);
    ctx.restore();
  }
  ctx.save();
  ctx.globalAlpha = theme.photo.tint;
  paintBackground(ctx, theme.background);
  ctx.restore();
}

/** The photo in a theme-coloured frame, colour-graded and tilted the way the theme likes. */
function paintFramedPhoto(ctx: CanvasRenderingContext2D, photo: CardPhoto, theme: StoryTheme, box: PhotoPromptCardLayout["photo"]): void {
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const inner = { w: box.width - box.border * 2, h: box.height - box.border * 2, r: Math.max(0, box.radius - box.border) };
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((theme.photo.tilt * Math.PI) / 180);
  ctx.save();
  ctx.shadowColor = "rgba(22,18,31,0.35)";
  ctx.shadowBlur = 60;
  ctx.shadowOffsetY = 24;
  ctx.fillStyle = theme.card.fill;
  roundRect(ctx, -box.width / 2, -box.height / 2, box.width, box.height, box.radius);
  ctx.fill();
  ctx.restore();
  roundRect(ctx, -inner.w / 2, -inner.h / 2, inner.w, inner.h, inner.r);
  ctx.clip();
  const c = coverCrop(photo.width, photo.height, inner.w, inner.h);
  ctx.drawImage(photo.source, c.sx, c.sy, c.sw, c.sh, -inner.w / 2, -inner.h / 2, inner.w, inner.h);
  const grade = theme.photo.grade;
  if (grade) {
    ctx.globalCompositeOperation = grade.mode;
    ctx.globalAlpha = grade.alpha;
    ctx.fillStyle = grade.color;
    ctx.fillRect(-inner.w / 2, -inner.h / 2, inner.w, inner.h);
  }
  ctx.restore();
}

/** Text card, reply box, CTA and watermark: identical for plain and photo posts. */
function paintPromptBody(ctx: CanvasRenderingContext2D, theme: StoryTheme, fonts: Fonts, layout: PromptCardLayout, input: PromptCardInput): void {
  const c = layout.card;
  ctx.save();
  if (theme.card.shadow || input.photo) {
    ctx.shadowColor = "rgba(22,18,31,0.25)";
    ctx.shadowBlur = 50;
    ctx.shadowOffsetY = 18;
  }
  ctx.fillStyle = theme.card.fill;
  roundRect(ctx, c.x, c.y, c.width, c.height, 56);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = theme.card.label;
  ctx.font = `800 32px ${fonts.body}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText(input.label.toUpperCase(), CARD_WIDTH / 2, c.labelY, c.width - c.padding * 2);

  ctx.fillStyle = theme.card.text;
  ctx.font = `800 ${layout.prompt.fontSize}px ${fonts.display}`;
  paintLines(ctx, layout.prompt.lines, CARD_WIDTH / 2, c.textY, layout.prompt.lineHeightPx, "center");

  // Faux reply box: signals "tap the link and reply".
  const r = layout.replyBox;
  ctx.save();
  ctx.globalAlpha = 0.12;
  ctx.fillStyle = theme.card.text;
  roundRect(ctx, r.x, r.y, r.width, r.height, 999);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = theme.card.text;
  ctx.globalAlpha = 0.6;
  ctx.font = `600 ${Math.min(38, Math.round(r.height * 0.36))}px ${fonts.body}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("Reply anonymously… 👀", r.x + 44, r.y + r.height / 2, r.width - 88);
  ctx.globalAlpha = 1;

  paintLinkChip(ctx, fonts, layout.cta);
  paintWatermark(ctx, theme, layout.watermarkY);
}

/** Draws a shareable post card (1080×1920) inviting anonymous replies, with or without a photo. */
export async function renderPromptCard(input: PromptCardInput, canvas?: HTMLCanvasElement): Promise<HTMLCanvasElement> {
  const fonts = resolveFonts();
  await ensureFontsLoaded(fonts);
  const theme = getStoryTheme(input.themeId);
  const el = canvas ?? document.createElement("canvas");
  el.width = CARD_WIDTH;
  el.height = CARD_HEIGHT;
  const ctx = el.getContext("2d");
  if (!ctx) throw new Error("Canvas is not supported on this device");
  const measure: Measure = (text, size, weight) => {
    ctx.font = `${weight} ${size}px ${fonts.display}`;
    return ctx.measureText(text).width;
  };

  if (input.photo) {
    const layout = computePhotoPromptLayout(input.text, measure);
    paintPhotoBackdrop(ctx, input.photo, theme);
    paintDecorations(ctx, theme, hashString(`prompt:${input.themeId}`));
    paintBrand(ctx, theme, layout.brand.y);
    paintFramedPhoto(ctx, input.photo, theme, layout.photo);
    paintPromptBody(ctx, theme, fonts, layout, input);
    return el;
  }

  const layout = computePromptLayout(input.text, measure);
  paintBackground(ctx, theme.background);
  paintDecorations(ctx, theme, hashString(`prompt:${input.themeId}`));
  paintBrand(ctx, theme, layout.brand.y);
  paintPromptBody(ctx, theme, fonts, layout, input);
  return el;
}
