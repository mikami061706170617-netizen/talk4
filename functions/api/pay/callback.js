import { config, unwrap, readBody, parseOrder, shopCode, paidUntil } from "../../_flitt.js";

// Flitt からの知らせ（最初の支払いと、毎月・毎年の引き落とし）。払えたら使える期限を伸ばす。
export async function onRequestPost({ request, env }) {
  const cfg = config(env, new URL(request.url).hostname);
  if (!cfg.enabled) return new Response("payment is not set up", { status: 503 });
  const body = await unwrap(await readBody(request), cfg.secret);
  if (!body) return new Response("bad signature", { status: 400 });
  const root = String(body.parent_order_id || body.order_id || "");
  const ord = parseOrder(root);
  if (!ord) return new Response("ok");
  if (body.order_status === "approved" && cfg.kv) {
    const code = await shopCode(cfg.codeSecret, root);
    const prev = JSON.parse((await cfg.kv.get("code:" + code)) || "null") || { order: root, plan: ord.plan, cycle: ord.cycle };
    const until = paidUntil(ord.cycle);
    if (!prev.until || prev.until < until) prev.until = until;
    prev.last = new Date().toISOString();
    await cfg.kv.put("code:" + code, JSON.stringify(prev));
  }
  return new Response("ok");
}
