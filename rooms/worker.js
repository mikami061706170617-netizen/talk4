// Talk4 rooms: kids play together by a 4-digit room code.
// No names, no chat, no free text: only avatar looks, picture answers and preset stamps.
// Storage: one D1 table (binding DB). Clients poll over HTTPS; every change is a versioned row update.
const ORIGINS = ["https://talk4.omeletrice.com", "http://localhost:8099", "http://127.0.0.1:8099"];
const MODES = ["race", "sugo", "ninja", "plaza"];
const ROUNDS = 6, STAMPS = 6, ROUND_MS = 15000, GAP_MS = 2600, GONE_MS = 15000, LOG_MAX = 80;

function okOrigin(o) { return !o || ORIGINS.includes(o) || /^https:\/\/[a-z0-9-]+\.talk4[a-z0-9-]*\.pages\.dev$/.test(o); }
function cors(origin) { return { "Access-Control-Allow-Origin": origin || "*", "Access-Control-Allow-Methods": "POST, GET, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400", "Vary": "Origin" }; }
function json(o, origin, status = 200) { return new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...cors(origin) } }); }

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
// Game data sent between players: only numbers, in small objects and lists. No text at all.
function nums(v, dep) {
  if (typeof v === "number") return Number.isFinite(v) ? Math.max(-99999, Math.min(99999, Math.round(v))) : 0;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (dep > 3 || !v || typeof v !== "object") return 0;
  if (Array.isArray(v)) return v.slice(0, 32).map((x) => nums(x, dep + 1));
  const o = {};
  for (const k of Object.keys(v).slice(0, 20)) if (/^[a-z]{1,4}$/i.test(k)) o[k] = nums(v[k], dep + 1);
  return o;
}
function pickN(n, k, not) {
  const a = [];
  while (a.length < k) { const x = Math.floor(Math.random() * n); if (x !== not && !a.includes(x)) a.push(x); }
  return a;
}
function tok() { const b = new Uint8Array(12); crypto.getRandomValues(b); return [...b].map((x) => x.toString(16).padStart(2, "0")).join(""); }

let ready = false;
async function setup(db) {
  if (ready) return;
  await db.prepare("CREATE TABLE IF NOT EXISTS rooms (code TEXT PRIMARY KEY, ver INTEGER NOT NULL, g TEXT NOT NULL, updated INTEGER NOT NULL)").run();
  ready = true;
}

