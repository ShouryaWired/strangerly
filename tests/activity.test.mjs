import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { timingSafeEqual } from "node:crypto";
import { bucket, transition } from "../relay/metrics.mjs";

test("video upgrades preserve the original match and host duration", () => {
  const tab = { status:"idle" };
  transition(tab,"searching",1000);
  assert.deepEqual(transition(tab,"text-host",5000),{chats:1,matches:1,wait:4000});
  assert.deepEqual(transition(tab,"video-host",6500),{});
  assert.deepEqual(transition(tab,"block",7000),{blocks:1});
  assert.deepEqual(transition(tab,"idle",8000),{finished:1,duration:3000});
  assert.equal(transition(tab,"block",9000),null);
  assert.equal(transition(tab,"unexpected",9000),null);
  assert.equal(bucket(Date.parse("2026-01-01T18:30Z"))%24,0);
});

// Exercise the Worker handlers in process with SQLite and socket stand-ins.
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "cloudflare:workers") return {
      url:"data:text/javascript,export class DurableObject { constructor(ctx){this.ctx=ctx} }",shortCircuit:true
    };
    return next(specifier,context);
  },
  load(url, context, next) {
    if (!url.endsWith(".html")) return next(url,context);
    return {format:"module",source:"export default "+JSON.stringify(readFileSync(new URL(url),"utf8")),shortCircuit:true};
  }
});
const { default:worker, Activity } = await import("../relay/worker.mjs");

test("private dashboard, aggregate-only public counts and persisted traffic", async t => {
  const db = new DatabaseSync(":memory:");
  const sockets = [];
  const ctx = {
    storage:{sql:{exec(query,...params){
      const rows=db.prepare(query).all(...params);
      rows.toArray=()=>rows;
      return rows;
    }},setAlarm(){}},
    getWebSockets:()=>sockets,
    acceptWebSocket:ws=>sockets.push(ws)
  };
  class Socket {
    serializeAttachment(tab){this.tab=structuredClone(tab)}
    deserializeAttachment(){return structuredClone(this.tab)}
    send(data){this.reply=JSON.parse(data)}
    close(){this.closed=true}
  }
  const NativeResponse=Response;
  globalThis.Response=class extends NativeResponse {
    constructor(body,options){
      super(body,options?.status===101?{status:200}:options);
    }
  };
  globalThis.WebSocketPair=class { client=new Socket(); server=new Socket() };
  crypto.subtle.timingSafeEqual=timingSafeEqual;
  t.after(()=>{
    globalThis.Response=NativeResponse;
    delete globalThis.WebSocketPair;
    delete crypto.subtle.timingSafeEqual;
    db.close();
  });
  let activity=new Activity(ctx,{});
  const env={ACTIVITY:{getByName:()=>activity}};
  const origin="https://example.com";
  const get=(path,headers={})=>worker.fetch(new Request(origin+path,{headers}),env);
  const data="/admin/data";
  assert.equal((await get(data)).status,503);
  env.ADMIN_PASSWORD="test-secret-for-simulated-requests";
  assert.equal((await get(data)).status,401);
  assert.equal((await get("/admin/",{authorization:"Basic bad"})).status,401);
  const auth={authorization:"Basic "+btoa("admin:"+env.ADMIN_PASSWORD)};
  const page=await get("/admin/",auth);
  assert.match(page.headers.get("Cache-Control"),/no-store/);
  const html=await page.text();
  assert.match(html,/Open sessions/);
  new Function(html.split("<script>")[1].split("</script>")[0]);
  assert.equal((await get("/presence",{origin:"https://other.example"})).status,403);
  for(let i=0;i<2;i++)await get("/presence?visit=new&source=reddit",{origin,upgrade:"websocket"});
  const [a,b]=sockets;
  activity.webSocketMessage(a,"searching");
  assert.deepEqual(a.reply,{online:2,searching:1});
  activity=new Activity(ctx,{});
  activity.webSocketMessage(a,"text-host");
  activity.webSocketMessage(b,"text");
  const result=await (await get(data,auth)).json();
  assert.equal(result.tabs.length,2);
  assert.equal(result.history.at(-1).chats,1);
  assert.equal(result.history.at(-1).ref_reddit,2);
  assert.deepEqual(b.reply,{online:2,searching:0});
  activity.webSocketClose(a);
  activity.webSocketMessage(b,"malformed");
  assert.equal(b.closed,true);
  assert.equal((await (await get(data,auth)).json()).tabs.length,0);
});
