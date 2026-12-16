// Talk4 rooms: kids play together by a 4-digit room code.
// No names, no chat, no free text: only avatar looks, picture answers and preset stamps.
import { DurableObject } from "cloudflare:workers";

const ORIGINS = ["https://talk4.omeletrice.com", "http://localhost:8099", "http://127.0.0.1:8099"];
const MAX = 4, ROUNDS = 6, STAMPS = 6, ROUND_MS = 15000, GAP_MS = 2600;

function okOrigin(o) { return !o || ORIGINS.includes(o) || /^https:\/\/[a-z0-9-]+\.talk4[a-z0-9-]*\.pages\.dev$/.test(o); }

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    const origin = req.headers.get("Origin") || "";
    if (!okOrigin(origin)) return new Response("no", { status: 403 });
    const m = u.pathname.match(/^\/room\/(\d{4})$/);
    if (u.pathname === "/" || u.pathname === "/ping") return new Response("ok", { headers: { "Access-Control-Allow-Origin": origin || "*" } });
    if (!m) return new Response("not found", { status: 404 });
    if (req.headers.get("Upgrade") !== "websocket") return new Response("ws only", { status: 426 });
    const id = env.ROOMS.idFromName(m[1]);
    return env.ROOMS.get(id).fetch(req);
  },
};

