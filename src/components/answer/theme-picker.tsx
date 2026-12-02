"use client";

import type { CSSProperties } from "react";
import { STORY_THEME_IDS, STORY_THEMES, type StoryTheme, type StoryThemeId } from "@/lib/story-card/themes";
import { cn } from "@/lib/utils";

/** Mini version of the card: the photo wears each theme the way the exported card will. */
function PhotoSwatch({ theme, photoUrl }: { theme: StoryTheme; photoUrl: string }) {
  const photo: CSSProperties = { backgroundImage: `url("${photoUrl}")` };
  return (
    <span className="relative block aspect-[9/16] w-full overflow-hidden rounded-xl border-2 border-ink">
      <span aria-hidden="true" className="absolute inset-0 scale-125 bg-cover bg-center blur-[6px]" style={photo} />
      <span aria-hidden="true" className="absolute inset-0" style={{ background: theme.swatch, opacity: theme.photo.tint }} />
      <span
        aria-hidden="true"
        className="absolute inset-x-[14%] top-[16%] h-[46%] overflow-hidden rounded-md border-[3px] bg-cover bg-center shadow-sm"
        style={{ ...photo, borderColor: theme.card.fill, rotate: `${theme.photo.tilt * 1.5}deg` }}
      >
        {theme.photo.grade ? (
          <span className="absolute inset-0" style={{ background: theme.photo.grade.color, mixBlendMode: theme.photo.grade.mode, opacity: theme.photo.grade.alpha }} />
        ) : null}
      </span>
      <span aria-hidden="true" className="absolute inset-x-[10%] top-[56%] h-[16%] rounded-md" style={{ background: theme.card.fill }} />
    </span>
  );
}

type Props = {
  value: StoryThemeId;
  onChange: (id: StoryThemeId) => void;
  /** When set, each swatch previews this photo in that style. */
  photoUrl?: string | null;
};

export function ThemePicker({ value, onChange, photoUrl }: Props) {
  return (
    <div className="grid grid-cols-4 gap-2 sm:grid-cols-8" role="radiogroup" aria-label="Story theme">
      {STORY_THEME_IDS.map((id) => {
        const theme = STORY_THEMES[id];
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={value === id}
            aria-label={theme.label}
            data-testid={`theme-${id}`}
            onClick={() => onChange(id)}
            className={cn("flex flex-col items-center gap-1 rounded-2xl p-1 text-xs font-bold", value === id && "bg-ink text-bg")}
          >
            {photoUrl ? (
              <PhotoSwatch theme={theme} photoUrl={photoUrl} />
            ) : (
              <span className="block aspect-[9/16] w-full rounded-xl border-2 border-ink" style={{ background: theme.swatch }} />
            )}
            {theme.label}
          </button>
        );
      })}
    </div>
  );
}
