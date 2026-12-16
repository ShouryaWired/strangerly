"use client";

import type { Peer, DataConnection, MediaConnection } from "peerjs";

export type ChatState = "idle" | "searching" | "connected" | "partner-left" | "error";
export type Search =
  | { kind: "random"; video: boolean }
  | { kind: "host" | "join"; code: string };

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
  | { type: "local-stream" | "remote-stream"; stream: MediaStream | null }
  | { type: "video-request" | "media-permission"; pending: boolean }
  | { type: "room"; code: string }
  | { type: "notice"; text: string };

type Factory = (id: string) => Peer;
type Listener = (event: EngineEvent) => void;
const PREFIX = "strangerly-v2";
const REGISTER_MS = 10_000;
const HANDSHAKE_MS = 12_000;
const BLOCK_KEY = "strangerly.blocked.v2";
const SERVER_ERROR = "Couldn’t reach the matching service. Check your connection and try again.";
const ROOM_ERROR = "Couldn’t join this room. Check the code and ask the host to keep the room open.";

export const ROOM_PATTERN = /^[A-Z2-9]{8}$/i;
export const MESSAGE_LIMIT = 4000;

function uid() {
  return crypto.randomUUID();
}

export function createRoomCode() {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), b => alphabet[b % alphabet.length]).join("");
}

function readBlocks(): Set<string> {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(BLOCK_KEY) ?? "[]");
    if (Array.isArray(list)) return new Set(list.filter(id => typeof id === "string"));
  } catch {
    // Storage may be unavailable in private browsing.
  }
  return new Set();
}

export class ChatEngine {
  private factory?: Factory;
  private listeners = new Set<Listener>();
  private session = 0;
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private timer?: ReturnType<typeof setTimeout>;
  private search: Search = { kind: "random", video: false };
  private host = false;
  private failures = 0;
  private seat = 0;
  private identity = "";
  private partner = "";
  private blocked = new Set<string>();

  private videoPeer: Peer | null = null;
  private remoteVideoId = "";
  private videoAccepted = false;
  private call: MediaConnection | null = null;
  private stream: MediaStream | null = null;
  private mediaAttempt = 0;
  private mediaTimer?: ReturnType<typeof setTimeout>;
  private requesting = false;
  state: ChatState = "idle";

  constructor(factory?: Factory) {
    this.factory = factory;
  }