function clean(av) {
  const out = {};
  if (!av || typeof av !== "object") return out;
  let n = 0;
  for (const k of Object.keys(av)) {
    if (n >= 24) break;
    if (!/^[a-zA-Z]{1,12}$/.test(k)) continue;
    const v = av[k];
    if (typeof v === "number" && Number.isFinite(v) && Math.abs(v) < 1000) { out[k] = Math.round(v); n++; }
    else if (typeof v === "string" && /^[#a-zA-Z0-9_-]{0,16}$/.test(v)) { out[k] = v; n++; }
    else if (typeof v === "boolean") { out[k] = v; n++; }
  }
  return out;
}

function pickN(n, k, not) {
  const a = [];
  while (a.length < k) { const x = Math.floor(Math.random() * n); if (x !== not && !a.includes(x)) a.push(x); }
  return a;
}

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.g = null;
    ctx.blockConcurrencyWhile(async () => { this.g = (await ctx.storage.get("g")) || null; });
  }

  async save() { if (this.g) await this.ctx.storage.put("g", this.g); else await this.ctx.storage.deleteAll(); }

  socks() { return this.ctx.getWebSockets(); }
  slotOf(ws) { const a = ws.deserializeAttachment(); return a ? a.p : -1; }
  send(ws, m) { try { ws.send(JSON.stringify(m)); } catch (e) {} }
  all(m) { const s = JSON.stringify(m); for (const ws of this.socks()) { try { ws.send(s); } catch (e) {} } }
  players() { return (this.g ? this.g.pl : []).filter(Boolean); }
  lobby() { this.all({ t: "lobby", host: this.g.host, pl: this.g.pl.map((p, i) => p && { p: i, av: p.av, sc: p.sc }), st: this.g.st }); }

  async fetch(req) {
    const u = new URL(req.url);
    const create = u.searchParams.get("create") === "1";
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    const live = this.socks().length - 1;
    if (create) {
      if (live > 0) { this.send(server, { t: "err", e: "busy" }); server.close(4001, "busy"); return new Response(null, { status: 101, webSocket: client }); }
      this.g = { host: 0, pl: [null, null, null, null], st: "lobby", r: -1, n: 0, q: null, ok: [], done: false, until: 0 };
    } else if (!this.g || live === 0) {
      this.send(server, { t: "err", e: "noroom" }); server.close(4002, "noroom"); return new Response(null, { status: 101, webSocket: client });
    } else if (this.g.st !== "lobby") {
      this.send(server, { t: "err", e: "started" }); server.close(4003, "started"); return new Response(null, { status: 101, webSocket: client });
    }
    const p = this.g.pl.findIndex((x) => !x);
    if (p < 0) { this.send(server, { t: "err", e: "full" }); server.close(4004, "full"); return new Response(null, { status: 101, webSocket: client }); }
    this.g.pl[p] = { av: {}, sc: 0, at: 0 };
    server.serializeAttachment({ p });
    await this.save();
    this.send(server, { t: "hi", p });
    this.lobby();
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, raw) {
    if (!this.g) return;
    const p = this.slotOf(ws);
    const me = this.g.pl[p];
    if (!me) return;
    if (typeof raw !== "string" || raw.length > 1500) return;
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    const now = Date.now();
    if (m.t === "av") { me.av = clean(m.av); await this.save(); this.lobby(); return; }
    if (m.t === "s") {
      const s = m.s | 0;
      if (s < 0 || s >= STAMPS || now - (me.at || 0) < 900) return;
      me.at = now; this.all({ t: "s", p, s }); return;
    }
    if (m.t === "start" && p === this.g.host && this.g.st === "lobby") {
      const n = m.n | 0;
      if (n < 4 || n > 400) return;
      if (this.players().length < 1) return;
      this.g.n = n; this.g.st = "play"; this.g.r = -1; this.g.used = [];
      for (const x of this.g.pl) if (x) x.sc = 0;
      await this.next(); return;
    }
    if (m.t === "a" && this.g.st === "play" && this.g.q && m.r === this.g.r && !this.g.done && !this.g.ok.includes(p)) {
      if ((m.pick | 0) === this.g.q.w) {
        // Everyone who finds it gets a star; the first one also gets a crown. Nobody loses.
        const first = this.g.ok.length === 0;
        this.g.ok.push(p); me.sc += first ? 2 : 1;
        this.all({ t: "ok", r: this.g.r, p, first, w: this.g.q.w, sc: this.g.pl.map((x) => x && x.sc) });
        const need = this.g.pl.map((x, i) => (x ? i : -1)).filter((i) => i >= 0);
        if (need.every((i) => this.g.ok.includes(i))) {
          this.g.done = true; this.g.until = now + GAP_MS;
          this.all({ t: "allok", r: this.g.r, w: this.g.q.w });
          await this.save(); await this.ctx.storage.setAlarm(this.g.until);
        } else await this.save();
      } else this.send(ws, { t: "miss", r: this.g.r });
      return;
    }
    if (m.t === "again" && p === this.g.host && this.g.st === "end") { this.g.st = "lobby"; await this.save(); this.lobby(); }
  }

  async next() {
    const g = this.g;
    g.r++;
    if (g.r >= ROUNDS) {
      g.st = "end"; g.q = null; await this.save();
      this.all({ t: "end", sc: g.pl.map((x) => x && x.sc) }); return;
    }
    let w; do { w = Math.floor(Math.random() * g.n); } while (g.used.includes(w) && g.used.length < g.n);
    g.used.push(w);
    const opts = pickN(g.n, 2, w); opts.splice(Math.floor(Math.random() * 3), 0, w);
    g.q = { w, o: opts }; g.ok = []; g.done = false; g.until = Date.now() + ROUND_MS;
    await this.save();
    await this.ctx.storage.setAlarm(g.until);
    this.all({ t: "q", r: g.r, of: ROUNDS, w, o: opts, ms: ROUND_MS });
  }

  async alarm() {
    if (!this.g || this.g.st !== "play") return;
    if (!this.g.done && this.g.q) {
      this.all({ t: "reveal", r: this.g.r, w: this.g.q.w });
      this.g.done = true; this.g.until = Date.now() + GAP_MS; await this.save();
      await this.ctx.storage.setAlarm(this.g.until); return;
    }
    await this.next();
  }

  async webSocketClose(ws) { await this.gone(ws); }
  async webSocketError(ws) { await this.gone(ws); }
  async gone(ws) {
    if (!this.g) return;
    const p = this.slotOf(ws);
    ws.serializeAttachment(null);
    if (p >= 0) this.g.pl[p] = null;
    const left = this.socks().filter((s) => s !== ws && s.deserializeAttachment()).length;
    if (!left) { this.g = null; await this.ctx.storage.deleteAlarm(); await this.save(); return; }
    if (p === this.g.host) this.g.host = this.g.pl.findIndex(Boolean);
    if (this.g.st === "play" && !this.g.done && this.g.pl.every((x, i) => !x || this.g.ok.includes(i))) {
      this.g.done = true; this.g.until = Date.now() + GAP_MS; await this.ctx.storage.setAlarm(this.g.until);
    }
    await this.save();
    this.lobby();
  }
}
