import Link from "next/link";
import { HeroChat } from "@/components/site/hero-chat";
import {
  IconArrow,
  IconBolt,
  IconCheck,
  IconGhost,
  IconLock,
  IconShield,
  IconSkip,
  IconSpark,
  IconUsers,
  IconVideo,
} from "@/components/icons";

const FEATURES = [
  {
    icon: IconGhost,
    title: "Anonymous by default",
    body: "No account, no email, no handle. You are a stranger to each other from the first message to the last.",
  },
  {
    icon: IconVideo,
    title: "Text or face to face",
    body: "Start with words, then turn your camera on when it feels right. Your call, every single time.",
  },
  {
    icon: IconSkip,
    title: "Skip in one tap",
    body: "Not clicking? Press Esc and you are matched with someone new. No explanation owed, nobody offended.",
  },
  {
    icon: IconLock,
    title: "Nothing is stored",
    body: "Messages travel straight between two browsers. There is no database, no log, no history to leak.",
  },
  {
    icon: IconUsers,
    title: "Private rooms",
    body: "Want to talk to someone you already know? Create a room, send the link, and skip the queue entirely.",
  },
  {
    icon: IconShield,
    title: "You are in control",
    body: "Block anyone instantly and never be matched with them again on that device. Leave whenever you want.",
  },
];

