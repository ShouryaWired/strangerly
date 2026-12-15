import Link from "next/link";

export function PageShell({
  eyebrow,
  title,
  intro,
  children,
}: {
  eyebrow: string;
  title: string;
  intro?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-50 border-b border-line bg-paper/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-3xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5" aria-label="Strangerly home">
            <span className="grid size-8 place-items-center rounded-xl bg-gradient-to-br from-[#ffb07a] via-ember to-[#d93a17]">
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="#ffffff" strokeWidth="2.1" strokeLinecap="round">
                <path d="M8.5 8.5h7" />
                <path d="M8.5 12h4" />
                <path d="M4 19.5 6.6 16H18a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12.5Z" />
              </svg>
            </span>
            <span className="text-[1.2rem] font-semibold leading-none tracking-normal text-ink">
              strangerly
            </span>
          </Link>
          <Link
            href="/chat"
            className="press rounded-xl bg-ember px-4 py-2.5 text-[0.82rem] font-semibold text-white transition hover:bg-ember-soft"
          >
            Start chatting
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-14 sm:px-6 sm:py-20">
        <p className="text-[0.72rem] font-semibold uppercase tracking-[0.2em] text-ember">
          {eyebrow}
        </p>
        <h1 className="mt-3 font-display text-4xl leading-tight text-ink text-balance sm:text-5xl">
          {title}
        </h1>
        {intro && <p className="mt-5 max-w-xl text-pretty text-[0.98rem] leading-relaxed text-ink-mute">{intro}</p>}

        <div className="mt-10 space-y-8 text-pretty text-[0.92rem] leading-relaxed text-ink-dim [&_h2]:mt-10 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:text-ink [&_h3]:mt-6 [&_h3]:font-semibold [&_h3]:text-ink [&_li]:ml-4 [&_li]:list-disc [&_li]:leading-relaxed [&_p]:mt-3 [&_a]:text-ember [&_a]:underline-offset-4">
          {children}
        </div>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex w-full max-w-3xl flex-col justify-between gap-2 px-4 py-8 text-[0.72rem] text-ink-mute/80 sm:flex-row sm:px-6">
          <p>© {new Date().getFullYear()} Strangerly.</p>
          <p>
            <Link href="/privacy" className="hover:text-ink">Privacy</Link> ·{" "}
            <Link href="/terms" className="hover:text-ink">Terms</Link> ·{" "}
            <Link href="/safety" className="hover:text-ink">Safety</Link>
          </p>
        </div>
      </footer>
    </div>
  );
}
