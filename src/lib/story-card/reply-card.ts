"use client";

import { MARK } from "@/components/brand/mark-paths";
import { CARD_HEIGHT, CARD_WIDTH, computeReplyLayout, coverCrop, type Measure } from "./layout";
import {
  ensureFontsLoaded,
  hashString,
  paintBackground,
  paintDecorations,
  paintLines,
  paintWatermark,
  resolveFonts,
  roundRect,
  type CardPhoto,
} from "./render";
import { getStoryTheme } from "./themes";

export interface ReplyCardInput {
  /** The anonymous reply being shared. */
  reply: string;
  /** The question or post it answers, if any. */
  prompt: string | null;
  /** Small label on the sticker, e.g. "Anonymous reply". */
  label: string;
  themeId: string;
  /** "With my link" adds a link strip; "reply only" keeps the image clean (link goes in the sticker). */
  withLink: boolean;
  /** e.g. "lowkie.app/p/abc1234" */
  link: string;
  /** Sticker position, 0 = top, 1 = bottom. */
  position: number;
  /** Optional camera or gallery photo used full-bleed, untouched, behind the sticker. */
  photo?: CardPhoto | null;
}

/** The photo exactly as taken, with soft shades at the edges so the logo stays readable. */
function paintPhotoBackground(ctx: CanvasRenderingContext2D, photo: CardPhoto): void {
  const c = coverCrop(photo.width, photo.height, CARD_WIDTH, CARD_HEIGHT, 0.5);
  ctx.drawImage(photo.source, c.sx, c.sy, c.sw, c.sh, 0, 0, CARD_WIDTH, CARD_HEIGHT);
  const top = ctx.createLinearGradient(0, 0, 0, 360);
  top.addColorStop(0, "rgba(0,0,0,0.28)");
  top.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, CARD_WIDTH, 360);
  const bottom = ctx.createLinearGradient(0, CARD_HEIGHT - 620, 0, CARD_HEIGHT);
  bottom.addColorStop(0, "rgba(0,0,0,0)");
  bottom.addColorStop(1, "rgba(0,0,0,0.5)");
  ctx.fillStyle = bottom;
  ctx.fillRect(0, CARD_HEIGHT - 620, CARD_WIDTH, 620);
}

function paintMiniMark(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / MARK.size, size / MARK.size);
  ctx.fillStyle = "#FF5B37";
  roundRect(ctx, 0, 0, MARK.size, MARK.size, MARK.radius);
  ctx.fill();
  ctx.fillStyle = "#FFF6EA";
  ctx.fill(new Path2D(MARK.bubble));
  ctx.restore();
}

/** Draws a 1080×1920 story image of an anonymous reply, ready for any story app. */
export async function renderReplyCard(input: ReplyCardInput, canvas?: HTMLCanvasElement): Promise<HTMLCanvasElement> {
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
  const layout = computeReplyLayout({ prompt: input.prompt, reply: input.reply, withLink: input.withLink, position: input.position }, measure);

  if (input.photo) {
    paintPhotoBackground(ctx, input.photo);
  } else {
    paintBackground(ctx, theme.background);
    paintDecorations(ctx, theme, hashString(`reply:${input.themeId}`));
  }

  // The sticker card.
  const c = layout.card;
  ctx.save();
  ctx.shadowColor = "rgba(22,18,31,0.35)";
  ctx.shadowBlur = 60;
  ctx.shadowOffsetY = 22;
  ctx.fillStyle = theme.card.fill;
  roundRect(ctx, c.x, c.y, c.width, c.height, 52);
  ctx.fill();
  ctx.restore();

  const markSize = 46;
  paintMiniMark(ctx, c.x + c.padding, c.labelY - 4, markSize);
  ctx.fillStyle = theme.card.label;
  ctx.font = `800 30px ${fonts.body}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(input.label.toUpperCase(), c.x + c.padding + markSize + 18, c.labelY - 4 + markSize / 2, c.width - c.padding * 2 - markSize - 18);

  if (layout.prompt) {
    ctx.save();
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = theme.card.text;
    ctx.font = `600 ${layout.prompt.fontSize}px ${fonts.body}`;
    paintLines(ctx, layout.prompt.lines, c.x + c.padding, c.promptY, layout.prompt.lineHeightPx, "left");
    ctx.restore();
  }

  ctx.fillStyle = theme.card.text;
  ctx.font = `800 ${layout.reply.fontSize}px ${fonts.display}`;
  paintLines(ctx, layout.reply.lines, c.x + c.padding, c.replyY, layout.reply.lineHeightPx, "left");

  if (layout.cta) {
    const cta = layout.cta;
    ctx.fillStyle = theme.cta.fill;
    roundRect(ctx, cta.x, cta.y, cta.width, cta.height, 999);
    ctx.fill();
    ctx.fillStyle = theme.cta.text;
    ctx.font = `800 46px ${fonts.display}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(input.prompt ? "Answer it too, anonymously 👀" : "Send me an anonymous message 👀", CARD_WIDTH / 2, cta.titleY, cta.width - 80);
    ctx.fillStyle = theme.cta.subtext;
    ctx.font = `700 38px ${fonts.body}`;
    ctx.fillText(input.link, CARD_WIDTH / 2, cta.linkY, cta.width - 80);
  }

  paintWatermark(ctx, theme, layout.watermarkY, input.photo ? "#FFFFFF" : theme.brand.text);
  return el;
}
