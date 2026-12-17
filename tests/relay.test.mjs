import { test } from "node:test";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { ChatEngine } from "../src/lib/engine.ts";
import { Queue } from "../relay/queue.mjs";

const text = { kind: "random", video: false };
async function until(done) {
  const limit = Date.now() + 3000;
  while (!done()) {
    assert.ok(Date.now() < limit, "timed out waiting for chat");
    await delay(5);
  }
}

// Only socket I/O is simulated. Run the real worker queue, Web Crypto and engine.
function setup(t) {
  const sockets = new Map(), frames = [], engines = [];
  const ctx = {
    acceptWebSocket(s, [id]) { sockets.set(id, s); },
    getWebSockets(id) { return id ? [sockets.get(id)].filter(Boolean) : [...sockets.values()]; },
  };
  let queue = new Queue(ctx);
  class Socket extends EventTarget {
    readyState = 1;
    bufferedAmount = 0;
    constructor(url) {
      super();
      assert.equal(url, "wss://test.local/match");
      const server = this.server = {
        readyState: 1,
        serializeAttachment(value) { this.value = structuredClone(value); },
        deserializeAttachment() { return structuredClone(this.value); },
        send: data => queueMicrotask(() => {
          if (this.readyState !== 1) return;
          const event = new MessageEvent("message", { data });
          this.dispatchEvent(event);
          this.onmessage(event);
        }),
        close: () => this.close(),
      };
      queue.add(server);
      queueMicrotask(() => { if (this.readyState === 1) this.onopen(); });
    }
    send(data) {
      frames.push(data);
      if (data === "ping") this.server.send("pong");
      else queue.message(this.server, data);
    }
    close() {
      if (this.readyState !== 1) return;
      this.readyState = this.server.readyState = 3;
      sockets.delete(this.server.value.id);
      queue.remove(this.server);
      queueMicrotask(() => this.onclose());
    }
  }
  const old = globalThis.WebSocket, endpoint = process.env.NEXT_PUBLIC_MATCH_URL;
  globalThis.WebSocket = Socket;
  globalThis.location = { href: "https://test.local/" };
  process.env.NEXT_PUBLIC_MATCH_URL = "/match";
  t.after(() => {
    engines.forEach(e => e.hangUp());
    globalThis.WebSocket = old;
    delete globalThis.location;
    if (endpoint === undefined) delete process.env.NEXT_PUBLIC_MATCH_URL;
    else process.env.NEXT_PUBLIC_MATCH_URL = endpoint;
    assert.equal(sockets.size, 0);
  });
  function make() {
    const e = new ChatEngine();
    engines.push(e);
    e.events = [];
    e.on(event => e.events.push(event));
    e.messages = () => e.events.filter(event => event.type === "message").map(event => event.message.text);
    return e;
  }
  return { make, frames, sockets, wake: () => { queue = new Queue(ctx); } };
}

test("encrypted text survives queue hibernation, preserves order and isolates the next match", async t => {
  const { make, frames, wake } = setup(t);
  const a = make(), b = make(), c = make();
  await a.start(text);
  await until(() => frames.length === 1);
  wake();
  await b.start(text);
  await until(() => a.state === "connected" && b.state === "connected");
  wake();
  const messages = ["first secret", "second secret", "😎".repeat(2000), "\u0001".repeat(4000)];
  for (const message of messages) assert.ok(a.send(message));
  await until(() => b.messages().length === messages.length);
  assert.deepEqual(b.messages(), messages);
  b.setTyping(true);
  await until(() => a.events.at(-1).typing);
  assert.ok(b.send("return secret"));
  await until(() => a.messages().includes("return secret"));
  assert.ok(frames.every(f => !f.includes("secret")));
  await a.start(text);
  await until(() => b.state === "partner-left");
  await c.start(text);
  await until(() => c.state === "connected" && a.state === "connected");
  a.send("new partner");
  await until(() => c.messages().length === 1);
  assert.deepEqual(c.messages(), ["new partner"]);
  assert.ok(!b.messages().includes("new partner"));
});

test("blocking rejects a repeat pairing and cancellation clears both retries", async t => {
  const { make, sockets, frames } = setup(t);
  const a = make(), b = make();
  await Promise.all([a.start(text), b.start(text)]);
  await until(() => a.state === "connected" && b.state === "connected");
  a.blockPartner();
  await until(() => b.state === "partner-left");
  const count = frames.length;
  await Promise.all([a.start(text), b.start(text)]);
  await until(() => frames.length > count + 2 && sockets.size === 0);
  assert.equal(a.state, "searching");
  assert.equal(b.state, "searching");
  a.hangUp();
  b.hangUp();
  await delay(500);
  assert.equal(sockets.size, 0);
});

test("simultaneous arrivals form separate pairs without waiting for WebRTC", async t => {
  const { make } = setup(t);
  const clients = Array.from({length: 40}, make);
  await Promise.all(clients.map(e => e.start(text)));
  await until(() => clients.every(e => e.state === "connected"));
  clients.forEach((e, i) => e.send("client " + i));
  await until(() => clients.every(e => e.messages().length === 2));
  assert.equal(new Set(clients.map(e => e.messages()[1])).size, clients.length);
  clients.forEach((e, i) => assert.notEqual(e.messages()[1], "client " + i));
});

test("corrupted ciphertext never appears as a message", async t => {
  const { make, sockets } = setup(t);
  const a = make(), b = make();
  await Promise.all([a.start(text), b.start(text)]);
  await until(() => a.state === "connected" && b.state === "connected");
  [...sockets.values()][0].send("box:" + "A".repeat(80));
  await until(() => a.state === "partner-left" && b.state === "partner-left");
  assert.deepEqual(a.messages(), []);
  assert.deepEqual(b.messages(), []);
});

test("going offline removes a waiting socket and reconnects only once", async t => {
  const { make, sockets, frames } = setup(t);
  const a = make(), b = make();
  await a.start(text);
  await until(() => frames.length === 1);
  a.networkChanged(false);
  assert.equal(sockets.size, 0);
  a.networkChanged(true);
  a.networkChanged(true);
  await until(() => frames.length === 2);
  assert.equal(sockets.size, 1);
  await b.start(text);
  await until(() => a.state === "connected" && b.state === "connected");
});

test("a stale waiting socket cannot trap a new visitor", async t => {
  const { make, sockets, frames } = setup(t);
  const a = make(), b = make(), c = make();
  await a.start(text);
  await until(() => frames.length === 1);
  [...sockets.values()][0].readyState = 2;
  await Promise.all([b.start(text), c.start(text)]);
  await until(() => c.state === "connected" && b.state === "connected");
  assert.equal(a.state, "searching");
});
