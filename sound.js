// Talk4 kids sound: original background music made in code (no recordings, no borrowed tunes),
// one shared audio engine for music and sound effects, and the switches for both.
// After the microphone has been used, phones (iPhone especially) can play crackly noise through an
// audio engine that was made before; so the engine is rebuilt after every listen.
const AC = window.AudioContext || window.webkitAudioContext;
let ctx = null, gen = -1, micGen = 0, musicBus = null, sfxBus = null, noiseBuf = null;
let cfg = { bgm: true, sfx: true, vol: .6 }, onSave = null;
let theme = null, timer = null, nextT = 0, step = 0, song = null, duckUntil = 0, holdN = 0;

export function init(o, save) { cfg = o || cfg; for (const [k, v] of Object.entries({ bgm: true, sfx: true, vol: .6 })) if (typeof cfg[k] !== typeof v) cfg[k] = v; onSave = save; return cfg; }
export const settings = () => cfg;

function build() {
  if (!AC) return null;
  try { ctx?.close(); } catch {}
  ctx = new AC(); gen = micGen;
  musicBus = ctx.createGain(); sfxBus = ctx.createGain();
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = .01; comp.release.value = .2;
  musicBus.connect(comp); sfxBus.connect(comp); comp.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * .5, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  levels(true); nextT = ctx.currentTime + .1;
  return ctx;
}
// the shared engine (made again if the microphone was used since it was made)
// (a stale engine is only swapped during a tap, because phones start a new one silent otherwise)
export function audio() { const tap = navigator.userActivation ? navigator.userActivation.isActive : true;
  if (!ctx || ctx.state === "closed" || (gen !== micGen && tap)) build(); return ctx; }
export function sfxDest() { audio(); return sfxBus; }
export const sfxOff = () => !cfg.sfx;
export function resume() { const c = audio(); if (c && c.state === "suspended") c.resume().catch(() => {}); if (theme && cfg.bgm) run(); }
// the microphone is about to listen: music goes quiet so the words are heard clearly
export function hold(on) { holdN = Math.max(0, holdN + (on ? 1 : -1)); if (!on) micGen++; if (ctx) { levels(); if (!holdN && theme && cfg.bgm) run(); } }
export function duck(sec = 2) { duckUntil = Math.max(duckUntil, performance.now() + sec * 1000); levels(); setTimeout(levels, sec * 1000 + 30); }
function levels(now) {
  if (!ctx) return; const t = ctx.currentTime, m = holdN ? 0 : cfg.bgm ? cfg.vol * .42 * (performance.now() < duckUntil ? .28 : 1) : 0;
  try { musicBus.gain.cancelScheduledValues(t); musicBus.gain.setTargetAtTime(m, t, now ? .001 : .12); sfxBus.gain.setValueAtTime(cfg.sfx ? .55 + cfg.vol * .6 : 0, t); } catch {}
}
export function set(k, v) { cfg[k] = v; onSave?.(); levels(); if (k === "bgm") { if (v && theme) { audio(); run(); } else if (!v) halt(); } }
export function toggleBgm() { set("bgm", !cfg.bgm); return cfg.bgm; }

