"use client";

import { TextRelay } from "./relay.ts";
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
  | { type: "state"; state: ChatState; detail?: string; local?: boolean }
  | { type: "match"; pending: boolean }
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
const CONFIRM_MS = 5_000;
const TAB_PROBE_MS = 350;
const BLOCK_KEY = "strangerly.blocked.v2";
const SERVER_ERROR = "Couldn’t reach the matching service. Check your connection and try again.";
const ROOM_ERROR = "Couldn’t join this room. Check the code and ask the host to keep the room open.";
const NETWORK_ERROR = "The other browser answered, but WebRTC couldn’t connect. Try another network or browser.";
const CONFIRM_ERROR = "The chat opened but the other browser didn’t confirm. Refresh both tabs and try again.";

export const ROOM_PATTERN = /^[A-Z2-9]{8}$/i;
export const MESSAGE_LIMIT = 4000;

// Production and its shared Vercel Drop link must rendezvous on the same ID.
// Keep development servers and unlisted previews in their own queues.
export function queueScope(host: string) {
  const canonical = ["strangerlychat-756iyspyt-shourya-wired.vercel.app",
    "strangerlychat-shourya-wired.vercel.app"].includes(host) ? "strangerlychat.vercel.app" : host;
  // PeerJS rejects consecutive separators (including those in IPv6 hosts).
  return canonical.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "local";
}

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

