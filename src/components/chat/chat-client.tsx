"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useChat } from "@/lib/use-chat";
import { cn, colourFor, formatTime } from "@/lib/utils";
import { play, soundEnabled, setSoundEnabled } from "@/lib/sound";
import {
  IconArrow,
  IconBolt,
  IconCheck,
  IconChat,
  IconClose,
  IconCopy,
  IconFlag,
  IconGhost,
  IconLock,
  IconMute,
  IconSend,
  IconSound,
  IconShield,
  IconSkip,
  IconSpark,
  IconUsers,
  IconVideo,
  IconVideoOff,
} from "@/components/icons";

const CONSENT_KEY = "strangerly.consent";
const EMOJIS = ["👋", "😊", "😂", "🤔", "🔥", "💯", "🙌", "❤️", "😮", "🎉", "👀", "🫶"];

function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="relative grid size-8 place-items-center rounded-xl bg-gradient-to-br from-[#ffb07a] via-ember to-[#d93a17] shadow-[0_8px_24px_-8px_rgba(255,92,53,0.8)]">
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="#ffffff" strokeWidth="2.1" strokeLinecap="round">
          <path d="M8.5 8.5h7" />
          <path d="M8.5 12h4" />
          <path d="M4 19.5 6.6 16H18a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12.5Z" />
        </svg>
      </span>
      {!compact && (
        <span className="text-[1.25rem] font-semibold leading-none tracking-normal text-ink">
          strangerly
        </span>
      )}
    </span>
  );
}

function StatusBar({ label, tone, detail }: { label: string; tone: "idle" | "live" | "wait"; detail?: string }) {
  return (
    <div className="flex items-center gap-2 rounded-full border border-line bg-paper-2 px-3 py-1.5 text-[0.78rem] text-ink-dim">
      <span
        className={cn(
          "relative flex size-2",
          tone === "live" && "text-sage",
          tone === "wait" && "text-amber",
          tone === "idle" && "text-ink-mute"
        )}
      >
        <span className="absolute inline-flex size-full rounded-full bg-current opacity-60 animate-ping" />
        <span className="relative inline-flex size-2 rounded-full bg-current" />
      </span>
      <span className="font-medium text-ink/90">{label}</span>
      {detail && <span className="tabular-nums text-ink-mute">· {detail}</span>}
    </div>
  );
}

function Radar() {
  return (
    <div className="relative grid size-44 place-items-center">
      <span className="absolute inset-0 rounded-full border border-line" />
      <span className="absolute inset-4 rounded-full border border-ember/15" />
      <span className="absolute inset-0 rounded-full bg-ember/20 animate-pulse-ring" />
      <span className="absolute inset-0 rounded-full bg-ember/15 animate-pulse-ring [animation-delay:0.9s]" />
      <span className="relative grid size-20 place-items-center rounded-full bg-gradient-to-br from-[#ffb07a] via-ember to-[#d93a17] shadow-glow">
        <IconSpark size={30} className="text-white" />
      </span>
    </div>
  );
}

