"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Chat } from "@/lib/use-chat";
import { MESSAGE_LIMIT } from "@/lib/engine";
import { play, setSoundEnabled, soundEnabled } from "@/lib/sound";
import { formatTime } from "@/lib/utils";
import { Brand } from "../site/brand";
import { IconChat, IconFlag, IconMute, IconSend, IconSkip, IconSound, IconVideo, IconVideoOff } from "../icons";

const EMOJIS = ["👋", "😊", "😂", "🤔", "🔥", "🙌", "❤️", "😮", "🎉", "👀"];
const subscribe = (notify: () => void) => {
  window.addEventListener("storage", notify);
  window.addEventListener("sounds", notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener("sounds", notify);
  };
};

function Sounds() {
  const enabled = useSyncExternalStore(subscribe, soundEnabled, () => true);
  return (
    <button className="icon-btn" aria-label={enabled ? "Mute notifications" : "Enable notifications"}
      title={enabled ? "Mute notifications" : "Enable notifications"} onClick={() => {
        setSoundEnabled(!enabled);
        window.dispatchEvent(new Event("sounds"));
        if (!enabled) play("message");
      }}>
      {enabled ? <IconSound size={21}/> : <IconMute size={21}/>}
    </button>
  );
}

function Clock() {
  const [time, setTime] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const timer = setInterval(() => setTime(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => clearInterval(timer);
  }, []);
  return <span className="clock">{String(Math.floor(time / 60)).padStart(2, "0")}:{String(time % 60).padStart(2, "0")}</span>;
}

function Stream({ stream, local = false }: { stream: MediaStream; local?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    const video = ref.current!;
    video.srcObject = stream;
    void video.play().catch(() => { if (video.srcObject === stream) setBlocked(true); });
    return () => { video.srcObject = null; };
  }, [stream]);

  return (
    <div className={local ? "tile local" : "tile"}>
      <video ref={ref} playsInline autoPlay muted={local} onPlaying={() => setBlocked(false)}
        aria-label={local ? "Your preview" : "Partner video"}/>
      {blocked && <button className="btn compact" onClick={() => void ref.current?.play().catch(() => setBlocked(true))}>Play video</button>}
    </div>
  );
}

