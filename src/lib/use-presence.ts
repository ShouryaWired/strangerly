"use client";

import { useEffect, useRef, useState } from "react";

type Counts = { online: number; searching: number };

function source() {
  if (!document.referrer) return "direct";
  const host = new URL(document.referrer).hostname;
  if (host === location.hostname) return "internal";
  return ["reddit", "instagram", "youtube", "google", "twitter", "x", "facebook", "discord"]
    .find(name => host === name + ".com" || host.endsWith("." + name + ".com")) ?? "other";
}

export function usePresence(status: string) {
  const [counts, setCounts] = useState<Counts | null>(null);
  const socket = useRef<WebSocket | null>(null);
  const current = useRef(status);

  useEffect(() => {
    current.current = status;
    if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(status);
  }, [status]);

  useEffect(() => {
    if (process.env.NEXT_PUBLIC_MATCH_URL !== "/match") return;
    let retry = 0, pulse = 0, attempts = 0;
    let resumed = false;
    function connect() {
      if (socket.current) return;
      const url = new URL("/presence", location.origin);
      url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
      url.searchParams.set("source", source());
      let visit = resumed ? "resume" : "unknown";
      const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
      try {
        const last = localStorage.getItem("strangerly.visit");
        if (!resumed) visit = last === today ? "repeat" : last ? "return" : "new";
      } catch { /* Storage disabled. */ }
      url.searchParams.set("visit", visit);
      const ws = socket.current = new WebSocket(url);
      let lastReply = Date.now();
      ws.onopen = () => {
        if (socket.current !== ws) return;
        resumed = true;
        try { localStorage.setItem("strangerly.visit", today); } catch { /* Optional */ }
        ws.send(current.current);
        pulse = window.setInterval(() => {
          if (Date.now() - lastReply > 45000) ws.close();
          else if (ws.readyState === WebSocket.OPEN) ws.send(current.current);
        }, 15000);
      };
      ws.onmessage = event => {
        if (socket.current !== ws) return;
        lastReply = Date.now();
        attempts = 0;
        setCounts(JSON.parse(event.data));
      };
      ws.onclose = () => {
        if (socket.current !== ws) return;
        stop();
        retry = window.setTimeout(connect, Math.min(60000, 1000 * 2 ** attempts++) + Math.random()*500);
      };
    }
    function stop() {
      window.clearTimeout(retry);
      window.clearInterval(pulse);
      socket.current?.close();
      socket.current = null;
      setCounts(null);
    }
    retry = window.setTimeout(connect, 0);
    window.addEventListener("pagehide", stop);
    window.addEventListener("pageshow", connect);
    return () => {
      stop();
      window.removeEventListener("pagehide", stop);
      window.removeEventListener("pageshow", connect);
    };
  }, []);

  return { counts, recordBlock() {
    if (socket.current?.readyState === WebSocket.OPEN) socket.current.send("block");
  }};
}
