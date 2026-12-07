/**
 * Pure layout maths for 1080×1920 story cards. No DOM access, so it is unit-tested
 * with a fake text measurer and reused by the canvas renderer.
 */
export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1920;

/** Instagram/Snapchat/WhatsApp overlay their UI over roughly the top and bottom 250px. */
export const SAFE_TOP = 250;
export const SAFE_BOTTOM = 1680;
export const SIDE_MARGIN = 90;

/** Permanent Lowkie watermark strip at the bottom of every card (inside the safe area). */
export const WATERMARK_HEIGHT = 72;
export const WATERMARK_Y = SAFE_BOTTOM - WATERMARK_HEIGHT / 2;
const CONTENT_BOTTOM = SAFE_BOTTOM - WATERMARK_HEIGHT;

/**
 * "🔗 Lowkie ›" link pill drawn right under the post, like the link pill Snapchat and
 * Instagram show for Spotify shares. The rect is the row it sits in; the renderer
 * sizes the pill to its text and centres it.
 */
export const LINK_CHIP_HEIGHT = 104;
export const LINK_CHIP_GAP = 40;
/** Room a layout keeps under its content for the pill, plus breathing space above the logo. */
const LINK_CHIP_SPACE = LINK_CHIP_GAP + LINK_CHIP_HEIGHT + 30;

function linkChipRow(y: number): Rect {
  return { x: SIDE_MARGIN, y, width: CARD_WIDTH - SIDE_MARGIN * 2, height: LINK_CHIP_HEIGHT };
}

export type Measure = (text: string, fontSize: number, weight: number) => number;

export interface FitOptions {
  maxWidth: number;
  maxHeight: number;
  maxSize: number;
  minSize: number;
  lineHeight: number;
  weight: number;
  maxLines?: number;
}

export interface FittedText {
  fontSize: number;
  lines: string[];
  lineHeightPx: number;
  height: number;
  truncated: boolean;
}

/** Break a single word that is wider than maxWidth into chunks that fit. */
function breakLongWord(word: string, maxWidth: number, size: number, weight: number, measure: Measure): string[] {
  const parts: string[] = [];
  let current = "";
  for (const ch of Array.from(word)) {
    const candidate = current + ch;
    if (current && measure(candidate, size, weight) > maxWidth) {
      parts.push(current);
      current = ch;
    } else {
      current = candidate;
    }
  }
  if (current) parts.push(current);
  return parts;
}

export function wrapText(text: string, maxWidth: number, size: number, weight: number, measure: Measure): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let line = "";
    for (const word of words) {
      const pieces = measure(word, size, weight) > maxWidth ? breakLongWord(word, maxWidth, size, weight, measure) : [word];
      for (const piece of pieces) {
        const candidate = line ? `${line} ${piece}` : piece;
        if (line && measure(candidate, size, weight) > maxWidth) {
          lines.push(line);
          line = piece;
        } else {
          line = candidate;
        }
      }
    }
    lines.push(line);
  }
  return lines;
}

function ellipsize(line: string, maxWidth: number, size: number, weight: number, measure: Measure): string {
  let out = line;
  while (out.length > 1 && measure(`${out}…`, size, weight) > maxWidth) out = out.slice(0, -1);
  return `${out.trimEnd()}…`;
}

