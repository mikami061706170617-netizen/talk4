import { config } from "../../_flitt.js";
// 支払い画面が「テスト中」かどうかを知るため
export const onRequestGet = ({ env }) => { const c = config(env); return Response.json({ flitt: true, live: c.live, currency: c.currency }); };
