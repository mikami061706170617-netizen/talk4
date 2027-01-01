import { config, unwrap, readBody, parseOrder, shopCode, cancelToken, paidUntil } from "../../_flitt.js";

// Flitt の支払いページから戻ってくる所（POST）。署名を確かめて結果の画面へ。
async function handle({ request, env }) {
  const cfg = config(env, new URL(request.url).hostname);
  if (!cfg.enabled) return new Response("payment is not set up", { status: 503 });
  const u = new URL(request.url);
  const body = await unwrap(request.method === "POST" ? await readBody(request) : Object.fromEntries([...u.searchParams].filter(([k]) => k !== "l")), cfg.secret);
  const go = (q) => Response.redirect(`${u.origin}/paid.html${u.searchParams.get("l") === "ja" ? "?l=ja" : ""}#${new URLSearchParams(q)}`, 303);
  if (!body) return go({ s: "error" });
  const ord = parseOrder(body.order_id);
  if (!ord) return go({ s: "error" });
  const status = String(body.order_status || "");
  if (status !== "approved") return go({ s: status === "declined" ? "declined" : status === "processing" || status === "created" ? "pending" : "cancelled" });
  const code = await shopCode(cfg.codeSecret, body.order_id);
  if (cfg.kv) {
    const prev = JSON.parse((await cfg.kv.get("code:" + code)) || "null");
    if (!prev) await cfg.kv.put("code:" + code, JSON.stringify({ order: body.order_id, plan: ord.plan, cycle: ord.cycle, until: paidUntil(ord.cycle), card: body.masked_card || "", at: new Date().toISOString() }));
  }
  return go({ s: "ok", code, plan: ord.plan, cycle: ord.cycle, o: body.order_id, t: await cancelToken(cfg.codeSecret, body.order_id), test: cfg.live ? "" : "1" });
}
export const onRequestPost = handle;
export const onRequestGet = handle;
