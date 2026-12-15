"use client";

/**
 * Strangerly connection engine.
 *
 * There is no chat server. Two browsers find each other through PeerJS's free
 * public signalling broker and then talk directly, peer to peer. Nothing is
 * stored anywhere — when the tab closes, the conversation is gone.
 *
 * Random matching works on a "time window + slot" scheme: everyone who presses
 * "start" inside the same 20 second window lands in the same lobby and probes
 * the other slots until someone answers. Private rooms use a fixed peer id so a
 * link can be shared.
 */

import Peer from "peerjs";
import type { DataConnection, MediaConnection } from "peerjs";

export type ChatState =
  | "idle"
  | "searching"
  | "connected"
  | "partner-left"
  | "error";

export type ChatMessage = {
  id: string;
  text: string;
  from: "me" | "them";
  at: number;
};

export type EngineEvent =
  | { type: "state"; state: ChatState; detail?: string }
  | { type: "message"; message: ChatMessage }
  | { type: "typing"; typing: boolean }
  | { type: "remote-stream"; stream: MediaStream | null }
  | { type: "room"; code: string }
  | { type: "notice"; text: string };

type Listener = (event: EngineEvent) => void;

const WINDOW_MS = 20_000;
const SLOTS = 6;
const PREFIX = "strangerly-v1";
const BLOCK_KEY = "strangerly.blocked";
const PROBE_TIMEOUT = 1_600;

const ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:global.stun.twilio.com:3478" },
  { urls: "stun:stun.cloudflare.com:3478" },
];

function uid(): string {
  return Math.random().toString(36).slice(2, 10);
}

