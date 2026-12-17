import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { setImmediate as flush } from "node:timers/promises";
import { ChatEngine, createRoomCode, queueScope } from "../src/lib/engine.ts";

const text = { kind: "random", video: false };
const host = { kind: "host", code: "ABCD2345" };
const join = { kind: "join", code: "abcd2345" };

// Model PeerServer's exclusive ID registration, separate transport lifetime
// and asynchronous channel delivery without contacting any real chat users.
function network(t, { drop = () => false, onChannel, local = false, negotiating = false } = {}) {
  const peers = new Map();
  const engines = [];
  const calls = [];
  const devices = [];
  const channel = (a, b) => {
    const connectionId = local ? crypto.randomUUID() : undefined;
    const endpoints = [a, b].map(id => Object.assign(new EventEmitter(), { peer: id, open: false, connectionId }));
    if (negotiating) for (const end of endpoints) {
      end.peerConnection = Object.assign(new EventTarget(), {
        remoteDescription: {type: "answer"}, iceConnectionState: "checking",
      });
    }
    for (const [index, end] of endpoints.entries()) {
      const other = endpoints[1-index];
      end.send = data => {
        if (!drop(data, index)) queueMicrotask(() => { if (other.open) other.emit("data", data); });
      };
      end.close = () => {
        if (end.closed) return;
        end.closed = other.closed = true;
        end.open = other.open = false;
        end.emit("close");
        queueMicrotask(() => other.emit("close"));
      };
    }
    return endpoints;
  };
  function create(id) {
    const peer = Object.assign(new EventEmitter(), { id, open: false });
    const taken = peers.has(id);
    if (!taken) peers.set(id, peer);
    queueMicrotask(() => {
      if (peer.destroyed) return;
      if (taken) peer.emit("error", { type: "unavailable-id" });
      else {
        peer.open = true;
        peer.emit("open", id);
      }
    });
    peer.disconnect = () => {
      if (peers.get(id) === peer) peers.delete(id);
      peer.open = false;
      peer.emit("disconnected");
    };
    peer.destroy = () => {
      peer.destroyed = true;
      peer.disconnect();
      peer.emit("close");
    };
    peer.connect = target => {
      const [outgoing, incoming] = channel(target, id);
      const destination = peers.get(target);
      queueMicrotask(() => {
        if (peer.destroyed) return;
        if (!destination?.open) return peer.emit("error", { type: "peer-unavailable" });
        destination.emit("connection", incoming);
        if (incoming.closed) return;
        if (onChannel) return onChannel(outgoing, incoming);
        outgoing.open = incoming.open = true;
        outgoing.emit("open");
        incoming.emit("open");
      });
      return outgoing;
    };
    peer.call = (target, stream) => {
      const [outgoing, incoming] = channel(target, id);
      calls.push(outgoing);
      incoming.answer = answer => {
        incoming.emit("stream", stream);
        outgoing.emit("stream", answer);
      };
      queueMicrotask(() => peers.get(target)?.emit("call", incoming));
      return outgoing;
    };
    return peer;
  }
  function make() {
    const engine = new ChatEngine(create);
    const events = [];
    engine.on(event => events.push(event));
    engines.push(engine);
    return Object.assign(engine, { events });
  }
  const previous = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: {
    async getUserMedia() {
      const track = { stopped: false, stop() { this.stopped = true; } };
      devices.push(track);
      return { getTracks: () => [track] };
    },
  } });
  t.after(() => {
    engines.forEach(engine => engine.hangUp());
    if (previous) Object.defineProperty(navigator, "mediaDevices", previous);
    else delete navigator.mediaDevices;
    assert.equal(peers.size, 0);
  });
  return { make, peers, calls, devices };
}

test("a WebRTC answer still checking candidates gets a second, bounded window", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { make } = network(t, { negotiating: true, onChannel(guest, owner) {
    setTimeout(() => {
      guest.open = owner.open = true;
      guest.emit("open");
      owner.emit("open");
    }, 16000);
  } });
  const a = make(), b = make();
  await a.start(host);
  await b.start(join);
  await flush();
  t.mock.timers.tick(16000);
  await flush();
  assert.equal(a.state, "connected");
  assert.ok(b.send("arrived"));
  await flush();
  assert.equal(a.events.at(-1).message.text, "arrived");
});

