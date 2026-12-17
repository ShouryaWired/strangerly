import { test } from "node:test";
import assert from "node:assert/strict";
import { loadIceConfig } from "../src/lib/engine.ts";

const url = "https://chat.example/ice";
const turn = {
  urls: ["turn:relay.example:3478?transport=udp", "turns:relay.example:443?transport=tcp"],
  username: "short-lived", credential: "for-testing",
};

test("relay configuration accepts an ICE list or object and keeps direct candidates", async t => {
  let response = [turn];
  t.mock.method(globalThis, "fetch", async (endpoint, options) => {
    assert.equal(endpoint.href, url);
    assert.equal(options.credentials, "omit");
    assert.equal(options.cache, "no-store");
    assert.equal(options.referrerPolicy, "no-referrer");
    return Response.json(response);
  });
  const config = await loadIceConfig(url);
  assert.equal(config.iceServers.length, 3);
  assert.match(config.iceServers[0].urls, /^stun:/);
  assert.deepEqual(config.iceServers.slice(1), turn.urls.map(urls => ({ ...turn, urls })));
  response = { iceServers: [{ urls: "stun:relay.example:3478" }, turn] };
  const other = await loadIceConfig(url);
  assert.equal(other.iceServers.length, 3);
  assert.equal(other.iceServers[0].urls, "stun:relay.example:3478");
});

test("no relay request unless explicitly configured over HTTPS", async t => {
  const mock = t.mock.method(globalThis, "fetch", () => {});
  for (const endpoint of [undefined, "", "http://chat.example", "https://me:pass@chat.example", "oops"]) {
    assert.equal(await loadIceConfig(endpoint), undefined);
  }
  assert.equal(mock.mock.callCount(), 0);
});

test("invalid or unavailable relay credentials leave PeerJS defaults intact", async t => {
  for (const response of [new Response("", { status: 503 }), new Response("bad"),
    Response.json([null, {urls: "turn:relay.example"}, { ...turn, urls: "https://bad.example" }]),
    Response.json({ error: "Expired" })]) {
    const mock = t.mock.method(globalThis, "fetch", async () => response);
    assert.equal(await loadIceConfig(url), undefined);
    mock.mock.restore();
  }
});

test("a stalled credential provider does not block a search indefinitely", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  t.mock.method(globalThis, "fetch", (_, {signal}) => new Promise((_, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason));
  }));
  const config = loadIceConfig(url);
  t.mock.timers.tick(3500);
  assert.equal(await config, undefined);
});