  on(listener: Listener) {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  private emit(event: EngineEvent) {
    this.listeners.forEach(listener => listener(event));
  }

  private setState(state: ChatState, detail?: string) {
    this.state = state;
    this.emit({ type: "state", state, detail });
  }

  async start(search: Search) {
    this.reset();
    const session = this.session;
    this.search = search;
    this.seat = this.failures = 0;
    if (search.kind !== "random" && !ROOM_PATTERN.test(search.code)) {
      this.fail("Enter the eight characters from your invite.");
      return;
    }
    this.setState("searching");
    try {
      if (!this.factory) {
        // PeerJS depends on browser APIs. Never evaluate it during static export.
        const { Peer } = await import("peerjs");
        if (session !== this.session) return;
        this.factory = id => new Peer(id, { secure: true, debug: 0 });
      }
      this.identity ||= uid();
      this.blocked = new Set([...this.blocked, ...readBlocks()]);
      this.register(search.kind !== "join");
    } catch {
      if (session === this.session) this.fail("This browser couldn’t start WebRTC. Try a recent browser over HTTPS.");
    }
  }

  private get address() {
    if (this.search.kind !== "random") return PREFIX + "-room-" + this.search.code.toUpperCase();
    // Preview builds and local development must not join the public queue.
    const scope = typeof location === "undefined" ? "test" : location.host.replace(/[^a-z0-9]/gi, "-");
    return PREFIX + "-" + scope + (this.search.video ? "-video-" : "-text-") + this.seat;
  }

  /**
   * PeerServer arbitrates the waiting seat. A collision means someone is
   * already waiting, so the second browser joins with its own unique ID.
   * Only the guest dials. No clock synchronisation or speculative fan-out.
   */
  private register(host: boolean) {
    this.dropTransport();
    this.host = host;
    const target = this.address;
    let peer: Peer;
    try {
      peer = this.factory!(host ? target : PREFIX + "-guest-" + uid());
    } catch {
      this.fail("WebRTC is unavailable. Try a recent browser over HTTPS.");
      return;
    }
    this.peer = peer;
    this.timer = setTimeout(() => this.unreachable(), REGISTER_MS);
    peer.on("open", () => {
      if (this.peer !== peer || this.state !== "searching") return;
      clearTimeout(this.timer);
      if (host) {
        if (this.search.kind === "host") this.emit({ type: "room", code: this.search.code });
        // An overflow seat should periodically return to the main queue.
        if (this.seat) this.timer = setTimeout(() => this.retrySeat(0), 15_000);
        return;
      }
      try {
        const connection = peer.connect(target, { reliable: true, serialization: "json" });
        if (connection) this.accept(connection);
        else this.unreachable();
      } catch {
        this.unreachable();
      }
    });
    peer.on("connection", conn => {
      if (this.peer !== peer || !host || this.state !== "searching" || this.conn) {
        conn.close();
        return;
      }
      this.accept(conn);
    });
    peer.on("call", call => call.close());
    peer.on("error", err => {
      if (this.peer !== peer || this.state !== "searching") return;
      if (host && err.type === "unavailable-id") {
        if (this.search.kind === "random") this.register(false);
        else this.fail("This room code is in use. Create a new room.");
      } else if (err.type === "peer-unavailable" || err.type === "webrtc") {
        this.missed();
      } else if (err.type === "browser-incompatible") {
        this.fail("This browser doesn’t support WebRTC.");
      } else this.unreachable();
    });
    peer.on("disconnected", () => {
      if (this.peer === peer && this.state === "searching") this.unreachable();
    });
    peer.on("close", () => {
      if (this.peer !== peer) return;
      if (this.state === "connected") this.finish("partner-left");
      else if (this.state === "searching") this.unreachable();
    });
  }

  private retrySeat(seat: number) {
    this.dropTransport();
    this.seat = seat;
    this.timer = setTimeout(() => this.register(true), 350 + Math.random() * 450);
  }

  private unreachable() {
    if (this.search.kind === "random" && ++this.failures < 3) this.retrySeat(0);
    else this.fail(SERVER_ERROR);
  }

  private missed() {
    if (this.search.kind === "random" && !this.host) {
      if (++this.failures >= 8) {
        this.fail("Couldn’t establish a peer connection. Try a different network or a private room.");
      } else this.retrySeat((this.seat + 1) % 4);
    } else if (this.host) {
      clearTimeout(this.timer);
      const pending = this.conn;
      this.conn = null;
      pending?.close();
      if (this.seat) this.timer = setTimeout(() => this.retrySeat(0), 15_000);
    } else this.fail(ROOM_ERROR);
  }

  private accept(conn: DataConnection) {
    this.conn = conn;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.missed(), HANDSHAKE_MS);
    const opened = () => {
      if (this.conn === conn && !this.write({ type: "hello", id: this.identity })) this.missed();
    };
    const closed = () => {
      if (this.conn !== conn) return;
      if (this.state === "connected") this.finish("partner-left");
      else this.missed();
    };
    let candidate = "";
    conn.on("open", opened);
    conn.on("close", closed);
    conn.on("error", closed);
    conn.on("data", raw => {
      if (this.conn !== conn || !raw || typeof raw !== "object") return;
      const data = raw as Record<string, unknown>;
      if (this.state === "connected") {
        this.receive(data);
        return;
      }
      if (data.type === "hello" && !candidate && typeof data.id === "string" && data.id.length === 36) {
        if (this.blocked.has(data.id) || readBlocks().has(data.id)) {
          this.missed();
          return;
        }
        candidate = data.id;
        if (!this.write({ type: "ready" })) this.missed();
      } else if (data.type === "ready" && candidate) {
        clearTimeout(this.timer);
        this.partner = candidate;
        this.setState("connected");
        // The WebRTC channel survives broker disconnect. Release the seat
        // immediately so the next pair can meet without disturbing this one.
        if (this.search.kind === "random") {
          this.peer?.disconnect();
          if (this.search.video) void this.startVideo();
        }
      }
    });
    if (conn.open) opened();
  }

  private write(payload: object) {
    if (!this.conn?.open) return false;
    try {
      this.conn.send(payload);
      return true;
    } catch {
      return false;
    }
  }

  send(text: string) {
    const body = text.trim();
    if (this.state !== "connected" || !body || body.length > MESSAGE_LIMIT) return false;
    if (!this.write({ type: "msg", text: body })) return false;
    this.emit({ type: "message", message: { id: uid(), text: body, from: "me", at: Date.now() } });
    return true;
  }

  setTyping(on: boolean) {
    if (this.state === "connected") this.write({ type: "typing", on });
  }

  private receive(data: Record<string, unknown>) {
    if (data.type === "msg" && typeof data.text === "string" && data.text.trim()) {
      this.emit({ type: "message", message: {
        id: uid(), text: data.text.slice(0, MESSAGE_LIMIT), from: "them", at: Date.now(),
      } });
    } else if (data.type === "typing") {
      this.emit({ type: "typing", typing: data.on === true });
    } else if (data.type === "bye") {
      this.finish("partner-left");
    } else if (data.type === "video" && typeof data.id === "string" &&
      /^strangerly-v2-media-[0-9a-f-]{36}$/.test(data.id) && !this.remoteVideoId) {
      this.remoteVideoId = data.id;
      this.emit({ type: "video-request", pending: true });
      if (!this.host) this.write({ type: "video-ready", id: data.id });
      this.dialVideo();
    } else if (data.type === "video-ready" && this.videoPeer?.open && data.id === this.videoPeer.id) {
      this.videoAccepted = true;
      this.dialVideo();
    } else if (data.type === "video-off") {
      this.stopVideo(false);
    }
  }