test("a stalled WebRTC answer reports a network failure instead of an invalid invite", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const warnings = t.mock.method(console, "warn", () => {});
  const { make } = network(t, { negotiating: true, onChannel() {} });
  const a = make(), b = make();
  await a.start(host);
  await b.start(join);
  await flush();
  t.mock.timers.tick(12000);
  assert.equal(b.state, "searching");
  t.mock.timers.tick(12000);
  await flush();
  assert.equal(a.state, "searching");
  assert.equal(b.state, "error");
  assert.match(b.events.at(-1).detail, /WebRTC/);
  assert.ok(warnings.mock.callCount());
  for (const entry of warnings.mock.calls) assert.doesNotMatch(entry.arguments.join(" "), /ABCD2345/i);
});

test("two real BroadcastChannel endpoints can rescue a stalled private data channel", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { make } = network(t, { local: true, onChannel() {} });
  const a = make(), b = make(), third = make();
  await a.start(host);
  await b.start(join);
  await flush();
  t.mock.timers.tick(3500);
  for (let i = 0; i < 12; i++) await flush();
  for (const p of [a, b]) {
    assert.equal(p.state, "connected");
    assert.match(p.events.at(-1).text, /between tabs/);
  }
  await third.start(join);
  await flush();
  assert.equal(third.state, "error");
  assert.ok(a.send("local host"));
  assert.ok(b.send("local guest"));
  await flush();
  await flush();
  assert.equal(a.events.at(-1).message.text, "local guest");
  assert.equal(b.events.at(-1).message.text, "local host");
  assert.equal(third.events.some(e => e.type === "message"), false);
  b.hangUp();
  await flush();
  await flush();
  assert.equal(a.state, "partner-left");
  assert.equal(a.send("gone"), false);
});

test("local fallback never pairs a missing peer, an unrelated room, or video searches", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { make } = network(t, { local: true, onChannel() {} });
  const a = make(), b = make(), c = make(), d = make();
  await a.start(host);
  await b.start({kind: "join", code: "ZZZZ2222"});
  await c.start({kind: "random", video: true});
  await d.start({kind: "random", video: true});
  await flush();
  t.mock.timers.tick(8000);
  for (let i = 0; i < 10; i++) await flush();
  assert.equal(b.state, "error");
  for (const p of [a, c, d]) assert.equal(p.state, "searching");
});

test("a real same-browser text match needs two searches and releases its queue slot", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { make, peers, devices } = network(t, { local: true, negotiating: true, onChannel() {} });
  const a = make(), b = make(), c = make(), d = make();
  for (const [first, second] of [[a, b], [c, d]]) {
    await first.start(text);
    await flush();
    t.mock.timers.tick(30000);
    await flush();
    assert.equal(first.state, "searching");
    assert.equal(first.events.some(e => e.type === "match" && e.pending), false);
    await second.start(text);
    await flush();
    for (const end of [first, second]) {
      assert.deepEqual(end.events.at(-1), { type: "match", pending: true });
      assert.equal(end.state, "searching");
    }
    t.mock.timers.tick(3500);
    for (let i = 0; i < 12; i++) await flush();
    for (const end of [first, second]) {
      assert.equal(end.state, "connected");
      assert.equal(end.events.find(e => e.state === "connected").local, true);
    }
    assert.equal(peers.size, 0);
  }
  assert.ok(a.send("one"));
  assert.ok(b.send("two"));
  await flush();
  await flush();
  assert.equal(a.events.at(-1).message.text, "two");
  assert.equal(b.events.at(-1).message.text, "one");
  assert.equal(c.events.some(e => e.type === "message"), false);
  a.hangUp();
  await flush();
  await flush();
  assert.equal(b.state, "partner-left");
  assert.equal(d.state, "connected");
  assert.equal(devices.length, 0);
});

test("when a remote random match times out both users return to searching with an explanation", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  t.mock.method(console, "warn", () => {});
  const { make } = network(t, { negotiating: true, onChannel() {} });
  const a = make(), b = make();
  await a.start(text);
  await b.start(text);
  await flush();
  t.mock.timers.tick(12000);
  t.mock.timers.tick(12000);
  await flush();
  for (const end of [a, b]) {
    assert.equal(end.state, "searching");
    assert.deepEqual(end.events.filter(e => e.type === "match").map(e => e.pending), [true, false]);
    assert.ok(end.events.some(e => e.type === "notice" && e.text.includes("WebRTC")));
    assert.equal(end.events.some(e => e.state === "connected"), false);
  }
});

