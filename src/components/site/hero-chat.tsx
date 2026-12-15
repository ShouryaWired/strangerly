"use client";

import { useEffect, useState } from "react";

const SCRIPT = [
  { from: "them", text: "hey! you're the first person I've talked to today 👋" },
  { from: "me", text: "haha, same. where in the world are you?" },
  { from: "them", text: "a small town you've definitely never heard of" },
  { from: "me", text: "try me" },
  { from: "them", text: "one traffic light, two cafés, and the best coffee either side of the river" },
  { from: "me", text: "okay, now I have to visit" },
];

export function HeroChat() {
  const [count, setCount] = useState(0);
  const [typing, setTyping] = useState<"them" | "me" | null>("them");

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;

    const run = async () => {
      // eslint-disable-next-line no-await-in-loop
      while (alive) {
        for (let i = 0; i < SCRIPT.length; i += 1) {
          if (!alive) return;
          setTyping(SCRIPT[i].from as "them" | "me");
          // eslint-disable-next-line no-await-in-loop
          await new Promise((r) => {
            timer = setTimeout(r, 900);
          });
          if (!alive) return;
          setTyping(null);
          setCount(i + 1);
          // eslint-disable-next-line no-await-in-loop
          await new Promise((r) => {
            timer = setTimeout(r, 1000);
          });
        }
        // eslint-disable-next-line no-await-in-loop
        await new Promise((r) => {
          timer = setTimeout(r, 2600);
        });
        if (!alive) return;
        setCount(0);
      }
    };

    void run();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, []);

  const lastFrom = count > 0 ? SCRIPT[count - 1].from : null;

  return (
    <div className="relative">
      <div className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-ember/8 blur-3xl" />
      <div className="w-full max-w-[380px] overflow-hidden rounded-3xl border border-line bg-paper-2/95 shadow-card backdrop-blur">
        <div className="flex items-center gap-3 border-b border-line px-4 py-3">
          <span className="relative grid size-9 place-items-center rounded-full bg-gradient-to-br from-[#ffb07a] to-[#d93a17] text-[0.7rem] font-bold text-white">
            S
            <span className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-paper bg-sage" />
          </span>
          <div className="flex-1 leading-tight">
            <p className="text-[0.82rem] font-medium text-ink">Stranger</p>
            <p className="tabular-nums text-[0.68rem] text-ink-mute">online · 00:42</p>
          </div>
          <span className="rounded-full border border-ember/30 bg-ember/8 px-2 py-1 text-[0.62rem] font-medium text-ember">
            live demo
          </span>
        </div>

        <div className="flex min-h-[236px] flex-col gap-2 px-4 py-4">
          {SCRIPT.slice(0, count).map((m, i) => (
            <div
              key={`${m.text}-${i}`}
              className={`animate-rise flex max-w-[85%] ${m.from === "me" ? "self-end" : "self-start"}`}
            >
              <p
                className={
                  m.from === "me"
                    ? "rounded-2xl rounded-br-md bg-ink px-3 py-2 text-[0.8rem] leading-relaxed text-paper"
                    : "rounded-2xl rounded-bl-md border border-line bg-ink/[0.04] px-3 py-2 text-[0.8rem] leading-relaxed text-ink"
                }
              >
                {m.text}
              </p>
            </div>
          ))}

          {typing && lastFrom !== typing && (
            <div className={`flex ${typing === "me" ? "self-end" : "self-start"}`}>
              <span className="flex items-center gap-1 rounded-2xl border border-line bg-ink/[0.04] px-3 py-2.5">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="size-1.5 animate-bounce rounded-full bg-ink-mute"
                    style={{ animationDelay: `${i * 0.15}s` }}
                  />
                ))}
              </span>
            </div>
          )}
        </div>

        <div className="border-t border-line px-4 py-3">
          <div className="flex items-center justify-between rounded-2xl border border-line bg-paper-2 px-3 py-2.5">
            <span className="text-[0.78rem] text-ink-mute">Type a message…</span>
            <span className="grid size-7 place-items-center rounded-lg bg-ember text-white">
              <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M4.5 12 19 5.5l-3.2 13-4.1-4.6L4.5 12Z" />
              </svg>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
