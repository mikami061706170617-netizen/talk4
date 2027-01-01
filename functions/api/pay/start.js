import { PLANS, config, signature, post, post2 } from "../../_flitt.js";

// GET /api/pay/start?plan=standard&cycle=month&l=ja → Flitt の支払いページへ
export async function onRequestGet({ request, env }) {
  const u = new URL(request.url);
  const plan = u.searchParams.get("plan");
  const cycle = u.searchParams.get("cycle") === "year" ? "year" : "month";
  const lang = ["en", "ka", "ru"].includes(u.searchParams.get("l")) ? u.searchParams.get("l") : "en";
  const p = PLANS[plan];
  const cfg = config(env, new URL(request.url).hostname);
  if (!cfg.enabled) return new Response("payment is not set up", { status: 503 });
  if (!p) return new Response("unknown plan", { status: 400 });
  if (!cfg.codeSecret) return new Response("T4_CODE_SECRET is not set", { status: 500 });
  const price = p[cycle] * 100;
  const setup = cycle === "year" ? 0 : 5900; // 月払いは最初だけ設定 $59（年払いは込み）
  const next = new Date(); next.setUTCMonth(next.getUTCMonth() + (cycle === "year" ? 12 : 1));
  const startTime = next.toISOString().slice(0, 19).replace("T", " "); // 2回目の引き落としは1か月（1年）後から
  const orderId = `t4_${plan}_${cycle === "year" ? "y" : "m"}_${Date.now()}_${crypto.randomUUID().replace(/-/g, "").slice(0, 8)}`;
  const req = {
    order_id: orderId,
    merchant_id: cfg.merchantId,
    order_desc: `Talk4 ${p.name} (${cycle === "year" ? "yearly" : "monthly"})`,
    amount: price + setup,
    currency: cfg.currency,
    lang,
    response_url: `${u.origin}/api/pay/back${u.searchParams.get("ui") === "ja" ? "?l=ja" : ""}`,
    server_callback_url: `${u.origin}/api/pay/callback`,
    subscription: "Y",
    recurring_data: { amount: price, period: "month", every: cycle === "year" ? 12 : 1, start_time: startTime, quantity: cycle === "year" ? 10 : 120, state: "shown_readonly", readonly: "Y" },
  };
  const mode = (!cfg.live && u.searchParams.get("sig")) || "v2";
  if (!cfg.live && u.searchParams.get("plain")) { delete req.subscription; delete req.recurring_data; }
  let res;
  if (mode === "v2" && req.recurring_data) res = await post2("checkout/url/", req, cfg.secret);
  else { req.signature = await signature(req, cfg.secret, mode); res = await post("checkout/url/", req); }
  if (res.checkout_url && res.response_status !== "failure") return Response.redirect(res.checkout_url, 303);
  return new Response(`Payment page could not be opened: ${res.error_message || "error"} (${res.error_code || ""})` + (cfg.live ? "" : "\n" + JSON.stringify(res)), { status: 502, headers: { "content-type": "text/plain; charset=utf-8" } });
}