test("a working WebRTC connection stays preferred even when tabs can communicate locally", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const packets = [];
  const { make } = network(t, { local: true, drop: data => { packets.push(data); return false; } });
  const a = make(), b = make();
  await a.start(host);
  await b.start(join);
  await flush();
  t.mock.timers.tick(20000);
  assert.ok(b.send("direct"));
  assert.equal(packets.at(-1).text, "direct");
  await flush();
  assert.equal(a.events.at(-1).message.text, "direct");
});

test("recovers from a lost first hello or acknowledgement without duplicating the chat", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let lost;
  const { make } = network(t, { drop(data, index) {
    if (index !== 0 || data.type !== lost) return false;
    lost = undefined;
    return true;
  } });
  for (const packet of ["hello", "ready"]) {
    lost = packet;
    const a = make(), b = make();
    await a.start(host);
    await b.start(join);
    await flush();
    assert.equal(lost, undefined);
    for (let i = 0; i < 3; i++) {
      t.mock.timers.tick(1000);
      await flush();
    }
    t.mock.timers.tick(20000);
    for (const end of [a, b]) {
      assert.equal(end.state, "connected");
      assert.equal(end.events.filter(e => e.state === "connected").length, 1);
    }
    assert.ok(b.send("after recovery"));
    await flush();
    assert.equal(a.events.at(-1).message.text, "after recovery");
    b.hangUp();
    await flush();
  }
});

test("remote greeting can precede the local open event near the end of ICE negotiation", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { make } = network(t, { onChannel(guest, owner) {
    setTimeout(() => {
      guest.open = owner.open = true;
      guest.emit("open");
      setTimeout(() => owner.emit("open"), 300);
    }, 11800);
  } });
  const a = make(), b = make();
  await a.start(host);
  await b.start(join);
  await flush();
  t.mock.timers.tick(11800);
  await flush();
  t.mock.timers.tick(100);
  await flush();
  // The first greeting extends the deadline even though the host's open event is still queued.
  assert.equal(a.state, "searching");
  t.mock.timers.tick(300);
  await flush();
  assert.equal(a.state, "connected");
  assert.equal(b.state, "connected");
});

test("an open channel that never confirms is released and the host remains available", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let silent = true;
  const { make } = network(t, {drop: () => silent});
  const a = make(), b = make();
  await a.start(host);
  await b.start(join);
  await flush();
  t.mock.timers.tick(5100);
  await flush();
  assert.equal(a.state, "searching");
  assert.equal(b.state, "error");
  assert.match(b.events.at(-1).detail, /confirm/);
  silent = false;
  await b.start(join);
  await flush();
  assert.equal(a.state, "connected");
  assert.equal(b.state, "connected");
});

test("simultaneous searches confirm each other and release the seat for a second pair", async t => {
  const { make, peers } = network(t);
  const a = make(), b = make(), c = make(), d = make();
  for (const pair of [[a, b], [c, d]]) {
    await Promise.all(pair.map(p => p.start(text)));
    await flush();
    assert.deepEqual(pair.map(p => p.state), ["connected", "connected"]);
    assert.equal(peers.size, 0);
  }
  assert.equal(a.send("  hello  "), true);
  assert.equal(a.send(" "), false);
  assert.equal(a.send("a".repeat(4001)), false);
  b.setTyping(true);
  await flush();
  assert.equal(b.events.at(-1).message.text, "hello");
  assert.equal(a.events.at(-1).typing, true);
  assert.equal(c.events.some(e => e.type === "message"), false);
  a.hangUp();
  await flush();
  assert.equal(b.state, "partner-left");
  assert.equal(b.send("late"), false);
  assert.equal(c.state, "connected");
});

test("waiting is independent of clocks and late callbacks cannot cancel a fresh search", async t => {
  const { make, peers } = network(t);
  t.mock.timers.enable({ apis: ["Date", "setTimeout"] });
  const a = make(), b = make();
  await a.start(text);
  const stale = [...peers.values()][0];
  a.hangUp();
  await a.start(text);
  stale.emit("error", { type: "network" });
  t.mock.timers.tick(125000);
  await b.start(text);
  await flush();
  assert.equal(a.state, "connected");
  assert.equal(b.state, "connected");
});

