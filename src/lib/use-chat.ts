"use client";

import { useEffect, useRef, useState } from "react";
import { ChatEngine, createRoomCode } from "./engine";
import type { ChatMessage, ChatState, Search } from "./engine";
import { usePresence } from "./use-presence";
import { play } from "./sound";

export function useChat() {
  const [engine] = useState(() => new ChatEngine());
  const [session, setSession] = useState(0);
  const [state, setState] = useState<ChatState>("idle");
  const [search, setSearch] = useState<Search>({ kind: "random", video: false });
  const [detail, setDetail] = useState("");
  const [offline, setOffline] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [localChat, setLocalChat] = useState(false);
  const [roomCode, setRoomCode] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [typing, setTyping] = useState(false);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [videoRequest, setVideoRequest] = useState(false);
  const [notice, setNotice] = useState("");
  const lastTyping = useRef(0);
  const typingTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    let incomingTimer: number | undefined;
    const unsubscribe = engine.on(event => {
      switch (event.type) {
        case "state":
          window.clearTimeout(typingTimer.current);
          window.clearTimeout(incomingTimer);
          setTyping(false);
          lastTyping.current = 0;
          setState(event.state);
          setConnecting(false);
          if (event.state !== "partner-left") setLocalChat(Boolean(event.local));
          setDetail(event.detail ?? "");
          setRoomCode("");
          setNotice("");
          if (event.state !== "partner-left") setMessages([]);
          if (event.state === "connected") play("connected");
          break;
        case "match":
          setConnecting(event.pending);
          if (event.pending) setNotice("");
          break;
        case "message":
          if (event.message.from === "them") {
            setTyping(false);
            play("message");
          }
          setMessages(previous => [...previous.slice(-499), event.message]);
          break;
        case "typing":
          window.clearTimeout(incomingTimer);
          setTyping(event.typing);
          if (event.typing) incomingTimer = window.setTimeout(() => setTyping(false), 3000);
          break;
        case "room": setRoomCode(event.code); break;
        case "local-stream": setLocalStream(event.stream); break;
        case "remote-stream": setRemoteStream(event.stream); break;
        case "media-permission": setRequesting(event.pending); break;
        case "video-request": setVideoRequest(event.pending); break;
        case "notice": setNotice(event.text); break;
      }
    });
    const leave = () => engine.hangUp();
    const network = () => {
      setOffline(!navigator.onLine);
      engine.networkChanged(navigator.onLine);
    };
    window.addEventListener("online", network);
    window.addEventListener("offline", network);
    const back = () => {
      if (engine.state !== "idle") leave();
    };
    window.addEventListener("popstate", back);
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("online", network);
      window.removeEventListener("offline", network);
      window.removeEventListener("popstate", back);
      window.removeEventListener("pagehide", leave);
      unsubscribe();
      window.clearTimeout(typingTimer.current);
      window.clearTimeout(incomingTimer);
      leave();
    };
  }, [engine]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  function start(target: Search) {
    // One history entry per visit, even across retries and skips.
    if (engine.state === "idle" && !window.history.state?.strangerlyChat) {
      window.history.pushState({ strangerlyChat: true }, "", "#chat");
    }
    setOffline(!navigator.onLine);
    setSession(n => n + 1);
    setSearch(target);
    void engine.start(target);
  }

  const mode = remoteStream ? "video" : search.kind === "random" ? "text" : "private";
  const activity = state === "connected" ? mode + (engine.isHost ? "-host" : "")
    : state === "searching" && search.kind !== "random" ? "room" : state;
  const { counts, recordBlock } = usePresence(activity);

  function exit(block = false) {
    if (block) {
      engine.blockPartner();
      recordBlock();
      setNotice("Blocked this session and left the chat.");
    } else engine.hangUp();
    if (window.history.state?.strangerlyChat) window.history.back();
  }

  function notifyTyping(on: boolean) {
    window.clearTimeout(typingTimer.current);
    // Repeated keystrokes only need to refresh the remote three-second indicator.
    const now = Date.now();
    if (!on || now - lastTyping.current > 1000) {
      engine.setTyping(on);
      lastTyping.current = on ? now : 0;
    }
    if (on) typingTimer.current = window.setTimeout(() => engine.setTyping(false), 1500);
  }

  return {
    counts, session, state, search, detail, offline, connecting, localChat, roomCode, messages, typing, localStream, remoteStream,
    requesting, videoRequest, notice, setNotice,
    random: (video: boolean) => start({ kind: "random", video }),
    host: () => start({ kind: "host", code: createRoomCode() }),
    join: (code: string) => start({ kind: "join", code }),
    retry: () => start(search.kind === "host" ? { kind: "host", code: createRoomCode() } : search),
    leave: () => exit(),
    block: () => exit(true),
    startVideo: () => void engine.startVideo(),
    stopVideo: () => engine.stopVideo(),
    notifyTyping,
    send(text: string) {
      if (!engine.send(text)) {
        setNotice("Message couldn’t be sent. Check your connection and try again.");
        return false;
      }
      notifyTyping(false);
      return true;
    },
  };
}

export type Chat = ReturnType<typeof useChat>;
