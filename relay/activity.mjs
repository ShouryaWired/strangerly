import { DurableObject } from "cloudflare:workers";
import { bucket, hour, transition } from "./metrics.mjs";

export class Activity extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS history (h INTEGER PRIMARY KEY, data TEXT)");
    this.tabs = new Map(ctx.getWebSockets().map(ws => [ws, ws.deserializeAttachment()]));
    this.searching = [...this.tabs.values()].filter(t => t.status === "searching").length;
  }

  record(delta) {
    const h = bucket(Date.now());
    if (this.h !== h) {
      const row = this.sql.exec("SELECT data FROM history WHERE h=?", h).toArray()[0];
      this.total = row ? JSON.parse(row.data) : { peak: 0 };
      this.h = h;
      this.archive = null;
      this.ctx.storage.setAlarm(Date.now() + hour);
    }
    if (!Object.keys(delta).length && this.total.peak >= this.tabs.size) return;
    for (const [key, n] of Object.entries(delta)) this.total[key] = (this.total[key] || 0) + n;
    this.total.peak = Math.max(this.total.peak, this.tabs.size);
    this.sql.exec("INSERT OR REPLACE INTO history VALUES (?,?)", h, JSON.stringify(this.total));
  }

  alarm() {
    this.sql.exec("DELETE FROM history WHERE h <= ?", bucket(Date.now()) - 744);
    if (this.sql.exec("SELECT 1 FROM history LIMIT 1").toArray().length)
      this.ctx.storage.setAlarm(Date.now() + hour);
  }

  fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/admin/data") {
      this.expire();
      // Reuse completed hours across polls while the object is awake.
      const h = bucket(Date.now());
      if (this.archiveHour !== h || !this.archive) {
        const rows = this.sql.exec("SELECT * FROM history WHERE h > ? AND h < ? ORDER BY h", h - 744, h);
        this.archive = [...rows].map(row => ({ h: row.h, ...JSON.parse(row.data) }));
        this.archiveHour = h;
      }
      const history = [...this.archive];
      if (this.h === h) history.push({ h, ...this.total });
      else {
        const row = this.sql.exec("SELECT data FROM history WHERE h=?", h).toArray()[0];
        if (row) history.push({h, ...JSON.parse(row.data)});
      }
      return Response.json({
        now: Date.now(),
        tabs: [...this.tabs.values()].map(({ id, status, since }) => ({ id, status, since })),
        history,
      }, { headers: { "Cache-Control": "private, no-store" } });
    }
    if (url.pathname !== "/presence") return new Response(null, {status:404});
    this.expire();
    const [client, ws] = Object.values(new WebSocketPair());
    const now = Date.now();
    const tab = { id: crypto.randomUUID().slice(0,8), status:"idle", since:now, last:now, window:now, count:0 };
    this.ctx.acceptWebSocket(ws);
    ws.serializeAttachment(tab);
    this.tabs.set(ws, tab);
    const visit = url.searchParams.get("visit");
    const ref = url.searchParams.get("source");
    const source = ["internal","direct","reddit","instagram","youtube","google","twitter","x","facebook","discord"].includes(ref) ? ref : "other";
    const country = request.cf?.country || "XX";
    const device = /mobile|android|ipad/i.test(request.headers.get("User-Agent")) ? "mobile" : "desktop";
    this.record(visit === "resume" ? {} : {
      visits:1, browsers:Number(visit === "new" || visit === "return"), returning:Number(visit === "return"),
      [device]:1, ["ref_"+source]:1, ["geo_"+(/^[A-Z]{2}$/.test(country) ? country : "XX")]:1
    });
    return new Response(null, { status:101, webSocket:client });
  }

  expire() {
    const now = Date.now();
    if (now - (this.checked || 0) < 5000) return;
    this.checked = now;
    for (const [ws, tab] of this.tabs) {
      if (now - tab.last > 60000) {
        this.remove(ws, tab.last);
        ws.close(1001, "Inactive");
      }
    }
  }

  webSocketMessage(ws, data) {
    this.expire();
    const tab = this.tabs.get(ws);
    if (!tab) return;
    const now = Date.now();
    if (now - tab.window >= 1000) { tab.window = now; tab.count = 0; }
    const before = tab.status;
    const delta = ++tab.count <= 10 && transition(tab, data, now);
    if (!delta) {
      this.remove(ws, now);
      return ws.close(1008, "Invalid activity");
    }
    this.searching += Number(tab.status === "searching") - Number(before === "searching");
    ws.serializeAttachment(tab);
    this.record(delta);
    ws.send(JSON.stringify({online:this.tabs.size, searching:this.searching}));
  }

  remove(ws, now) {
    const tab = this.tabs.get(ws);
    if (!tab) return;
    this.tabs.delete(ws);
    if (tab.status === "searching") this.searching--;
    this.record(transition(tab, "idle", now));
  }
  webSocketClose(ws) { this.remove(ws, Date.now()); }
  webSocketError(ws) { this.remove(ws, Date.now()); }
}