function shuffle<T>(input: T[]): T[] {
  const arr = input.slice();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function readBlocks(): string[] {
  try {
    const raw = window.localStorage.getItem(BLOCK_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export class ChatEngine {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private call: MediaConnection | null = null;
  private localStream: MediaStream | null = null;
  private remoteStream: MediaStream | null = null;

  private listeners = new Set<Listener>();
  private session = 0;
  videoWanted = false;
  private roomCode = "";

  state: ChatState = "idle";
  partnerId = "";

  getLocalStream(): MediaStream | null {
    return this.localStream;
  }

  on(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(event: EngineEvent) {
    this.listeners.forEach((l) => l(event));
  }

  private setState(state: ChatState, detail?: string) {
    this.state = state;
    this.emit({ type: "state", state, detail });
  }

  // ---------------------------------------------------------------- public API

  async startRandom(video: boolean) {
    this.videoWanted = video;
    this.roomCode = "";
    this.beginSession();
    this.setState("searching");

    try {
      if (video) await this.ensureLocalStream(true);
    } catch {
      // No camera or microphone? Fall back to text instead of dead-ending.
      this.videoWanted = false;
      this.emit({
        type: "notice",
        text: "Camera or microphone unavailable — continuing with text chat.",
      });
    }

    this.joinRandomLobby(this.session).catch((err) => {
      console.error("[strangerly] random match failed", err);
      if (this.state === "searching") this.setState("error", this.describe(err));
    });
  }

  async startRoom(code: string, video: boolean) {
    this.videoWanted = video;
    this.roomCode = code.toUpperCase();
    this.beginSession();
    this.setState("searching");

    try {
      if (video) await this.ensureLocalStream(true);
    } catch {
      this.videoWanted = false;
      this.emit({
        type: "notice",
        text: "Camera or microphone unavailable — continuing with text chat.",
      });
    }

    try {
      const peer = await this.openPeer(`${PREFIX}-room-${this.roomCode}`);
      peer.on("connection", (conn) => this.adopt(conn));
      this.emit({ type: "room", code: this.roomCode });
    } catch (err) {
      console.error("[strangerly] room failed", err);
      this.setState("error", this.describe(err));
    }
  }

  async joinRoom(code: string, video: boolean) {
    this.videoWanted = video;
    this.roomCode = code.toUpperCase();
    this.beginSession();
    this.setState("searching");

    try {
      if (video) await this.ensureLocalStream(true);
    } catch {
      this.videoWanted = false;
      this.emit({
        type: "notice",
        text: "Camera or microphone unavailable — continuing with text chat.",
      });
    }

    try {
      const peer = await this.openPeer(`${PREFIX}-join-${uid()}`);
      peer.on("connection", (conn) => this.adopt(conn));
      const conn = peer.connect(`${PREFIX}-room-${this.roomCode}`, {
        reliable: true,
        serialization: "json",
      });
      const ok = await this.waitForOpen(conn, 6000);
      if (!ok) {
        this.setState("error", "Nobody is in that room yet.");
        return;
      }
      this.adopt(conn);
    } catch (err) {
      console.error("[strangerly] join failed", err);
      this.setState("error", this.describe(err));
    }
  }

  send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || !this.conn || !this.conn.open) return false;
    this.conn.send({ type: "msg", text: trimmed, id: uid() });
    this.emit({
      type: "message",
      message: { id: uid(), text: trimmed, from: "me", at: Date.now() },
    });
    return true;
  }

  setTyping(typing: boolean) {
    if (this.conn?.open) this.conn.send({ type: "typing", on: typing });
  }

  async startVideo() {
    await this.ensureLocalStream(true);
    const stream = this.localStream;
    if (!stream || !this.partnerId) return;
    if (this.call) return;
    const call = this.peer!.call(this.partnerId, stream);
    this.bindCall(call);
  }

  async stopVideo() {
    this.call?.close();
    this.call = null;
    this.emit({ type: "remote-stream", stream: null });
    this.stopLocalStream();
    if (this.conn?.open) this.conn.send({ type: "video-off" });
  }

  stopLocalStream() {
    this.localStream?.getTracks().forEach((t) => t.stop());
    this.localStream = null;
  }

  blockPartner() {
    if (this.partnerId) {
      const blocks = new Set(readBlocks());
      blocks.add(this.partnerId);
      try {
        window.localStorage.setItem(BLOCK_KEY, JSON.stringify([...blocks]));
      } catch {
        /* private mode */
      }
    }
    this.next();
  }

  next() {
    const wasVideo = this.videoWanted;
    this.hangUp();
    void this.startRandom(wasVideo);
  }

  hangUp() {
    try {
      if (this.conn?.open) this.conn.send({ type: "bye" });
    } catch {
      /* ignore */
    }
    this.session += 1;
    this.call?.close();
    this.call = null;
    this.conn?.close();
    this.conn = null;
    this.peer?.destroy();
    this.peer = null;
    this.remoteStream?.getTracks().forEach((t) => t.stop());
    this.remoteStream = null;
    this.emit({ type: "remote-stream", stream: null });
    this.stopLocalStream();
    this.partnerId = "";
    this.setState("idle");
  }

  // ------------------------------------------------------------- lobby logic

  private beginSession() {
    this.session += 1;
    this.call?.close();
    this.call = null;
    this.conn?.close();
    this.conn = null;
    this.peer?.destroy();
    this.peer = null;
    this.remoteStream?.getTracks().forEach((t) => t.stop());
    this.remoteStream = null;
    this.emit({ type: "remote-stream", stream: null });
    this.stopLocalStream();
    this.partnerId = "";
  }

  private async joinRandomLobby(session: number) {
    const blocks = new Set(readBlocks());

    for (let attempt = 0; attempt < 40; attempt += 1) {
      if (session !== this.session) return;

      const windowId = Math.floor(Date.now() / WINDOW_MS);

      // Claim a slot. If it is taken, try another one straight away.
      let peer: Peer | null = null;
      let slot = 0;
      for (let tries = 0; tries < SLOTS * 2 && !peer; tries += 1) {
        slot = Math.floor(Math.random() * SLOTS);
        try {
          peer = await this.openPeer(`${PREFIX}-r-${windowId}-${slot}`);
        } catch {
          peer = null;
        }
      }
      if (!peer) {
        await this.sleep(1200);
        continue;
      }
      if (session !== this.session) {
        peer.destroy();
        return;
      }
      this.peer = peer;
      peer.on("connection", (conn) => this.adopt(conn));

      const others = shuffle(
        Array.from({ length: SLOTS }, (_, i) => i).filter((i) => i > slot)
      );

      // Probe the higher slots in parallel and keep cycling for the rest of the
      // window, so two people who arrive at different moments still meet. Only
      // the lower slot reaches out, which keeps exactly one connection per pair.
      while (session === this.session && Math.floor(Date.now() / WINDOW_MS) === windowId) {
        if (this.conn?.open) return;

        const conns: DataConnection[] = [];
        for (const other of others) {
          const target = `${PREFIX}-r-${windowId}-${other}`;
          if (blocks.has(target)) continue;
          try {
            conns.push(peer.connect(target, { reliable: true, serialization: "json" }));
          } catch {
            /* ignore */
          }
        }

        const winner = await this.firstOpen(conns, PROBE_TIMEOUT);
        if (session !== this.session) return;
        if (this.conn?.open) return;

        if (winner) {
          conns.forEach((c) => {
            if (c !== winner) {
              try {
                c.close();
              } catch {
                /* ignore */
              }
            }
          });
          this.adopt(winner);
          return;
        }

        conns.forEach((c) => {
          try {
            c.close();
          } catch {
            /* ignore */
          }
        });
        await this.sleep(600);
      }

      peer.destroy();
      if (session !== this.session) return;
      this.peer = null;
      await this.sleep(250);
    }

    if (session === this.session && this.state === "searching") {
      this.setState("error", "Nobody is online right now. Try again in a moment.");
    }
  }

  /** Resolves with the first connection that opens, or null after the timeout. */
  private firstOpen(conns: DataConnection[], timeoutMs: number): Promise<DataConnection | null> {
    return new Promise((resolve) => {
      if (!conns.length) {
        window.setTimeout(() => resolve(null), timeoutMs);
        return;
      }
      let done = false;
      const finish = (winner: DataConnection | null) => {
        if (done) return;
        done = true;
        window.clearTimeout(timer);
        resolve(winner);
      };
      conns.forEach((c) => {
        c.on("open", () => finish(c));
        c.on("error", () => {
          /* a missing peer is normal while probing */
        });
      });
      const timer = window.setTimeout(() => finish(null), timeoutMs);
    });
  }

  private adopt(conn: DataConnection) {
    if (!conn || this.conn?.open) {
      try {
        conn?.close();
      } catch {
        /* ignore */
      }
      return;
    }

    const blocks = new Set(readBlocks());
    if (blocks.has(conn.peer)) {
      try {
        conn.close();
      } catch {
        /* ignore */
      }
      return;
    }

    this.conn = conn;
    this.partnerId = conn.peer;

    conn.on("data", (data) => this.onData(data));
    conn.on("close", () => this.onPartnerGone());
    conn.on("error", () => this.onPartnerGone());

    const activate = () => {
      if (this.state === "connected") return;
      this.sendHello();
      this.setState("connected");
      if (this.videoWanted) void this.startVideo();
    };

    conn.on("open", activate);
    if (conn.open) activate();
  }

  private sendHello() {
    try {
      this.conn?.send({ type: "hello", video: this.videoWanted });
    } catch {
      /* ignore */
    }
  }

  private onData(raw: unknown) {
    let data: Record<string, unknown> | null = null;
    if (typeof raw === "string") {
      try {
        data = JSON.parse(raw) as Record<string, unknown>;
      } catch {
        data = null;
      }
    } else if (raw && typeof raw === "object") {
      data = raw as Record<string, unknown>;
    }
    if (!data) return;

    const type = data.type;

    if (type === "msg" && typeof data.text === "string") {
      this.emit({
        type: "message",
        message: {
          id: String(data.id ?? uid()),
          text: data.text.slice(0, 4000),
          from: "them",
          at: Date.now(),
        },
      });
    } else if (type === "typing") {
      this.emit({ type: "typing", typing: Boolean(data.on) });
    } else if (type === "bye") {
      this.onPartnerGone();
    } else if (type === "video-off") {
      this.emit({ type: "remote-stream", stream: null });
    } else if (type === "hello") {
      const wantsVideo = Boolean(data.video);
      if (wantsVideo && this.videoWanted && !this.call && this.localStream && this.partnerId) {
        const call = this.peer!.call(this.partnerId, this.localStream);
        this.bindCall(call);
      }
    }
  }

  private onPartnerGone() {
    if (this.state !== "connected") return;
    this.conn = null;
    this.call?.close();
    this.call = null;
    this.remoteStream?.getTracks().forEach((t) => t.stop());
    this.remoteStream = null;
    this.emit({ type: "remote-stream", stream: null });
    this.emit({ type: "typing", typing: false });
    this.setState("partner-left");
  }

  // ---------------------------------------------------------------- peer setup

  private openPeer(id?: string): Promise<Peer> {
    return new Promise((resolve, reject) => {
      const options = { debug: 1, config: { iceServers: ICE_SERVERS } };
      const peer = id ? new Peer(id, options) : new Peer(options);

      const cleanup = () => {
        peer.off("open", onOpen);
        peer.off("error", onError);
      };

      const onOpen = () => {
        cleanup();
        resolve(peer);
      };

      const onError = (err: unknown) => {
        cleanup();
        peer.destroy();
        reject(err);
      };

      peer.on("open", onOpen);
      peer.on("error", onError);
    });
  }

  private waitForOpen(conn: DataConnection, timeoutMs: number): Promise<boolean> {
    return new Promise((resolve) => {
      if (conn.open) return resolve(true);
      let done = false;
      const finish = (value: boolean) => {
        if (done) return;
        done = true;
        window.clearTimeout(timer);
        conn.off("open", onOpen);
        conn.off("error", onError);
        resolve(value);
      };
      const onOpen = () => finish(true);
      const onError = () => finish(false);
      conn.on("open", onOpen);
      conn.on("error", onError);
      const timer = window.setTimeout(() => finish(false), timeoutMs);
    });
  }

  private bindCall(call: MediaConnection | null) {
    if (!call) return;
    this.call = call;
    call.on("stream", (stream) => {
      this.remoteStream = stream;
      this.emit({ type: "remote-stream", stream });
    });
    call.on("close", () => {
      this.call = null;
      this.remoteStream = null;
      this.emit({ type: "remote-stream", stream: null });
    });
    call.on("error", () => {
      this.call = null;
    });
  }

  private async ensureLocalStream(video: boolean) {
    if (this.localStream) return this.localStream;
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("Your browser does not support camera or microphone access.");
    }
    this.localStream = await navigator.mediaDevices.getUserMedia({
      video: video ? { width: { ideal: 1280 }, height: { ideal: 720 } } : false,
      audio: true,
    });
    return this.localStream;
  }

  private describe(err: unknown): string {
    const text = err instanceof Error ? err.message : String(err);
    if (/unavailable-id/i.test(text)) return "That room name is taken. Try another one.";
    if (/permission|not allowed|denied|not found|requested device/i.test(text)) {
      return "Camera or microphone was blocked. Allow access and try again.";
    }
    if (/peer-unavailable/i.test(text)) return "Nobody is in that room yet.";
    if (/network|server|websocket/i.test(text)) {
      return "We could not reach the matching service. Check your connection.";
    }
    return "Something went wrong. Please try again.";
  }

  private sleep(ms: number) {
    return new Promise((r) => window.setTimeout(r, ms));
  }
}

export function createRoomCode(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  let out = "";
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  for (const b of bytes) out += alphabet[b % alphabet.length];
  return out;
}