test("missing, occupied and cancelled rooms release registrations and preserve the host", async t => {
  const { make, peers } = network(t);
  const a = make(), b = make(), c = make();
  await b.start(join);
  await flush();
  assert.equal(b.state, "error");
  assert.equal(peers.size, 0);
  await a.start(host);
  await b.start(host);
  assert.equal(b.state, "error");
  await b.start(join);
  await flush();
  assert.equal(a.state, "connected");
  await c.start(join);
  await flush();
  assert.equal(c.state, "error");
  assert.equal(a.state, "connected");
  b.hangUp();
  await flush();
  assert.equal(a.state, "partner-left");
  assert.equal(peers.size, 0);
  await a.start(host);
  a.hangUp();
  assert.equal(peers.size, 0);
  assert.match(createRoomCode(), /^[A-Z2-9]{8}$/);
});

test("the guest can request video but only mutual consent starts one media call", async t => {
  const { make, calls, devices } = network(t);
  const a = make(), b = make();
  await a.start(host);
  await b.start(join);
  await flush();
  await b.startVideo();
  await flush();
  assert.equal(calls.length, 0);
  assert.equal(devices.length, 1);
  assert.equal(a.events.at(-1).pending, true);
  await a.startVideo();
  await flush();
  assert.equal(calls.length, 1);
  for (const p of [a, b]) assert.ok(p.events.some(e => e.type === "remote-stream" && e.stream));
  b.stopVideo();
  await flush();
  assert.ok(devices.every(d => d.stopped));
  assert.equal(a.send("still here"), true);
});

test("video matching only captures media once paired and stops on departure", async t => {
  const { make, calls, devices } = network(t);
  const a = make(), b = make();
  const video = { kind: "random", video: true };
  await a.start(video);
  assert.equal(devices.length, 0);
  await b.start(video);
  await flush();
  assert.equal(calls.length, 1);
  a.hangUp();
  await flush();
  assert.equal(b.state, "partner-left");
  assert.ok(devices.every(d => d.stopped));
});

test("late camera permission cannot leak a stream after leaving", async t => {
  const { make, devices } = network(t);
  const a = make(), b = make();
  await a.start(text);
  await b.start(text);
  await flush();
  const attempt = a.startVideo();
  a.hangUp();
  await attempt;
  assert.equal(devices[0].stopped, true);
  assert.equal(a.state, "idle");
});

test("blocking rejects the same tab on a new connection", async t => {
  const { make } = network(t);
  const a = make(), b = make();
  await a.start(host);
  await b.start(join);
  await flush();
  a.blockPartner();
  await flush();
  await a.start(host);
  await b.start(join);
  await flush();
  assert.equal(a.state, "searching");
  assert.equal(b.state, "error");
});

test("invalid room codes never reach the broker", async t => {
  const { make, peers } = network(t);
  const a = make();
  for (const code of ["", "1234", "12345678", "STRANGERLY", "abc/defg"]) {
    await a.start({ kind: "join", code });
    assert.equal(a.state, "error");
    assert.equal(peers.size, 0);
  }
});

test("unanswered registration times out, and cancellation prevents another attempt", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const created = [];
  const engine = new ChatEngine(() => {
    const peer = new EventEmitter();
    peer.destroy = () => { peer.dead = true; };
    created.push(peer);
    return peer;
  });
  await engine.start(text);
  for (let i = 0; i < 3; ++i) {
    t.mock.timers.tick(10_000);
    t.mock.timers.tick(1000);
  }
  assert.equal(engine.state, "error");
  assert.equal(created.length, 3);
  assert.ok(created.every(peer => peer.dead));
  await engine.start(text);
  t.mock.timers.tick(10_000);
  engine.hangUp();
  t.mock.timers.tick(60_000);
  assert.equal(engine.state, "idle");
  assert.equal(created.length, 4);
});

test("a guest that never completes the handshake cannot occupy a room indefinitely", async t => {
  const { make, peers } = network(t);
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const a = make(), b = make();
  await a.start(host);
  const dead = Object.assign(new EventEmitter(), { open: false, close() { this.closed = true; } });
  [...peers.values()][0].emit("connection", dead);
  t.mock.timers.tick(12_000);
  assert.equal(dead.closed, true);
  await b.start(join);
  await flush();
  assert.equal(a.state, "connected");
  dead.emit("close");
  assert.equal(a.state, "connected");
});

test("text and video use separate queues, and cancelling a search releases the seat", async t => {
  const { make, peers, devices } = network(t);
  const a = make(), b = make(), c = make();
  await a.start(text);
  await b.start({ kind: "random", video: true });
  await flush();
  assert.equal(peers.size, 2);
  assert.equal(devices.length, 0);
  b.hangUp();
  await c.start(text);
  await flush();
  assert.equal(a.state, "connected");
  assert.equal(c.state, "connected");
  assert.equal(b.state, "idle");
  assert.equal(peers.size, 0);
});