const FAQ = [
  {
    q: "Do I need an account?",
    a: "No. There is nothing to sign up for. Open the page, press start, and you are talking to someone. We do not ask for an email, a phone number or a name.",
  },
  {
    q: "Are my messages stored anywhere?",
    a: "No. Messages are sent directly from your browser to the other person's browser using peer-to-peer connections. Our servers never see them, and there is no database to delete them from.",
  },
  {
    q: "How does matching work?",
    a: "Everyone who presses start in the same few seconds lands in the same waiting room and is paired with the first available stranger. If nobody is online, you can create a private room and share the link instead.",
  },
  {
    q: "Is it free?",
    a: "Yes, completely. There is no premium tier, no subscription and no advertising tied to your conversation.",
  },
  {
    q: "What if someone is abusive?",
    a: "Press the block button. They are disconnected immediately and will not be matched with you again on that device. Because nothing is stored, blocking is the fastest and most complete form of moderation available.",
  },
  {
    q: "Can I use it on my phone?",
    a: "Yes. Strangerly works in any modern browser on desktop and mobile, and it asks for camera and microphone permission only when you choose video.",
  },
];

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />

      <main className="flex-1">
        {/* ------------------------------------------------------------ hero */}
        <section className="relative overflow-hidden">
          <div className="grid-backdrop absolute inset-0" />
          <div className="absolute left-1/2 top-[-18rem] size-[38rem] -translate-x-1/2 rounded-full bg-ember/8 blur-[110px]" />

          <div className="relative mx-auto grid w-full max-w-6xl items-center gap-14 px-4 pb-20 pt-16 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:pb-28 lg:pt-24">
            <div>
              <span className="animate-rise inline-flex items-center gap-2 rounded-full border border-ember/30 bg-ember/8 px-3.5 py-1.5 text-[0.74rem] font-medium text-ember">
                <span className="size-1.5 animate-pulse rounded-full bg-ember" />
                peer to peer · no sign-up · nothing stored
              </span>

              <h1 className="animate-rise mt-6 font-display text-[3rem] leading-[0.98] text-ink text-balance [animation-delay:90ms] sm:text-[4.2rem] lg:text-[4.6rem]">
                Talk to someone <span className="ember-text italic">new.</span>
              </h1>

              <p className="animate-rise mt-6 max-w-lg text-pretty text-[1.02rem] leading-relaxed text-ink-mute [animation-delay:180ms]">
                A stranger is just a friend you have not met yet. Text or video, completely
                anonymous, and gone the moment you both leave.
              </p>

              <div className="animate-rise mt-9 flex flex-col gap-3 [animation-delay:270ms] sm:flex-row">
                <Link
                  href="/chat"
                  className="press group flex items-center justify-center gap-2 rounded-2xl bg-ember px-7 py-4 text-[0.98rem] font-semibold text-white shadow-glow transition hover:bg-ember-soft"
                >
                  <IconBolt size={18} />
                  Start chatting
                  <IconArrow size={17} className="transition-transform group-hover:translate-x-1" />
                </Link>
                <a
                  href="#how-it-works"
                  className="press flex items-center justify-center gap-2 rounded-2xl border border-line bg-paper-3/70 px-7 py-4 text-[0.98rem] font-medium text-ink transition hover:border-ink/25 hover:bg-paper-2"
                >
                  See how it works
                </a>
              </div>

              <dl className="animate-rise mt-12 grid max-w-md grid-cols-3 gap-5 border-t border-line pt-7 [animation-delay:360ms]">
                {[
                  ["0", "accounts needed"],
                  ["0", "messages stored"],
                  ["1 tap", "to start over"],
                ].map(([value, label]) => (
                  <div key={label}>
                    <dt className="font-display text-2xl tabular-nums text-ink">{value}</dt>
                    <dd className="mt-1.5 text-[0.72rem] leading-snug text-ink-mute">{label}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="animate-rise mx-auto w-full max-w-[400px] [animation-delay:220ms] lg:mx-0 lg:justify-self-end">
              <HeroChat />
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------------ features */}
        <section className="mx-auto w-full max-w-6xl px-4 pb-24 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-[0.72rem] font-semibold uppercase tracking-[0.2em] text-ember">
              Why people stay
            </p>
            <h2 className="mt-3 font-display text-3xl text-ink text-balance sm:text-4xl">
              Everything you want. Nothing you don&apos;t.
            </h2>
            <p className="mt-4 text-pretty text-[0.95rem] leading-relaxed text-ink-mute">
              Built for the way people actually want to talk to strangers: privately, on their
              own terms, and without a trail.
            </p>
          </div>

          <div className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <article
                key={f.title}
                className="group rounded-3xl border border-line bg-paper-2 p-6 shadow-soft transition hover:border-ink/20 hover:shadow-card"
              >
                <span className="grid size-11 place-items-center rounded-2xl border border-ember/25 bg-ember/8 text-ember transition group-hover:bg-ember/20">
                  <f.icon size={20} />
                </span>
                <h3 className="mt-4 font-display text-xl text-ink">{f.title}</h3>
                <p className="mt-2 text-pretty text-[0.86rem] leading-relaxed text-ink-mute">{f.body}</p>
              </article>
            ))}
          </div>
        </section>

        {/* ------------------------------------------------------------ how it works */}
        <section id="how-it-works" className="relative border-y border-line bg-paper-3/50">
          <div className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6">
            <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
              <div>
                <p className="text-[0.72rem] font-semibold uppercase tracking-[0.2em] text-ember">
                  How it works
                </p>
                <h2 className="mt-3 font-display text-3xl leading-tight text-ink text-balance sm:text-4xl">
                  Three steps. Then you are talking.
                </h2>
                <p className="mt-4 text-pretty text-[0.95rem] leading-relaxed text-ink-mute">
                  No forms, no waiting for an email, no profile to fill in. The whole thing takes
                  about as long as reading this sentence.
                </p>
              </div>

              <ol className="space-y-3">
                {[
                  {
                    n: "01",
                    title: "Press start",
                    body: "Choose text or video. We connect you to the next available stranger in a private, one-to-one room.",
                  },
                  {
                    n: "02",
                    title: "Talk, or move on",
                    body: "Say hello, see where it goes. If it is not for you, one tap on Esc puts you in front of someone new.",
                  },
                  {
                    n: "03",
                    title: "Leave nothing behind",
                    body: "Close the tab and the conversation is over for good. Nothing was written down in the first place.",
                  },
                ].map((step) => (
                  <li
                    key={step.n}
                    className="flex gap-5 rounded-3xl border border-line bg-paper-2 p-5 shadow-soft transition hover:border-ink/20 hover:shadow-card sm:p-6"
                  >
                    <span className="font-display text-3xl leading-none text-ember/70">
                      {step.n}
                    </span>
                    <div>
                      <h3 className="font-display text-xl text-ink">{step.title}</h3>
                      <p className="mt-1.5 text-pretty text-[0.86rem] leading-relaxed text-ink-mute">{step.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------------ privacy */}
        <section className="mx-auto w-full max-w-6xl px-4 py-24 sm:px-6">
          <div className="relative overflow-hidden rounded-[2rem] border border-line bg-gradient-to-br from-[#fdf1e7] via-paper-2 to-paper-3 p-8 sm:p-12">
            <div className="absolute -right-24 -top-24 size-72 rounded-full bg-ember/8 blur-[90px]" />
            <div className="relative grid items-center gap-10 lg:grid-cols-2">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full border border-sage/25 bg-sage/10 px-3 py-1 text-[0.72rem] font-medium text-sage">
                  <IconLock size={13} /> private by architecture
                </span>
                <h2 className="mt-5 font-display text-3xl leading-tight text-ink text-balance sm:text-4xl">
                  There is no server holding your conversations.
                </h2>
                <p className="mt-4 text-pretty text-[0.95rem] leading-relaxed text-ink-mute">
                  Most chat sites copy every message to a database. Strangerly cannot, because it
                  does not have one. Your words travel directly between two browsers, and when the
                  tab closes they stop existing.
                </p>
              </div>

              <ul className="space-y-3">
                {[
                  "No account, email or phone number",
                  "No message history, on either side",
                  "No tracking pixels inside the conversation",
                  "No selling of data, because there is no data",
                ].map((item) => (
                  <li
                    key={item}
                    className="flex items-center gap-3 rounded-2xl border border-line bg-paper-2 px-4 py-3 text-[0.88rem] text-ink-dim"
                  >
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-sage/15 text-sage">
                      <IconCheck size={13} />
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------------ safety */}
        <section className="mx-auto w-full max-w-6xl px-4 pb-24 sm:px-6">
          <div className="grid gap-4 md:grid-cols-3">
            {[
              {
                icon: IconShield,
                title: "Stay anonymous",
                body: "Never share your full name, address, workplace or financial details. A stranger does not need them, and a friend would not ask.",
              },
              {
                icon: IconUsers,
                title: "Keep it kind",
                body: "Harassment, hate speech and sexual content are not welcome. If someone crosses the line, block them and move on.",
              },
              {
                icon: IconSkip,
                title: "Leave whenever",
                body: "You owe nobody an explanation. End the chat the moment you want to, and you will never be matched with that person again.",
              },
            ].map((card) => (
              <div
                key={card.title}
                className="rounded-3xl border border-line bg-paper-2 p-6 shadow-soft"
              >
                <card.icon size={22} className="text-ember" />
                <h3 className="mt-4 font-display text-xl text-ink">{card.title}</h3>
                <p className="mt-2 text-pretty text-[0.86rem] leading-relaxed text-ink-mute">{card.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ------------------------------------------------------------ faq */}
        <section className="mx-auto w-full max-w-3xl px-4 pb-24 sm:px-6">
          <div className="text-center">
            <p className="text-[0.72rem] font-semibold uppercase tracking-[0.2em] text-ember">
              Questions
            </p>
            <h2 className="mt-3 font-display text-3xl text-ink text-balance sm:text-4xl">
              Before you press start
            </h2>
          </div>

          <div className="mt-10 space-y-2">
            {FAQ.map((item) => (
              <details
                key={item.q}
                className="group rounded-2xl border border-line bg-paper-2 px-5 transition hover:border-ink/15 [&[open]]:border-ember/30"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[0.94rem] font-medium text-ink [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <span className="text-ink-mute transition-transform duration-200 group-open:rotate-45">
                    <IconSpark size={16} />
                  </span>
                </summary>
                <p className="pb-4 text-[0.86rem] leading-relaxed text-ink-mute">{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* ------------------------------------------------------------ cta */}
        <section className="mx-auto w-full max-w-4xl px-4 pb-24 sm:px-6">
          <div className="relative overflow-hidden rounded-[2rem] border border-line bg-gradient-to-br from-[#fdeede] via-paper-2 to-paper-3 px-6 py-14 text-center sm:px-12">
            <div className="absolute inset-x-0 top-0 mx-auto h-40 w-3/5 bg-ember/8 blur-[80px]" />
            <div className="relative">
              <h2 className="font-display text-3xl text-ink text-balance sm:text-5xl">
                Someone is waiting to <span className="ember-text italic">meet you.</span>
              </h2>
              <p className="mx-auto mt-4 max-w-md text-pretty text-[0.95rem] leading-relaxed text-ink-mute">
                No account. No names. No history. Just two people and a conversation.
              </p>
              <Link
                href="/chat"
                className="press mt-8 inline-flex items-center gap-2 rounded-2xl bg-ember px-8 py-4 text-[0.98rem] font-semibold text-white shadow-glow transition hover:bg-ember-soft"
              >
                <IconBolt size={18} />
                Start a conversation
              </Link>
              <p className="mt-5 text-[0.7rem] text-ink-mute/85">
                18+ only. By starting a chat you confirm you are an adult.
              </p>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-line bg-paper/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5" aria-label="Strangerly home">
          <span className="grid size-8 place-items-center rounded-xl bg-gradient-to-br from-[#ffb07a] via-ember to-[#d93a17] shadow-[0_8px_24px_-8px_rgba(255,92,53,0.8)]">
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="#ffffff" strokeWidth="2.1" strokeLinecap="round">
              <path d="M8.5 8.5h7" />
              <path d="M8.5 12h4" />
              <path d="M4 19.5 6.6 16H18a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12.5Z" />
            </svg>
          </span>
          <span className="text-[1.22rem] font-semibold leading-none tracking-normal text-ink">
            strangerly
          </span>
        </Link>

        <nav className="hidden items-center gap-7 text-[0.85rem] text-ink-mute md:flex">
          <a href="/#how-it-works" className="transition hover:text-ink">
            How it works
          </a>
          <Link href="/privacy" className="transition hover:text-ink">
            Privacy
          </Link>
          <Link href="/safety" className="transition hover:text-ink">
            Safety
          </Link>
          <Link href="/about" className="transition hover:text-ink">
            About
          </Link>
        </nav>

        <Link
          href="/chat"
          className="press flex items-center gap-2 rounded-xl bg-ember px-4 py-2.5 text-[0.83rem] font-semibold text-white transition hover:bg-ember-soft"
        >
          <IconBolt size={15} />
          <span className="hidden sm:inline">Start chatting</span>
          <span className="sm:hidden">Start</span>
        </Link>
      </div>
    </header>
  );
}

function SiteFooter() {
  return (
    <footer className="border-t border-line bg-paper-3/60">
      <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-start">
          <div className="max-w-sm">
            <p className="text-[1.35rem] font-semibold leading-none tracking-normal text-ink">strangerly</p>
            <p className="mt-3 text-pretty text-[0.84rem] leading-relaxed text-ink-mute">
              Anonymous conversations with strangers, in text or video. Nothing is stored,
              nothing is tracked, nobody is named.
            </p>
            <p className="mt-4 text-[0.7rem] text-ink-mute/80">18+ only. Please be kind.</p>
          </div>

          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3">
            <div>
              <p className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-ink-mute">
                Chat
              </p>
              <ul className="mt-3 space-y-2 text-[0.82rem] text-ink-dim">
                <li><Link href="/chat" className="hover:text-ink">Start a chat</Link></li>
                <li><Link href="/chat" className="hover:text-ink">Video chat</Link></li>
                <li><Link href="/chat" className="hover:text-ink">Private room</Link></li>
              </ul>
            </div>
            <div>
              <p className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-ink-mute">
                Company
              </p>
              <ul className="mt-3 space-y-2 text-[0.82rem] text-ink-dim">
                <li><Link href="/about" className="hover:text-ink">About</Link></li>
                <li><Link href="/safety" className="hover:text-ink">Safety centre</Link></li>
                <li><Link href="/terms" className="hover:text-ink">Terms of use</Link></li>
                <li><Link href="/privacy" className="hover:text-ink">Privacy policy</Link></li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col justify-between gap-3 border-t border-line pt-6 text-[0.72rem] text-ink-mute/80 sm:flex-row">
          <p>© {new Date().getFullYear()} Strangerly. Be kind to the person on the other side.</p>
          <p>Built peer to peer. Powered by WebRTC.</p>
        </div>
      </div>
    </footer>
  );
}