// One room's game. s = { g, log, seq }. Methods push messages into the log; to = -1 means everyone.
class Game {
  constructor(s) { this.s = s; this.dirty = false; }
  get g() { return this.s.g; }
  emit(m, to = -1) { this.s.seq++; this.s.log.push({ s: this.s.seq, to, m }); if (this.s.log.length > LOG_MAX) this.s.log.splice(0, this.s.log.length - LOG_MAX); this.dirty = true; }
  players() { return this.g.pl.filter(Boolean); }
  lobby() { this.emit({ t: "lobby", host: this.g.host, pl: this.g.pl.map((p, i) => p && { p: i, av: p.av, sc: p.sc }), st: this.g.st, mode: this.g.mode || "race" }); }
  next(now) {
    const g = this.g;
    g.r++;
    if (g.r >= ROUNDS) { g.st = "end"; g.q = null; this.emit({ t: "end", sc: g.pl.map((x) => x && x.sc) }); return; }
    let w; do { w = Math.floor(Math.random() * g.n); } while (g.used.includes(w) && g.used.length < g.n);
    g.used.push(w);
    const opts = pickN(g.n, 2, w); opts.splice(Math.floor(Math.random() * 3), 0, w);
    g.q = { w, o: opts }; g.ok = []; g.done = false; g.until = now + ROUND_MS;
    this.emit({ t: "q", r: g.r, of: ROUNDS, w, o: opts, ms: ROUND_MS });
  }
  // Time passing: round timeouts and players who stopped polling.
  tick(now) {
    const g = this.g;
    let changedPl = false;
    g.pl.forEach((x, i) => { if (x && now - x.last > GONE_MS) { g.pl[i] = null; changedPl = true; } });
    if (changedPl) {
      this.dirty = true;
      if (!this.players().length) { g.st = "gone"; return; }
      if (!g.pl[g.host]) g.host = g.pl.findIndex(Boolean);
      if (g.st === "play" && !g.done && g.pl.every((x, i) => !x || g.ok.includes(i))) { g.done = true; g.until = now + GAP_MS; }
      this.lobby();
    }
    for (let guard = 0; guard < 4 && g.st === "play" && now >= g.until; guard++) {
      if (!g.done && g.q) { this.emit({ t: "reveal", r: g.r, w: g.q.w }); g.done = true; g.until = now + GAP_MS; }
      else this.next(now);
    }
  }
  msg(p, m, now) {
    const g = this.g, me = g.pl[p];
    if (!me || !m || typeof m !== "object") return;
    if (m.t === "av") { me.av = clean(m.av); this.lobby(); return; }
    if (m.t === "s") {
      const s = m.s | 0;
      if (s < 0 || s >= STAMPS || now - (me.at || 0) < 900) return;
      me.at = now; this.emit({ t: "s", p, s }); return;
    }
    if (m.t === "mode" && p === g.host && g.st === "lobby" && MODES.includes(m.mode)) { g.mode = m.mode; this.lobby(); return; }
    if (m.t === "start" && p === g.host && g.st === "lobby" && g.mode && g.mode !== "race") {
      if (this.players().length < (g.mode === "plaza" ? 1 : 2)) return;
      g.st = "game"; this.emit({ t: "gstart", mode: g.mode }); return;
    }
    // board game and ninja: the host's phone runs the game; the room only passes numbers along
    if (m.t === "g" && g.st === "game") {
      if (now - (me.gw || 0) > 1000) { me.gw = now; me.gn = 0; }
      if (++me.gn > 15) return;   // at most 15 a second per player
      const d = nums(m.d, 0);
      if (JSON.stringify(d).length > 900) return;
      this.emit({ t: "g", p, d }); return;
    }
    if (m.t === "gend" && p === g.host && g.st === "game") { g.st = "end"; this.emit({ t: "gend" }); return; }
    if (m.t === "start" && p === g.host && g.st === "lobby") {
      const n = m.n | 0;
      if (n < 4 || n > 400) return;
      g.n = n; g.st = "play"; g.r = -1; g.used = [];
      for (const x of g.pl) if (x) x.sc = 0;
      this.next(now); return;
    }
    if (m.t === "a" && g.st === "play" && g.q && m.r === g.r && !g.done && !g.ok.includes(p)) {
      if ((m.pick | 0) === g.q.w) {
        // Everyone who finds it gets a star; the first one also gets a crown. Nobody loses.
        const first = g.ok.length === 0;
        g.ok.push(p); me.sc += first ? 2 : 1;
        this.emit({ t: "ok", r: g.r, p, first, w: g.q.w, sc: g.pl.map((x) => x && x.sc) });
        if (g.pl.every((x, i) => !x || g.ok.includes(i))) {
          g.done = true; g.until = now + GAP_MS;
          this.emit({ t: "allok", r: g.r, w: g.q.w });
        }
      } else this.emit({ t: "miss", r: g.r }, p);
      return;
    }
    if (m.t === "again" && p === g.host && g.st === "end") { g.st = "lobby"; this.lobby(); }
  }
}

async function load(db, code) {
  const row = await db.prepare("SELECT ver, g FROM rooms WHERE code = ?").bind(code).first();
  return row ? { ver: row.ver, s: JSON.parse(row.g) } : null;
}
async function store(db, code, ver, s, now) {
  if (!ver) {
    const r = await db.prepare("INSERT INTO rooms (code, ver, g, updated) VALUES (?, 1, ?, ?) ON CONFLICT(code) DO NOTHING").bind(code, JSON.stringify(s), now).run();
    return r.meta.changes === 1;
  }
  const r = await db.prepare("UPDATE rooms SET ver = ver + 1, g = ?, updated = ? WHERE code = ? AND ver = ?").bind(JSON.stringify(s), now, code, ver).run();
  return r.meta.changes === 1;
}
function live(s, now) { return !!(s && s.g && s.g.st !== "gone" && s.g.pl.some((x) => x && now - x.last <= GONE_MS)); }
function events(s, p, after) { return s.log.filter((e) => e.s > after && (e.to === -1 || e.to === p)).map((e) => ({ s: e.s, m: e.m })); }