test("declining video or letting the invitation expire stops capture but keeps text", async t => {
  const { make, devices, calls } = network(t);
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const a = make(), b = make();
  await a.start(host);
  await b.start(join);
  await flush();
  await a.startVideo();
  await flush();
  b.stopVideo();
  await flush();
  assert.equal(devices.length, 1);
  assert.ok(devices[0].stopped);
  await b.startVideo();
  await flush();
  t.mock.timers.tick(45_000);
  await flush();
  assert.equal(calls.length, 0);
  assert.ok(devices[1].stopped);
  assert.equal(a.state, "connected");
  assert.equal(b.send("still connected"), true);
});

test("an accepted video call survives the unanswered invitation timeout", async t => {
  const { make, devices, calls } = network(t);
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const a = make(), b = make();
  await a.start(host);
  await b.start(join);
  await flush();
  await Promise.all([a.startVideo(), b.startVideo()]);
  await flush();
  t.mock.timers.tick(60_000);
  assert.equal(calls.length, 1);
  assert.ok(devices.every(d => !d.stopped));
  devices[0].onended();
  await flush();
  assert.ok(devices.every(d => d.stopped));
  assert.ok(a.send("switched to text"));
});

test("a denied camera request falls back to the same text channel", async t => {
  const { make, calls, devices } = network(t);
  const a = make(), b = make();
  await a.start(host);
  await b.start(join);
  await flush();
  await a.startVideo();
  await flush();
  navigator.mediaDevices.getUserMedia = async () => { throw new Error("Permission denied"); };
  await b.startVideo();
  await flush();
  assert.equal(calls.length, 0);
  assert.ok(devices.every(track => track.stopped));
  assert.equal(b.events.at(-1).type, "notice");
  assert.equal(a.send("hello"), true);
  await flush();
  assert.equal(b.events.at(-1).message.text, "hello");
});

test("production aliases share a queue while unrelated previews stay separate", () => {
  const production = queueScope("strangerlychat.vercel.app");
  assert.equal(queueScope("strangerlychat-756iyspyt-shourya-wired.vercel.app"), production);
  assert.equal(queueScope("strangerlychat-shourya-wired.vercel.app"), production);
  assert.notEqual(queueScope("strangerlychat-git-dev-shourya-wired.vercel.app"), production);
  assert.notEqual(queueScope("localhost:3000"), production);
  assert.match(queueScope("[::1]:3000"), /^[a-z0-9]+(-[a-z0-9]+)*$/);
});

test("a guest reclaims the main queue when the waiting peer vanishes before dialing", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { make, peers } = network(t);
  const a = make(), b = make(), c = make();
  await a.start(text);
  const seat = [...peers.keys()][0];
  const pending = b.start(text);
  a.hangUp();
  await pending;
  await flush();
  t.mock.timers.tick(850);
  await flush();
  assert.ok(peers.has(seat));
  await c.start(text);
  await flush();
  assert.equal(b.state, "connected");
  assert.equal(c.state, "connected");
  assert.ok(c.send("hello again"));
  await flush();
  assert.equal(b.events.at(-1).message.text, "hello again");
});

test("skipping ends the old conversation before matching someone else", async t => {
  const { make } = network(t);
  const a = make(), b = make(), c = make();
  await Promise.all([a.start(text), b.start(text)]);
  await flush();
  await a.start(text);
  await flush();
  assert.equal(b.state, "partner-left");
  await c.start(text);
  await flush();
  assert.equal(c.state, "connected");
  assert.equal(a.state, "connected");
  assert.equal(b.send("old chat"), false);
});

test("an offline search resumes once and cancellation prevents automatic re-entry", async t => {
  const { make, peers } = network(t);
  const a = make(), b = make();
  await a.start(text);
  a.networkChanged(false);
  assert.equal(peers.size, 0);
  await b.start(text);
  a.networkChanged(true);
  a.networkChanged(true);
  await flush();
  assert.equal(a.state, "connected");
  assert.equal(b.state, "connected");
  await a.start(text);
  a.networkChanged(false);
  a.hangUp();
  a.networkChanged(true);
  await flush();
  assert.equal(a.state, "idle");
  assert.equal(peers.size, 0);
});