  // Use fresh, unguessable media endpoints exchanged over the paired
  // channel. Receiving an invitation never requests device permission.
  async startVideo() {
    if (this.state !== "connected" || this.stream || this.requesting) return;
    const attempt = ++this.mediaAttempt;
    this.requesting = true;
    this.emit({ type: "media-permission", pending: true });
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      if (attempt !== this.mediaAttempt) {
        stream.getTracks().forEach(t => t.stop());
        return;
      }
      this.stream = stream;
      this.emit({ type: "local-stream", stream });
      stream.getTracks().forEach(track => {
        track.onended = () => { if (this.stream === stream) this.stopVideo(); };
      });
      const peer = this.factory!(PREFIX + "-media-" + uid());
      this.videoPeer = peer;
      const failed = () => {
        if (peer === this.videoPeer) this.videoFailed();
      };
      this.mediaTimer = setTimeout(failed, REGISTER_MS);
      peer.on("error", failed);
      peer.on("disconnected", failed);
      peer.on("open", id => {
        if (peer !== this.videoPeer) return;
        clearTimeout(this.mediaTimer);
        if (!this.write({ type: "video", id })) {
          this.videoFailed();
          return;
        }
        // Do not leave the camera running indefinitely on an unanswered invite.
        this.mediaTimer = setTimeout(failed, 45_000);
        this.dialVideo();
      });
      peer.on("call", call => {
        if (this.host || peer !== this.videoPeer || call.peer !== this.remoteVideoId ||
            !this.remoteVideoId || this.call || this.stream !== stream) {
          call.close();
          return;
        }
        this.bindCall(call);
        try {
          call.answer(stream);
        } catch {
          failed();
        }
      });
    } catch {
      if (attempt === this.mediaAttempt) {
        this.stopVideo();
        this.emit({ type: "notice", text: "Camera or microphone unavailable. You can keep chatting by text." });
      }
    } finally {
      if (attempt === this.mediaAttempt) {
        this.requesting = false;
        this.emit({ type: "media-permission", pending: false });
      }
    }
  }

  private dialVideo() {
    if (!this.host || !this.videoAccepted || this.call || !this.videoPeer?.open || !this.stream || !this.remoteVideoId) return;
    try {
      const call = this.videoPeer.call(this.remoteVideoId, this.stream);
      if (call) this.bindCall(call);
      else this.videoFailed();
    } catch {
      this.videoFailed();
    }
  }

  private bindCall(call: MediaConnection) {
    this.call = call;
    clearTimeout(this.mediaTimer);
    this.mediaTimer = setTimeout(() => this.videoFailed(), HANDSHAKE_MS);
    call.on("stream", stream => {
      if (call !== this.call) return;
      clearTimeout(this.mediaTimer);
      this.emit({ type: "remote-stream", stream });
    });
    call.on("error", () => { if (call === this.call) this.videoFailed(); });
    call.on("close", () => { if (call === this.call) this.stopVideo(); });
  }

  private videoFailed() {
    this.stopVideo();
    this.emit({ type: "notice", text: "Video couldn’t connect. Text chat is still available." });
  }

  stopVideo(notify = true) {
    this.mediaAttempt += 1;
    this.requesting = false;
    this.emit({ type: "media-permission", pending: false });
    clearTimeout(this.mediaTimer);
    const call = this.call;
    const peer = this.videoPeer;
    this.videoPeer = null;
    this.call = null;
    this.remoteVideoId = "";
    this.videoAccepted = false;
    this.stream?.getTracks().forEach(t => t.stop());
    this.stream = null;
    call?.close();
    peer?.destroy();
    if (notify) this.write({ type: "video-off" });
    this.emit({ type: "local-stream", stream: null });
    this.emit({ type: "remote-stream", stream: null });
    this.emit({ type: "video-request", pending: false });
  }

  blockPartner() {
    if (this.partner) {
      this.blocked.add(this.partner);
      try {
        localStorage.setItem(BLOCK_KEY, JSON.stringify([...new Set([...readBlocks(), ...this.blocked])].slice(-250)));
      } catch {
        // The in-memory block still applies.
      }
    }
    this.hangUp();
  }

  hangUp() {
    this.write({ type: "bye" });
    this.finish("idle");
  }

  private dropTransport() {
    clearTimeout(this.timer);
    const peer = this.peer;
    const conn = this.conn;
    // Invalidate first. PeerJS may synchronously emit close on destroy.
    this.peer = this.conn = null;
    conn?.close();
    peer?.destroy();
  }

  private reset() {
    this.session += 1;
    this.dropTransport();
    this.stopVideo(false);
    this.partner = "";
  }

  private finish(state: ChatState, detail?: string) {
    this.reset();
    this.emit({ type: "typing", typing: false });
    this.setState(state, detail);
  }

  private fail(detail: string) {
    this.finish("error", detail);
  }
}