/** Largest font size (stepping down by 2px) whose wrapped text fits the box. */
export function fitText(text: string, opts: FitOptions, measure: Measure): FittedText {
  for (let size = opts.maxSize; size >= opts.minSize; size -= 2) {
    const lines = wrapText(text, opts.maxWidth, size, opts.weight, measure);
    const lh = Math.round(size * opts.lineHeight);
    const withinLines = opts.maxLines === undefined || lines.length <= opts.maxLines;
    if (withinLines && lines.length * lh <= opts.maxHeight) {
      return { fontSize: size, lines, lineHeightPx: lh, height: lines.length * lh, truncated: false };
    }
  }
  // Even the minimum size overflows: clamp lines and ellipsize the last one.
  const size = opts.minSize;
  const lh = Math.round(size * opts.lineHeight);
  const all = wrapText(text, opts.maxWidth, size, opts.weight, measure);
  const maxLines = Math.max(1, Math.min(opts.maxLines ?? Infinity, Math.floor(opts.maxHeight / lh)));
  const lines = all.slice(0, maxLines);
  if (all.length > maxLines) {
    lines[lines.length - 1] = ellipsize(lines[lines.length - 1] ?? "", opts.maxWidth, size, opts.weight, measure);
  }
  return { fontSize: size, lines, lineHeightPx: lh, height: lines.length * lh, truncated: all.length > maxLines };
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CardLayout {
  brand: { y: number };
  /** "MY POST" card above the reply card, when answering a reply to a post (the whole conversation). */
  context: { card: Rect & { padding: number; labelY: number; textY: number }; text: FittedText } | null;
  /** Where the "MY REPLY" label sits above the answer, in a conversation. */
  answerLabelY: number | null;
  questionCard: Rect & { padding: number; labelY: number; textY: number };
  question: FittedText;
  answer: FittedText & { y: number };
  /** The link pill under the answer, when the CTA is on. */
  cta: Rect | null;
  watermarkY: number;
}

export interface CardContent {
  /** The post the question replied to, if any. */
  context?: string | null;
  question: string;
  answer: string;
  showCta: boolean;
  answerWeight: number;
}

export function computeCardLayout(content: CardContent, measure: Measure): CardLayout {
  const contentWidth = CARD_WIDTH - SIDE_MARGIN * 2;
  const regionTop = SAFE_TOP + 150; // below the brand header
  const regionBottom = content.showCta ? CONTENT_BOTTOM - LINK_CHIP_SPACE : CONTENT_BOTTOM - 70;
  const regionHeight = regionBottom - regionTop;
  // A conversation (post → their reply → your answer) labels all three and sets the reply bold.
  // The post and the reply get capped budgets so the answer, the point of the story, always
  // keeps most of the room, however long the other two are.
  const convo = Boolean(content.context);
  const padding = convo ? 44 : 56;
  const labelBlock = convo ? 56 : 64;
  const gap = convo ? 44 : 72;
  const postPadding = 34;
  const postLabel = 46;
  const postGap = 26;
  const answerLabel = convo ? 52 : 0;

  const post = content.context
    ? fitText(content.context, { maxWidth: contentWidth - postPadding * 2, maxHeight: 150, maxSize: 54, minSize: 36, lineHeight: 1.18, weight: 800, maxLines: 3 }, measure)
    : null;
  const contextBlock = post ? postPadding * 2 + postLabel + post.height + postGap : 0;

  const question = fitText(
    content.question,
    convo
      ? { maxWidth: contentWidth - padding * 2, maxHeight: Math.min(220, Math.round(regionHeight * 0.24)), maxSize: 64, minSize: 36, lineHeight: 1.2, weight: 800, maxLines: 6 }
      : { maxWidth: contentWidth - padding * 2, maxHeight: Math.round(regionHeight * 0.42), maxSize: 60, minSize: 34, lineHeight: 1.3, weight: 600, maxLines: 9 },
    measure,
  );
  const cardHeight = padding * 2 + labelBlock + question.height;

  const answer = fitText(
    content.answer,
    { maxWidth: contentWidth, maxHeight: regionHeight - contextBlock - cardHeight - gap - answerLabel, maxSize: convo ? 96 : 88, minSize: 38, lineHeight: 1.18, weight: content.answerWeight },
    measure,
  );

  const blockHeight = contextBlock + cardHeight + gap + answerLabel + answer.height;
  const blockTop = regionTop + Math.max(0, Math.round((regionHeight - blockHeight) / 2));
  const startY = blockTop + contextBlock;

  return {
    brand: { y: SAFE_TOP },
    context: post
      ? {
          card: { x: SIDE_MARGIN, y: blockTop, width: contentWidth, height: contextBlock - postGap, padding: postPadding, labelY: blockTop + postPadding, textY: blockTop + postPadding + postLabel },
          text: post,
        }
      : null,
    answerLabelY: convo ? startY + cardHeight + gap : null,
    questionCard: {
      x: SIDE_MARGIN,
      y: startY,
      width: contentWidth,
      height: cardHeight,
      padding,
      labelY: startY + padding,
      textY: startY + padding + labelBlock,
    },
    question,
    answer: { ...answer, y: startY + cardHeight + gap + answerLabel },
    cta: content.showCta ? linkChipRow(startY + cardHeight + gap + answerLabel + answer.height + LINK_CHIP_GAP) : null,
    watermarkY: WATERMARK_Y,
  };
}

// Post (prompt) cards: "confession time 🤫, reply anonymously"
export interface PromptCardLayout {
  brand: { y: number };
  card: Rect & { padding: number; labelY: number; textY: number };
  prompt: FittedText;
  replyBox: Rect;
  /** The link pill right under the post. */
  cta: Rect;
  watermarkY: number;
}

export function computePromptLayout(text: string, measure: Measure): PromptCardLayout {
  const contentWidth = CARD_WIDTH - SIDE_MARGIN * 2;
  const padding = 64;
  const labelBlock = 74;
  const replyGap = 44;
  const replyHeight = 112;
  const regionTop = SAFE_TOP + 150;
  const regionBottom = CONTENT_BOTTOM - LINK_CHIP_SPACE;
  const prompt = fitText(
    text,
    { maxWidth: contentWidth - padding * 2, maxHeight: regionBottom - regionTop - padding * 2 - labelBlock - replyGap - replyHeight, maxSize: 96, minSize: 44, lineHeight: 1.15, weight: 800, maxLines: 8 },
    measure,
  );
  const cardHeight = padding * 2 + labelBlock + prompt.height + replyGap + replyHeight;
  const y = regionTop + Math.max(0, Math.round((regionBottom - regionTop - cardHeight) / 2));
  const textY = y + padding + labelBlock;
  return {
    brand: { y: SAFE_TOP },
    card: { x: SIDE_MARGIN, y, width: contentWidth, height: cardHeight, padding, labelY: y + padding, textY },
    prompt,
    replyBox: { x: SIDE_MARGIN + padding, y: textY + prompt.height + replyGap, width: contentWidth - padding * 2, height: replyHeight },
    cta: linkChipRow(y + cardHeight + LINK_CHIP_GAP),
    watermarkY: WATERMARK_Y,
  };
}

// Photo posts: framed photo on top, a compact text card overlapping its bottom edge.
export interface PhotoPromptCardLayout extends PromptCardLayout {
  /** Untilted frame box; the renderer rotates it around its centre by the theme's tilt. */
  photo: Rect & { border: number; radius: number };
}

/** Smallest photo frame we allow, so the picture always stays the hero. */
export const MIN_PHOTO_HEIGHT = 520;

export function computePhotoPromptLayout(text: string, measure: Measure): PhotoPromptCardLayout {
  const contentWidth = CARD_WIDTH - SIDE_MARGIN * 2;
  const padding = 52;
  const labelBlock = 62;
  const replyGap = 32;
  const replyHeight = 96;
  const overlap = 72;
  const regionTop = SAFE_TOP + 130;
  const regionBottom = CONTENT_BOTTOM - LINK_CHIP_SPACE;
  const fixed = padding * 2 + labelBlock + replyGap + replyHeight;
  const textBudget = regionBottom - regionTop - MIN_PHOTO_HEIGHT + overlap - fixed;
  const prompt = fitText(
    text,
    { maxWidth: contentWidth - padding * 2, maxHeight: Math.min(320, textBudget), maxSize: 72, minSize: 40, lineHeight: 1.15, weight: 800, maxLines: 5 },
    measure,
  );
  const cardHeight = fixed + prompt.height;
  const cardY = regionBottom - cardHeight;
  const textY = cardY + padding + labelBlock;
  const frameWidth = contentWidth - 60;
  return {
    brand: { y: SAFE_TOP },
    photo: { x: (CARD_WIDTH - frameWidth) / 2, y: regionTop, width: frameWidth, height: cardY + overlap - regionTop, border: 16, radius: 56 },
    card: { x: SIDE_MARGIN, y: cardY, width: contentWidth, height: cardHeight, padding, labelY: cardY + padding, textY },
    prompt,
    replyBox: { x: SIDE_MARGIN + padding, y: textY + prompt.height + replyGap, width: contentWidth - padding * 2, height: replyHeight },
    cta: linkChipRow(cardY + cardHeight + LINK_CHIP_GAP),
    watermarkY: WATERMARK_Y,
  };
}

/** Source crop for drawing an image to fill a box ("cover"), biased upward where faces usually are. */
export function coverCrop(srcW: number, srcH: number, boxW: number, boxH: number, focusY = 0.35): { sx: number; sy: number; sw: number; sh: number } {
  const scale = Math.max(boxW / srcW, boxH / srcH);
  const sw = boxW / scale;
  const sh = boxH / scale;
  return { sx: (srcW - sw) / 2, sy: (srcH - sh) * focusY, sw, sh };
}

// Reply cards: share an anonymous reply as-is (no answer needed), like a Spotify/Twitter
// share. The reply is a "sticker" card the user can slide up or down over the background.
export interface ReplyCardLayout {
  card: Rect & { padding: number; labelY: number; promptY: number; replyY: number };
  prompt: FittedText | null;
  reply: FittedText;
  /** The link pill under the sticker, only in "with my link" mode (it moves with the sticker). */
  cta: Rect | null;
  watermarkY: number;
}

export interface ReplyLayoutInput {
  /** The question or post the reply answers, if any. */
  prompt: string | null;
  reply: string;
  withLink: boolean;
  /** Where the sticker sits in the free space: 0 = top, 1 = bottom. */
  position: number;
}

export const DEFAULT_REPLY_POSITION = 0.42;

export function computeReplyLayout(input: ReplyLayoutInput, measure: Measure): ReplyCardLayout {
  const contentWidth = CARD_WIDTH - SIDE_MARGIN * 2;
  const padding = 60;
  const labelBlock = 70;
  const promptGap = 26;
  const regionTop = SAFE_TOP + 20;
  const regionBottom = input.withLink ? CONTENT_BOTTOM - LINK_CHIP_SPACE : CONTENT_BOTTOM - 30;
  const textWidth = contentWidth - padding * 2;
  const prompt = input.prompt
    ? fitText(input.prompt, { maxWidth: textWidth, maxHeight: 170, maxSize: 44, minSize: 30, lineHeight: 1.25, weight: 600, maxLines: 3 }, measure)
    : null;
  const promptBlock = prompt ? prompt.height + promptGap : 0;
  const replyRoom = regionBottom - regionTop - padding * 2 - labelBlock - promptBlock;
  const reply = fitText(input.reply, { maxWidth: textWidth, maxHeight: Math.min(760, replyRoom), maxSize: 84, minSize: 40, lineHeight: 1.18, weight: 800, maxLines: 12 }, measure);
  const height = padding * 2 + labelBlock + promptBlock + reply.height;
  const free = Math.max(0, regionBottom - regionTop - height);
  const position = Math.min(1, Math.max(0, Number.isFinite(input.position) ? input.position : DEFAULT_REPLY_POSITION));
  const y = Math.round(regionTop + free * position);
  const labelY = y + padding;
  const promptY = labelY + labelBlock;
  return {
    card: { x: SIDE_MARGIN, y, width: contentWidth, height, padding, labelY, promptY, replyY: promptY + promptBlock },
    prompt,
    reply,
    cta: input.withLink ? linkChipRow(y + height + LINK_CHIP_GAP) : null,
    watermarkY: WATERMARK_Y,
  };
}