export function Conversation({ chat }: { chat: Chat }) {
  const [draft, setDraft] = useState("");
  const [emoji, setEmoji] = useState(false);
  const [askVideo, setAskVideo] = useState(false);
  const thread = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const atBottom = useRef(true);
  const [showLatest, setShowLatest] = useState(false);
  const active = chat.state === "connected";
  const random = chat.search.kind === "random";
  const partner = chat.localChat ? "Other tab" : random ? "Stranger" : "Room partner";
  const video = Boolean(chat.localStream || chat.requesting);
  const invite = chat.videoRequest && !video;

  useEffect(() => {
    const element = thread.current!;
    if (atBottom.current) {
      element.scrollTop = element.scrollHeight;
    }
  }, [chat.messages, chat.typing, active, video]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.repeat || e.isComposing) return;
      if (emoji && active) setEmoji(false);
      else if (askVideo) setAskVideo(false);
      else if (invite) chat.stopVideo();
      else if (random) chat.retry();
      else chat.leave();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [chat, emoji, askVideo, invite, random, active]);

  useEffect(() => {
    if (window.matchMedia("(pointer: fine)").matches) input.current?.focus();
  }, []);

  function send() {
    if (!draft.trim() || !chat.send(draft)) return;
    atBottom.current = true;
    setDraft("");
    setEmoji(false);
    input.current?.focus();
  }

  return (
    <main className="conversation">
      <header className="wrap bar">
        <Brand onHome={chat.leave}/>
        <nav aria-label="Conversation">
          <Sounds/>
          <button className="btn compact" onClick={chat.leave}>Leave</button>
        </nav>
      </header>

      <section className="chat-window">
        <header className="chat-header">
          <div className="who">
            <strong>{partner}</strong>
            <span className={active ? "status online" : "status"} role="status">{active ? "Connected" : "Disconnected"} {active && <Clock/>}</span>
          </div>
          {active && (
            <>
              <button className="text-button" aria-label={video ? "Stop video and microphone" : "Start video and microphone"}
                onClick={() => {
                  if (video) chat.stopVideo();
                  else setAskVideo(!askVideo);
                }}>
                {video ? <IconVideoOff/> : <IconVideo/>}{video ? "Stop video" : "Video"}
              </button>
              <button className="text-button error" onClick={chat.block} title="Block this session and leave">
                <IconFlag size={17}/> Block
              </button>
            </>
          )}
        </header>

        {active && (askVideo || invite) && !video && (
          <div className="banner" role="status">
            <span>{invite ? "Video invitation. " : ""}Share your camera and microphone? The other person could record you.</span>
            <button className="btn compact primary" onClick={() => { setAskVideo(false); chat.startVideo(); }}>
              {invite ? "Accept" : "Invite"}
            </button>
            <button className="text-button" onClick={() => { setAskVideo(false); if (invite) chat.stopVideo(); }}>Decline</button>
          </div>
        )}
        {chat.notice && <p className="banner" role="status">{chat.notice}</p>}

        <div className={video ? "chat-body has-video" : "chat-body"}>
          {video && (
            <div className="stage">
              {chat.remoteStream ? <Stream stream={chat.remoteStream}/> :
                <span>{chat.requesting ? "Waiting for permission…" : chat.videoRequest ? "Connecting video…" : "Waiting for a reply…"}</span>}
              {chat.localStream && <Stream stream={chat.localStream} local/>}
            </div>
          )}
          <div className="messages">
            <div className="thread" ref={thread} onScroll={e => {
              const list = e.currentTarget;
              atBottom.current = list.scrollHeight - list.scrollTop - list.clientHeight < 48;
              setShowLatest(!atBottom.current);
            }} role="log" aria-label="Messages" aria-live="polite">
              <p className="fine centered">Keep personal details private. You can leave at any time.</p>
              {!chat.messages.length && active && (
                <div className="hello">
                  <IconChat size={34}/>
                  <h2>Say hello</h2>
                  <p>Try an opener or write your own.</p>
                  <button className="btn compact" onClick={() => {
                    setDraft("What song have you had on repeat lately?");
                    input.current?.focus();
                  }}>What song have you had on repeat lately?</button>
                </div>
              )}
              {chat.messages.map(message => (
                <div key={message.id} className={"message " + message.from}>
                  <p dir="auto">{message.text}</p>
                  <small>{message.from === "me" ? "You" : partner} · {formatTime(message.at)}</small>
                </div>
              ))}
              {chat.typing && active && <p className="fine">{partner} is typing…</p>}
            </div>

            {showLatest && <button className="latest" onClick={() => {
              const list = thread.current!;
              list.scrollTop = list.scrollHeight;
            }}>Latest messages ↓</button>}
            {active ? (
              <form className="composer" onSubmit={e => { e.preventDefault(); send(); }}>
                {random && <button type="button" className="btn compact skip" onClick={chat.retry} title="Skip to the next match (Esc)">
                  <IconSkip size={16}/> Skip <kbd className="wide">Esc</kbd>
                </button>}
                {emoji && <div className="emoji">
                  {EMOJIS.map(value => (
                    <button key={value} className="icon-btn" type="button" onClick={() => {
                      if (draft.length + value.length <= MESSAGE_LIMIT) {
                        setDraft(draft + value);
                        chat.notifyTyping(true);
                      }
                      input.current?.focus();
                    }}>{value}</button>
                  ))}
                </div>}
                <button type="button" className="icon-btn smile" aria-label="Emoji" aria-expanded={emoji} onClick={() => setEmoji(!emoji)}>☺</button>
                <textarea ref={input} rows={1} maxLength={MESSAGE_LIMIT} aria-label="Message" placeholder="Say something…"
                  value={draft} onChange={e => {
                    setDraft(e.target.value);
                    chat.notifyTyping(Boolean(e.target.value.trim()));
                  }} onKeyDown={e => {
                    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      send();
                    }
                  }}/>
                <button className="icon-btn primary" type="submit" aria-label="Send message" disabled={!draft.trim()}><IconSend size={24}/></button>
              </form>
            ) : (
              <div className="banner">
                <span>{partner} left the chat.</span>
                {random && <button className="btn compact primary" onClick={chat.retry}><IconSkip size={16}/> Next chat</button>}
                <button className="btn compact" onClick={chat.leave}>Back to start</button>
              </div>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