// Read, change, write with a version check; retry when another player wrote first.
async function act(db, code, fn) {
  for (let i = 0; i < 6; i++) {
    const now = Date.now();
    const cur = await load(db, code);
    const out = fn(cur, now);
    if (!out.save) return out.res;
    if (await store(db, code, cur ? cur.ver : 0, out.save, now)) return out.res;
    await new Promise((r) => setTimeout(r, 20 + Math.random() * 60));
  }
  return { err: "retry" };
}

async function handle(db, code, body) {
  const op = body.op;
  if (op === "join") {
    const create = !!body.create;
    return act(db, code, (cur, now) => {
      let s = cur && cur.s;
      if (create) {
        if (live(s, now)) return { res: { err: "busy" } };
        const seq = s ? s.seq : 0;   // keep counting up so an old client never mistakes new messages for old ones
        s = { seq, log: [], g: { host: 0, pl: [null, null, null, null], st: "lobby", r: -1, n: 0, q: null, ok: [], done: false, until: 0, used: [] } };
      } else {
        if (!live(s, now)) return { res: { err: "noroom" } };
        new Game(s).tick(now);
        if (s.g.st !== "lobby" && !(s.g.st === "game" && s.g.mode === "plaza")) return { res: { err: "started" } };
      }
      const p = s.g.pl.findIndex((x) => !x);
      if (p < 0) return { res: { err: "full" } };
      const t = tok();
      const start = s.seq;
      s.g.pl[p] = { av: {}, sc: 0, at: 0, tok: t, last: now };
      const G = new Game(s);
      G.emit({ t: "hi", p }, p);
      G.lobby();
      if (s.g.st === "game") G.emit({ t: "gstart", mode: s.g.mode }, p);   // the plaza is always open: walk right in
      return { save: s, res: { p, tok: t, ev: events(s, p, start), after: s.seq } };
    });
  }
  const p = body.p | 0, t = String(body.tok || ""), after = Number(body.after) || 0;
  if (p < 0 || p > 3) return { err: "bad" };
  return act(db, code, (cur, now) => {
    const s = cur && cur.s;
    const me = s && s.g.pl[p];
    if (!me || me.tok !== t) return { res: { gone: true } };
    const G = new Game(s);
    if (op === "bye") { me.last = 0; G.tick(now); return { save: s, res: { ok: true } }; }
    if (now - me.last > 2500) { me.last = now; G.dirty = true; }
    G.tick(now);
    if (!s.g.pl[p]) return { save: s, res: { gone: true } };
    if (op === "send") G.msg(p, body.m, now);
    const res = { ev: events(s, p, after), after: s.seq };
    return G.dirty ? { save: s, res } : { res };
  });
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    const origin = req.headers.get("Origin") || "";
    if (!okOrigin(origin)) return new Response("no", { status: 403 });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
    if (u.pathname === "/" || u.pathname === "/ping") return new Response("ok", { headers: { "Cache-Control": "no-store", ...cors(origin) } });
    const m = u.pathname.match(/^\/r\/(\d{4})$/);
    if (!m) return new Response("not found", { status: 404, headers: cors(origin) });
    if (req.method !== "POST") return new Response("post only", { status: 405, headers: cors(origin) });
    const raw = await req.text();
    if (raw.length > 1500) return json({ err: "bad" }, origin, 400);
    let body; try { body = JSON.parse(raw); } catch (e) { return json({ err: "bad" }, origin, 400); }
    if (!body || typeof body !== "object") return json({ err: "bad" }, origin, 400);
    if (!env.DB) return json({ err: "nodb" }, origin, 503);
    await setup(env.DB);
    if (Math.random() < 0.01) await env.DB.prepare("DELETE FROM rooms WHERE updated < ?").bind(Date.now() - 86400000).run();
    return json(await handle(env.DB, m[1], body), origin);
  },
};
