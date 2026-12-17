import { DurableObject } from "cloudflare:workers";
import { admin } from "./admin.mjs";
export { Activity } from "./activity.mjs";
import { Queue } from "./queue.mjs";

const worker = {
  fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/admin" || url.pathname.startsWith("/admin/")) return admin(request, env);
    if (url.pathname !== "/match" && url.pathname !== "/presence") return env.ASSETS.fetch(request);
    const origin = request.headers.get("Origin");
    if (origin !== url.origin && (!env.CHAT_ORIGIN || origin !== env.CHAT_ORIGIN)) {
      return new Response("Forbidden", { status: 403 });
    }
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return new Response("WebSocket required", { status: 426 });
    }
    if (url.pathname === "/presence") return env.ACTIVITY.getByName("live").fetch(request);
    return env.MATCHES.getByName("text-v1").fetch(request);
  },
};

export class Matches extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    this.queue = new Queue(ctx);
  }

  fetch() {
    const [client, server] = Object.values(new WebSocketPair());
    this.queue.add(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(socket, data) {
    try {
      this.queue.message(socket, data);
    } catch {
      this.queue.remove(socket);
      socket.close(1011, "Routing error");
    }
  }

  webSocketClose(socket) { this.queue.remove(socket); }
  webSocketError(socket) { this.queue.remove(socket); }
}

export default worker;
