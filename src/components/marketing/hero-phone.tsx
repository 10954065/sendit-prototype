import { LogoMark } from "@/components/brand/logo";

/** Pure-CSS illustration of a story card on a phone, with floating anonymous messages. */
export function HeroPhone() {
  return (
    <div className="relative mx-auto w-[260px] sm:w-[300px]" aria-hidden="true">
      <div className="absolute -left-6 -top-6 z-20 max-w-[190px] -rotate-6 rounded-3xl rounded-bl-md border-2 border-[#16121F] bg-lime px-4 py-3 text-sm font-bold text-[#16121F] shadow-pop animate-bob">
        be honest… do you like anyone rn? 👀
      </div>
      <div className="absolute -right-4 top-[44%] sm:-right-10 z-20 max-w-[170px] rotate-6 rounded-3xl rounded-br-md border-2 border-[#16121F] bg-cream px-4 py-3 text-sm font-bold text-[#16121F] shadow-pop [animation-delay:600ms] animate-bob">
        you&apos;re lowkey the funniest person i know 😭
      </div>
      <div className="relative rotate-3 rounded-[2.6rem] border-[3px] border-[#16121F] bg-[#16121F] p-2.5 shadow-[12px_16px_0_0_var(--color-coral)]">
        <div className="absolute left-1/2 top-3 z-10 h-5 w-20 -translate-x-1/2 rounded-full bg-[#16121F]" />
        <div className="flex aspect-[9/19] flex-col overflow-hidden rounded-[2.1rem] bg-[linear-gradient(155deg,#FF5B37,#FF3D7F_55%,#7B3CFF)] px-4 pb-5 pt-10">
          <div className="flex items-center justify-center gap-1.5 text-cream">
            <LogoMark size={22} />
            <span className="font-display text-sm font-extrabold">lowkie</span>
          </div>
          <div className="mt-6 rounded-2xl bg-cream p-3 text-[#16121F] shadow-lg">
            <p className="text-[10px] font-extrabold tracking-[0.14em] text-[#C8381A]">ANONYMOUS MESSAGE</p>
            <p className="mt-1 text-[13px] font-semibold leading-snug">what&apos;s one thing you&apos;d never post but secretly want to? 🤫</p>
          </div>
          <p className="mt-6 text-center font-display text-2xl font-extrabold leading-tight text-cream">a song i wrote at 3am. maybe one day 🎤</p>
          <div className="mt-auto rounded-full bg-[#16121F] px-3 py-2.5 text-center">
            <p className="font-display text-[11px] font-extrabold text-cream">Send me an anonymous message</p>
            <p className="text-[10px] font-bold text-lime">lowkie.link/send/ama</p>
          </div>
        </div>
      </div>
      <svg viewBox="0 0 40 40" className="absolute -right-4 -top-6 size-12 animate-sparkle" style={{ transformOrigin: "center" }}>
        <path d="M20 0C21.5 12 28 18.5 40 20 28 21.5 21.5 28 20 40 18.5 28 12 21.5 0 20 12 18.5 18.5 12 20 0Z" fill="#C8F560" stroke="#16121F" strokeWidth="2" />
      </svg>
    </div>
  );
}
