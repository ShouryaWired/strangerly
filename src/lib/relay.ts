// An ephemeral key per pairing. The relay routes opaque frames. Like anonymous
// WebRTC signalling, this exchange does not authenticate a stranger's identity.
const curve = { name: "ECDH", namedCurve: "P-256" };
const encode = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const decode = (text: string) => Uint8Array.from(atob(text), c => c.charCodeAt(0));

type Events = {
  waiting(): void;
  matched(host: boolean): void;
  packet(data: Record<string, unknown>): void;
  lost(): void;
};

export class TextRelay {
  private socket: WebSocket;
  private key?: CryptoKey;
  private stopped = false;
  private role = 0;
  private pending = 0;
  private outgoing = Promise.resolve();
  private heartbeat?: ReturnType<typeof setInterval>;

  constructor(url: string, events: Events) {
    if (!crypto.subtle) throw new Error("Secure context required");
    const socket = this.socket = new WebSocket(url);
    const keys = crypto.subtle.generateKey(curve, false, ["deriveKey"]);
    const lost = () => {
      if (this.stopped) return;
      this.close();
      events.lost();
    };
    socket.onclose = socket.onerror = lost;
    keys.catch(lost);
    socket.onopen = () => {
      void keys.then(pair => crypto.subtle.exportKey("raw", pair.publicKey)).then(raw => {
        if (!this.stopped) socket.send("join:" + encode(new Uint8Array(raw)));
      }).catch(lost);
      let outstanding = false;
      this.heartbeat = setInterval(() => {
        if (outstanding) return lost();
        outstanding = true;
        if (socket.readyState === 1) socket.send("ping");
      }, 15000);
      socket.addEventListener("message", () => { outstanding = false; });
    };
    let incoming = Promise.resolve();
    socket.onmessage = ({ data }) => {
      incoming = incoming.then(async () => {
        if (this.stopped || data === "pong") return;
        if (typeof data !== "string" || data.length > 40000) return lost();
        if (data === "waiting" && !this.key) return events.waiting();
        if (!this.key && /^(host|guest):/.test(data)) {
          this.role = data.startsWith("host:") ? 1 : 2;
          const remote = await crypto.subtle.importKey("raw", decode(data.split(":")[1]), curve, false, []);
          this.key = await crypto.subtle.deriveKey({ name: "ECDH", public: remote },
            (await keys).privateKey, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
          if (!this.stopped) events.matched(data.startsWith("host:"));
          return;
        }
        if (!this.key || !data.startsWith("box:")) return lost();
        const bytes = decode(data.slice(4));
        const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(0, 12), additionalData: Uint8Array.of(3 - this.role) },
          this.key, bytes.slice(12));
        const packet = JSON.parse(new TextDecoder().decode(plain));
        if (!this.stopped && packet && typeof packet === "object") events.packet(packet);
      }).catch(lost);
    };
    this.fail = lost;
  }

  private fail: () => void;

  send(payload: object) {
    const key = this.key;
    if (!key || this.stopped || this.socket.readyState !== 1 || this.pending >= 64 ||
        this.socket.bufferedAmount > 262144) return false;
    this.pending++;
    this.outgoing = this.outgoing.then(async () => {
      if (this.stopped) return;
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const bytes = new TextEncoder().encode(JSON.stringify(payload));
      const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: Uint8Array.of(this.role) }, key, bytes);
      const frame = new Uint8Array(12 + encrypted.byteLength);
      frame.set(iv);
      frame.set(new Uint8Array(encrypted), 12);
      if (!this.stopped) this.socket.send("box:" + encode(frame));
    }).catch(this.fail).finally(() => { this.pending--; });
    return true;
  }

  close() {
    this.stopped = true;
    clearInterval(this.heartbeat);
    this.socket.close();
  }
}
