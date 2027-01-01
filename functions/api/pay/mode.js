import { config } from "../../_flitt.js";
// 支払い画面が「テスト中」かどうかを知るため
export const onRequestGet = ({ env, request }) => { const c = config(env, new URL(request.url).hostname); return Response.json({ flitt: c.enabled, live: c.live, currency: c.currency }); };
