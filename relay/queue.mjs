// The Durable Object serializes these synchronous operations. The only state
// retained across hibernation is routing metadata attached to each open socket.
export class Queue {
  constructor(ctx) {
    this.ctx = ctx;
    this.waiting = new Set(ctx.getWebSockets().filter(s => s.deserializeAttachment()?.waiting));
  }

  add(socket) {
    const id = crypto.randomUUID();
    this.ctx.acceptWebSocket(socket, [id]);
    socket.serializeAttachment({ id, since: Date.now(), count: 0 });
  }

  remove(socket) {
    this.waiting.delete(socket);
    const state = socket.deserializeAttachment();
    if (!state?.partner) return;
    const other = this.ctx.getWebSockets(state.partner)[0];
    if (other?.readyState === 1) other.close(1000, "Partner left");
  }

  message(socket, data) {
    const state = socket.deserializeAttachment();
    const now = Date.now();
    if (now - state.since >= 1000) {
      state.count = 0;
      state.since = now;
    }
    if (++state.count > 60 || typeof data !== "string" || data.length > 40000) {
      return socket.close(1008, "Limit exceeded");
    }
    if (state.partner) {
      const other = this.ctx.getWebSockets(state.partner)[0];
      if (!other || other.readyState !== 1) return socket.close(1000, "Partner left");
      if (!/^box:[A-Za-z0-9+/]+=*$/.test(data)) return socket.close(1008, "Invalid packet");
      socket.serializeAttachment(state);
      other.send(data);
      return;
    }
    if (state.waiting || !/^join:[A-Za-z0-9+/]{87}=$/.test(data)) {
      return socket.close(1008, "Invalid registration");
    }
    const key = data.slice(5);
    for (const other of this.waiting) {
      this.waiting.delete(other);
      if (other.readyState !== 1) continue;
      const prior = other.deserializeAttachment();
      other.serializeAttachment({ id: prior.id, partner: state.id, since: now, count: 0 });
      socket.serializeAttachment({ ...state, partner: prior.id });
      other.send("host:" + key);
      socket.send("guest:" + prior.key);
      return;
    }
    socket.serializeAttachment({ ...state, key, waiting: true });
    this.waiting.add(socket);
    socket.send("waiting");
  }
}
