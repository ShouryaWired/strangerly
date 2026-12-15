"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChatEngine, createRoomCode } from "@/lib/engine";
import type { ChatMessage } from "@/lib/engine";

export type ChatView =
  | { kind: "start" }
  | { kind: "searching" }
  | { kind: "chat" }
  | { kind: "partner-left" }
  | { kind: "error"; detail: string };

export function useChat() {
  const engine = useMemo(() => new ChatEngine(), []);
  const [view, setView] = useState<ChatView>({ kind: "start" });
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [typing, setTyping] = useState(false);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [videoOn, setVideoOn] = useState(false);
  const [roomCode, setRoomCode] = useState("");
  const [seed, setSeed] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [notice, setNotice] = useState("");

  const typingTimer = useRef<number | null>(null);
  const startedAt = useRef<number>(0);

  useEffect(() => {
    return engine.on((event) => {
      if (event.type === "state") {
        if (event.state === "searching") {
          setMessages([]);
          setTyping(false);
          setView({ kind: "searching" });
          setSeed(Math.random().toString(36).slice(2, 8));
          setVideoOn(engine.videoWanted);
        } else if (event.state === "connected") {
          setView({ kind: "chat" });
          startedAt.current = Date.now();
          setElapsed(0);
          setVideoOn(engine.videoWanted);
          setLocalStream(engine.getLocalStream());
        } else if (event.state === "partner-left") {
          setView({ kind: "partner-left" });
        } else if (event.state === "error") {
          setView({ kind: "error", detail: event.detail ?? "Something went wrong." });
        } else if (event.state === "idle") {
          setLocalStream(null);
        }
      } else if (event.type === "message") {
        setMessages((prev) => [...prev, event.message]);
      } else if (event.type === "typing") {
        setTyping(event.typing);
      } else if (event.type === "remote-stream") {
        setRemoteStream(event.stream);
      } else if (event.type === "room") {
        setRoomCode(event.code);
      } else if (event.type === "notice") {
        setNotice(event.text);
        window.setTimeout(() => setNotice(""), 5000);
      }
    });
  }, [engine]);

  useEffect(() => {
    if (view.kind !== "chat") return;
    const id = window.setInterval(() => setElapsed(Math.floor((Date.now() - startedAt.current) / 1000)), 1000);
    return () => window.clearInterval(id);
  }, [view.kind]);

  useEffect(() => {
    return () => {
      remoteStream?.getTracks().forEach((t) => t.stop());
    };
  }, [remoteStream]);

  const startText = useCallback(() => {
    void engine.startRandom(false);
  }, [engine]);

  const startVideo = useCallback(async () => {
    try {
      await engine.startRandom(true);
    } catch {
      setView({ kind: "error", detail: "Camera or microphone was blocked. Allow access and try again." });
    }
  }, [engine]);

  const startRoom = useCallback(
    (code?: string) => {
      const next = (code ?? createRoomCode()).toUpperCase();
      setRoomCode(next);
      void engine.startRoom(next, videoOn);
    },
    [engine, videoOn]
  );

  const joinRoom = useCallback(
    (code: string) => {
      void engine.joinRoom(code, videoOn);
    },
    [engine, videoOn]
  );

  const next = useCallback(() => {
    void engine.next();
  }, [engine]);

  const stop = useCallback(() => {
    engine.hangUp();
    setMessages([]);
    setView({ kind: "start" });
    setRoomCode("");
    setLocalStream(null);
  }, [engine]);

  const send = useCallback(
    (text: string) => {
      if (engine.send(text)) {
        engine.setTyping(false);
        if (typingTimer.current) window.clearTimeout(typingTimer.current);
      }
    },
    [engine]
  );

  const notifyTyping = useCallback(() => {
    engine.setTyping(true);
    if (typingTimer.current) window.clearTimeout(typingTimer.current);
    typingTimer.current = window.setTimeout(() => engine.setTyping(false), 1600);
  }, [engine]);

  const toggleCamera = useCallback(async () => {
    if (videoOn) {
      await engine.stopVideo();
      setVideoOn(false);
      setLocalStream(null);
    } else {
      try {
        await engine.startVideo();
        setVideoOn(true);
        setLocalStream(engine.getLocalStream());
      } catch {
        setView({ kind: "error", detail: "Camera or microphone was blocked. Allow access and try again." });
      }
    }
  }, [engine, videoOn]);

  const block = useCallback(() => {
    engine.blockPartner();
  }, [engine]);

  useEffect(() => {
    return () => engine.dispose();
  }, [engine]);

  return {
    engine,
    view,
    messages,
    typing,
    remoteStream,
    localStream,
    videoOn,
    roomCode,
    seed,
    elapsed,
    notice,
    setNotice,
    startText,
    startVideo,
    startRoom,
    joinRoom,
    next,
    stop,
    send,
    notifyTyping,
    toggleCamera,
    block,
  };
}
