import { config, signature, post, cancelToken, shopCode } from "../../_flitt.js";

// POST /api/pay/cancel {o, t} → 次からの引き落としを止める（払った期間の終わりまでは使える）
export async function onRequestPost({ request, env }) {
  const cfg = config(env, new URL(request.url).hostname);
  if (!cfg.enabled) return new Response("payment is not set up", { status: 503 });
  const { o, t } = await request.json().catch(() => ({}));
  if (!o || !t || t !== (await cancelToken(cfg.codeSecret, o))) return Response.json({ ok: false, error: "bad_link" }, { status: 400 });
  const req = { order_id: o, merchant_id: cfg.merchantId, action: "stop" };
  req.signature = await signature(req, cfg.secret);
  const res = await post("subscription", req);
  const ok = res.response_status === "success" && res.status === "disabled";
  if (ok && cfg.kv) {
    const code = await shopCode(cfg.codeSecret, o);
    const prev = JSON.parse((await cfg.kv.get("code:" + code)) || "null");
    if (prev) { prev.cancelled = new Date().toISOString(); await cfg.kv.put("code:" + code, JSON.stringify(prev)); }
  }
  return Response.json({ ok, status: res.status || "", error: res.error_message || "" });
}
