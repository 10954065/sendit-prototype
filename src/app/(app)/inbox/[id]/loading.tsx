/**
 * Shown the instant an envelope is tapped, while the message loads: the same shape as the
 * message page (header, the coral letter, the actions), so it feels like it opened at once.
 */
export default function MessageLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Opening message" data-testid="message-loading">
      <div className="flex items-center gap-3">
        <span className="size-11 rounded-full bg-surface-2" />
        <div className="space-y-2">
          <span className="block h-6 w-52 rounded-full bg-surface-2" />
          <span className="block h-3.5 w-20 rounded-full bg-surface-2" />
        </div>
      </div>
      <div className="rounded-[2rem] border-2 border-ink bg-coral p-6 shadow-pop motion-safe:animate-letter-open">
        <span className="block h-3 w-40 rounded-full bg-[#16121F]/15" />
        <span className="mt-5 block h-7 w-11/12 rounded-full bg-[#16121F]/15 motion-safe:animate-pulse" />
        <span className="mt-3 block h-7 w-2/3 rounded-full bg-[#16121F]/15 motion-safe:animate-pulse" />
      </div>
      <div className="flex gap-2">
        {[64, 84, 74, 96].map((w) => (
          <span key={w} className="h-11 rounded-full border-2 border-line" style={{ width: w }} />
        ))}
      </div>
      <div className="h-64 rounded-[2rem] border-2 border-line bg-surface motion-safe:animate-pulse" />
    </div>
  );
}