/* ---------- songs: each place has its own key, speed, chords and instruments ---------- */
const MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 10], DOR = [0, 2, 3, 5, 7, 9, 10], LYD = [0, 2, 4, 6, 7, 9, 11], MIX = [0, 2, 4, 5, 7, 9, 10];
// prog: scale degrees (0-based) of each bar's chord; lead/pad/bass: instrument; beat: drum style
const THEMES = {
  town:   { bpm: 108, root: 60, sc: MAJ, prog: [0, 5, 3, 4, 0, 5, 1, 4], lead: "bell", pad: "soft", bass: "round", beat: "bounce" },
  island: { bpm: 116, root: 62, sc: MAJ, prog: [0, 3, 4, 0, 5, 3, 4, 4], lead: "pluck", pad: "soft", bass: "round", beat: "bounce" },
  plaza:  { bpm: 124, root: 65, sc: MAJ, prog: [0, 3, 4, 0, 0, 3, 4, 4], lead: "toy", pad: "organ", bass: "round", beat: "festival" },
  water:  { bpm: 130, root: 67, sc: MAJ, prog: [0, 4, 5, 3, 0, 4, 3, 4], lead: "pluck", pad: "soft", bass: "pop", beat: "dance" },
  car:    { bpm: 146, root: 64, sc: MIN, prog: [0, 5, 6, 0, 0, 5, 6, 4], lead: "lead", pad: "saw", bass: "pop", beat: "drive" },
  food:   { bpm: 98, root: 63, sc: MAJ, prog: [1, 4, 0, 5, 1, 4, 0, 0], lead: "bell", pad: "ep", bass: "walk", beat: "swing", sev: true },
  adv:    { bpm: 112, root: 62, sc: DOR, prog: [0, 6, 5, 6, 0, 6, 3, 4], lead: "flute", pad: "strings", bass: "round", beat: "march" },
  pirate: { bpm: 132, root: 57, sc: MIN, prog: [0, 3, 4, 0, 0, 6, 4, 0], lead: "squeeze", pad: "organ", bass: "pop", beat: "shanty", six: true },
  space:  { bpm: 100, root: 60, sc: LYD, prog: [0, 1, 0, 1, 5, 4, 1, 1], lead: "glass", pad: "space", bass: "sub", beat: "pulse", arp: true },
  ghost:  { bpm: 104, root: 57, sc: MIN, prog: [0, 5, 3, 4, 0, 5, 1, 4], lead: "theremin", pad: "strings", bass: "pizz", beat: "tiptoe" },
  dino:   { bpm: 118, root: 55, sc: MIX, prog: [0, 6, 3, 0, 0, 6, 3, 4], lead: "marimba", pad: "soft", bass: "round", beat: "jungle" },
  win:    { bpm: 128, root: 60, sc: MAJ, prog: [0, 3, 4, 0, 5, 3, 4, 0], lead: "toy", pad: "organ", bass: "pop", beat: "festival" },
};
function rng(seed) { let s = 0; for (const c of seed) s = (s * 31 + c.charCodeAt(0)) >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
// a short tune: phrase A, A with a new ending, B, then A again ending at home; notes come from the chord on strong beats
function compose(name, T) {
  const r = rng(name + "♪"), per = T.six ? 6 : 8, deg = n => T.sc[((n % 7) + 7) % 7] + 12 * Math.floor(n / 7);
  const chordOf = b => { const c = T.prog[b % T.prog.length]; return [c, c + 2, c + 4]; };
  const rhythm = () => { const p = []; for (let i = 0; i < per; i++) p.push(i === 0 || (i % 2 === 0 ? r() < .78 : r() < .32)); return p; };
  const bar = (b, last) => { const ch = chordOf(b), rh = rhythm(), notes = []; let cur = ch[Math.floor(r() * 3)] + 7;
    for (let i = 0; i < per; i++) { if (!rh[i]) { notes.push(null); continue; }
      if (i % (T.six ? 3 : 4) === 0) { const tgt = ch.map(x => x + 7).concat(ch.map(x => x + 14)); cur = tgt.reduce((a, x) => Math.abs(x - cur) < Math.abs(a - cur) ? x : a, tgt[0]); }
      else cur += [-2, -1, -1, 1, 1, 2][Math.floor(r() * 6)];
      cur = Math.max(4, Math.min(17, cur)); notes.push(cur); }
    if (last) { notes.fill(null, per - 2); notes[per - 2] = 7; } return notes; };
  const A = [bar(0), bar(1)], A2 = [A[0], bar(3)], B = [bar(4), bar(5)], A3 = [A[0], bar(7, true)];
  return { per, mel: [...A, ...A2, ...B, ...A3].map(b => b.map(n => n == null ? null : T.root + deg(n))), chord: b => chordOf(b).map(n => T.root + deg(n) - 12), deg };
}

const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function tone(t, f, dur, kind, vel = 1) {
  const o = ctx.createOscillator(), g = ctx.createGain(); let out = g;
  const P = { bell: ["sine", .002, .9, .18], pluck: ["triangle", .003, .32, .2], toy: ["square", .004, .28, .07], lead: ["sawtooth", .01, .7, .06], flute: ["sine", .05, 1.1, .17],
    squeeze: ["sawtooth", .03, .9, .055], glass: ["sine", .004, 1.4, .13], theremin: ["sine", .08, 1.2, .15], marimba: ["sine", .002, .25, .26],
    soft: ["triangle", .2, 2.2, .04], organ: ["square", .02, 1.4, .018], ep: ["sine", .01, 1.6, .06], saw: ["sawtooth", .05, 1.5, .02], strings: ["sawtooth", .35, 2.4, .022], space: ["sine", .6, 3.2, .05],
    round: ["triangle", .01, .5, .2], pop: ["square", .005, .22, .08], walk: ["triangle", .01, .4, .2], sub: ["sine", .02, .9, .22], pizz: ["triangle", .002, .18, .22] }[kind] || ["sine", .01, .5, .1];
  o.type = P[0]; o.frequency.setValueAtTime(f, t);
  if (kind === "theremin" || kind === "flute") { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 5.5; lg.gain.value = f * (kind === "theremin" ? .018 : .006); l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur + P[2]); }
  if (kind === "marimba" || kind === "bell" || kind === "glass") { const o2 = ctx.createOscillator(), g2 = ctx.createGain(); o2.type = "sine"; o2.frequency.value = f * (kind === "marimba" ? 4 : 3); g2.gain.setValueAtTime(.0001, t); g2.gain.exponentialRampToValueAtTime(P[3] * vel * .25, t + .004); g2.gain.exponentialRampToValueAtTime(.0001, t + .12); o2.connect(g2).connect(musicBus); o2.start(t); o2.stop(t + .15); }
  if (/saw|square/.test(P[0])) { const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = kind === "lead" ? 2400 : kind === "squeeze" ? 1800 : 1400; lp.Q.value = .7; g.connect(lp); out = lp; }
  const len = Math.max(dur, .05), rel = P[2];
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(P[3] * vel, t + P[1]);
  g.gain.setTargetAtTime(.0001, t + Math.min(len, P[1] + .02), rel / 4);
  o.connect(g); out.connect(musicBus); o.start(t); o.stop(t + len + rel + .1);
}
function drum(t, k, vel = 1) {
  if (k === "kick" || k === "tom") { const o = ctx.createOscillator(), g = ctx.createGain(), f0 = k === "kick" ? 140 : 210; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(k === "kick" ? 45 : 90, t + .18);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.5 * vel, t + .005); g.gain.exponentialRampToValueAtTime(.0001, t + (k === "kick" ? .3 : .25)); o.connect(g).connect(musicBus); o.start(t); o.stop(t + .35); return; }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf;
  const D = { snare: ["bandpass", 1800, .14, .22], hat: ["highpass", 7500, .035, .07], shk: ["highpass", 5000, .06, .06], clap: ["bandpass", 1300, .09, .2] }[k];
  f.type = D[0]; f.frequency.value = D[1]; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(D[3] * vel, t + .003); g.gain.exponentialRampToValueAtTime(.0001, t + D[2]);
  s.connect(f).connect(g).connect(musicBus); s.start(t, Math.random() * .3); s.stop(t + D[2] + .02);
}
const BEATS = {   // per step (8 per bar, or 6 in the shanty): which drums
  bounce:   ["kick hat", "hat", "snare hat", "hat", "kick hat", "kick hat", "snare hat", "hat"],
  festival: ["kick", "hat", "snare clap", "hat", "kick", "hat kick", "snare clap", "hat"],
  dance:    ["kick hat", "hat", "kick snare", "hat", "kick hat", "hat", "kick snare", "hat shk"],
  drive:    ["kick hat", "hat", "snare kick", "hat", "kick hat", "hat kick", "snare", "hat"],
  swing:    ["kick shk", "", "shk", "snare", "kick shk", "", "shk", "snare"],
  march:    ["kick", "", "snare", "snare", "kick", "", "snare", "tom"],
  shanty:   ["kick", "hat", "hat", "snare", "hat", "hat"],
  pulse:    ["kick", "", "hat", "", "kick", "", "hat", "shk"],
  tiptoe:   ["kick", "", "shk", "", "tom", "", "shk", "shk"],
  jungle:   ["kick tom", "shk", "tom", "shk", "kick", "tom shk", "tom", "shk"],
};
function sched() {
  if (!ctx || !song || !cfg.bgm) return;
  const T = THEMES[theme], spb = 60 / T.bpm / 2 * (T.six ? 4 / 3 : 1);   // seconds per step (eighth notes)
  if (nextT < ctx.currentTime - .2) nextT = ctx.currentTime + .05;
  while (nextT < ctx.currentTime + .3) {
    const per = song.per, b = Math.floor(step / per) % 8, i = step % per, t = nextT, loop = Math.floor(step / (per * 8));
    const swing = T.beat === "swing" && i % 2 ? spb * .33 : 0, tt = t + swing;
    const n = song.mel[b][i]; if (n != null) { let len = spb * .9; for (let j = i + 1; j < per && song.mel[b][j] == null; j++) len += spb; tone(tt, mtof(n + (loop % 2 && b >= 4 && b < 6 ? 12 : 0)), Math.min(len, spb * 3), T.lead, .9); }
    const ch = song.chord(b);
    if (i === 0) { for (const m of ch) tone(t, mtof(m + 12), spb * per * .95, T.pad, .8); if (T.sev) tone(t, mtof(ch[2] + 15), spb * per * .9, T.pad, .5); }
    const bassStep = T.bass === "walk" ? i % 2 === 0 : T.six ? i % 3 === 0 : i % 4 === 0 || (i === 6 && T.bass === "pop");
    if (bassStep) tone(tt, mtof(ch[T.bass === "walk" ? [0, 1, 2, 1][i / 2 | 0] : (T.six && i === 3) ? 2 : 0] - 12), spb * (T.bass === "pizz" ? .4 : 1.6), T.bass, .9);
    if (T.arp) tone(t, mtof(ch[i % 3] + 24), spb * .6, "glass", .35);
    if (loop > 0 || b > 0) for (const k of (BEATS[T.beat]?.[i] || "").split(" ").filter(Boolean)) drum(tt, k, i === 0 ? 1 : .8);
    nextT += spb; step++;
  }
}
function run() { if (!ctx || timer || !theme) return; if (ctx.state === "suspended") ctx.resume().catch(() => {}); nextT = Math.max(nextT, ctx.currentTime + .08); timer = setInterval(sched, 60); sched(); }
function halt() { clearInterval(timer); timer = null; }
// play a place's music (keeps going if it is already that one)
export function play(name) {
  if (!THEMES[name]) name = "town";
  if (name === theme && timer) return; halt(); theme = name; song = compose(name, THEMES[name]); step = 0;
  if (!cfg.bgm || !AC) return; audio(); levels(); run();
}
export function stop() { halt(); theme = null; }
export const now = () => theme;
document.addEventListener("visibilitychange", () => { if (document.hidden) { halt(); try { ctx?.suspend(); } catch {} } else if (theme && cfg.bgm && ctx) { ctx.resume().catch(() => {}); run(); } });
// a quick ding/whoosh through the same engine (for code that has no sound of its own)
export function blip(freqs, type = "triangle", vol = .15, each = .08) {
  if (!cfg.sfx) return; const c = audio(); if (!c) return; const t = c.currentTime;
  freqs.forEach((f, k) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(.0001, t + k * each); g.gain.exponentialRampToValueAtTime(vol, t + k * each + .01); g.gain.exponentialRampToValueAtTime(.0001, t + k * each + .16); o.connect(g).connect(sfxBus); o.start(t + k * each); o.stop(t + k * each + .2); });
}
