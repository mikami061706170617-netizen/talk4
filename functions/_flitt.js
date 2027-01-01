// Talk4 の支払い（Flitt）。Cloudflare Pages Functions で動く。
// 本物の店の番号と鍵は Cloudflare の画面で三上さんが入れる（このファイルには書かない）:
//   FLITT_MERCHANT_ID / FLITT_SECRET_KEY … Flitt の管理画面の番号と Payment key
//   T4_CODE_SECRET … お店のコードを作るための合言葉（長い文字列なら何でもよい）
//   FLITT_CURRENCY … USD（既定）か GEL
// どれも無いときは Flitt の公開テスト用の店（1549901 / test）で動く。お金は動かない。
// 支払いの記録（何日まで使えるか）は、KV「T4PAY」がつないであれば残す。

export const API = "https://pay.flitt.com/api";
const TEST = { merchantId: "1549901", secret: "test" };

export const PLANS = {
  light:    { name: "Light",    month: 19, year: 228 },
  standard: { name: "Standard", month: 39, year: 468 },
  premium:  { name: "Premium",  month: 79, year: 948 },
};

// host: テスト用の店は試しの場所（*.pages.dev）だけで使う。本番のアドレスで鍵がないときは支払いを出さない。
export function config(env, host = "") {
  const id = (env.FLITT_MERCHANT_ID || "").trim();
  const key = (env.FLITT_SECRET_KEY || "").trim();
  const live = !!(id && key);
  const testOk = /\.pages\.dev$/.test(host) || env.FLITT_TEST === "1";
  return {
    live,
    enabled: live || testOk,
    merchantId: live ? id : TEST.merchantId,
    secret: live ? key : TEST.secret,
    codeSecret: (env.T4_CODE_SECRET || "").trim() || (live ? "" : "talk4-test-only"),
    currency: (env.FLITT_CURRENCY || "USD").trim().toUpperCase(),
    kv: env.T4PAY || null,
  };
}

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

// Flitt の署名: 鍵 | 空でない値（入れ子でないもの）を名前のABC順に | でつなぎ SHA1
export async function signature(params, secret, mode = "skip") {
  const flat = (v) => typeof v !== "object" || v === null ? v
    : mode === "json" ? JSON.stringify(v)
    : mode === "flat" ? Object.keys(v).sort().map((k) => v[k]).filter((x) => x !== "" && x != null).join("|")
    : undefined;
  params = Object.fromEntries(Object.entries(params).map(([k, v]) => [k, flat(v)]));
  const vals = Object.keys(params)
    .filter((k) => k !== "signature" && k !== "response_signature_string")
    .sort()
    .map((k) => params[k])
    .filter((v) => v !== undefined && v !== null && typeof v !== "object" && String(v) !== "")
    .map(String);
  return hex(await crypto.subtle.digest("SHA-1", new TextEncoder().encode([secret, ...vals].join("|"))));
}

// 2.0 の形で届いたもの（data が base64）は、署名を確かめてから中身を取り出す。確かめられなければ null
export async function unwrap(body, secret) {
  if (!body) return null;
  if (body.data && (body.version === "2.0" || !body.order_id)) {
    const sig = hex(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(secret + "|" + body.data)));
    if (sig !== body.signature) return null;
    try { const inner = JSON.parse(decodeURIComponent(escape(atob(body.data)))); return inner.order || inner; } catch { return null; }
  }
  return (await verify(body, secret)) ? body : null;
}

export async function verify(params, secret) {
  const s = typeof params.signature === "string" ? params.signature : "";
  return s.length === 40 && s === (await signature(params, secret));
}

async function hmac(secret, text) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(text)));
}

const ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 0/O・1/I を除いた 32 文字（読み間違い防止）
// 支払いの注文番号から、お店のコード（T4P-XXXX-XXXX）を作る。同じ注文からは毎回同じコード。
export async function shopCode(codeSecret, orderId) {
  const b = await hmac(codeSecret, "code:" + orderId);
  let s = "";
  for (let i = 0; i < 8; i++) s += ABC[b[i] % 32];
  return `T4P-${s.slice(0, 4)}-${s.slice(4)}`;
}
// 解約リンクの合言葉（注文番号を知っているだけでは解約できないように）
export async function cancelToken(codeSecret, orderId) {
  return hex(await hmac(codeSecret, "cancel:" + orderId)).slice(0, 24);
}

// order_id: t4_<plan>_<m|y>_<時刻>_<乱数>
export function parseOrder(id) {
  const m = /^t4_(light|standard|premium)_(m|y)_(\d{10,13})_[a-z0-9]{4,12}$/.exec(String(id || ""));
  return m ? { plan: m[1], cycle: m[2] === "y" ? "year" : "month" } : null;
}

export async function post(path, request) {
  const r = await fetch(`${API}/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ request }) });
  const d = await r.json().catch(() => null);
  return (d && d.response) || { response_status: "failure", error_message: `http_${r.status}` };
}

// 入れ子のデータ（毎月払いの設定）があるときは Flitt の「2.0」の送り方（中身を base64 にして署名）
export async function post2(path, order, secret) {
  const data = btoa(unescape(encodeURIComponent(JSON.stringify({ order }))));
  const sig = hex(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(secret + "|" + data)));
  const r = await fetch(`${API}/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ request: { version: "2.0", data, signature: sig } }) });
  const d = await r.json().catch(() => null);
  const res = (d && d.response) || { response_status: "failure", error_message: `http_${r.status}` };
  if (res.data) { try { const inner = JSON.parse(decodeURIComponent(escape(atob(res.data)))); return { ...res, ...(inner.order || inner) }; } catch {} }
  return res;
}

export async function readBody(request) {
  const type = request.headers.get("content-type") || "";
  try {
    if (type.includes("json")) {
      const d = await request.json();
      return (d && (d.response || d)) || null;
    }
    const f = await request.formData();
    const o = {};
    for (const [k, v] of f.entries()) o[k] = typeof v === "string" ? v : "";
    return o;
  } catch { return null; }
}

// 1回払えたら、何日まで使えるかを伸ばす（3日の余裕つき）
export function paidUntil(cycle, from = Date.now()) {
  const d = new Date(from);
  if (cycle === "year") d.setUTCFullYear(d.getUTCFullYear() + 1); else d.setUTCMonth(d.getUTCMonth() + 1);
  d.setUTCDate(d.getUTCDate() + 3);
  return d.toISOString().slice(0, 10);
}