export default function ChatClient() {
  const chat = useChat();
  const setChatNotice = chat.setNotice;
  const [consent, setConsent] = useState<boolean | null>(null);
  const [muted, setMuted] = useState(false);
  const [draft, setDraft] = useState("");
  const [showEmoji, setShowEmoji] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [confirmBlock, setConfirmBlock] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    try {
      setConsent(window.localStorage.getItem(CONSENT_KEY) === "yes");
      setMuted(!soundEnabled());
    } catch {
      setConsent(false);
    }
  }, []);

  // Auto-join a private room when the URL carries ?room=CODE
  useEffect(() => {
    if (consent !== true) return;
    const params = new URLSearchParams(window.location.search);
    const code = params.get("room");
    if (code && /^[a-z0-9]{4,12}$/i.test(code)) {
      setJoinCode(code.toUpperCase());
      window.setTimeout(() => chat.joinRoom(code), 50);
      window.history.replaceState({}, "", window.location.pathname);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [consent]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chat.messages, chat.typing, chat.view.kind]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (chat.view.kind === "chat" || chat.view.kind === "partner-left") chat.next();
      else if (chat.view.kind === "searching") chat.stop();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [chat]);

  const toggleSound = () => {
    const next = !muted;
    setMuted(!muted);
    setSoundEnabled(next);
    if (next) play("message");
  };

  const copyInvite = useCallback(async () => {
    const url = `${window.location.origin}/chat?room=${chat.roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setChatNotice("Invite link copied — send it to someone.");
    } catch {
      setChatNotice(url);
    }
    window.setTimeout(() => setChatNotice(""), 3200);
  }, [chat.roomCode]);

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!draft.trim()) return;
    chat.send(draft);
    setDraft("");
    setShowEmoji(false);
    inputRef.current?.focus();
  };

  if (consent === null) {
    return <div className="flex min-h-dvh items-center justify-center" />;
  }

  if (consent === false) {
    return <AgeGate onAccept={() => setConsent(true)} />;
  }

  const { view } = chat;
  const elapsedLabel =
    chat.elapsed < 3600
      ? `${String(Math.floor(chat.elapsed / 60)).padStart(2, "0")}:${String(chat.elapsed % 60).padStart(2, "0")}`
      : "1h+";

  return (
    <div className="flex min-h-dvh flex-col">
      {/* ------------------------------------------------ header */}
      <header className="sticky top-0 z-40 border-b border-line bg-paper/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <a href="/" className="shrink-0" aria-label="Strangerly home">
            <Logo />
          </a>

          <div className="hidden items-center gap-2 sm:flex">
            {view.kind === "chat" && (
              <StatusBar label="Connected to a stranger" tone="live" detail={elapsedLabel} />
            )}
            {view.kind === "searching" && <StatusBar label="Searching" tone="wait" />}
            {view.kind === "partner-left" && <StatusBar label="Stranger left" tone="idle" />}
            {view.kind === "start" && <StatusBar label="No one connected" tone="idle" />}
            {view.kind === "error" && <StatusBar label="Offline" tone="idle" />}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={toggleSound}
              className={cn(
                "press grid size-11 place-items-center rounded-xl border transition",
                muted
                  ? "border-line bg-paper-2 text-ink-mute hover:text-ink-dim"
                  : "border-ember/25 bg-ember/8 text-ember hover:border-ember/40"
              )}
              aria-label={muted ? "Turn sounds on" : "Mute sounds"}
              title={muted ? "Sounds: off" : "Sounds: on"}
            >
              {muted ? <IconMute size={18} /> : <IconSound size={18} />}
            </button>

            {(view.kind === "chat" || view.kind === "partner-left") && (
              <button
                onClick={() => void chat.toggleCamera()}
                className={cn(
                  "press grid size-11 place-items-center rounded-xl transition",
                  chat.videoOn
                    ? "bg-ember/20 text-ember hover:bg-ember/30"
                    : "text-ink-dim hover:bg-ink/[0.04] hover:text-ink"
                )}
                aria-label={chat.videoOn ? "Turn camera off" : "Turn camera on"}
                title={chat.videoOn ? "Camera on" : "Camera off"}
              >
                {chat.videoOn ? <IconVideo size={18} /> : <IconVideoOff size={18} />}
              </button>
            )}

            {(view.kind === "chat" || view.kind === "searching" || view.kind === "partner-left") && (
              <button
                onClick={() => chat.next()}
                className="press ml-1 flex h-11 items-center gap-1.5 rounded-xl border border-ember/30 bg-ember/8 px-3 text-[0.82rem] font-medium text-ember transition hover:border-ember/50 hover:bg-ember/8"
              >
                <IconSkip size={15} />
                <span className="hidden sm:inline">New stranger</span>
                <kbd className="hidden rounded border border-line bg-white px-1.5 py-0.5 text-[0.65rem] font-medium text-ink-dim md:inline">Esc</kbd>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 pb-4 sm:px-6">
        {chat.notice && (
          <div className="animate-rise mx-auto mt-3 flex items-center gap-2 rounded-full border border-sage/30 bg-sage/10 px-4 py-2 text-[0.8rem] text-sage">
            <IconCheck size={14} /> {chat.notice}
          </div>
        )}

        {/* ------------------------------------------------ start */}
        {view.kind === "start" && (
          <StartScreen
            onText={() => chat.startText()}
            onVideo={() => void chat.startVideo()}
            onStartRoom={() => chat.startRoom()}
            onJoin={(code) => chat.joinRoom(code)}
            joinCode={joinCode}
            setJoinCode={setJoinCode}
          />
        )}

        {/* ------------------------------------------------ searching */}
        {view.kind === "searching" && (
          <section className="flex flex-1 flex-col items-center justify-center py-16 text-center">
            <Radar />
            <h2 className="mt-8 font-display text-3xl text-ink sm:text-4xl">
              Looking for someone online…
            </h2>
            <p className="mt-3 max-w-md text-[0.95rem] leading-relaxed text-ink-mute">
              Hold tight. When a stranger is matched, the conversation starts instantly —
              nothing is saved on either side.
            </p>
            <div className="mt-8 flex items-center gap-3">
              <button
                onClick={() => chat.stop()}
                className="press rounded-full border border-line px-6 py-3 text-[0.88rem] text-ink-dim transition hover:border-ink/20 hover:text-ink"
              >
                Cancel
              </button>

            </div>

            {chat.roomCode ? (
              <div className="mt-8 w-full max-w-sm rounded-3xl border border-line bg-paper-3/70 p-5">
                <p className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-ink-mute">
                  Waiting in a private room
                </p>
                <p className="mt-2 font-mono text-2xl tracking-[0.3em] tabular-nums text-ink">
                  {chat.roomCode}
                </p>
                <button
                  onClick={copyInvite}
                  className="press mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-paper-2 px-3 py-2.5 text-[0.8rem] text-ink-dim transition hover:bg-ink/[0.05]"
                >
                  <IconCopy size={14} /> Copy invite link
                </button>
                <p className="mt-3 text-[0.7rem] leading-relaxed text-ink-mute/85">
                  The room closes when you cancel or leave this page.
                </p>
              </div>
            ) : (
              <p className="mt-10 max-w-sm text-[0.75rem] leading-relaxed text-ink-mute/85">
                Nobody here yet? Share a private room link and start chatting with a friend
                right away.
              </p>
            )}
          </section>
        )}

        {/* ------------------------------------------------ mobile video */}
        {view.kind === "chat" && (chat.videoOn || chat.remoteStream) && (
          <div className="mb-3 lg:hidden">
            <VideoStage
              localStream={chat.localStream}
              remoteStream={chat.remoteStream}
              videoOn={chat.videoOn}
              onToggle={() => void chat.toggleCamera()}
              compact
            />
          </div>
        )}

        {/* ------------------------------------------------ conversation */}
        {(view.kind === "chat" || view.kind === "partner-left") && (
          <div className="flex flex-1 flex-col gap-4 py-4 lg:h-[calc(100dvh-5rem)] lg:flex-row lg:gap-4">
            <section className="flex min-h-[52vh] flex-1 flex-col overflow-hidden rounded-3xl border border-line bg-paper-2/95 lg:min-h-0">
              {/* thread */}
              <div ref={scrollRef} className="thread-fade flex-1 overflow-y-auto px-4 py-5 sm:px-6">
                <SystemNote text="You are now chatting with a stranger. Say hello — and be kind." />

                {chat.messages.map((m) => (
                  <Bubble key={m.id} message={m} seed={chat.seed} />
                ))}

                {chat.typing && (
                  <div className="mt-3 flex items-center gap-2 pl-1">
                    <span
                      className="grid size-7 place-items-center rounded-full text-[0.7rem] font-semibold text-ink"
                      style={{ background: colourFor(chat.seed) }}
                    >
                      S
                    </span>
                    <span className="flex items-center gap-1 rounded-2xl rounded-bl-md bg-ink/[0.04] px-3 py-2.5">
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

                {view.kind === "partner-left" && (
                  <div className="mt-6 rounded-2xl border border-line bg-paper-3/70 p-5 text-center">
                    <p className="font-display text-xl text-ink">The stranger has left.</p>
                    <p className="mt-1 text-[0.85rem] text-ink-mute">
                      Nothing was kept — the conversation is gone for good.
                    </p>
                    <div className="mt-4 flex justify-center gap-2">
                      <button
                        onClick={() => chat.next()}
                        className="press flex items-center gap-2 rounded-full bg-ember px-6 py-3 text-[0.85rem] font-semibold text-white transition hover:bg-ember-soft"
                      >
                        <IconSkip size={15} /> Find someone new
                      </button>
                      <button
                        onClick={() => chat.stop()}
                        className="press rounded-full border border-line px-6 py-3 text-[0.85rem] text-ink-dim transition hover:border-ink/20 hover:text-ink"
                      >
                        Back to start
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* composer */}
              <form
                onSubmit={submit}
                className="border-t border-line bg-paper-3/70 p-3 sm:p-4"
              >
                <div className="flex items-end gap-2">
                  <div className="relative flex-1">
                    {showEmoji && (
                      <div className="absolute bottom-full left-0 z-20 mb-2 grid w-[268px] grid-cols-6 gap-1 rounded-2xl border border-line bg-paper-3 p-2 shadow-card">
                        {EMOJIS.map((e) => (
                          <button
                            key={e}
                            type="button"
                            onClick={() => {
                              setDraft((d) => d + e);
                              inputRef.current?.focus();
                            }}
                            className="grid size-11 place-items-center rounded-lg text-lg transition hover:bg-ink/[0.05]"
                          >
                            {e}
                          </button>
                        ))}
                      </div>
                    )}
                    <textarea
                      ref={inputRef}
                      value={draft}
                      rows={1}
                      placeholder="Type a message…"
                      aria-label="Message"
                      onChange={(e) => {
                        setDraft(e.target.value);
                        if (e.target.value.trim()) chat.notifyTyping();
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          submit();
                        }
                      }}
                      className="max-h-28 min-h-[46px] w-full resize-none rounded-2xl border border-line bg-white px-4 py-3 text-[0.92rem] text-ink outline-none transition placeholder:text-ink-mute/85 focus:border-ember/60 focus:ring-2 focus:ring-ember/15"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowEmoji((v) => !v)}
                    className="press grid size-[46px] shrink-0 place-items-center rounded-2xl border border-line text-ink-mute transition hover:border-ink/15 hover:text-ink"
                    aria-label="Emoji"
                  >
                    <span className="text-lg leading-none">☺</span>
                  </button>
                  <button
                    type="submit"
                    disabled={!draft.trim()}
                    className="press grid size-[46px] shrink-0 place-items-center rounded-2xl bg-ember text-white transition hover:bg-ember-soft disabled:bg-ink/[0.08] disabled:text-ink-mute"
                    aria-label="Send message"
                  >
                    <IconSend size={19} />
                  </button>
                </div>
                <div className="mt-2 flex items-center justify-between px-1 text-[0.7rem] text-ink-mute/85">
                  <span>Enter to send · Shift+Enter for a new line</span>
                  <span className="flex items-center gap-1.5">
                    <IconLock size={11} /> peer to peer, never stored
                  </span>
                </div>
              </form>
            </section>

            {/* ------------------------------------------------ side panel */}
            <aside className="hidden w-[264px] shrink-0 flex-col gap-3 overflow-y-auto pb-2 lg:flex">
              {chat.videoOn || chat.remoteStream ? (
                <VideoStage
                  localStream={chat.localStream}
                  remoteStream={chat.remoteStream}
                  videoOn={chat.videoOn}
                  onToggle={() => void chat.toggleCamera()}
                />
              ) : (
                <div className="flex flex-col items-center rounded-3xl border border-line bg-paper-2/95 p-6 text-center">
                  <span
                    className="grid size-20 place-items-center rounded-full font-display text-3xl text-ink"
                    style={{ background: colourFor(chat.seed) }}
                  >
                    S
                  </span>
                  <p className="mt-4 font-display text-xl text-ink">Stranger</p>
                  <p className="mt-1 tabular-nums text-[0.78rem] text-ink-mute">Connected for {elapsedLabel}</p>
                  <div className="mt-5 w-full space-y-2 border-t border-line pt-5">
                    <button
                      onClick={() => void chat.toggleCamera()}
                      className="press flex w-full items-center justify-center gap-2 rounded-2xl border border-line px-4 py-3 text-[0.83rem] text-ink-dim transition hover:border-ink/20 hover:text-ink"
                    >
                      <IconVideo size={16} /> Turn on camera
                    </button>
                    <button
                      onClick={() => setConfirmBlock(true)}
                      className="press flex w-full items-center justify-center gap-2 rounded-2xl border border-line px-4 py-3 text-[0.83rem] text-ink-dim transition hover:border-danger/50 hover:text-danger"
                    >
                      <IconFlag size={16} /> Block &amp; next
                    </button>
                  </div>
                </div>
              )}

              <div className="rounded-3xl border border-line bg-paper-2/95 p-5">
                <div className="flex items-center justify-between">
                  <p className="text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-ink-mute">
                    Private room
                  </p>
                  <span title="Only people with the code can join"><IconLock size={13} className="text-ink-mute" /></span>
                </div>
                {chat.roomCode ? (
                  <>
                    <p className="mt-2 font-mono text-lg tracking-[0.2em] tabular-nums text-ink">
                      {chat.roomCode}
                    </p>
                    <button
                      onClick={copyInvite}
                      className="press mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-ink/[0.04] px-3 py-2.5 text-[0.78rem] text-ink-dim transition hover:bg-ink/[0.05]"
                    >
                      <IconCopy size={14} /> Copy invite link
                    </button>
                  </>
                ) : (
                  <>
                    <p className="mt-2 text-pretty text-[0.78rem] leading-relaxed text-ink-mute">
                      Start a room and send the link to someone you want to talk to.
                    </p>
                    <button
                      onClick={() => chat.startRoom()}
                      className="press mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-ink/[0.04] px-3 py-2.5 text-[0.78rem] text-ink-dim transition hover:bg-ink/[0.05]"
                    >
                      <IconUsers size={14} /> Create a room
                    </button>
                  </>
                )}
              </div>

              <div className="rounded-3xl border border-line bg-paper-2/95 p-5">
                <div className="flex items-center justify-between">
                  <p className="text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-ink-mute">
                    House rules
                  </p>
                  <IconShield size={13} className="text-ink-mute" />
                </div>
                <ul className="mt-3 space-y-2 text-[0.78rem] leading-relaxed text-ink-dim">
                  <li className="flex gap-2"><span className="mt-[0.45rem] size-1 shrink-0 rounded-full bg-ember/50" />No personal details, ever.</li>
                  <li className="flex gap-2"><span className="mt-[0.45rem] size-1 shrink-0 rounded-full bg-ember/50" />No harassment, hate or sexual content.</li>
                  <li className="flex gap-2"><span className="mt-[0.45rem] size-1 shrink-0 rounded-full bg-ember/50" />Block anyone, any time.</li>
                </ul>
              </div>
            </aside>
          </div>
        )}

        {/* ------------------------------------------------ error */}
        {view.kind === "error" && (
          <section className="flex flex-1 flex-col items-center justify-center py-16 text-center">
            <span className="grid size-16 place-items-center rounded-2xl border border-danger/30 bg-danger/10 text-danger">
              <IconClose size={26} />
            </span>
            <h2 className="mt-6 font-display text-3xl text-ink">That did not work</h2>
            <p className="mt-2 max-w-md text-[0.92rem] text-ink-mute">{view.detail}</p>
            <div className="mt-7 flex flex-wrap justify-center gap-2">
              <button
                onClick={() => chat.next()}
                className="press rounded-full bg-ember px-6 py-3 text-[0.85rem] font-semibold text-white transition hover:bg-ember-soft"
              >
                Try again
              </button>
              <button
                onClick={() => chat.stop()}
                className="press rounded-full border border-line px-6 py-3 text-[0.85rem] text-ink-dim transition hover:border-ink/20 hover:text-ink"
              >
                Back to start
              </button>
            </div>
          </section>
        )}
      </main>

      {/* ------------------------------------------------ block modal */}
      {confirmBlock && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-[#1c1915]/70 p-4"
          onClick={() => setConfirmBlock(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-sm rounded-3xl border border-line bg-paper-2 p-6 shadow-card"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-2xl text-ink">Block this stranger?</h3>
            <p className="mt-2 text-pretty text-[0.85rem] leading-relaxed text-ink-mute">
              They will be disconnected and you will not be matched with them again on this
              device. Nothing is reported to a server, because nothing is stored.
            </p>
            <div className="mt-5 flex gap-2">
              <button
                onClick={() => {
                  setConfirmBlock(false);
                  chat.block();
                }}
                className="press flex-1 rounded-2xl bg-danger px-4 py-3 text-[0.85rem] font-semibold text-white transition hover:bg-danger/85"
              >
                Block &amp; next
              </button>
              <button
                onClick={() => setConfirmBlock(false)}
                className="press flex-1 rounded-2xl border border-line px-4 py-3 text-[0.85rem] text-ink-dim transition hover:border-ink/20"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ blocks */

function SystemNote({ text }: { text: string }) {
  return (
    <p className="mx-auto mb-5 w-fit max-w-full rounded-full border border-line bg-paper-3/70 px-4 py-1.5 text-center text-[0.72rem] text-ink-mute">
      {text}
    </p>
  );
}

function Bubble({ message, seed }: { message: { id: string; text: string; from: "me" | "them"; at: number }; seed: string }) {
  const mine = message.from === "me";
  return (
    <div className={cn("mb-2.5 flex animate-rise items-end gap-2", mine && "flex-row-reverse")}>
      {!mine && (
        <span
          className="mb-1 grid size-7 shrink-0 place-items-center rounded-full text-[0.7rem] font-semibold text-ink"
          style={{ background: colourFor(seed) }}
        >
          S
        </span>
      )}
      <div className={cn("flex max-w-[78%] flex-col", mine && "items-end")}>
        <p
          className={cn(
            "whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-[0.92rem] leading-relaxed",
            mine
              ? "rounded-br-md bg-ink text-paper"
              : "rounded-bl-md border border-line bg-paper-2 text-ink"
          )}
        >
          {message.text}
        </p>
        <span className="mt-1 px-1 text-[0.65rem] tabular-nums text-ink-mute/90">
          {formatTime(message.at)}
        </span>
      </div>
    </div>
  );
}

function VideoStage({
  localStream,
  remoteStream,
  videoOn,
  onToggle,
  compact = false,
}: {
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  videoOn: boolean;
  onToggle: () => void;
  compact?: boolean;
}) {
  const localRef = useRef<HTMLVideoElement | null>(null);
  const remoteRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (localRef.current && localStream) localRef.current.srcObject = localStream;
  }, [localStream]);

  useEffect(() => {
    if (remoteRef.current && remoteStream) remoteRef.current.srcObject = remoteStream;
  }, [remoteStream]);

  const tile = "relative overflow-hidden rounded-2xl border border-line bg-paper-3";

  return (
    <div className={cn("grid gap-2", compact ? "grid-cols-2" : "grid-cols-1")}>
      <div className={cn(tile, compact ? "aspect-[3/4]" : "aspect-[3/4]")}>
        <video
          ref={localRef}
          autoPlay
          playsInline
          muted
          className="size-full object-cover [transform:scaleX(-1)]"
        />
        <span className="absolute left-2 top-2 rounded-full bg-ink/55 px-2 py-0.5 text-[0.65rem] text-white/90 backdrop-blur">
          You
        </span>
      </div>
      <div className={cn(tile, compact ? "aspect-[3/4]" : "aspect-[3/4]")}>
        {remoteStream ? (
          <video ref={remoteRef} autoPlay playsInline className="size-full object-cover" />
        ) : (
          <div className="grid size-full place-items-center bg-gradient-to-br from-paper-3 to-paper-2">
            <div className="text-center">
              <IconGhost size={28} className="mx-auto text-ink-mute" />
              <p className="mt-2 text-[0.75rem] text-ink-mute">Waiting for their camera…</p>
            </div>
          </div>
        )}
        <span className="absolute left-2 top-2 rounded-full bg-ink/55 px-2 py-0.5 text-[0.65rem] text-white/90 backdrop-blur">
          Stranger
        </span>
      </div>
      <button
        onClick={onToggle}
        className="press col-span-full flex h-11 items-center justify-center gap-2 rounded-2xl border border-line text-[0.8rem] text-ink-dim transition hover:border-ink/20 hover:text-ink"
      >
        {videoOn ? <IconVideoOff size={15} /> : <IconVideo size={15} />}
        {videoOn ? "Turn camera off" : "Turn camera on"}
      </button>
    </div>
  );
}

function StartScreen({
  onText,
  onVideo,
  onStartRoom,
  onJoin,
  joinCode,
  setJoinCode,
}: {
  onText: () => void;
  onVideo: () => void;
  onStartRoom: () => void;
  onJoin: (code: string) => void;
  joinCode: string;
  setJoinCode: (v: string) => void;
}) {
  return (
    <section className="flex flex-1 flex-col items-center justify-center py-14 text-center sm:py-20">
      <div className="animate-rise">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-ember/30 bg-ember/8 px-3 py-1 text-[0.72rem] font-medium text-ember">
          <span className="size-1.5 rounded-full bg-ember" /> no sign-up · no names · no history
        </span>
      </div>

      <h1 className="animate-rise mt-6 max-w-3xl font-display text-[2.6rem] leading-[1.02] text-ink text-balance sm:text-6xl">
        Talk to someone <span className="ember-text italic">new.</span>
      </h1>
      <p className="animate-rise mt-5 max-w-xl text-[0.98rem] leading-relaxed text-ink-mute">
        A stranger is just a friend you have not met yet. Text or video, completely
        anonymous, and gone the moment you leave.
      </p>

      <div className="animate-rise mt-9 flex w-full max-w-md flex-col gap-2.5 [animation-delay:360ms] sm:flex-row">
        <button
          onClick={onText}
          className="press group flex flex-1 items-center justify-center gap-2 rounded-2xl bg-ember px-6 py-4 text-[0.95rem] font-semibold text-white shadow-glow transition hover:bg-ember-soft"
        >
          <IconBolt size={18} />
          Start a text chat
        </button>
        <button
          onClick={onVideo}
          className="press flex flex-1 items-center justify-center gap-2 rounded-2xl border border-line bg-paper-2 px-6 py-4 text-[0.95rem] font-medium text-ink transition hover:border-ink/25 hover:bg-ink/[0.05]"
        >
          <IconVideo size={18} />
          Video chat
        </button>
      </div>

      <div className="animate-rise mt-6 flex w-full max-w-md flex-col gap-3 rounded-3xl border border-line bg-paper-2 p-4 text-left [animation-delay:450ms]">
        <div className="flex items-center gap-2 text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-ink-mute">
          <IconUsers size={13} /> Private room
        </div>
        <p className="text-pretty text-[0.8rem] leading-relaxed text-ink-mute">
          Prefer someone you know? Create a room and send the link.
        </p>
        <div className="flex items-end gap-2">
          <button
            onClick={onStartRoom}
            className="press flex h-11 shrink-0 items-center gap-2 rounded-xl bg-paper-3 px-3.5 text-[0.8rem] text-ink transition hover:bg-ink/[0.05]"
          >
            <IconSpark size={14} /> Create room
          </button>
          <div className="flex flex-1 flex-col gap-1">
            <label
              htmlFor="room-code"
              className="text-[0.68rem] font-medium text-ink-mute"
            >
              Room code
            </label>
            <div className="flex flex-1 items-center gap-1.5">
              <input
                id="room-code"
                name="room-code"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.replace(/[^a-zA-Z0-9]/g, "").slice(0, 12))}
                placeholder="e.g. HX4K2P"
                className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-paper-3/70 px-3 text-[0.8rem] uppercase tracking-widest text-ink outline-none transition placeholder:tracking-normal placeholder:text-ink-mute/85 focus:border-ember/50"
              />
              <button
                onClick={() => joinCode.trim() && onJoin(joinCode.trim())}
                disabled={!joinCode.trim()}
                className="press grid size-11 shrink-0 place-items-center rounded-xl border border-line bg-white text-ink-dim transition hover:border-ember hover:bg-ember hover:text-white disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line disabled:hover:bg-white disabled:hover:text-ink-dim"
                aria-label="Join room"
              >
                <IconArrow size={16} />
              </button>
            </div>
          </div>
        </div>
      </div>

      <p className="mt-5 text-pretty text-[0.72rem] leading-relaxed text-ink-mute">
        18+ only. By starting a chat you confirm you are an adult and you agree to our{" "}
        <a href="/terms" className="underline decoration-ink-mute/50 underline-offset-2 hover:text-ink">
          Terms
        </a>{" "}
        and{" "}
        <a href="/privacy" className="underline decoration-ink-mute/50 underline-offset-2 hover:text-ink">
          Privacy Policy
        </a>
        .
      </p>
    </section>
  );
}

function AgeGate({ onAccept }: { onAccept: () => void }) {
  return (
    <div className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-line bg-paper-2 p-7 text-center shadow-card sm:p-9">
        <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-gradient-to-br from-[#ffb07a] via-ember to-[#d93a17] shadow-glow">
          <IconGhost size={26} className="text-white" />
        </div>
        <h1 className="mt-5 font-display text-3xl text-ink">Before you start</h1>
        <p className="mt-3 text-[0.9rem] leading-relaxed text-ink-mute">
          Strangerly connects you with real people, anonymously. There is no sign-up and
          nothing is stored. Please be kind, and keep yourself safe.
        </p>
        <ul className="mt-5 space-y-2 text-left text-[0.82rem] text-ink-dim">
          <li className="flex gap-2">
            <IconCheck size={15} className="mt-0.5 shrink-0 text-sage" />
            You are 18 or older.
          </li>
          <li className="flex gap-2">
            <IconCheck size={15} className="mt-0.5 shrink-0 text-sage" />
            You will not share personal information.
          </li>
          <li className="flex gap-2">
            <IconCheck size={15} className="mt-0.5 shrink-0 text-sage" />
            No nudity, harassment or illegal content.
          </li>
        </ul>
        <button
          onClick={() => {
            try {
              window.localStorage.setItem(CONSENT_KEY, "yes");
            } catch {
              /* ignore */
            }
            onAccept();
          }}
          className="press mt-7 w-full rounded-2xl bg-ember px-5 py-3.5 text-[0.95rem] font-semibold text-white shadow-glow transition hover:bg-ember-soft"
        >
          I am 18 or older — continue
        </button>
        <p className="mt-4 text-[0.7rem] text-ink-mute/85">
          By continuing you agree to our Terms and Privacy Policy.
        </p>
      </div>
    </div>
  );
}
