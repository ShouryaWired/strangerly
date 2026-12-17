"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useChat, type Chat } from "@/lib/use-chat";
import { ROOM_PATTERN } from "@/lib/engine";
import { Brand } from "../site/brand";
import { HeroChat } from "../site/hero-chat";
import { Footer } from "../site/page-shell";
import { Conversation } from "./conversation";
import {
  IconArrow, IconChat, IconClose, IconCopy, IconGhost, IconLock, IconShield,
  IconSkip, IconUsers, IconVideo,
} from "../icons";

type Panel = "room" | "video" | null;

export default function ChatClient() {
  const chat = useChat();
  const [panel, setPanel] = useState<Panel>(null);
  const [invite, setInvite] = useState("");

  useEffect(() => {
    // A link can prefill a code, but it should never initiate a connection.
    const url = new URL(window.location.href);
    const room = new URLSearchParams(url.hash.slice(1)).get("room") ?? url.searchParams.get("room");
    if (room === null) return;
    const timer = window.setTimeout(() => {
      setInvite(room.toUpperCase());
      setPanel("room");
      window.history.replaceState(window.history.state, "", url.pathname);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  function close() {
    setPanel(null);
    setInvite("");
  }

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [chat.state]);

  if (chat.state === "idle") {
    return (
      <>
        <header className="wrap bar">
          <Brand />
          <nav aria-label="Main">
            <a href="#how" className="wide">How it works</a>
            <Link href="/safety" className="wide">Safety</Link>
            <button className="btn compact" onClick={() => setPanel("room")}>
              <IconLock size={17} /> Private room
            </button>
          </nav>
        </header>
        <main>
          {chat.notice && <p className="toast" role="status">{chat.notice}</p>}
          <section className="wrap hero">
            <div className="intro">
              {chat.counts && <div className="presence">
                {chat.counts.online} {chat.counts.online === 1 ? "tab" : "tabs"} online · {chat.counts.searching} searching
              </div>}
              <h1>Talk to<br/>someone <em>new.<svg viewBox="0 0 160 16" aria-hidden="true">
                <path d="M3 13Q61 -2 157 6Q86 6 43 14L72 7Z" fill="currentColor" />
              </svg></em></h1>
              <p>Start a one-on-one text chat. Your camera and microphone stay off unless you choose video.</p>
              <div className="actions">
                <button className="btn primary" onClick={() => chat.random(false)}>
                  <IconChat size={23}/> Start chatting <IconArrow className="arrow" size={20}/>
                </button>
                <button className="btn" onClick={() => setPanel("video")}>
                  <IconVideo size={22}/> Video chat
                </button>
              </div>
              <p className="fine">By chatting, you agree to our <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.</p>
            </div>
            <HeroChat />
          </section>
          <section className="wrap benefits" aria-label="Chat features">
            <div><IconGhost/><div><h2>No sign-up</h2><p>Leave your name and profile out of it.</p></div></div>
            <div><IconLock/><div><h2>No chat history</h2><p>We don’t save a transcript.</p></div></div>
            <div><IconSkip/><div><h2>Skip anytime</h2><p>Press Esc or tap Skip to move on.</p></div></div>
          </section>
          <section className="wrap faq" id="how">
            <div>
              <h2>How it works</h2>
              <button className="text-button" onClick={() => setPanel("room")}>
                <IconUsers/> Create or join a private room <IconArrow/>
              </button>
            </div>
            <div>
              <details>
                <summary>How do I get matched?</summary>
                <p>Choose text or video. Keep this tab open while another person picks the same mode. On a quiet day, you may need to wait.</p>
              </details>
              <details>
                <summary>Can I invite a friend?</summary>
                <p>Choose Private room, create a room and send the invite to one person. Keep the tab open until they join. Anyone who has the code can try to join first.</p>
              </details>
              <details>
                <summary>What can the other person see?</summary>
                <p>Text chat starts with your camera and microphone off. Both people must opt into video. A direct connection can reveal your IP address, and the other person can record the chat.</p>
              </details>
              <details>
                <summary>How do I end a chat?</summary>
                <p>Leave clears the chat from this screen. Block also rejects the other person’s current session. They can return with a new session. <Link href="/safety">Read the safety tips.</Link></p>
              </details>
            </div>
          </section>
        </main>
        <Footer />
        {panel && (
          <StartDialog panel={panel} invite={invite} close={close} chat={chat}/>
        )}
      </>
    );
  }

  if (chat.state === "searching" || chat.state === "error") {
    return <Waiting key={chat.session + chat.state} chat={chat} editRoom={() => {
      chat.leave();
      setPanel("room");
    }} />;
  }

  return <Conversation key={chat.session} chat={chat}/>;
}

function StartDialog({ panel, invite, close, chat }: {
  panel: Exclude<Panel, null>; invite: string; close: () => void; chat: Chat;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [code, setCode] = useState(ROOM_PATTERN.test(invite) ? invite : "");
  const [invalid, setInvalid] = useState(Boolean(invite && !code));
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog ref={ref} onCancel={close} aria-labelledby="dialog-title"
      onClick={event => { if (event.target === ref.current) close(); }}>
      <div className="panel stack">
        <button className="icon-btn close" onClick={close} aria-label="Close"><IconClose/></button>
        {panel === "room" ? (
          <>
            <IconLock size={30}/>
            <h2 id="dialog-title">{invite ? "Room invitation" : "Private room"}</h2>
            <p>Invite one friend with a link or join with their eight-character code.</p>
            {!invite && (
              <>
                <button className="btn primary" onClick={() => { close(); chat.host(); }}>Create room <IconArrow/></button>
                <div className="or">or</div>
              </>
            )}
            <form className="stack" onSubmit={event => {
              event.preventDefault();
              if (!ROOM_PATTERN.test(code)) { setInvalid(true); return; }
              close();
              chat.join(code);
            }}>
              <label htmlFor="code">Room code</label>
              <input id="code" value={code} autoCapitalize="characters" autoComplete="off" spellCheck={false}
                aria-invalid={invalid} aria-describedby={invalid ? "room-error" : undefined}
                placeholder="ABCD2345" onChange={event => {
                  setCode(event.target.value.toUpperCase().replace(/[\s-]/g, "").slice(0, 12));
                  setInvalid(false);
                }}/>
              {invalid && <p id="room-error" className="error" role="alert">Check the eight characters in the invite. Use letters or digits 2–9.</p>}
              <button type="submit" className={invite ? "btn primary" : "btn"}>Join room <IconArrow/></button>
            </form>
          </>
        ) : (
          <>
            <IconVideo size={32}/>
            <h2 id="dialog-title">Ready for video?</h2>
            <p>When someone matches, your camera and microphone will turn on if you allow access. The other person can record what you share.</p>
            <p>Keep personal details out of view. You can stop video or leave at any time.</p>
            <button className="btn primary" onClick={() => { close(); chat.random(true); }}>Find a video chat <IconArrow/></button>
            <button className="text-button" onClick={close}>Cancel</button>
          </>
        )}
      </div>
    </dialog>
  );
}

function Waiting({ chat, editRoom }: { chat: Chat; editRoom: () => void }) {
  const { search, roomCode, state } = chat;
  const [seconds, setSeconds] = useState(0);
  const [link, setLink] = useState("");
  const random = search.kind === "random";
  const host = search.kind === "host";
  const error = state === "error";

  useEffect(() => {
    if (error || !random) return;
    const start = Date.now();
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [error, random]);

  useEffect(() => {
    const cancel = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.repeat) chat.leave();
    };
    window.addEventListener("keydown", cancel);
    return () => window.removeEventListener("keydown", cancel);
  }, [chat]);

  async function copy() {
    const url = window.location.origin + "/chat/#room=" + roomCode;
    try {
      await navigator.clipboard.writeText(url);
      chat.setNotice("Invite link copied.");
    } catch {
      setLink(url);
    }
  }

  const title = error ? "Connection failed" :
    random && chat.offline ? "You’re offline" :
    random && chat.connecting ? "Match found" :
    random ? (search.video ? "Finding a video chat…" : "Finding someone…") :
    host ? (roomCode ? "Waiting for your guest" : "Creating your room…") : "Joining your room…";

  return (
    <main className="waiting">
      <Brand onHome={chat.leave}/>
      <section className="stack">
        <span className={error ? "status-icon" : "status-icon pulse"}>
          {error ? <IconClose size={34}/> : random ? <IconChat size={34}/> : <IconLock size={34}/>}
        </span>
        <h1 role="status">{title}</h1>
        {random && !error && <div className="queue-time" role="timer">
          {search.video ? "Video" : "Text"} chat · {String(Math.floor(seconds / 60)).padStart(2, "0")}:{String(seconds % 60).padStart(2, "0")}
        </div>}
        {error ? (
          <>
            <p role="alert">{chat.detail}</p>
            <button className="btn primary" onClick={chat.retry}>{host ? "Create new room" : "Try again"}</button>
            {search.kind === "join" && <button className="text-button" onClick={editRoom}>Enter another code</button>}
            {random && search.video && <button className="text-button" onClick={() => chat.random(false)}>Try text chat</button>}
          </>
        ) : random ? (
          <>
            <p>{chat.offline ? "Search paused. We’ll resume when you’re back online." :
              chat.connecting ? "Confirming your match…" :
              seconds >= 20 ? "Still looking. Stay here to keep searching, or invite someone to a private room." :
              "Keep this tab open. Someone else needs to choose the same chat mode on this site."}</p>
            {!chat.offline && !chat.connecting && seconds >= 20 && <button className="btn compact" onClick={chat.host}><IconUsers/> Create private room</button>}
          </>
        ) : roomCode ? (
          <>
            <p>Share this code or link with one person. Keep this tab open while they join.</p>
            <strong className="room-code">{roomCode}</strong>
            <button className="btn primary" onClick={copy}><IconCopy/> Copy invite link</button>
            {link && <input aria-label="Invite link" readOnly value={link} onFocus={e => e.target.select()}/>}
          </>
        ) : <p>Connecting to the matching service…</p>}
        {chat.notice && <p role="status">{chat.notice}</p>}
        <button className={error ? "text-button" : "btn compact"} onClick={chat.leave}>{error ? "Back to start" : "Cancel"}{!error && <kbd className="wide">Esc</kbd>}</button>
      </section>
      <span className="fine"><IconShield size={16}/> Keep your personal details private.</span>
    </main>
  );
}
