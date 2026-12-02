export function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-[1.5rem] border-2 border-line bg-surface p-4">
      <p className="text-xs font-bold uppercase tracking-wider text-muted">{label}</p>
      <p className="mt-1 font-display text-3xl font-extrabold tabular-nums">{value}</p>
      {hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

/** Minimal, accessible bar chart (SVG + visually-hidden table). */
export function Bars({ title, points, color = "var(--color-coral)" }: { title: string; points: Array<{ label: string; value: number }>; color?: string }) {
  const max = Math.max(1, ...points.map((p) => p.value));
  const w = 100 / Math.max(1, points.length);
  return (
    <figure className="rounded-[1.5rem] border-2 border-line bg-surface p-4">
      <figcaption className="mb-3 flex items-baseline justify-between">
        <span className="font-bold">{title}</span>
        <span className="text-sm text-muted tabular-nums">{points.reduce((s, p) => s + p.value, 0)} total</span>
      </figcaption>
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-28 w-full" aria-hidden="true">
        {points.map((p, i) => {
          const h = (p.value / max) * 38;
          return <rect key={p.label} x={i * w + w * 0.15} y={40 - h} width={w * 0.7} height={Math.max(h, p.value > 0 ? 0.8 : 0)} rx={0.6} fill={color} />;
        })}
      </svg>
      <div className="mt-1 flex justify-between text-[11px] text-muted"><span>{points[0]?.label}</span><span>{points[points.length - 1]?.label}</span></div>
      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>{points.map((p) => <tr key={p.label}><th scope="row">{p.label}</th><td>{p.value}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}
