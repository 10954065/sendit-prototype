export function Prose({ title, updated, children }: { title: string; updated?: string; children: React.ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl px-safe py-12">
      <h1 className="text-4xl font-extrabold sm:text-5xl">{title}</h1>
      {updated ? <p className="mt-2 text-sm text-muted">Last updated {updated}</p> : null}
      <div className="mt-8 space-y-5 text-[16px] leading-relaxed [&_a]:font-bold [&_a]:underline [&_h2]:mt-10 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-extrabold [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-2">
        {children}
      </div>
    </article>
  );
}