// Only a public credential endpoint belongs in the static bundle. The service
// should issue short-lived TURN credentials and keep provider secrets private.
export async function loadIceConfig(endpoint?: string): Promise<RTCConfiguration | undefined> {
  if (!endpoint) return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const url = new URL(endpoint);
    if (url.protocol !== "https:" || url.username || url.password) return;
    const response = await fetch(url, {
      signal: controller.signal, cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer",
    });
    if (!response.ok) return;
    const body = await response.json();
    const servers: unknown = Array.isArray(body) ? body : body?.iceServers;
    if (!Array.isArray(servers)) return;
    const iceServers: RTCIceServer[] = [];
    for (const server of servers) {
      const urls = Array.isArray(server?.urls) ? server.urls : [server?.urls];
      for (const value of urls) {
        if (typeof value !== "string") continue;
        if (/^stuns?:[^\s/?#@]+$/i.test(value)) iceServers.push({ urls: value });
        else if (/^turns?:[^\s/?#@]+(?:\?transport=(?:udp|tcp))?$/i.test(value) &&
            typeof server.username === "string" && server.username &&
            typeof server.credential === "string" && server.credential) {
          iceServers.push({ urls: value, username: server.username, credential: server.credential });
        }
      }
    }
    if (!iceServers.some(server => server.credential)) return;
    if (!iceServers.some(server => !server.credential)) {
      iceServers.unshift({ urls: "stun:stun.l.google.com:19302" });
    }
    return { iceServers };
  } catch {
    // A failed credential request must not disable direct connections.
    return;
  } finally {
    clearTimeout(timer);
  }
}

export class ChatEngine {
  private factory?: Factory;
  private relay?: TextRelay;
  private relayUrl = "";
  private readonly injectedFactory?: Factory;
  private listeners = new Set<Listener>();
  private session = 0;
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private timer?: ReturnType<typeof setTimeout>;
  private helloTimer?: ReturnType<typeof setTimeout>;
  private tabChannel: BroadcastChannel | null = null;
  private tabTimer?: ReturnType<typeof setTimeout>;
  private usingTab = false;
  private search: Search = { kind: "random", video: false };
  private host = false;
  get isHost() { return this.host; }
  private failures = 0;
  private paused = false;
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
    this.injectedFactory = factory;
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
    this.emit({ type: "state", state, detail, local: this.usingTab });
  }

  async start(search: Search) {
    if (this.state === "connected" && !this.usingTab) this.write({ type: "bye" });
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
      this.identity ||= uid();
      this.blocked = new Set([...this.blocked, ...readBlocks()]);
      if (search.kind === "random" && !search.video && !this.injectedFactory) {
        const endpoint = process.env.NEXT_PUBLIC_MATCH_URL;
        if (endpoint) {
          const url = new URL(endpoint, location.href);
          const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
          if (url.protocol === "https:") url.protocol = "wss:";
          if (url.protocol === "http:" && local) url.protocol = "ws:";
          if (url.protocol !== "wss:" && !(url.protocol === "ws:" && local)) {
            return this.fail("The matching service requires a secure endpoint.");
          }
          this.relayUrl = url.href;
          if (navigator.onLine === false) this.networkChanged(false);
          else this.openRelay();
          return;
        }
      }
      if (this.injectedFactory) this.factory = this.injectedFactory;
      else {
        // Refresh credentials per search, including Next. Never import PeerJS at build time.
        const [{ Peer }, config] = await Promise.all([
          import("peerjs"), loadIceConfig(process.env.NEXT_PUBLIC_ICE_SERVERS_URL),
        ]);
        if (session !== this.session) return;
        this.factory = id => new Peer(id, { secure: true, debug: 0, ...(config && { config }) });
      }
      if (search.kind === "random" && typeof navigator !== "undefined" && navigator.onLine === false) {
        this.networkChanged(false);
      } else if (!this.paused) this.register(search.kind !== "join");
    } catch {
      if (session === this.session) this.fail("This browser couldn’t start WebRTC. Try a recent browser over HTTPS.");
    }
  }

  // Only resume an existing random search. Never reopen a closed chat or
  // automatically join a private invitation on an online event.
  networkChanged(online: boolean) {
    if (this.state !== "searching" || this.search.kind !== "random") return;
    if (!online) {
      this.paused = true;
      this.dropTransport();
    } else if (this.paused) {
      this.paused = false;
      this.failures = this.seat = 0;
      if (this.relayUrl) this.openRelay();
      else if (this.factory && this.identity) this.register(true);
    }
  }

  private openRelay() {
    let candidate = "";
    const lost = () => {
      if (this.state === "connected") return this.finish("partner-left");
      this.dropTransport();
      if (++this.failures >= 5) return this.fail(SERVER_ERROR);
      this.emit({ type: "notice", text: "Reconnecting to the matching service…" });
      this.timer = setTimeout(() => this.openRelay(), 250 * 2 ** (this.failures - 1) + Math.random() * 200);
    };
    this.timer = setTimeout(lost, 7000);
    try {
      this.relay = new TextRelay(this.relayUrl, {
        waiting: () => {
          clearTimeout(this.timer);
          this.emit({ type: "notice", text: "" });
        },
        matched: host => {
          this.host = host;
          clearTimeout(this.timer);
          this.timer = setTimeout(lost, CONFIRM_MS);
          this.emit({ type: "match", pending: true });
          if (!this.write({ type: "hello", id: this.identity })) lost();
        },
        packet: data => {
          if (this.state === "connected") return this.receive(data);
          if (data.type === "hello" && !candidate && typeof data.id === "string" && data.id.length === 36) {
            if (this.blocked.has(data.id) || readBlocks().has(data.id)) return lost();
            candidate = data.id;
            if (!this.write({ type: "ready" })) lost();
          } else if (data.type === "ready" && candidate) {
            clearTimeout(this.timer);
            this.partner = candidate;
            this.setState("connected");
          } else lost();
        },
        lost,
      });
    } catch {
      lost();
    }
  }

  private get address() {
    if (this.search.kind !== "random") return PREFIX + "-room-" + this.search.code.toUpperCase();
    // Preview builds and local development must not join the public queue.
    const scope = typeof location === "undefined" ? "test" : queueScope(location.host);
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
        // Keep PeerJS's default binary framing, including its chunking for large messages.
        const connection = peer.connect(target, { reliable: true });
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
      } else if (err.type === "peer-unavailable") {
        // The waiting peer departed between the ID collision and our dial.
        // Reclaim the same seat instead of waiting in an empty overflow queue.
        if (!host && this.search.kind === "random" && ++this.failures < 8) {
          this.retrySeat(this.seat);
        } else if (!host) this.fail(this.search.kind === "random" ? SERVER_ERROR : ROOM_ERROR);
      } else if (err.type === "webrtc") {
        // One failed ICE candidate need not invalidate the entire negotiation.
        if (!this.conn) this.missed();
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

  private missed(detail = ROOM_ERROR) {
    clearTimeout(this.helloTimer);
    this.closeTabChannel();
    if (this.search.kind === "random" && this.host) this.emit({ type: "match", pending: false });
    if (detail !== ROOM_ERROR && (this.host || this.search.kind === "random")) {
      this.emit({ type: "notice", text: detail });
    }
    if (this.search.kind === "random" && !this.host) {
      if (++this.failures >= 8) {
        this.fail("Couldn’t establish a peer connection. Try a different network or a private room.");
      } else this.retrySeat(this.failures === 1 ? this.seat : (this.seat + 1) % 4);
    } else if (this.host) {
      clearTimeout(this.timer);
      const pending = this.conn;
      this.conn = null;
      pending?.close();
      if (this.seat) this.timer = setTimeout(() => this.retrySeat(0), 15_000);
    } else this.fail(detail);
  }

  // A same-browser text match can still work when the browser blocks WebRTC
  // loopback. Scope the channel to a specific PeerServer offer, including
  // the random guest and connection IDs. Never broadcast to the whole room.
  private watchLocalPeer(conn: DataConnection, activate: () => void, receive: (data: unknown) => void) {
    if ((this.search.kind === "random" && this.search.video) ||
        !conn.connectionId || typeof BroadcastChannel === "undefined") return;
    const guest = this.host ? conn.peer : this.peer?.id;
    if (!guest || !/^strangerly-v2-guest-[a-f0-9-]{36}$/.test(guest)) return;
    let channel: BroadcastChannel;
    try {
      channel = new BroadcastChannel([this.address, guest, conn.connectionId].join("/"));
    } catch {
      return; // Some browser storage policies disable BroadcastChannel.
    }
    this.tabChannel = channel;
    channel.onmessage = ({ data }) => {
      if (this.tabChannel !== channel || this.conn !== conn) return;
      if (this.usingTab) {
        receive(data);
        return;
      }
      if (this.state !== "searching") return;
      if (this.host) {
        if (data !== "probe" || conn.open) return;
        channel.postMessage("accept");
      } else if (data !== "accept") return;
      clearTimeout(this.tabTimer);
      this.usingTab = true;
      activate();
    };
    if (!this.host) {
      const probe = () => {
        if (this.tabChannel !== channel || this.usingTab || conn.open || this.state !== "searching") return;
        channel.postMessage("probe");
        this.tabTimer = setTimeout(probe, TAB_PROBE_MS);
      };
      this.tabTimer = setTimeout(probe, TAB_PROBE_MS);
    }
  }

  private closeTabChannel() {
    clearTimeout(this.tabTimer);
    if (this.usingTab) this.tabChannel?.postMessage({ type: "bye" });
    this.tabChannel?.close();
    this.tabChannel = null;
    this.usingTab = false;
  }

  private accept(conn: DataConnection) {
    this.conn = conn;
    clearTimeout(this.timer);
    const pc = conn.peerConnection;
    if (this.search.kind === "random" && pc) {
      // An occupied queue slot alone does not prove that a peer answered.
      const answered = () => {
        if (this.conn !== conn || this.state !== "searching" || !pc.remoteDescription) return;
        pc.removeEventListener("signalingstatechange", answered);
        this.emit({ type: "match", pending: true });
      };
      pc.addEventListener("signalingstatechange", answered);
      answered();
    }
    const routes = new Set<string>();
    pc?.addEventListener("icecandidate", event => {
      if (event.candidate?.type) routes.add(event.candidate.type);
    });
    let candidate = "";
    let started = false;
    const timeout = () => {
      if (this.conn !== conn || this.state !== "searching") return;
      // Only connection stages, never SDP, addresses, room codes or message contents.
      if (pc) console.warn("Chat timeout", this.host ? "host" : "guest",
        pc.signalingState, pc.iceConnectionState, pc.connectionState,
        [...routes].join("/") || "no candidates", started ? "open" : "pending",
        candidate ? "hello received" : "no hello");
      this.missed(started ? CONFIRM_ERROR : pc?.remoteDescription ? NETWORK_ERROR : ROOM_ERROR);
    };
    this.timer = setTimeout(() => {
      // Some networks need longer to check candidates. Grant one additional
      // window only when an answer is present and ICE is making checks.
      if (this.conn !== conn || this.state !== "searching") return;
      if (pc?.remoteDescription && pc.iceConnectionState === "checking") {
        this.timer = setTimeout(timeout, HANDSHAKE_MS);
      } else timeout();
    }, HANDSHAKE_MS);
    const greet = () => {
      if (this.conn !== conn || this.state !== "searching") return;
      if (!this.write({ type: "hello", id: this.identity })) return this.missed(CONFIRM_ERROR);
      this.helloTimer = setTimeout(greet, 900);
    };
    const opened = () => {
      if (this.conn !== conn || started || this.state !== "searching") return;
      started = true;
      clearTimeout(this.timer);
      this.timer = setTimeout(timeout, CONFIRM_MS);
      greet();
      if (candidate && !this.write({ type: "ready" })) this.missed(CONFIRM_ERROR);
    };
    const closed = () => {
      if (this.conn !== conn || this.usingTab) return;
      if (this.state === "connected") this.finish("partner-left");
      else this.missed(started ? CONFIRM_ERROR : pc?.remoteDescription ? NETWORK_ERROR : ROOM_ERROR);
    };
    conn.on("open", opened);
    conn.on("close", closed);
    conn.on("error", closed);
    const receive = (raw: unknown) => {
      if (this.conn !== conn || !raw || typeof raw !== "object") return;
      const data = raw as Record<string, unknown>;
      if (this.state === "connected") {
        if (data.type === "hello" && data.id === this.partner) this.write({ type: "ready" });
        else this.receive(data);
        return;
      }
      if (data.type === "hello" && typeof data.id === "string" && data.id.length === 36) {
        if (candidate && candidate !== data.id) return;
        if (this.blocked.has(data.id) || readBlocks().has(data.id)) {
          this.missed();
          return;
        }
        if (!candidate && !started) {
          // A first incoming packet is progress even if the browser has queued its open event.
          clearTimeout(this.timer);
          this.timer = setTimeout(timeout, CONFIRM_MS);
        }
        candidate = data.id;
        if (started && !this.write({ type: "ready" })) this.missed(CONFIRM_ERROR);
      } else if (data.type === "ready" && started && candidate) {
        clearTimeout(this.timer);
        clearTimeout(this.helloTimer);
        if (this.usingTab) conn.close();
        else this.closeTabChannel();
        this.partner = candidate;
        this.setState("connected");
        if (this.usingTab) this.emit({ type: "notice", text: "Text connected between tabs on this device." });
        // The WebRTC channel survives broker disconnect. Release the seat
        // immediately so the next pair can meet without disturbing this one.
        if (this.search.kind === "random") {
          this.peer?.disconnect();
          if (this.search.video) void this.startVideo();
        }
      }
    };
    conn.on("data", raw => { if (!this.usingTab) receive(raw); });
    this.watchLocalPeer(conn, () => {
      // Ignore subsequent events from the stalled transport. Keep the same
      // identity check, block list and acknowledgement protocol for both paths.
      clearTimeout(this.helloTimer);
      started = false;
      candidate = "";
      opened();
    }, receive);
    if (conn.open) opened();
  }

  private write(payload: object) {
    try {
      if (this.relay) return this.relay.send(payload);
      if (this.usingTab && this.tabChannel) {
        this.tabChannel.postMessage(payload);
        return true;
      }
      if (!this.conn?.open) return false;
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
      // Text relay users only download PeerJS and request ICE credentials on video opt-in.
      if (!this.factory) {
        const [{ Peer }, config] = await Promise.all([
          import("peerjs"), loadIceConfig(process.env.NEXT_PUBLIC_ICE_SERVERS_URL),
        ]);
        if (attempt !== this.mediaAttempt) return;
        this.factory = id => new Peer(id, { secure: true, debug: 0, ...(config && { config }) });
      }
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
    if (!this.usingTab) this.write({ type: "bye" });
    this.finish("idle");
  }

  private dropTransport() {
    if ((this.relay || this.conn) && this.search.kind === "random" && this.state === "searching") {
      this.emit({ type: "match", pending: false });
    }
    clearTimeout(this.timer);
    clearTimeout(this.helloTimer);
    this.closeTabChannel();
    this.relay?.close();
    this.relay = undefined;
    const peer = this.peer;
    const conn = this.conn;
    // Invalidate first. PeerJS may synchronously emit close on destroy.
    this.peer = this.conn = null;
    conn?.close();
    peer?.destroy();
  }

  private reset() {
    this.session += 1;
    this.paused = false;
    this.factory = undefined;
    this.relayUrl = "";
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
