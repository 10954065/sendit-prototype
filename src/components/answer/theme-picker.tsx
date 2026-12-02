"use client";

import { STORY_THEME_IDS, STORY_THEMES, type StoryThemeId } from "@/lib/story-card/themes";
import { cn } from "@/lib/utils";

export function ThemePicker({ value, onChange }: { value: StoryThemeId; onChange: (id: StoryThemeId) => void }) {
  return (
    <div className="grid grid-cols-4 gap-2 sm:grid-cols-8" role="radiogroup" aria-label="Story theme">
      {STORY_THEME_IDS.map((id) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={value === id}
          aria-label={STORY_THEMES[id].label}
          data-testid={`theme-${id}`}
          onClick={() => onChange(id)}
          className={cn("flex flex-col items-center gap-1 rounded-2xl p-1 text-xs font-bold", value === id && "bg-ink text-bg")}
        >
          <span className="block aspect-[9/16] w-full rounded-xl border-2 border-ink" style={{ background: STORY_THEMES[id].swatch }} />
          {STORY_THEMES[id].label}
        </button>
      ))}
    </div>
  );
}
