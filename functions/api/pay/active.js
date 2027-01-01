import { config } from "../../_flitt.js";

// GET /api/pay/active?code=T4P-XXXX-XXXX → { active, plan, until }（中継が使う）
export async function onRequestGet({ request, env }) {
  const cfg = config(env, new URL(request.url).hostname);
  if (!cfg.enabled) return new Response("payment is not set up", { status: 503 });
  const code = (new URL(request.url).searchParams.get("code") || "").toUpperCase();
  if (!/^T4P-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(code)) return Response.json({ active: false });
  if (!cfg.kv) return Response.json({ active: false, error: "no_store" });
  const rec = JSON.parse((await cfg.kv.get("code:" + code)) || "null");
  const today = new Date().toISOString().slice(0, 10);
  return Response.json(rec ? { active: rec.until >= today, plan: rec.plan, until: rec.until, cancelled: !!rec.cancelled } : { active: false });
}
