import { getStoryTheme } from "@/lib/story-card/themes";

/** A post's photo on its public link page, dressed in the post's chosen style (server component). */
export function PostPhotoFrame({ src, themeId, alt }: { src: string; themeId: string; alt: string }) {
  const theme = getStoryTheme(themeId);
  const grade = theme.photo.grade;
  return (
    <div className="relative w-full overflow-hidden rounded-[2rem] border-2 border-ink px-6 py-6 shadow-pop" style={{ background: theme.swatch }} data-testid="post-photo">
      <div className="relative mx-auto max-w-sm overflow-hidden rounded-[1.5rem] border-[6px] shadow-pop" style={{ borderColor: theme.card.fill, rotate: `${theme.photo.tilt}deg` }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- served from our own API with cache headers */}
        <img src={src} alt={alt} className="block max-h-[260px] w-full object-cover sm:max-h-[420px]" loading="eager" fetchPriority="high" />
        {grade ? <span aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: grade.color, mixBlendMode: grade.mode, opacity: grade.alpha }} /> : null}
      </div>
    </div>
  );
}
