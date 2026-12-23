// Talk4 kids action scenes (original designs): water-gun ghost battle, word car race, restaurant, adventure.
// Every scene teaches words: hear a word, act on the matching picture. A power bar runs out on mistakes → try again.
import { THREE, makeKit } from "./kit3d.js?v=1";

const V3 = THREE.Vector3;
let RUN = null;
export function stopScene() { if (RUN) RUN.stop(); RUN = null; }

// short phrases in every language (voiced), with a Japanese reading for the fixed part
const PH = {
  please: { en: w => `${w}, please!`, ja: w => `${w} ください！`, ru: w => `${w}, пожалуйста!`, ka: w => `${w}, თუ შეიძლება!`, ko: w => `${w} 주세요!`, zh: w => `请给我${w}！` },
  what: { en: "What would you like?", ja: "なにに しますか？", ru: "Что вы хотите?", ka: "რას ინებებთ?", ko: "뭐 드릴까요?", zh: "你要什么？" },
  thanks: { en: "Thank you!", ja: "ありがとう！", ru: "Спасибо!", ka: "გმადლობთ!", ko: "감사합니다!", zh: "谢谢！" },
  yummy: { en: "Yummy!", ja: "おいしい！", ru: "Вкусно!", ka: "გემრიელია!", ko: "맛있어요!", zh: "好吃！" },
  no: { en: "No!", ja: "ちがうよ！", ru: "Нет!", ka: "არა!", ko: "아니요!", zh: "不对！" },
  hello: { en: "Hello!", ja: "こんにちは！", ru: "Привет!", ka: "გამარჯობა!", ko: "안녕하세요!", zh: "你好！" },
  play: { en: "Let's play!", ja: "あそぼう！", ru: "Давай играть!", ka: "მოდი ვითამაშოთ!", ko: "같이 놀자!", zh: "一起玩吧！" },
  nice: { en: "Nice!", ja: "いいね！", ru: "Классно!", ka: "მაგარია!", ko: "좋아!", zh: "太棒了！" },
  bye: { en: "Bye-bye!", ja: "バイバイ！", ru: "Пока!", ka: "ნახვამდის!", ko: "안녕!", zh: "拜拜！" },
  go: { en: "Ready, go!", ja: "よーい、どん！", ru: "Внимание, марш!", ka: "მზად, წავედით!", ko: "준비, 출발!", zh: "预备，开始！" },
};
const PK = {   // katakana for the fixed part (shown only to Japanese speakers)
  please: { en: "プリーズ", ru: "パジャールスタ", ka: "トゥ シェイズレバ", ko: "ジュセヨ", zh: "チン ゲイ ウォ" },
  what: { en: "ワット ウッジュー ライク？", ru: "シト ヴィ ハチーチェ？", ka: "ラス イネベブト？", ko: "ムォ ドゥリルカヨ？", zh: "ニー ヤオ シェンマ？" },
  thanks: { en: "サンキュー", ru: "スパシーバ", ka: "グマドロブト", ko: "カムサハムニダ", zh: "シェイシェイ" },
  yummy: { en: "ヤミー", ru: "フクースナ", ka: "ゲムリエリア", ko: "マシッソヨ", zh: "ハオチー" },
  no: { en: "ノー", ru: "ニェット", ka: "アラ", ko: "アニヨ", zh: "ブードゥイ" },
  hello: { en: "ハロー", ru: "プリヴェート", ka: "ガマルジョバ", ko: "アンニョンハセヨ", zh: "ニーハオ" },
  play: { en: "レッツ プレイ", ru: "ダヴァイ イグラーチ", ka: "モディ ヴィタマショト", ko: "カチ ノルジャ", zh: "イーチー ワン バ" },
  nice: { en: "ナイス", ru: "クラースナ", ka: "マガリア", ko: "チョア", zh: "タイ バン ラ" },
  bye: { en: "バイバイ", ru: "パカー", ka: "ナフヴァムディス", ko: "アンニョン", zh: "バイバイ" },
};
const GL = {   // what the phrase means, for the child
  please: { ja: "〜を ください", en: "… please" }, what: { ja: "なにに しますか？", en: "What would you like?" }, thanks: { ja: "ありがとう", en: "Thank you" },
  yummy: { ja: "おいしい", en: "Yummy" }, no: { ja: "ちがうよ", en: "No" },
  hello: { ja: "こんにちは", en: "Hello" }, play: { ja: "あそぼう", en: "Let's play" }, nice: { ja: "いいね", en: "Nice" }, bye: { ja: "バイバイ", en: "Bye-bye" },
};

export function startScene(X, kind) {
  stopScene();
  const { h, T, S } = X, lang = S.target, z = X.kz(), av = X.myAv();
  const K = makeKit(X); if (!K) return false;
  const { wrap, renderer, scene, cam, sun, M, rbox, mesh, tex, emojiSprite, labelSprite, makeAvatar } = K;
  const ph = (k, w) => { const f = PH[k][lang] || PH[k].en; return typeof f === "function" ? f(w) : f; };
  const phKana = (k, w) => { if (S.mine !== "ja" || lang === "ja") return ""; const r = w ? X.reading(w, lang) : ""; const p = PK[k]?.[lang] || "";
    return k === "please" ? (lang === "zh" ? `${p} ${r}` : `${r} ${p}`).trim() : p; };
  const say = (txt, slow) => { X.unlockAudio(); X.say(txt, lang, slow); };

  /* ---------- common: words, avatar, particles, sounds ---------- */
  S.kw = S.kw || {};
  const pool = (cats, n) => X.KW.filter(w => !cats || cats.includes(w.c)).map(w => [w, (S.kw[X.keyOf(w, lang)] || 0) + Math.random() * 2]).sort((a, b) => a[1] - b[1]).slice(0, n).map(x => x[0]);
  const others = (w, n, cats) => shuffle(X.KW.filter(x => x !== w && x.e !== w.e && x[lang] !== w[lang] && (!cats || cats.includes(x.c)))).slice(0, n);
  const learned = (w, first) => { const k = X.keyOf(w, lang); S.kw[k] = (S.kw[k] || 0) + (first ? 1 : .5); X.prLog?.(w, "g"); };
  const me = makeAvatar(av); scene.add(me.root);
  // my pet walks behind me, hops when I get something right, and can run to the right picture as a hint
  const petSprite = e => { const t = tex(256, 256, g => { g.font = `200px ${'"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(e, 128, 140); });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false })); s.scale.set(1.3, 1.3, 1); return s; };
  const PET = { e: X.pet?.() || null, sp: null, pos: new V3(0, 0, 8), hop: 0, goTo: null, goT: 0 };
  if (PET.e) { PET.sp = petSprite(PET.e); scene.add(PET.sp); }
  const petHop = () => { PET.hop = .6; };
  const blob = mesh(new THREE.CircleGeometry(.45, 20), new THREE.MeshBasicMaterial({ color: "#000", transparent: true, opacity: .22, depthWrite: false }), 0, .03, 0); blob.rotation.x = -Math.PI / 2;
  const P = { p: new V3(0, 0, 6), v: new V3(), face: Math.PI, walk: 0, hurt: 0, lock: false };
  const NPCK = ["cat", "dog", "rabbit", "bear", "panda", "fox"];
  const pick = o => { const k = Object.keys(o || {}); return k[Math.floor(Math.random() * k.length)]; };
  function npc(kindA) { const a = { ...(X.AV_DEF || av), kind: kindA || NPCK[Math.floor(Math.random() * NPCK.length)], hairC: pick(X.AVH), topC: pick(X.AVC), botC: pick(X.AVC), shoeC: pick(X.AVC), hat: "", glasses: "", eye: "round", mouth: "smile" };
    const n = makeAvatar(a); scene.add(n.root); return n; }
  function animate(a, sp, dt, t) { a.walk = (a.walk || 0) + dt * sp * 2.2; const sw = Math.sin(a.walk) * Math.min(1, sp / 4) * .8;
    a.legs[0].rotation.x = sw; a.legs[1].rotation.x = -sw; a.arms[0].rotation.x = -sw; a.arms[1].rotation.x = sw;
    a.body.position.y = .5 + Math.abs(Math.sin(a.walk)) * .05 * Math.min(1, sp / 3) + Math.sin(t * 2) * .01; a.head.position.y = 1.43 + (a.body.position.y - .5); }
  const PART = []; const pGeo = new THREE.BoxGeometry(.14, .14, .14);
  function burst(x, y, zz, n = 24, cols = ["#FF5252", "#FFEB3B", "#4CAF50", "#29B6F6", "#AB47BC", "#FFFFFF"], sp = 6) {
    for (let k = 0; k < n; k++) { const m = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ color: cols[k % cols.length] })); m.position.set(x, y, zz); scene.add(m);
      PART.push({ m, v: new V3((Math.random() - .5) * sp, Math.random() * sp + 2, (Math.random() - .5) * sp), life: .8 + Math.random() * .5 }); } }
  let ac = null;
  function sfx(k) { try { const SN = window.__snd; if (SN?.sfxOff()) return; ac = SN ? SN.audio() : (ac || new (window.AudioContext || window.webkitAudioContext)()); const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.connect(g).connect(SN ? SN.sfxDest() : ac.destination);
    const f = { pew: [[900, 0], [500, .08]], pop: [[300, 0], [900, .1], [1400, .18]], hurt: [[300, 0], [120, .3]], boost: [[200, 0], [900, .4]], bump: [[120, 0], [70, .15]], spin: [[600, 0], [200, .5]], munch: [[220, 0], [160, .06], [240, .12]], whoosh: [[900, 0], [200, .35]], boss: [[90, 0], [60, .5]] }[k] || [[440, 0]];
    o.type = k === "pew" ? "sine" : k === "hurt" || k === "boss" ? "sawtooth" : "triangle"; o.frequency.setValueAtTime(f[0][0], t); for (const [fr, d] of f.slice(1)) o.frequency.exponentialRampToValueAtTime(fr, t + d);
    const len = f[f.length - 1][1] + .08; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(k === "pew" ? .05 : .13, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.start(t); o.stop(t + len + .02); } catch (e) {} }

  /* ---------- screen: power bar, word box, buttons ---------- */
  const POW = 5; let pow = POW, coinsGot = 0, ended = false, misses = 0;
  const powEl = h("div", { class: "g-scpow" }), coinPill = h("div", { class: "g-w3pill" }, "🪙 " + S.coins);
  const drawPow = () => { powEl.innerHTML = ""; powEl.append(h("span", { class: "lb" }, kind === "car" ? "⛽" : "⚡"), ...Array.from({ length: POW }, (_, i) => h("i", { class: i < pow ? "on" : "" }))); };
  drawPow();
  const qBox = h("div", { class: "g-w3q" }), exitB = h("button", { class: "g-w3b", "aria-label": "exit" }, "✖");
  const row2 = h("div", { class: "g-scrow2" }, powEl, h("span", { class: "sp" }));
  // three views (normal, close, from above) and the language, kept between games
  // back and eyes: the camera turns with you; the stick turns you left/right and walks you forward/back
  const VIEWS = [{ h: 1, d: 1 }, { back: 1 }, { eyes: 1 }, { h: 1.9, d: .42 }], VNAME = [T("🎥 ふつう", "🎥 Normal"), T("🎥 うしろから", "🎥 From behind"), T("🎥 じぶんの め", "🎥 Through your eyes"), T("🎥 うえから", "🎥 From above")];
  const camB = h("button", { class: "g-w3b", "aria-label": "view" }, "🎥"), langB = h("button", { class: "g-w3b", "aria-label": "language" }, "🌐");
  camB.onclick = () => { z.view = ((z.view | 0) + 1) % 4; X.save(); X.beep("ok"); const e = h("div", { class: "g-w3big fever" }, VNAME[z.view]); wrap.append(e); setTimeout(() => e.remove(), 1200); };
  langB.onclick = () => X.lang?.();
  const row3 = h("div", { class: "g-scrow3" }, X.sndBtn ? X.sndBtn() : "", X.lang ? langB : "", kind === "car" ? "" : camB);
  wrap.append(h("div", { class: "g-w3top g-sctop" }, h("div", { class: "g-scrow1" }, coinPill, qBox, exitB), row2, row3));
  const DBG = {};
  const stick = h("div", { class: "g-w3stick" }, h("div", { class: "g-w3knob" })); stick.style.cssText = "left:90px;top:calc(100% - 120px);opacity:.55";
  const actB = h("button", { class: "g-w3jump g-scact" }), fade = h("div", { class: "g-w3fade" });
  wrap.append(stick, actB, fade);
  // guidance for children who can't read yet: spoken hints, shining buttons, a bouncing arrow
  const ml = S.mine === "ja" ? "ja" : "en";
  const guide = (ja, en) => { if (ended) return; X.unlockAudio(); X.say(ml === "ja" ? ja : en, ml); };
  const pulse = (el, on) => el && el.classList.toggle("g-hintp", !!on);
  const stickHint = on => stick.classList.toggle("hint", !!on);
  const arw = new THREE.Group(); { const c = mesh(new THREE.ConeGeometry(.45, .9, 4), new THREE.MeshBasicMaterial({ color: "#FFEB3B" }), 0, 0, 0, arw); c.rotation.x = Math.PI; } arw.visible = false; scene.add(arw);
  let arwAt = null, arwY = 3;
  const setArrow = (pos, y = 3) => { arwAt = pos || null; arwY = y; arw.visible = !!pos; };
  DBG.arrow = () => arwAt;
  const big = (txt, cls = "") => { const e = h("div", { class: "g-w3big " + cls }, txt); wrap.append(e); setTimeout(() => e.remove(), 1500); };
  const earn = c => { X.earn(c); coinsGot += c; if (c > 0) petHop(); };
  function showWord(w, tip, extra) {
    const sayB = h("button", { class: "g-w3b" }, "🔊"); sayB.onclick = () => say(w[lang], misses > 0);
    qBox.innerHTML = ""; qBox.append(sayB, h("div", {}, h("span", { class: "w" }, w[lang]), " ", h("span", { class: "tip" }, tip || ""), h("div", { class: "rd" }, X.reading(w, lang) || "")), extra || "");
  }
  function showLine(k, w, who) {   // a spoken phrase: words in the target language, reading and meaning
    const txt = ph(k, w ? w[lang] : ""), sayB = h("button", { class: "g-w3b" }, "🔊"); sayB.onclick = () => say(txt, true);
    qBox.innerHTML = ""; qBox.append(sayB, h("div", {}, who ? h("span", { class: "tip" }, who + " ") : "", h("span", { class: "w sm" }, txt), h("div", { class: "rd" }, [phKana(k, w), T(GL[k].ja.replace("〜", w ? (w.ja || "") : ""), GL[k].en)].filter(Boolean).join(" ・ "))));
    return txt;
  }
  const tipOnly = t => { qBox.innerHTML = ""; qBox.append(h("div", { class: "tip" }, t)); };
  function hurt(why) {
    if (P.hurt > 0 || ended || P.star > 0) return false; pow--; misses++; P.hurt = 1.4; drawPow(); sfx("hurt"); X.vib?.(60); powEl.classList.remove("shake"); void powEl.offsetWidth; powEl.classList.add("shake");
    if (why) X.toast(why);
    if (pow <= 0) setTimeout(ST.onOut || fail, 500); return true;
  }

  /* ---------- input: stick on the left, taps on the right ---------- */
  const input = { x: 0, y: 0, keys: {}, act: false, tap: null, swipe: 0 };
  let stickId = null, stickO = null, tapId = null, tapO = null;
  const onDown = e => { if (e.target.closest("button") || e.target.closest(".g-w3sheet") || e.target.closest(".g-w3q") || e.target.closest(".g-scmenu")) return; X.unlockAudio();
    const r = wrap.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (x < r.width * .5 && stickId == null && !ST.noStick) { stickHint(false); stickId = e.pointerId; stickO = { x, y }; stick.style.cssText = `left:${x}px;top:${y}px;opacity:1`; }
    else { tapId = e.pointerId; tapO = { x, y, t: performance.now() }; }
    try { wrap.setPointerCapture(e.pointerId); } catch {} e.preventDefault(); };
  const onMove = e => { if (e.pointerId !== stickId) return; const r = wrap.getBoundingClientRect(); let dx = e.clientX - r.left - stickO.x, dy = e.clientY - r.top - stickO.y; const d = Math.hypot(dx, dy), m = 50; if (d > m) { dx *= m / d; dy *= m / d; }
    stick.firstChild.style.transform = `translate(${dx}px,${dy}px)`; input.x = dx / m; input.y = -dy / m; };
  const onUp = e => { if (e.pointerId === stickId) { stickId = null; input.x = input.y = 0; stick.firstChild.style.transform = ""; stick.style.opacity = ".55"; }
    if (e.pointerId === tapId) { tapId = null; const r = wrap.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      if (Math.abs(x - tapO.x) > 40 && Math.abs(x - tapO.x) > Math.abs(y - tapO.y)) input.swipe = Math.sign(x - tapO.x);
      else if (Math.hypot(x - tapO.x, y - tapO.y) < 20) input.tap = { x: x / r.width * 2 - 1, y: -(y / r.height) * 2 + 1 }; } };
  wrap.addEventListener("pointerdown", onDown); wrap.addEventListener("pointermove", onMove); wrap.addEventListener("pointerup", onUp); wrap.addEventListener("pointercancel", onUp);
  actB.addEventListener("pointerdown", e => { e.preventDefault(); X.unlockAudio(); pulse(actB, false); input.act = true; input.actHeld = true; actB.classList.add("on"); });
  const actUp = () => { input.actHeld = false; actB.classList.remove("on"); };
  actB.addEventListener("pointerup", actUp); actB.addEventListener("pointerleave", actUp); actB.addEventListener("pointercancel", actUp);
  const kd = e => { input.keys[e.code] = true; if (e.code === "Space") { input.act = true; input.actHeld = true; e.preventDefault(); } if (e.code === "ArrowLeft") input.swipe = -1; if (e.code === "ArrowRight") input.swipe = 1; };
  const ku = e => { input.keys[e.code] = false; if (e.code === "Space") input.actHeld = false; };
  window.addEventListener("keydown", kd); window.addEventListener("keyup", ku);
  const ray = new THREE.Raycaster();
  function tapHit(objs) { if (!input.tap) return null; ray.setFromCamera(input.tap, cam); input.tap = null; const hit = ray.intersectObjects(objs, true)[0]; return hit ? hit.object : null; }
  exitB.onclick = () => { if (wrap.querySelector(".g-w3sheet")) return; const sh = h("div", { class: "g-w3sheet" }, h("div", { class: "g-h" }, T("やめる？", "Quit?")),
      X.btn(T("▶ つづける", "▶ Keep playing"), "main", () => sh.remove()), X.btn(T("🏝 しまに もどる", "🏝 Back to the island"), "", () => { stop(); X.island(); })); wrap.append(sh); };

  /* ---------- the end ---------- */
  const NAMES = { pirate: T("🏴‍☠️ かいぞくの しま", "🏴‍☠️ Pirate island"), space: T("🚀 うちゅう", "🚀 Space"), ghost: T("👻 おばけ やしき", "👻 Ghost house"), dino: T("🦖 きょうりゅうの もり", "🦖 Dino jungle"), plaza: T("🎡 ひろば", "🎡 Plaza"), water: T("💦 みずでっぽう バトル", "💦 Water-gun battle"), car: T("🚗 ことば レース", "🚗 Word race"), food: T("🍽 レストラン", "🍽 Restaurant"), adv: T("🗺 ぼうけん", "🗺 Adventure") };
  function fail() {
    if (ended) return; ended = true; X.beep("ng"); X.save();
    const sh = h("div", { class: "g-w3sheet" }, h("div", { class: "g-big center" }, kind === "car" ? "⛽" : "💤"),
      h("div", { class: "g-h center" }, kind === "car" ? T("ガソリンが なくなっちゃった！", "Out of gas!") : T("パワーが なくなっちゃった！", "Out of power!")),
      h("div", { class: "g-muted center" }, T("だいじょうぶ！ ことばを よく きいて、もういちど やってみよう", "That's OK! Listen to the words and try again")),
      coinsGot ? h("div", { class: "g-muted center" }, `🪙 +${coinsGot}`) : null,
      X.btn(T("🔁 もういちど", "🔁 Try again"), "main big", () => { stop(); X.again(kind); }), X.btn(T("🏝 しまに もどる", "🏝 Back to the island"), "", () => { stop(); X.island(); }));
    setTimeout(() => wrap.append(sh), 400);
  }
  function win(extraLine) {
    if (ended) return; ended = true;
    const stars = pow >= POW - 1 ? 3 : pow >= 3 ? 2 : 1; z.medal = z.medal || {}; const was = z.medal[kind] || 0; if (stars > was) z.medal[kind] = stars;
    const bonus = 20 + stars * 10; earn(bonus); X.daily?.(kind); X.save(); X.beep("up");
    for (let k = 0; k < 4; k++) setTimeout(() => burst(P.p.x + (Math.random() - .5) * 4, P.p.y + 2, P.p.z + (Math.random() - .5) * 4, 40), k * 250);
    big(T("🏆 クリア！", "🏆 Clear!"));
    setTimeout(() => { const sh = h("div", { class: "g-w3sheet" }, h("div", { class: "g-h center" }, `🎉 ${NAMES[kind]} ${T("クリア！", "clear!")}`),
      h("div", { class: "g-big center g-medal" }, ["🥉", "🥈", "🥇"][stars - 1]), h("div", { class: "g-muted center" }, "⭐".repeat(stars) + "☆".repeat(3 - stars) + (stars > was && was ? T("  きろく こうしん！", "  New best!") : "")),
      extraLine ? h("div", { class: "g-muted center" }, extraLine) : null,
      h("div", { class: "g-big coin center" }, `+${coinsGot} 🪙`), X.luckyBox(),
      X.btn(T("🔁 もういっかい", "🔁 Play again"), "main big", () => { stop(); X.again(kind); }), X.btn(T("🏝 しまに もどる", "🏝 Back to the island"), "", () => { stop(); X.island(); }));
      wrap.append(sh); }, 1600);
  }

  /* ---------- a boss with 3 picture orbs: hit the orb of the word you hear ---------- */
  function makeBoss(at, look) {
    const g = new THREE.Group(); g.position.copy(at); scene.add(g);
    const col = look === "cloud" ? "#B0BEC5" : "#E1F5FE";
    const body = mesh(new THREE.SphereGeometry(1.6, 24, 18), col, 0, 2.2, 0, g); body.scale.y = 1.15; body.castShadow = true;
    for (let i = 0; i < 6; i++) { const an = i / 6 * Math.PI * 2; mesh(new THREE.SphereGeometry(.5, 12, 10), col, Math.sin(an) * 1.2, .8, Math.cos(an) * 1.2, g); }
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.2), new THREE.MeshBasicMaterial({ map: ghostFace("#1E1A18", true), transparent: true, depthWrite: false })); face.position.set(0, 2.3, 1.62); g.add(face);
    for (let i = 0; i < 5; i++) { const an = i / 5 * Math.PI * 2; mesh(new THREE.ConeGeometry(.22, .6, 6), "#FFC93C", Math.sin(an) * .7, 4.1, Math.cos(an) * .7, g); }
    mesh(new THREE.CylinderGeometry(.85, .85, .3, 20), "#FFC93C", 0, 3.8, 0, g);
    const hpEl = h("div", { class: "g-schp" }); row2.append(hpEl);
    const B = DBG.B = { g, hp: 3, orbs: [], target: null, t: 0, shotT: 2.5, balls: [], over: false, flash: 0 };
    const drawHp = () => { hpEl.innerHTML = ""; hpEl.append(h("span", {}, look === "cloud" ? "⛈" : "👑"), ...[0, 1, 2].map(i => h("i", { class: i < B.hp ? "on" : "" }))); }; drawHp();
    const words = pool(null, 3); let nR = 0;
    setArrow(null); pulse(actB, true); setTimeout(() => guide("おおきな てきだ！ きこえた ことばの たまを ねらって、ひかっている ボタンを おしてね", "A big one! Aim at the ball with the word you hear, and press the shining button"), 300);
    function round() {
      if (B.over || B.hp <= 0) return;
      B.orbs.forEach(o => scene.remove(o.sp)); B.target = words[3 - B.hp]; const opts = shuffle([B.target, ...others(B.target, 2)]);
      B.orbs = opts.map((w, j) => { const sp = emojiSprite(w.e, ["#FF7043", "#29B6F6", "#66BB6A"][j], 1.7); scene.add(sp); return { w, sp, an: j / 3 * Math.PI * 2 }; });
      B.miss = 0; showWord(B.target, T("の たまに あてろ！", "— hit that orb!")); setTimeout(() => !ended && say(B.target[lang]), nR++ ? 300 : 4800);
    }
    B.hitAt = (p, r = .9) => { for (const o of B.orbs) if (o.sp.position.distanceTo(p) < r + .5) return o; return null; };
    B.hit = o => {
      if (B.over || !o) return;
      if (o.w === B.target) { B.hp--; drawHp(); sfx("pop"); burst(o.sp.position.x, o.sp.position.y, o.sp.position.z, 40); earn(B.miss ? 5 : 10); learned(o.w, !B.miss); say(o.w[lang]);
        big(`${o.w.e} ${o.w[lang]}!`); B.flash = .5; g.scale.multiplyScalar(.85); B.orbs.forEach(x => scene.remove(x.sp)); B.orbs = []; setArrow(null);
        if (B.hp <= 0) { B.over = true; B.orbs.forEach(x => scene.remove(x.sp)); B.orbs = []; sfx("boss"); burst(g.position.x, 3, g.position.z, 90); g.visible = false; hpEl.remove(); setTimeout(() => win(), 700); }
        else setTimeout(round, 900); }
      else { B.miss++; if (B.miss >= 2) { const ro = B.orbs.find(x => x.w === B.target); if (ro) setArrow(ro.sp.position, 4.3); } o.sp.material.color.set("#FF8A80"); setTimeout(() => o.sp.material.color.set("#FFFFFF"), 400); hurt(T("おしい！ よく きいてね", "Almost! Listen again")); setTimeout(() => say(B.target[lang], true), 500); }
    };
    B.update = (dt, t) => {
      if (B.over) return; B.t += dt; g.position.y = Math.sin(t * 1.5) * .3; g.rotation.y = Math.atan2(P.p.x - g.position.x, P.p.z - g.position.z) * .6;
      if (B.flash > 0) { B.flash -= dt; body.material = M(B.flash > 0 ? "#FFCDD2" : col); }
      B.orbs.forEach((o, j) => { o.an += dt * .7; o.sp.position.set(g.position.x + Math.sin(o.an) * 3.2, 2.4 + Math.sin(t * 2 + j) * .3, g.position.z + Math.cos(o.an) * 3.2 + 1); });
      // throws a ball where you stand: a red ring shows where it lands
      B.shotT -= dt; if (B.shotT <= 0 && !ended) { B.shotT = 3.2; const to = P.p.clone(); const ring = mesh(new THREE.RingGeometry(.7, 1, 24), new THREE.MeshBasicMaterial({ color: "#FF5252", transparent: true, opacity: .8 }), to.x, .05, to.z); ring.rotation.x = -Math.PI / 2;
        const ball = mesh(new THREE.SphereGeometry(.4, 14, 10), look === "cloud" ? "#90CAF9" : "#4FC3F7", g.position.x, 3, g.position.z); B.balls.push({ ball, ring, from: new V3(g.position.x, 3, g.position.z), to, t: 0 }); sfx("whoosh"); }
      for (let i = B.balls.length - 1; i >= 0; i--) { const b = B.balls[i]; b.t += dt / 1.3; const k = Math.min(1, b.t);
        b.ball.position.lerpVectors(b.from, b.to, k); b.ball.position.y = b.from.y * (1 - k) + Math.sin(k * Math.PI) * 4;
        if (k >= 1) { scene.remove(b.ball); scene.remove(b.ring); B.balls.splice(i, 1); burst(b.to.x, .3, b.to.z, 14, ["#4FC3F7", "#E1F5FE"], 4);
          if (Math.hypot(P.p.x - b.to.x, P.p.z - b.to.z) < 1.2) hurt(T("あたっちゃった！ うごいて よけよう", "Got hit! Move to dodge")); } }
    };
    round(); return B;
  }
  function ghostFace(c, boss) { return tex(256, 160, g => { g.fillStyle = c; for (const x of [80, 176]) { g.beginPath(); g.ellipse(x, 62, boss ? 22 : 18, boss ? 30 : 24, 0, 0, 7); g.fill(); }
    g.fillStyle = "#fff"; for (const x of [74, 170]) { g.beginPath(); g.arc(x, 52, 7, 0, 7); g.fill(); }
    g.fillStyle = "rgba(255,120,140,.5)"; for (const x of [40, 216]) { g.beginPath(); g.ellipse(x, 96, 20, 11, 0, 0, 7); g.fill(); }
    g.fillStyle = c; g.beginPath(); if (boss) { g.moveTo(96, 110); g.quadraticCurveTo(128, 150, 160, 110); g.closePath(); } else g.ellipse(128, 112, 16, 12, 0, 0, 7); g.fill(); }); }

  /* ---------- the world for each scene ---------- */
  const coinGeo = new THREE.CylinderGeometry(.34, .34, .08, 22), coinMat = new THREE.MeshToonMaterial({ color: "#FFC93C", gradientMap: K.grad, emissive: "#6B4A00" });
  const COINS = [], CONES = [];
  const ST = { noStick: false, cam: { d: 9, hgt: 6.5, look: 1.2 }, speed: 5.6, bounds: null, solids: [] };
  let update = () => {};
  function ground(col, size = 80) { const g = mesh(new THREE.PlaneGeometry(size, size), col, 0, 0, 0); g.rotation.x = -Math.PI / 2; return g; }
  function tree(x, zz, s = 1) { const t = new THREE.Group(); t.position.set(x, 0, zz); scene.add(t); mesh(rbox(.45 * s, 1.4 * s, .45 * s, .1), "#8D5A3B", 0, .7 * s, 0, t).castShadow = true;
    const lc = ["#4CAF50", "#66BB6A", "#43A047", "#9CCC65", "#F48FB1"][Math.floor(Math.random() * 5)];
    mesh(rbox(1.7 * s, 1.1 * s, 1.7 * s, .35 * s), lc, 0, 1.8 * s, 0, t).castShadow = true; mesh(rbox(1.1 * s, .8 * s, 1.1 * s, .3 * s), lc, 0, 2.6 * s, 0, t).castShadow = true; return t; }

  /* ===== 💦 water-gun battle: spray the ghost that holds the word you hear, then the king ghost ===== */
  if (kind === "water") {
    ground("#8BD66E"); const R = 14; ST.bounds = { r: R - .5 };
    mesh(new THREE.CylinderGeometry(R, R, .2, 48), "#9BE07E", 0, .02, 0);
    for (let i = 0; i < 26; i++) { const an = i / 26 * Math.PI * 2; tree(Math.sin(an) * (R + 2.5), Math.cos(an) * (R + 2.5), .9 + (i % 3) * .2); }
    for (let i = 0; i < 40; i++) { const an = i / 40 * Math.PI * 2; mesh(rbox(.3, .9, .3, .06), i % 2 ? "#FFFFFF" : "#FF8A65", Math.sin(an) * R, .45, Math.cos(an) * R); }
    const pool0 = mesh(new THREE.CylinderGeometry(2, 2.2, .5, 28), "#B0BEC5", 0, .25, 0); const wtr = mesh(new THREE.CylinderGeometry(1.8, 1.8, .1, 28), "#4FC3F7", 0, .5, 0); ST.solids.push({ x: 0, z: 0, r: 2.4 });
    const spout = mesh(new THREE.CylinderGeometry(.15, .25, 1.4, 10), "#E0E0E0", 0, 1, 0);
    actB.textContent = "💦"; actB.classList.add("water"); stickHint(true); pulse(actB, true); let wStart = false;
    const NEED = 6, GH = []; let done = 0, target = null, boss = null, sprayT = 0, aimT = 0;
    const words = pool(null, 14); let wi = 0; const nextWord = () => words[wi++ % words.length];
    const DROPS = [], dGeo = new THREE.SphereGeometry(.13, 8, 6), dMat = new THREE.MeshBasicMaterial({ color: "#29B6F6" });
    const PAST = ["#E3F2FD", "#FCE4EC", "#F3E5F5", "#FFF8E1", "#E8F5E9"];
    function ghost(w) { const g = new THREE.Group(); const an = Math.random() * Math.PI * 2, r = 5 + Math.random() * 6; g.position.set(Math.sin(an) * r, 0, Math.cos(an) * r - 2); scene.add(g);
      const col = PAST[Math.floor(Math.random() * PAST.length)];
      const b = mesh(new THREE.SphereGeometry(.7, 18, 14), col, 0, 1.3, 0, g); b.scale.y = 1.15; b.castShadow = true;
      for (let i = 0; i < 5; i++) { const a2 = i / 5 * Math.PI * 2; mesh(new THREE.SphereGeometry(.24, 10, 8), col, Math.sin(a2) * .5, .62, Math.cos(a2) * .5, g); }
      for (const sx of [-1, 1]) mesh(new THREE.SphereGeometry(.18, 10, 8), col, sx * .75, 1.2, .1, g);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(.95, .6), new THREE.MeshBasicMaterial({ map: ghostFace("#3A2A24"), transparent: true, depthWrite: false })); f.position.set(0, 1.35, .71); g.add(f);
      const sp = emojiSprite(w.e, "#29B6F6", 1.3); sp.position.set(0, 2.75, 0); g.add(sp);
      const G = { g, b, w, col, sp, wand: new V3(g.position.x, 0, g.position.z), t: Math.random() * 6, hitT: 0, red: 0, pop: false }; G.b.userData.G = G; sp.userData.G = G; GH.push(G); return G; }
    function pickTarget() { setArrow(null); const live = GH.filter(x => !x.pop); target = live[Math.floor(Math.random() * live.length)].w; misses = 0;
      const tw = target; showWord(tw, T("の おばけに みずを かけろ！", "— spray that ghost!")); setTimeout(() => !ended && say(tw[lang]), 250); }
    for (let i = 0; i < 4; i++) ghost(nextWord());
    tipOnly(T("💦ボタンで みずでっぽう！ きこえた ことばの おばけを ねらおう", "Press 💦 to spray! Aim at the ghost of the word you hear"));
    setTimeout(() => guide("ひだりの まるで あるいて、ひかっている ボタンで みずを かけるよ。きこえた ことばの おばけを ねらってね", "Walk with the circle on the left, and spray with the shining button. Aim at the ghost of the word you hear"), 400);
    setTimeout(() => { if (!ended) { wStart = true; big(T("バトル スタート！", "Battle start!")); pickTarget(); } }, 7000);
    function hitGhost(G) {
      if (G.pop || G.hitT > 0 || !target) return; G.hitT = .7;
      if (G.w === target) { G.pop = true; sfx("pop"); burst(G.g.position.x, 1.5, G.g.position.z, 36, ["#29B6F6", "#E1F5FE", "#FFFFFF", "#FFEB3B"]); earn(misses ? 5 : 10); learned(G.w, !misses); say(G.w[lang]);
        big(`${G.w.e} ${G.w[lang]}!`); done++; setArrow(null); scene.remove(G.g); GH.splice(GH.indexOf(G), 1); target = null;
        if (done >= NEED) { GH.forEach(x => scene.remove(x.g)); GH.length = 0; tipOnly(T("⚠️ おばけの おうさまが きた！", "⚠️ The ghost king is here!")); sfx("boss");
          setTimeout(() => { if (!ended) { boss = makeBoss(new V3(0, 0, -7), "ghost"); } }, 1400); }
        else { setTimeout(() => { if (!ended) { ghost(nextWord()); pickTarget(); } }, 900); } }
      else { G.red = .6; const RG = GH.find(x => x.w === target && !x.pop); if (RG) setArrow(RG.g.position, 4); say(G.w[lang]); hurt(T(`それは「${G.w[lang]}」だよ！`, `That's "${G.w[lang]}"!`)); setTimeout(() => target && say(target[lang], true), 900); }
    }
    update = (dt, t) => {
      wtr.position.y = .5 + Math.sin(t * 3) * .03; spout.scale.y = 1 + Math.sin(t * 6) * .08;
      // tap a ghost (or an orb) to aim at it
      const hit = tapHit([...GH.map(x => x.g), ...(boss ? boss.orbs.map(o => o.sp) : [])]);
      if (hit) { let o = hit; while (o && !o.userData.G && o.parent && o.parent !== scene) o = o.parent; const G = o?.userData?.G || GH.find(x => x.g === o);
        const tg = G ? G.g.position : boss?.orbs.find(b => b.sp === hit)?.sp.position; if (tg) { P.face = Math.atan2(tg.x - P.p.x, tg.z - P.p.z); aimT = .5; sprayT = 0; input.act = true; } }
      // aim help: face the nearest thing in front while spraying
      const spraying = input.actHeld || input.act || aimT > 0; aimT -= dt;
      if (spraying) { let best = null, bd = 11; const cands = boss ? boss.orbs.map(o => o.sp.position) : GH.filter(x => !x.pop).map(x => x.g.position);
        for (const c of cands) { const d = Math.hypot(c.x - P.p.x, c.z - P.p.z), an = Math.atan2(c.x - P.p.x, c.z - P.p.z); let da = an - P.face; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) < .9 && d < bd) { bd = d; best = an; } }
        if (best != null && aimT <= 0) { let da = best - P.face; da = Math.atan2(Math.sin(da), Math.cos(da)); P.face += da * Math.min(1, dt * 8); }
        sprayT -= dt; if (sprayT <= 0) { sprayT = .11; const dir = new V3(Math.sin(P.face), 0, Math.cos(P.face));
          const m = new THREE.Mesh(dGeo, dMat); m.position.set(P.p.x + dir.x * .6, 1.25, P.p.z + dir.z * .6); scene.add(m); DROPS.push({ m, v: dir.multiplyScalar(15).add(new V3((Math.random() - .5) * .8, 2.2 + Math.random(), (Math.random() - .5) * .8)), life: .75 }); sfx("pew"); } }
      input.act = false;
      for (let i = DROPS.length - 1; i >= 0; i--) { const d = DROPS[i]; d.life -= dt; d.v.y -= 9 * dt; d.m.position.addScaledVector(d.v, dt); let gone = d.life <= 0 || d.m.position.y < 0;
        if (!gone && !boss) for (const G of GH) if (!G.pop && Math.hypot(d.m.position.x - G.g.position.x, d.m.position.z - G.g.position.z) < .85 && Math.abs(d.m.position.y - 1.5) < 1.3) { hitGhost(G); gone = true; break; }
        if (!gone && boss) { const o = boss.hitAt(d.m.position, .4); if (o) { boss.hit(o); gone = true; } }
        if (gone) { scene.remove(d.m); DROPS.splice(i, 1); } }
      for (const G of GH) { G.t += dt; G.hitT -= dt; G.g.position.y = Math.sin(G.t * 2) * .2 + .15; G.sp.position.y = 2.75 + Math.sin(G.t * 3) * .1;
        if (G.red > 0) { G.red -= dt; G.b.material = M(G.red > 0 ? "#FF8A80" : G.col); }
        if (!wStart) continue; const dp = Math.hypot(P.p.x - G.g.position.x, P.p.z - G.g.position.z);
        if (Math.hypot(G.wand.x - G.g.position.x, G.wand.z - G.g.position.z) < .5 || Math.random() < dt * .2) { const an = Math.random() * 7, r = 3 + Math.random() * (R - 5); G.wand.set(Math.sin(an) * r, 0, Math.cos(an) * r); }
        const to = dp < 5 ? P.p : G.wand, sp = dp < 5 ? .55 : 1.1, dx = to.x - G.g.position.x, dz = to.z - G.g.position.z, dl = Math.hypot(dx, dz) || 1;
        G.g.position.x += dx / dl * sp * dt; G.g.position.z += dz / dl * sp * dt; G.g.rotation.y = Math.atan2(P.p.x - G.g.position.x, P.p.z - G.g.position.z);
        if (dp < 1.1 && !ended) { if (hurt(T("おばけに さわっちゃった！", "A ghost touched you!"))) { G.g.position.x -= dx / dl * 2.5; G.g.position.z -= dz / dl * 2.5; } } }
      boss?.update(dt, t);
    };
  }

  /* ===== 🚗 word race: drive through the gate of the word you hear, beat the rival car ===== */
  if (kind === "car") {
    ST.noStick = true; stick.style.display = "none";
    const LANES = [-3.2, 0, 3.2], NG = 7, GAP = 58, LEN = 80 + NG * GAP + 60;
    const road = mesh(new THREE.PlaneGeometry(11, LEN + 80), "#5A5F66", 0, .02, -LEN / 2 + 20); road.rotation.x = -Math.PI / 2;
    const grass = ground("#7FD36B", LEN * 3); grass.position.z = -LEN / 2;
    for (const sx of [-1, 1]) { const curb = mesh(new THREE.BoxGeometry(.5, .2, LEN + 80), "#FFFFFF", sx * 5.6, .1, -LEN / 2 + 20); }
    const dashG = new THREE.BoxGeometry(.18, .03, 2.2), dashM = new THREE.MeshBasicMaterial({ color: "#FFFFFF" }), nD = Math.floor((LEN + 60) / 6);
    const dash = new THREE.InstancedMesh(dashG, dashM, nD * 2); const mtx = new THREE.Matrix4(); let di = 0;
    for (let k = 0; k < nD; k++) for (const x of [-1.6, 1.6]) { mtx.setPosition(x, .04, 20 - k * 6); dash.setMatrixAt(di++, mtx); } scene.add(dash);
    for (let k = 0; k < LEN / 9; k++) for (const sx of [-1, 1]) { if (Math.random() < .55) tree(sx * (9 + Math.random() * 10), 10 - k * 9 - Math.random() * 4, .9 + Math.random() * .6);
      else if (Math.random() < .4) { const hb = new THREE.Group(); hb.position.set(sx * (12 + Math.random() * 8), 0, 10 - k * 9); scene.add(hb); const c = ["#FFCC80", "#90CAF9", "#F48FB1", "#A5D6A7", "#FFF59D"][k % 5];
        mesh(rbox(3.4, 2.6, 3.4, .2), c, 0, 1.3, 0, hb).castShadow = true; const rf = mesh(new THREE.ConeGeometry(2.7, 1.6, 4), "#E57373", 0, 3.4, 0, hb); rf.rotation.y = Math.PI / 4; } }
    function car(col, withMe) { const g = new THREE.Group(); scene.add(g);
      mesh(rbox(2, .7, 3.4, .25), col, 0, .65, 0, g).castShadow = true; mesh(rbox(1.7, .5, 1.5, .2), avMixC(col), 0, 1.2, .35, g);
      mesh(rbox(1.6, .4, .05, .05), "#B3E5FC", 0, 1.2, -.42, g);
      for (const [x, zz] of [[-1, 1.1], [1, 1.1], [-1, -1.1], [1, -1.1]]) { const w = mesh(new THREE.CylinderGeometry(.42, .42, .35, 16), "#263238", x, .42, zz, g); w.rotation.z = Math.PI / 2; mesh(new THREE.CylinderGeometry(.2, .2, .37, 10), "#CFD8DC", 0, 0, 0, w); }
      for (const x of [-.6, .6]) mesh(new THREE.SphereGeometry(.14, 8, 6), "#FFF59D", x, .75, -1.72, g);
      if (withMe) { const m = makeAvatar(av); m.root.scale.setScalar(.62); m.root.position.set(0, .55, .25); m.root.rotation.y = Math.PI; g.add(m.root); }
      else { const n = npc("fox"); scene.remove(n.root); n.root.scale.setScalar(.62); n.root.position.set(0, .55, .25); n.root.rotation.y = Math.PI; g.add(n.root); }
      return g; }
    function avMixC(c) { return K.avMix ? K.avMix(c, .3) : c; }
    scene.remove(me.root); blob.visible = false;
    const myCar = car("#FF5252", true), rival = car("#7E57C2", false);
    const C = { z: 6, x: 0, lane: 1, v: 0, boost: 0, spin: 0, slow: 0 }, R2 = { z: 6, x: LANES[2], lane: 2, v: 0 };
    myCar.position.set(0, 0, 6); rival.position.set(LANES[2], 0, 6);
    const GATES = []; const words = pool(null, NG);
    words.forEach((w, k) => { const gz = -50 - k * GAP; const opts = shuffle([w, ...others(w, 2)]); const G = { w, z: gz, opts, said: false, passed: false, els: [] };
      opts.forEach((o, j) => { const g = new THREE.Group(); g.position.set(LANES[j], 0, gz); scene.add(g); const c = ["#FF7043", "#29B6F6", "#66BB6A"][j];
        for (const sx of [-1, 1]) mesh(rbox(.3, 3.2, .3, .1), c, sx * 1.45, 1.6, 0, g).castShadow = true; mesh(rbox(3.2, .45, .4, .15), c, 0, 3.3, 0, g);
        const sp = emojiSprite(o.e, c, 2); sp.position.set(0, 4.6, 0); g.add(sp); G.els.push({ g, sp, o }); });
      GATES.push(G);
      for (let c = 0; c < 4; c++) { const ln = Math.floor(Math.random() * 3), cz = gz + 18 + c * 6; COINS.push(coin(LANES[ln], cz)); }
      if (k % 2 === 1) { const cl = Math.floor(Math.random() * 3), cone = mesh(new THREE.ConeGeometry(.45, 1, 12), "#FF9800", LANES[cl], .5, gz + 32); CONES.push({ m: cone, x: LANES[cl], z: gz + 32 }); } });
    const FIN = -50 - (NG - 1) * GAP - 45;
    const fin = new THREE.Group(); fin.position.set(0, 0, FIN); scene.add(fin); for (const sx of [-1, 1]) mesh(rbox(.4, 4.5, .4, .1), "#FFFFFF", sx * 5.4, 2.25, 0, fin);
    mesh(new THREE.PlaneGeometry(11, 1.2), new THREE.MeshBasicMaterial({ map: tex(256, 32, g => { for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) { g.fillStyle = (x + y) % 2 ? "#000" : "#fff"; g.fillRect(x * 16, y * 16, 16, 16); } }), side: THREE.DoubleSide }), 0, 4.2, 0, fin);
    const finL = labelSprite(T("🏁 ゴール", "🏁 Finish"), "#E53935", 4); finL.position.set(0, 5.6, 0); fin.add(finL);
    const rankEl = h("div", { class: "g-scrank" }); row2.append(rankEl); DBG.gates = GATES; DBG.C = C;
    const lr = h("div", { class: "g-sclr" }, h("button", { class: "g-sclrb", onpointerdown: e => { e.preventDefault(); input.swipe = -1; } }, "◀"), h("button", { class: "g-sclrb", onpointerdown: e => { e.preventDefault(); input.swipe = 1; } }, "▶"));
    wrap.append(lr); [...lr.children].forEach(b => pulse(b, true)); let wrongN = 0; actB.textContent = T("ブースト", "Boost"); actB.classList.add("boost"); let boostCharge = 0; const drawBoost = () => { actB.classList.toggle("off", boostCharge < 1); pulse(actB, boostCharge >= 1); actB.textContent = boostCharge >= 1 ? "🔥GO!" : `🔥${Math.round(boostCharge * 100)}%`; }; drawBoost();
    let started = false, cur = null, finished = false;
    tipOnly(T("◀ ▶ で レーンを かえる！ きこえた ことばの ゲートを とおろう", "◀ ▶ change lanes! Drive through the gate of the word you hear"));
    setTimeout(() => guide("ひかっている やじるしの ボタンで みちを かえて、きこえた ことばの ゲートを くぐってね", "Change lanes with the shining arrow buttons, and drive through the gate of the word you hear"), 400);
    let count = 3; setTimeout(() => { const cd = setInterval(() => { if (ended) return clearInterval(cd); if (count > 0) { big(String(count)); X.beep("coin"); count--; } else { clearInterval(cd); big(T("スタート！", "GO!")); say(ph("go")); started = true; } }, 800); }, 5500);
    function coin(x, zz) { const m = new THREE.Mesh(coinGeo, coinMat); m.rotation.x = Math.PI / 2; m.position.set(x, 1, zz); scene.add(m); return { m, x, z: zz }; }
    function gateResult(G) {
      const lane = C.lane, el = G.els[lane];
      if (G.opts[lane] === G.w) { sfx("boost"); C.boost = 1.4; earn(G.miss ? 5 : 10); learned(G.w, true); burst(el.g.position.x, 3, G.z, 40); big(`${G.w.e} ${G.w[lang]}!`); say(G.w[lang]); boostCharge = Math.min(1, boostCharge + .5); drawBoost(); }
      else { wrongN++; sfx("spin"); C.spin = .9; C.v *= .35; misses++; say(G.opts[lane][lang]); setTimeout(() => say(G.w[lang], true), 900); hurt(T(`それは「${G.opts[lane][lang]}」！ ただしいのは ${G.w.e}`, `That was "${G.opts[lane][lang]}"! Right one: ${G.w.e}`)); }
      setArrow(null); cur = null; setTimeout(() => !ended && !cur && tipOnly(T("つぎの ゲートが くるよ…", "Next gate coming…")), 1200);
    }
    update = (dt, t) => {
      // lane change
      if (input.swipe) { [...lr.children].forEach(b => pulse(b, false)); C.lane = Math.max(0, Math.min(2, C.lane + input.swipe)); input.swipe = 0; sfx("whoosh"); }
      if (input.keys.KeyA) { C.lane = 0; } if (input.keys.KeyD) { C.lane = 2; }
      if (input.act) { input.act = false; if (boostCharge >= 1 && started) { boostCharge = 0; C.boost = 2; sfx("boost"); drawBoost(); } }
      const top = C.boost > 0 ? 25 : C.slow > 0 ? 7 : 16.5; if (started && !finished) C.v += (top - C.v) * Math.min(1, dt * (C.boost > 0 ? 3 : 1.2)); else if (finished) C.v *= .97;
      C.boost -= dt; C.slow -= dt; C.z -= C.v * dt; C.x += (LANES[C.lane] - C.x) * Math.min(1, dt * 9);
      myCar.position.set(C.x, 0, C.z); myCar.rotation.y = C.spin > 0 ? (C.spin -= dt, C.spin * 7) : -(LANES[C.lane] - C.x) * .12;
      myCar.children.forEach(ch => { if (ch.geometry?.type === "CylinderGeometry") ch.rotation.x -= C.v * dt * 2; });
      // rival: steady speed, stays close
      if (started && !finished) { const gap = R2.z - C.z; R2.v += ((gap > 25 ? 13 : gap < -18 ? 19 : 16) - R2.v) * dt; R2.z -= R2.v * dt;
        if (Math.random() < dt * .25) R2.lane = Math.floor(Math.random() * 3); }
      R2.x += (LANES[R2.lane] - R2.x) * Math.min(1, dt * 4); rival.position.set(R2.x, 0, R2.z);
      // gates
      for (const G of GATES) { if (G.passed) continue;
        if (!G.said && C.z < G.z + 48) { G.said = true; cur = G; misses = 0; showWord(G.w, T("の ゲートを とおれ！", "— drive through it!")); say(G.w[lang]); if (wrongN) setArrow(G.els[G.opts.indexOf(G.w)].g.position, 6.4); }
        if (C.z <= G.z + .5) { G.passed = true; gateResult(G); } G.els.forEach((e, j) => e.sp.position.y = 4.6 + Math.sin(t * 3 + j) * .15); }
      for (const c of COINS) if (!c.got) { c.m.rotation.z += dt * 3; if (Math.abs(c.z - C.z) < 1.2 && Math.abs(c.x - C.x) < 1.3) { c.got = true; scene.remove(c.m); earn(1); X.beep("coin"); boostCharge = Math.min(1, boostCharge + .12); drawBoost(); } }
      for (const c of CONES) if (!c.hit && Math.abs(c.z - C.z) < 1.4 && Math.abs(c.x - C.x) < 1.3) { c.hit = true; c.m.rotation.z = 1.4; c.m.position.y = .3; C.slow = 1; sfx("bump"); X.toast(T("コーンに ぶつかった！", "Bumped a cone!")); }
      const rank = C.z <= R2.z ? 1 : 2; rankEl.textContent = rank === 1 ? T("🥇 1い", "🥇 1st") : T("🥈 2い", "🥈 2nd");
      if (!finished && C.z <= FIN) { finished = true; const r = C.z <= R2.z + 0 ? 1 : 2; if (r === 1) earn(20); win(r === 1 ? T("ライバルに かった！ 🥇", "You beat the rival! 🥇") : T("ライバルに まけちゃった。つぎは かとう！", "The rival won. Next time!")); }
      P.p.set(C.x, 0, C.z);
    };
  }

  /* ===== 🍽 restaurant: order as a customer, then work as the waiter ===== */
  if (kind === "food") {
    const floor = mesh(new THREE.PlaneGeometry(18, 14), new THREE.MeshToonMaterial({ gradientMap: K.grad, map: tex(256, 256, g => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? "#FFE0B2" : "#FFF3E0"; g.fillRect(x * 32, y * 32, 32, 32); } }) }), 0, .01, 0); floor.rotation.x = -Math.PI / 2;
    ground("#A5D6A7");
    mesh(rbox(18, 4, .4, .1), "#FFCCBC", 0, 2, -7); for (const sx of [-1, 1]) mesh(rbox(.4, 4, 14, .1), "#FFE0B2", sx * 9, 2, 0);
    const sign = labelSprite(T("🍽 ことば レストラン", "🍽 Word Restaurant"), "#E64A19", 6); sign.position.set(0, 4.8, -6.8); scene.add(sign);
    mesh(rbox(8, 1.1, 1.4, .15), "#8D6E63", 0, .55, -5.2); ST.solids.push({ box: [-4.2, 4.2, -6.2, -4.4] });   // counter
    const chef = npc("bear"); chef.root.position.set(0, 0, -6.3); const hatC = mesh(new THREE.CylinderGeometry(.35, .3, .5, 14), "#FFFFFF", 0, .55, 0, chef.head);
    const TB = [{ x: -5, z: 1 }, { x: 5, z: 1 }, { x: 0, z: 4.6 }];
    TB.forEach(tb => { mesh(new THREE.CylinderGeometry(1.1, 1.1, .12, 24), "#FFFFFF", tb.x, .9, tb.z); mesh(new THREE.CylinderGeometry(.12, .12, .9, 8), "#795548", tb.x, .45, tb.z); ST.solids.push({ x: tb.x, z: tb.z, r: 1.4 });
      for (const sx of [-1, 1]) mesh(rbox(.8, .5, .8, .15), "#E57373", tb.x + sx * 1.7, .25, tb.z); });
    ST.bounds = { box: [-8.4, 8.4, -4.2, 6.4] };
    const FOODS = X.KW.filter(w => w.c === "food");
    const waiter = npc("cat"); waiter.root.position.set(3, 0, -3.5);
    const bubble = (n, txt) => { const s = labelSprite(txt, "#5C6BC0", 3); s.position.set(0, 2.6, 0); n.root.add(s); setTimeout(() => n.root.remove(s), 2400); };
    // part A: you sit with two friends and order
    const friends = [npc(), npc()]; friends[0].root.position.set(5 + 1.7, 0, 1); friends[0].root.rotation.y = -Math.PI / 2; friends[1].root.position.set(5, 0, 1 - 1.7); friends[1].root.rotation.y = 0;
    [friends[0], friends[1]].forEach(f => { f.legs.forEach(l => l.rotation.x = -1.4); f.root.position.y = .1; });
    P.p.set(5 - 1.7, .1, 1); P.face = Math.PI / 2; P.lock = true; stick.style.display = "none"; me.legs.forEach(l => l.rotation.x = -1.4);
    actB.style.display = "none"; ST.cam = { d: 7.5, hgt: 6, look: 1, fixed: { x: 5, z: 1 } };
    const menu = h("div", { class: "g-scmenu" }); wrap.append(menu);
    const plates = []; let orderN = 0; const ORD = 3, people = [friends[0], friends[1], null];
    tipOnly(T("🍽 レストランに きたよ！ ともだちの ちゅうもんを してあげよう", "🍽 You're at a restaurant! Order for your friends"));
    function walkTo(n, x, zz, then) { n.go = { x, z: zz, then }; }
    function partA() {
      if (orderN >= ORD) return partB();
      const who = people[orderN], w = shuffle(FOODS)[0], opts = shuffle([w, ...others(w, 2, ["food"])]); misses = 0;
      walkTo(waiter, 3.4, 2.6, () => { const txt = showLine("what", null, T("🐱 ウェイター:", "🐱 Waiter:")); bubble(waiter, txt); say(txt);
        setTimeout(() => { if (ended) return; const nm = who ? T("ともだち", "Friend") : T("きみ", "You");
          qBox.innerHTML = ""; const sayB = h("button", { class: "g-w3b" }, "🔊"); sayB.onclick = () => say(w[lang], true);
          qBox.append(sayB, h("div", {}, h("span", { class: "tip" }, who ? T("ともだちは これが たべたい:", "Your friend wants:") : T("きみは これに しよう:", "You'll have:")), " ", h("span", { class: "w" }, w[lang]), h("div", { class: "rd" }, X.reading(w, lang) || "")));
          if (who) bubble(who, w[lang] + "!"); say(w[lang]);
          if (orderN === 0) setTimeout(() => menu.isConnected && menu.querySelector(".g-scmb") && guide("おなじ えを タッチしてね", "Tap the same picture"), 1500);
          menu.innerHTML = ""; menu.append(h("div", { class: "g-scmh" }, T("📜 メニュー（えらんでね）", "📜 Menu (pick one)")), h("div", { class: "g-scmrow" }, ...opts.map(o => h("button", { class: "g-scmb", onclick: e => {
            if (o !== w) { e.currentTarget.classList.add("ng"); e.currentTarget.disabled = true; say(o[lang]); hurt(T(`それは「${o[lang]}」だよ`, `That's "${o[lang]}"`)); setTimeout(() => say(w[lang], true), 900); return; }
            menu.innerHTML = ""; const line = ph("please", w[lang]); showLine("please", w, T("きみ:", "You:"));
            const mic = X.listenOnce ? h("button", { class: "g-btn main" }, T("🎤 いってみる（+5）", "🎤 Say it (+5)")) : null;
            const go = h("button", { class: "g-btn" }, T("▶ ちゅうもんする", "▶ Order"));
            const send = () => { menu.innerHTML = ""; bubble(me, line); say(line); learned(w, misses === 0); earn(misses ? 4 : 8);
              setTimeout(() => { const ty = showLine("thanks", null, T("🐱:", "🐱:")); bubble(waiter, ty); say(ty);
                walkTo(waiter, 0, -4, () => setTimeout(() => walkTo(waiter, 3.4, 2.6, () => {
                  const seat = who ? who.root.position : P.p; const pl = emojiSprite(w.e, "#FFB74D", 1.3); pl.position.set(5 + (seat.x - 5) * .45, 1.35, 1 + (seat.z - 1) * .45); scene.add(pl); plates.push(pl);
                  sfx("pop"); walkTo(waiter, 3, -3.5); orderN++; setTimeout(partA, 900); }), 600)); }, 1200); };
            go.onclick = send; pulse(go, true); say(line); if (orderN === 0) setTimeout(() => go.isConnected && guide("ひかっている ボタンを おして ちゅうもんしてね", "Press the shining button to order"), 2400);
            if (mic) mic.onclick = async () => { mic.textContent = "👂"; const res = await X.listenOnce(lang); const sc = Math.max(0, ...(res?.alts || []).map(x => X.scoreOf(line, x, lang)), ...(res?.alts || []).map(x => X.scoreOf(w[lang], x, lang)));
              if (sc >= .5) { earn(5); X.beep("up"); big(T("🌟 じょうず！", "🌟 Great!")); send(); } else { mic.textContent = T("🎤 もういちど", "🎤 Again"); X.toast(T("もう いっかい いってみてね", "Try once more")); } };
            menu.append(h("div", { class: "g-scmh" }, T("こう いって ちゅうもん！", "Say this to order!")), h("div", { class: "g-scmrow" }, mic, go)); } }, h("span", { class: "e" }, o.e)))));
        }, 1500); });
    }
    function partB() {
      tipOnly(T("みんなで たべよう！ たべものを タッチ", "Let's eat! Tap the food")); menu.innerHTML = ""; let eaten = 0;
      const eatAll = () => { if (eaten >= plates.length) return; };
      const iv = setInterval(() => { if (ended) return clearInterval(iv); const hit = tapHit(plates.filter(p => !p.eaten)); if (hit) eat(hit); }, 60);
      const eatB = h("button", { class: "g-btn main big g-hintp" }, T("😋 たべる", "😋 Eat")); setTimeout(() => guide("ひかっている ボタンを おして、みんなで たべよう", "Press the shining button and eat together"), 300); menu.append(eatB); eatB.onclick = () => { const p = plates.find(p => !p.eaten); if (p) eat(p); };
      function eat(p) { p.bites = (p.bites || 0) + 1; sfx("munch"); burst(p.position.x, p.position.y, p.position.z, 10, ["#FFB74D", "#FFF59D"], 3); p.scale.multiplyScalar(.7);
        if (p.bites >= 3) { p.eaten = true; scene.remove(p); eaten++; const y = ph("yummy"); showLine("yummy"); say(y); bubble(friends[eaten % 2], y); earn(3);
          if (eaten >= plates.length) { clearInterval(iv); menu.innerHTML = ""; setTimeout(partC, 1500); } } }
      eatAll();
    }
    // part C: now you are the waiter — hear the order, bring the right food
    function partC() {
      big(T("こんどは ウェイター！", "Now you're the waiter!")); P.lock = false; stick.style.display = ""; me.legs.forEach(l => l.rotation.x = 0); ST.cam = { d: 10, hgt: 9, look: 0 }; stickHint(true);
      setTimeout(() => guide("こんどは きみが おみせの ひと！ ひだりの まるで あるいて、やじるしの おきゃくさんの ところへ いこう", "Now you work here! Walk with the circle on the left to the customer with the arrow"), 1200);
      friends.forEach(f => scene.remove(f.root)); scene.remove(waiter.root); P.p.set(0, 0, -3); P.face = 0;
      const custs = TB.map((tb, i) => { const c = npc(); c.root.position.set(tb.x - 1.7, .1, tb.z); c.root.rotation.y = Math.PI / 2; c.legs.forEach(l => l.rotation.x = -1.4); return { n: c, tb, want: null }; });
      let served = 0; const NEED = 4; let carry = null, active = null, dishes = []; DBG.waiter = () => ({ active, dishes, served, carry });
      const ex = h("div", { class: "g-w3hint" }, T("おきゃくさんの ところへ いって ちゅうもんを きこう", "Walk to the customer and hear the order")); wrap.append(ex);
      function newOrder() { if (ended) return; active = custs[served % 3]; active.want = shuffle(FOODS)[0]; misses = 0; active.heard = false;
        const mk = emojiSprite("💬", "#5C6BC0", 1.1); mk.position.set(0, 2.9, 0); active.n.root.add(mk); active.mk = mk;
        tipOnly(T("💬の おきゃくさんの ところへ いこう", "Go to the customer with 💬")); setDishes(); setArrow(active.n.root.position, 3.8); }
      function setDishes() { dishes.forEach(d => scene.remove(d.sp)); const w = active.want, opts = shuffle([w, ...others(w, 2, ["food"])]);
        dishes = opts.map((o, j) => { const sp = emojiSprite(o.e, "#FFB74D", 1.2); sp.position.set(-2.6 + j * 2.6, 1.8, -5.1); scene.add(sp); return { o, sp, x: -2.6 + j * 2.6 }; }); }
      function hearOrder() { active.heard = true; active.n.root.remove(active.mk); const w = active.want, line = ph("please", w[lang]); bubble(active.n, line); say(line);
        showLine("please", w, T("おきゃくさん:", "Customer:")); setArrow(new V3(0, 0, -5.1), 3.2);
        if (served === 0) setTimeout(() => guide("うしろの カウンターで おなじ たべものを とって、もってきてね", "Get the same food at the counter behind you and bring it"), 2300); ex.textContent = T("カウンターで おなじ たべものを とって、もっていこう", "Get the same food at the counter and bring it"); }
      newOrder();
      update = (dt, t) => {
        if (!active || ended) return;
        const d = Math.hypot(P.p.x - (active.tb.x - 1.7), P.p.z - active.tb.z);
        if (!active.heard && d < 2.4) hearOrder();
        // pick up at the counter (walk in front of a dish)
        if (P.p.z < -3.4) for (const ds of dishes) if (Math.abs(P.p.x - ds.x) < 1 && carry?.o !== ds.o) { if (carry) { carry.sp.position.set(carry.x, 1.8, -5.1); } carry = ds; sfx("pop"); say(ds.o[lang]); if (active.heard) setArrow(active.n.root.position, 3.8); }
        if (carry) carry.sp.position.set(P.p.x, 2.9, P.p.z);
        if (carry && active.heard && d < 2.4) { if (carry.o === active.want) { const ty = ph("thanks"); bubble(active.n, ty); say(ty); earn(misses ? 5 : 10); learned(active.want, !misses); burst(P.p.x, 2, P.p.z, 30);
            setArrow(null); carry.sp.position.set(active.tb.x, 1.4, active.tb.z); const plate = carry.sp; dishes = dishes.filter(x => x !== carry); setTimeout(() => scene.remove(plate), 2500); carry = null; served++;
            if (served >= NEED) { dishes.forEach(x => scene.remove(x.sp)); ex.remove(); setTimeout(() => win(T("おみせは だいせいこう！", "The restaurant was a hit!")), 800); active = null; } else { active = null; setTimeout(newOrder, 1300); } }
          else { const no = ph("no") + " " + ph("please", active.want[lang]); bubble(active.n, no); say(no, true); carry.sp.position.set(carry.x, 1.8, -5.1); carry = null; { const rd = dishes.find(x => x.o === active.want); if (rd) setArrow(rd.sp.position, 3.2); } hurt(T("ちがう たべものだった！", "Wrong food!")); } }
      };
    }
    setTimeout(partA, 1600);
    const base = update; update = (dt, t) => { base(dt, t); for (const n of [waiter, chef]) { if (n.go) { const dx = n.go.x - n.root.position.x, dz = n.go.z - n.root.position.z, dl = Math.hypot(dx, dz);
        if (dl < .1) { const f = n.go.then; n.go = null; animate(n, 0, dt, t); f && f(); } else { const s = Math.min(dl, 3.2 * dt); n.root.position.x += dx / dl * s; n.root.position.z += dz / dl * s; n.root.rotation.y = Math.atan2(dx, dz); animate(n, 3.2, dt, t); } } else animate(n, 0, dt, t); } };
  }

  /* ===== 🗺 adventure: help 3 villagers find things, open the gate, beat the storm cloud ===== */
  if (kind === "adv") {
    ground("#7CC46A", 120); ST.bounds = { box: [-14, 14, -40, 12] };
    const path = mesh(new THREE.PlaneGeometry(4, 54), "#E8D5A8", 0, .02, -14); path.rotation.x = -Math.PI / 2;
    // trees never stand on a picture, an animal or the start, so everything can be reached
    const KEEP = [...Array.from({ length: 6 }, (_, i) => { const an = i / 6 * Math.PI * 2 + .4; return [Math.sin(an) * 8, -6 + Math.cos(an) * 9]; }), [-5, 2], [6, -6], [-6, -14], [0, 6]];
    for (let i = 0, n = 0; i < 400 && n < 46; i++) { const x = (Math.random() < .5 ? -1 : 1) * (4 + Math.random() * 11), zz = 10 - Math.random() * 30;
      if (KEEP.some(([kx, kz]) => Math.hypot(x - kx, zz - kz) < 2.6)) continue; n++; tree(x, zz, .8 + Math.random() * .7); ST.solids.push({ x, z: zz, r: .6 }); }
    for (let i = 0; i < 18; i++) { const sx = i % 2 ? 1 : -1; mesh(rbox(1.5, 3 + Math.random(), 1.5, .3), "#90A4AE", sx * (15 + Math.random()), 1.5, 10 - i * 3); }
    // the gate to the boss
    const gate = new THREE.Group(); gate.position.set(0, 0, -22); scene.add(gate);
    for (const sx of [-1, 1]) mesh(rbox(1.2, 5, 1.2, .2), "#8D6E63", sx * 3, 2.5, 0, gate).castShadow = true;
    const door = mesh(rbox(4.8, 4, .5, .15), "#A1887F", 0, 2, 0, gate); const lockS = emojiSprite("🔒", "#FFB300", 1.4); lockS.position.set(0, 2.4, .5); gate.add(lockS);
    const gateSolid = { box: [-3.6, 3.6, -22.5, -21.5] }; ST.solids.push(gateSolid);
    for (const sx of [-1, 1]) ST.solids.push({ box: sx < 0 ? [-30, -3.6, -22.5, -21.5] : [3.6, 30, -22.5, -21.5] });
    const keysEl = h("div", { class: "g-scrank" }, "🗝️ 0/3"); row2.append(keysEl);
    const VS = [{ x: -5, z: 2, k: "rabbit" }, { x: 6, z: -6, k: "bear" }, { x: -6, z: -14, k: "fox" }].map(v => { const n = npc(v.k); n.root.position.set(v.x, 0, v.z); const mk = emojiSprite("❗", "#FF7043", 1); mk.position.set(0, 2.8, 0); n.root.add(mk); return { ...v, n, mk, want: null, done: false, asked: false }; });
    const words = pool(["food", "animal", "thing"], 3); VS.forEach((v, i) => v.want = words[i]);
    const ITEMS = shuffle([...words, ...others(words[0], 1), ...others(words[1], 1), ...others(words[2], 1)]).map((w, i) => { const an = i / 6 * Math.PI * 2 + .4, x = Math.sin(an) * 8, zz = -6 + Math.cos(an) * 9;
      const sp = emojiSprite(w.e, "#AB47BC", 1.2); sp.position.set(x, 1.3, zz); scene.add(sp); const ring = mesh(new THREE.RingGeometry(.6, .8, 20), new THREE.MeshBasicMaterial({ color: "#FFEB3B", transparent: true, opacity: .7 }), x, .05, zz); ring.rotation.x = -Math.PI / 2; return { w, sp, ring, x, z: zz }; });
    let carry = null, keys = 0, boss = null, cur = null; DBG.VS = VS; DBG.ITEMS = ITEMS; DBG.boss = () => boss;
    actB.textContent = "❄️"; actB.classList.add("water"); actB.style.display = "none";
    tipOnly(T("❗の どうぶつに はなしかけて、たのみを きこう", "Talk to the animals with ❗ and hear what they need"));
    stickHint(true); setArrow(VS[0].n.root.position, 3.8);
    setTimeout(() => guide("ひだりの まるで あるいて、やじるしの どうぶつに あいに いこう", "Walk with the circle on the left to the animal with the arrow"), 400);
    const say2 = (n, txt) => { const s = labelSprite(txt, "#5C6BC0", 3.2); s.position.set(0, 3.6, 0); n.root.add(s); setTimeout(() => n.root.remove(s), 2600); say(txt); };
    const DROPS = [], dGeo = new THREE.SphereGeometry(.18, 8, 6), dMat = new THREE.MeshBasicMaterial({ color: "#FFFFFF" }); let shotT = 0;
    update = (dt, t) => {
      for (const it of ITEMS) { if (it !== carry) it.sp.position.y = 1.3 + Math.sin(t * 2.5 + it.x) * .15; it.ring.visible = it !== carry; }
      if (!boss) {
        for (const v of VS) { if (v.done) continue; const d = Math.hypot(P.p.x - v.x, P.p.z - v.z); v.n.root.rotation.y = Math.atan2(P.p.x - v.x, P.p.z - v.z); animate(v.n, 0, dt, t);
          if (d < 2.2 && !v.asked) { v.asked = true; cur = v; misses = 0; setArrow(null); if (keys === 0) setTimeout(() => !carry && guide("おなじ えを ひろって、もってきてね", "Pick up the same picture and bring it"), 2400); say2(v.n, ph("please", v.want[lang])); showLine("please", v.want, T("どうぶつ:", "Animal:")); }
          if (d < 2.2 && carry && v.asked && (carry.w === v.want || v === cur)) { if (carry.w === v.want) { v.done = true; v.n.root.remove(v.mk); say2(v.n, ph("thanks")); keys++; keysEl.textContent = `🗝️ ${keys}/3`; earn(misses ? 5 : 10); learned(v.want, !misses); burst(v.x, 2, v.z, 40);
                scene.remove(carry.sp); scene.remove(carry.ring); ITEMS.splice(ITEMS.indexOf(carry), 1); carry = null; big("🗝️ +1");
                { const nv = VS.find(x => !x.done); setArrow(nv ? nv.n.root.position : new V3(0, 0, -26), nv ? 3.8 : 3); if (keys >= 3) setTimeout(() => guide("もんが ひらいた！ やじるしの ほうへ すすもう", "The gate opened! Go toward the arrow"), 1500); }
                if (keys >= 3) { tipOnly(T("🔓 もんが ひらいた！ おくへ すすもう", "🔓 The gate opened! Go further")); ST.solids.splice(ST.solids.indexOf(gateSolid), 1); gate.remove(lockS); door.position.y = -3; sfx("whoosh"); }
                else tipOnly(T("ほかの ❗の どうぶつも たすけよう", "Help the other animals with ❗")); }
            else { say2(v.n, ph("no")); carry.sp.position.set(carry.x, 1.3, carry.z); carry = null; { const ri = ITEMS.find(x => x.w === v.want); if (ri) setArrow(ri.sp.position, 2.8); } hurt(T("それじゃ ないみたい", "That's not it")); setTimeout(() => say(v.want[lang], true), 900); } } }
        // walking past another picture while carrying one does not swap it: you have to stand on it for a moment
        for (const it of ITEMS) { const on = it !== carry && Math.hypot(P.p.x - it.x, P.p.z - it.z) < 1.25; it.dwell = on ? (it.dwell || 0) + dt : 0; it.ring.material.opacity = carry && on ? .4 + Math.min(1, it.dwell / .9) * .5 : .7; }
        for (const it of ITEMS) if (it !== carry && Math.hypot(P.p.x - it.x, P.p.z - it.z) < 1.25 && (!carry || carry !== it) && !it.cool && (!carry || it.dwell > .9)) { if (carry) { carry.sp.position.set(carry.x, 1.3, carry.z); carry.cool = 1; setTimeout(() => carry && (carry.cool = 0), 0); }
          carry = it; sfx("pop"); say(it.w[lang]); if (cur && !cur.done) setArrow(cur.n.root.position, 3.8); setTimeout(() => ITEMS.forEach(x => x.cool = 0), 800); }
        if (carry) carry.sp.position.set(P.p.x, 2.9, P.p.z);
        if (keys >= 3 && P.p.z < -25 && !boss) { boss = makeBoss(new V3(0, 0, -34), "cloud"); actB.style.display = ""; sfx("boss"); big(T("⛈ かみなり ぐもが きた！", "⛈ The storm cloud!")); }
      } else {
        if (input.actHeld || input.act) { shotT -= dt; if (shotT <= 0) { shotT = .35; const o = boss.orbs.reduce((a, b) => { const da = Math.abs(Math.atan2(b.sp.position.x - P.p.x, b.sp.position.z - P.p.z) - P.face), db = a ? Math.abs(Math.atan2(a.sp.position.x - P.p.x, a.sp.position.z - P.p.z) - P.face) : 9; return da < db ? b : a; }, null);
            const dir = o ? o.sp.position.clone().sub(new V3(P.p.x, 1.4, P.p.z)).normalize() : new V3(Math.sin(P.face), .15, Math.cos(P.face));
            const m = new THREE.Mesh(dGeo, dMat); m.position.set(P.p.x, 1.4, P.p.z); scene.add(m); DROPS.push({ m, v: dir.multiplyScalar(16), life: 1.2 }); sfx("pew"); } }
        input.act = false;
        const hit = tapHit(boss.orbs.map(o => o.sp)); if (hit) { const o = boss.orbs.find(x => x.sp === hit); const m = new THREE.Mesh(dGeo, dMat); m.position.set(P.p.x, 1.4, P.p.z); scene.add(m); DROPS.push({ m, v: o.sp.position.clone().sub(m.position).normalize().multiplyScalar(16), life: 1.2 }); sfx("pew"); }
        for (let i = DROPS.length - 1; i >= 0; i--) { const d = DROPS[i]; d.life -= dt; d.m.position.addScaledVector(d.v, dt); let gone = d.life <= 0; const o = boss.hitAt(d.m.position, .5); if (o && !gone) { boss.hit(o); gone = true; } if (gone) { scene.remove(d.m); DROPS.splice(i, 1); } }
        boss.update(dt, t);
      }
    };
    ST.bounds.box[2] = -40;
  }

  /* ===== 🎡 plaza (online, family and friends only): walk together, say hello with voiced phrases,
     water-balloon fight (soaked → back at the fountain), word quiz at the fountain fills your balloons, food stand ===== */
  /* ---------- playing together: other players' characters, voiced phrases, where everyone is ---------- */
  // Every message is numbers only. k:10 where I stand (+ which world w), k:11 a phrase, k:20.. the word hunt.
  function netCore(N, W, o = {}) {
    const where = N.where || (N.where = {}), RM = {}, ME = { food: null };
    const PHR = [["hello", "😊"], ["play", "🙌"], ["nice", "👍"], ["thanks", "🙏"], ["yummy", "😋"], ["bye", "👋"]];
    let phT = 0, hiT = 0, sendT = 0, hbT = 0, lastS = null;
    const bar = h("div", { class: "g-plbar" }, ...PHR.map(([k, e], i) => { const b = h("button", { class: "g-plb", "aria-label": k }, e);
      b.onclick = ev => { ev.stopPropagation(); X.unlockAudio(); if (phT > 0) return; phT = 1.2; sayPhrase(N.me, i); N.send({ k: 11, i, w: W }); }; return b; }));
    wrap.append(bar);
    function bubble(root, txt) { if (root.userData.bub) root.remove(root.userData.bub); const s = labelSprite(txt, "#5C6BC0", 3.6); s.position.y = 3.45; root.add(s); root.userData.bub = s;
      setTimeout(() => { if (root.userData.bub === s) { root.remove(s); root.userData.bub = null; } }, 3200); }
    function sayPhrase(p, i) {
      const k = PHR[i]?.[0]; if (!k) return;
      const r = p === N.me ? null : RM[p]; if (p !== N.me && !r) return;
      const txt = showLine(k, null, r ? N.name(p) : ""); bubble(r ? r.a.root : me.root, PHR[i][1] + " " + txt); say(txt);
      if (k === "yummy") { const who = r || ME; if (who.food) { (r ? r.a.root : me.root).remove(who.food); who.food = null; sfx("munch"); if (!r) earn(1); } }
    }
    function addRemote(p) {
      const avd = N.av(p), a = makeAvatar(avd); scene.add(a.root);
      const tag = labelSprite(N.name(p), N.col(p), 3.2); tag.position.y = 2.75; a.root.add(tag);
      const r = { p, a, cur: new V3(0, 0, 5), to: new V3(0, 0, 5), face: Math.PI, toF: Math.PI, seen: false, throwT: 0, food: null, y: 0, toY: 0, avKey: JSON.stringify(avd) };
      a.root.visible = false; RM[p] = r; return r;
    }
    const here = p => (where[p] | 0) === W;
    function roster() {
      const all = N.ids().filter(p => p !== N.me), ids = all.filter(here); let added = false;
      for (const p of Object.keys(RM).map(Number)) if (!ids.includes(p)) { scene.remove(RM[p].a.root); if (RM[p].pet) scene.remove(RM[p].pet); delete RM[p]; }
      for (const p of ids) {
        const old = RM[p];
        if (old && old.avKey !== JSON.stringify(N.av(p))) { scene.remove(old.a.root); const r = addRemote(p); r.cur.copy(old.cur); r.to.copy(old.to); r.face = old.face; r.toF = old.toF; r.seen = old.seen; r.a.root.visible = old.seen; }
        else if (!old) { addRemote(p); added = true; }
      }
      for (const p of Object.keys(where).map(Number)) if (!N.ids().includes(p)) delete where[p];
      o.onCount?.(ids.length + 1, all.length + 1);
      if (added) { lastS = null; setTimeout(() => sendPos(true), 300); setTimeout(sayHi, 500); }
      o.onRoster?.();
    }
    function sayHi() { if (hiT > 0 || ended) return; hiT = 8; tipOnly(T("ともだちが きたよ！ 😊 ボタンで あいさつ しよう", "A friend is here! Say hello with 😊")); pulse(bar.firstChild, true); setTimeout(() => pulse(bar.firstChild, false), 4000); }
    function sendPos(force) {
      if (!force && N.busy()) return false;
      const x = Math.round(P.p.x * 100), zz = Math.round(P.p.z * 100), f = Math.round(Math.atan2(Math.sin(P.face), Math.cos(P.face)) * 100), y = Math.round((P.p.y || 0) * 100);
      if (!force && lastS && Math.abs(x - lastS[0]) < 8 && Math.abs(zz - lastS[1]) < 8 && Math.abs(f - lastS[2]) < 20 && Math.abs(y - lastS[3]) < 30) return false;
      lastS = [x, zz, f, y]; where[N.me] = W; N.send({ k: 10, x, z: zz, f, y, w: W, pt: X.petIdx?.() || 0 }); return true;
    }
    N.onRoster = roster;
    N.onG = (p, d) => {
      if (!alive || !d) return;
      if (d.k === 10) where[p] = d.w | 0;
      if (p === N.me) { o.onMine?.(d); return; }
      if (d.k === 10) {
        if (!here(p)) { if (RM[p]) roster(); return; }
        const r = RM[p] || (N.ids().includes(p) ? (roster(), RM[p]) : null); if (!r) return;
        r.to.set((d.x | 0) / 100, 0, (d.z | 0) / 100); r.toF = (d.f | 0) / 100; r.toY = (d.y | 0) / 100;
        const pe = X.petList?.[(d.pt | 0) - 1]; if (pe !== r.petE) { if (r.pet) scene.remove(r.pet); r.pet = pe ? petSprite(pe) : null; r.petE = pe; if (r.pet) { r.pet.scale.set(1.1, 1.1, 1); r.pet.position.copy(r.cur); scene.add(r.pet); } }
        if (!r.seen) { r.seen = true; r.cur.copy(r.to); r.face = r.toF; r.a.root.visible = true; } return;
      }
      if (!here(p)) return o.onAway?.(p, d);
      const r = RM[p] || (N.ids().includes(p) ? (roster(), RM[p]) : null); if (!r) return;
      if (d.k === 11) return sayPhrase(p, d.i | 0);
      o.onMsg?.(p, d, r);
    };
    function tick(dt, t) {
      phT -= dt; hiT -= dt;
      sendT -= dt; hbT -= dt; if (sendT <= 0) { sendT = .3; if (sendPos(hbT <= 0)) hbT = 3; }
      for (const r of Object.values(RM)) {
        if (!r.seen) continue; const px = r.cur.x, pz = r.cur.z; r.cur.lerp(r.to, Math.min(1, dt * 7)); r.y += (r.toY - r.y) * Math.min(1, dt * 9);
        let da = r.toF - r.face; da = Math.atan2(Math.sin(da), Math.cos(da)); r.face += da * Math.min(1, dt * 10);
        r.a.root.position.set(r.cur.x, r.y, r.cur.z); r.a.root.rotation.y = r.face; animate(r.a, Math.hypot(r.cur.x - px, r.cur.z - pz) / Math.max(dt, .001), dt, t);
        r.throwT -= dt; if (r.throwT > 0) r.a.arms[1].rotation.x = -2.4;
        if (r.pet) { const tx = r.cur.x - Math.sin(r.face) * 1.2, tz = r.cur.z - Math.cos(r.face) * 1.2; r.pet.position.x += (tx - r.pet.position.x) * Math.min(1, dt * 5); r.pet.position.z += (tz - r.pet.position.z) * Math.min(1, dt * 5); r.pet.position.y = .7 + Math.abs(Math.sin(t * 9 + r.p)) * .1; }
      }
    }
    return { RM, ME, bar, bubble, sayPhrase, sendPos, roster, tick, here, where, PHR };
  }
  // a stand-in room for playing alone: my own messages come straight back, so the same game runs
  function soloNet() {
    const N = { me: 0, code: "", solo: true, where: {}, send: d => setTimeout(() => N.onG?.(0, JSON.parse(JSON.stringify(d))), 20), busy: () => false, ids: () => [0], av: () => av, name: () => T("あなた", "You"), col: () => "#ff7a59", invite: () => null, onG: null, onRoster: null };
    return N;
  }

  /* ===== 🌍 worlds to play in together: each one has its own place, music, words and a word hunt ===== */
  const WORLD = {
    pirate: { w: 1, icon: "🏴‍☠️", ja: "かいぞくの しま", en: "Pirate island", cats: ["sea", "food", "animal"], item: "たからばこ", sky: ["#4FC3F7", "#B3E5FC", "#FFF8E1"], fog: 0xBFE9FF },
    space: { w: 2, icon: "🚀", ja: "うちゅう ステーション", en: "Space station", cats: ["space", "thing", "color", "num"], item: "ほし", sky: ["#0B0F2E", "#1A237E", "#311B92"], fog: 0x14184A },
    ghost: { w: 3, icon: "👻", ja: "おばけ やしき", en: "Ghost house", cats: ["night", "animal", "color"], item: "おばけ", sky: ["#1A0F33", "#4A2C6E", "#7E57C2"], fog: 0x3A2458 },
    dino: { w: 4, icon: "🦖", ja: "きょうりゅうの もり", en: "Dino jungle", cats: ["jungle", "animal", "food"], item: "たまご", sky: ["#7FD3FF", "#C8F0C8", "#FFF3D6"], fog: 0xCDEFD8 },
  };
  if (WORLD[kind]) {
    const WD = WORLD[kind], N = X.net || soloNet(), R = 15, ROUNDS = 10, BOSS_R = 8;
    ST.bounds = { r: R - .6 }; ST.speed = 6.2;
    const wName = T(WD.ja, WD.en);
    // sky, fog and light for this world
    scene.background = tex(2, 256, (g) => { const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, WD.sky[0]); gr.addColorStop(.55, WD.sky[1]); gr.addColorStop(1, WD.sky[2]); g.fillStyle = gr; g.fillRect(0, 0, 2, 256); });
    scene.fog.color.set(WD.fog); scene.fog.near = 30; scene.fog.far = 90;
    const dark = kind === "space" || kind === "ghost";
    if (dark) { scene.traverse(o => { if (o.isHemisphereLight) o.intensity = kind === "ghost" ? .9 : 1.05; }); sun.intensity = kind === "ghost" ? .9 : 1.3; }

    /* --- the place itself --- */
    const deco = [];   // things that move a little every frame
    if (kind === "pirate") {
      const sea = mesh(new THREE.PlaneGeometry(260, 260), "#29B6F6", 0, -.25, 0); sea.rotation.x = -Math.PI / 2;
      mesh(new THREE.CylinderGeometry(R + 1.5, R + 3, .5, 48), "#F4D58D", 0, -.1, 0);
      for (let i = 0; i < 12; i++) { const an = i / 12 * Math.PI * 2 + .2, rr = R - 1 + (i % 2) * .8, t = new THREE.Group(); t.position.set(Math.sin(an) * rr, 0, Math.cos(an) * rr); scene.add(t);
        for (let k = 0; k < 5; k++) { const seg = mesh(rbox(.42 - k * .03, .7, .42 - k * .03, .1), "#A1887F", Math.sin(k * .5) * .15, .35 + k * .66, 0, t); seg.castShadow = true; }
        for (let k = 0; k < 6; k++) { const lf = mesh(rbox(2.2, .12, .55, .05), k % 2 ? "#43A047" : "#66BB6A", 0, 3.4, 0, t); lf.rotation.y = k / 6 * Math.PI * 2; lf.rotation.z = -.35; lf.position.x = Math.cos(k / 6 * Math.PI * 2) * .8; lf.position.z = -Math.sin(k / 6 * Math.PI * 2) * .8; lf.castShadow = true; }
        ST.solids.push({ x: t.position.x, z: t.position.z, r: .45 }); }
      // the pirate ship out at sea
      const ship = new THREE.Group(); ship.position.set(0, -.2, -R - 9); scene.add(ship);
      mesh(rbox(10, 2.2, 3.4, .6), "#6D4C41", 0, 1, 0, ship); mesh(rbox(10.4, .4, 3.6, .1), "#FFC93C", 0, 2.2, 0, ship); mesh(rbox(3, 1.6, 3, .3), "#5D4037", -3.5, 2.8, 0, ship);
      mesh(new THREE.CylinderGeometry(.18, .22, 8, 10), "#4E342E", 1, 6, 0, ship);
      const sail = mesh(rbox(4.6, 4, .12, .05), "#FAFAFA", 1, 6.4, .1, ship); const flag = emojiSprite("🏴‍☠️", "#212121", 1.8); flag.position.set(1, 10.5, 0); ship.add(flag);
      deco.push(t => { ship.position.y = -.2 + Math.sin(t * 1.3) * .25; ship.rotation.z = Math.sin(t * 1.1) * .04; sail.scale.x = 1 + Math.sin(t * 2) * .03; });
      for (const [x, zz] of [[-7, -6], [8, 3], [-4, 8]]) { const b = mesh(rbox(1.1, .8, .8, .1), "#8D6E63", x, .4, zz); b.rotation.y = x; ST.solids.push({ x, z: zz, r: .7 }); }
    }
    if (kind === "space") {
      mesh(new THREE.CylinderGeometry(R + 2, R + 3, .5, 48), "#B0BEC5", 0, -.2, 0);
      for (let i = 0; i < 9; i++) { const an = i * 2.4, rr = 3 + (i * 1.37) % 10; const c = mesh(new THREE.RingGeometry(.5, 1.1, 24), "#90A4AE", Math.sin(an) * rr, .07, Math.cos(an) * rr); c.rotation.x = -Math.PI / 2; }
      const stars = new THREE.BufferGeometry(), sp = []; for (let i = 0; i < 500; i++) { const a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI * .45, d = 120; sp.push(Math.cos(a) * Math.cos(b) * d, Math.sin(b) * d + 5, Math.sin(a) * Math.cos(b) * d); }
      stars.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3)); scene.add(new THREE.Points(stars, new THREE.PointsMaterial({ color: "#FFFFFF", size: .6, fog: false })));
      const earthB = mesh(new THREE.SphereGeometry(9, 32, 24), new THREE.MeshBasicMaterial({ color: "#1E88E5", fog: false }), -30, 26, -70);
      for (let i = 0; i < 6; i++) mesh(new THREE.SphereGeometry(3 + i % 3, 16, 12), new THREE.MeshBasicMaterial({ color: "#43A047", fog: false }), Math.sin(i * 2) * 6, Math.cos(i * 1.7) * 5, 6.5, earthB);
      const rocket = new THREE.Group(); rocket.position.set(9, 0, -8); scene.add(rocket);
      mesh(new THREE.CylinderGeometry(1, 1, 5, 20), "#ECEFF1", 0, 3, 0, rocket); mesh(new THREE.ConeGeometry(1, 2, 20), "#E53935", 0, 6.5, 0, rocket);
      for (let k = 0; k < 3; k++) { const f = mesh(rbox(.2, 1.4, 1.2, .05), "#E53935", Math.sin(k * 2.1) * 1, 1, Math.cos(k * 2.1) * 1, rocket); f.rotation.y = k * 2.1; }
      const win1 = mesh(new THREE.CircleGeometry(.4, 20), "#4FC3F7", 0, 4.2, 1.01, rocket); ST.solids.push({ x: 9, z: -8, r: 1.3 });
      const flame = mesh(new THREE.ConeGeometry(.6, 1.4, 12), new THREE.MeshBasicMaterial({ color: "#FFB300" }), 0, .2, 0, rocket); flame.rotation.x = Math.PI;
      deco.push(t => { flame.scale.y = .8 + Math.sin(t * 20) * .3; earthB.rotation.y = t * .05; });
      for (const [x, zz] of [[-9, 4], [6, 9], [-6, -9]]) { const d = mesh(new THREE.CylinderGeometry(1.2, 1.4, .5, 16), "#78909C", x, .25, zz); mesh(new THREE.SphereGeometry(1.1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshToonMaterial({ color: "#B3E5FC", transparent: true, opacity: .6, gradientMap: K.grad }), x, .5, zz); ST.solids.push({ x, z: zz, r: 1.4 }); }
    }
    if (kind === "ghost") {
      ground("#3F2D5C", 160); mesh(new THREE.CylinderGeometry(R + .5, R + .5, .15, 48), "#5B4380", 0, .02, 0);
      const house = new THREE.Group(); house.position.set(0, 0, -R - 3); scene.add(house);
      mesh(rbox(12, 7, 4, .3), "#4A3B6B", 0, 3.5, 0, house); const roof = mesh(new THREE.ConeGeometry(8, 4, 4), "#2E2246", 0, 9, 0, house); roof.rotation.y = Math.PI / 4;
      mesh(rbox(3, 5, 2.4, .2), "#4A3B6B", -4, 8.5, 0, house); mesh(new THREE.ConeGeometry(2, 2.6, 4), "#2E2246", -4, 12.2, 0, house).rotation.y = Math.PI / 4;
      const winM = new THREE.MeshBasicMaterial({ color: "#FFE082" }); for (const [x, y] of [[-3.5, 2.5], [3.5, 2.5], [-3.5, 5.2], [3.5, 5.2], [-4, 9]]) mesh(rbox(1.4, 1.4, .1, .1), winM, x, y, 2.05, house);
      mesh(rbox(2, 3, .1, .3), "#2E2246", 0, 1.5, 2.05, house);
      for (let i = 0; i < 10; i++) { const an = i / 10 * Math.PI * 2 + .3, rr = R - .8; const tb = mesh(rbox(.9, 1.2, .3, .3), "#9E9E9E", Math.sin(an) * rr, .6, Math.cos(an) * rr); tb.rotation.y = an; ST.solids.push({ x: tb.position.x, z: tb.position.z, r: .5 }); }
      for (let i = 0; i < 7; i++) { const an = i * 0.9 + 1, rr = 6 + (i % 3) * 2.5, x = Math.sin(an) * rr, zz = Math.cos(an) * rr; const pk = mesh(new THREE.SphereGeometry(.55, 16, 12), "#FF9800", x, .45, zz); pk.scale.y = .8;
        mesh(new THREE.CylinderGeometry(.06, .08, .3, 6), "#33691E", x, .95, zz); const face = emojiSprite("🎃", "#FF9800", 1.1); face.position.set(x, 1.6, zz); scene.add(face); ST.solids.push({ x, z: zz, r: .5 });
        if (i < 3) { const lt = new THREE.PointLight("#FFB74D", 2.5, 7, 1.5); lt.position.set(x, 1.2, zz); scene.add(lt); deco.push(t => lt.intensity = 2.2 + Math.sin(t * 9 + i) * .5); } }
      const moon = mesh(new THREE.SphereGeometry(5, 24, 16), new THREE.MeshBasicMaterial({ color: "#FFF9C4", fog: false }), 30, 35, -80);
    }
    if (kind === "dino") {
      ground("#7CC46A", 160); mesh(new THREE.CylinderGeometry(R, R, .15, 48), "#9BD67E", 0, .02, 0);
      for (let i = 0; i < 34; i++) { const an = i / 34 * Math.PI * 2, rr = R + 1.5 + (i % 3); tree(Math.sin(an) * rr, Math.cos(an) * rr, 1.1 + (i % 4) * .25); }
      for (const [x, zz] of [[-8, -3], [7, -6], [3, 8], [-6, 7]]) { tree(x, zz, 1.2); ST.solids.push({ x, z: zz, r: .6 }); }
      const vol = new THREE.Group(); vol.position.set(14, 0, -32); scene.add(vol);
      mesh(new THREE.ConeGeometry(12, 14, 24), "#795548", 0, 7, 0, vol); mesh(new THREE.CylinderGeometry(3, 3.6, 1, 20), "#FF7043", 0, 13.6, 0, vol);
      const puffs = []; for (let i = 0; i < 6; i++) { const p = mesh(new THREE.SphereGeometry(1.6, 12, 10), new THREE.MeshBasicMaterial({ color: "#BDBDBD", transparent: true, opacity: .7 }), 0, 15, 0, vol); puffs.push(p); }
      deco.push(t => puffs.forEach((p, i) => { const k = (t * .25 + i / 6) % 1; p.position.set(Math.sin(i * 3) * k * 3, 14 + k * 10, 0); p.scale.setScalar(.6 + k * 1.6); p.material.opacity = .75 * (1 - k); }));
      for (let i = 0; i < 5; i++) { const b = emojiSprite("🦋", "#FFFFFF", .7); scene.add(b); deco.push(t => b.position.set(Math.sin(t * .7 + i * 2) * 9, 2 + Math.sin(t * 3 + i) * .6, Math.cos(t * .5 + i * 1.3) * 9)); }
    }

    /* --- top bar: invite, how many are here, hearts, score, round --- */
    const invB = h("button", { class: "g-w3b", "aria-label": "invite" }, "📤");
    if (!N.solo) row3.append(invB);
    invB.onclick = () => { pulse(invB, false); if (wrap.querySelector(".g-w3sheet")) return;
      const sh = h("div", { class: "g-w3sheet" }, h("div", { class: "g-h center" }, T("📤 ともだちや かぞくを よぶ", "📤 Invite friends or family")),
        h("div", { class: "g-muted center" }, T(`へやばんごう ${N.code}。しっている ひとにだけ おくってね`, `Room ${N.code}. Only send it to people you know`)), N.invite(), X.btn(T("◀ とじる", "◀ Close"), "", () => sh.remove()));
      wrap.append(sh); };
    const whoEl = h("div", { class: "g-w3pill" }), rdT = h("b", {}), scEl = h("span", { class: "g-wscs" }), rdEl = h("div", { class: "g-w3pill g-wsc" }, rdT, scEl);
    row2.append(rdEl);
    const NC = netCore(N, WD.w, { onCount: (n) => { whoEl.textContent = `👥 ${n}`; if (n > 1) pulse(invB, false); }, onMsg: (p, d, r) => onHunt(p, d), onMine: d => onHunt(N.me, d), onRoster: () => drawScore() });
    const { RM } = NC;
    actB.textContent = kind === "space" ? "🚀" : "⤴"; actB.classList.add("jump");
    const back = h("button", { class: "g-w3b", "aria-label": "plaza" }, "🎡");
    if (!N.solo) { row3.append(back); back.onclick = () => { stop(); X.go("plaza"); }; }

    /* --- the word hunt: everyone hears the same word (each in the language they learn) and races to find its picture --- */
    const POOL = X.KW.filter(w => WD.cats.includes(w.c)), THEME = X.KW.filter(w => w.c === WD.cats[0]);
    const H = { r: 0, s: 0, from: 99, items: [], won: -1, sc: [0, 0, 0, 0], wonT: 0, lastMsg: 0, over: false, target: null };
    const rngOf = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
    const SC_KEYS = ["a", "b", "c", "d"];
    const players = () => [N.me, ...Object.keys(RM).map(Number)].sort((a, b) => a - b);
    const iAmHost = () => players()[0] === N.me;
    const itemGeo = { egg: new THREE.SphereGeometry(.55, 18, 14) };
    function makeItem(w, i, x, zz) {
      const g = new THREE.Group(); g.position.set(x, 0, zz); scene.add(g); let body = null, lid = null;
      if (kind === "pirate") { body = mesh(rbox(1.3, .8, .9, .12), "#8D5A3B", 0, .4, 0, g); mesh(rbox(1.34, .12, .94, .04), "#FFC93C", 0, .55, 0, g);
        lid = new THREE.Group(); lid.position.set(0, .82, -.45); g.add(lid); mesh(rbox(1.3, .32, .9, .15), "#A1673F", 0, .1, .45, lid); mesh(rbox(.2, .3, .1, .03), "#FFC93C", 0, -.05, .92, lid); }
      if (kind === "space") { body = mesh(new THREE.SphereGeometry(.7, 20, 16), ["#FF8A65", "#BA68C8", "#4DB6AC", "#FFD54F", "#64B5F6", "#F06292"][i % 6], 0, 1.4, 0, g);
        const ring = mesh(new THREE.TorusGeometry(1, .08, 8, 30), "#FFFFFF", 0, 1.4, 0, g); ring.rotation.x = 1.2; }
      if (kind === "ghost") { body = mesh(new THREE.SphereGeometry(.65, 18, 14), new THREE.MeshToonMaterial({ color: "#F5F5F5", gradientMap: K.grad, transparent: true, opacity: .92 }), 0, 1.3, 0, g); body.scale.y = 1.15;
        for (let k = 0; k < 5; k++) { const an = k / 5 * Math.PI * 2; mesh(new THREE.ConeGeometry(.2, .45, 6), "#F5F5F5", Math.sin(an) * .45, .62, Math.cos(an) * .45, g).rotation.x = Math.PI; }
        const face = new THREE.Mesh(new THREE.PlaneGeometry(.9, .55), new THREE.MeshBasicMaterial({ map: ghostFace("#3B2F2A"), transparent: true, depthWrite: false })); face.position.set(0, 1.38, .66); g.add(face); }
      if (kind === "dino") { const nest = mesh(new THREE.TorusGeometry(.75, .28, 8, 20), "#8D6E63", 0, .25, 0, g); nest.rotation.x = Math.PI / 2;
        body = mesh(itemGeo.egg, ["#FFF8E1", "#E1F5FE", "#F1F8E9", "#FCE4EC"][i % 4], 0, .75, 0, g); body.scale.y = 1.3; for (let k = 0; k < 4; k++) mesh(new THREE.SphereGeometry(.12, 8, 6), "#81C784", Math.sin(k * 1.6) * .48, .7 + (k % 2) * .3, Math.cos(k * 1.6) * .48, g); }
      body && (body.castShadow = true);
      const pic = emojiSprite(w.e, "#FFB300", 1.15); pic.position.set(0, kind === "space" || kind === "ghost" ? 2.65 : 2, 0); g.add(pic);
      return { g, w, i, base: new V3(x, 0, zz), body, lid, pic, cool: 0, gone: false, ph: i * 1.7 };
    }
    function clearItems() { for (const it of H.items) scene.remove(it.g); H.items = []; }
    function buildRound(r, s) {
      clearItems(); H.r = r; H.s = s; H.won = -1; H.over = false; bossRound(r); const rnd = rngOf(s + 7);
      const pick = arr => arr[Math.floor(rnd() * arr.length)];
      const target = rnd() < .55 && THEME.length ? pick(THEME) : pick(POOL); H.target = target;
      const opts = [target]; let guard = 0; while (opts.length < 6 && guard++ < 200) { const c = pick(POOL); if (!opts.includes(c) && c.e !== target.e && c[lang] !== target[lang]) opts.push(c); }
      for (let k = opts.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [opts[k], opts[j]] = [opts[j], opts[k]]; }
      const a0 = rnd() * Math.PI * 2;
      // never inside a tree, crate, pumpkin or another picture (same on every phone: the layout comes from the round's number)
      const clear = (x, zz) => ST.solids.every(s => s.r ? Math.hypot(x - s.x, zz - s.z) > s.r + 1.7 : !(x > s.box[0] - 1.7 && x < s.box[1] + 1.7 && zz > s.box[2] - 1.7 && zz < s.box[3] + 1.7)) && H.items.every(it => Math.hypot(x - it.base.x, zz - it.base.z) > 2.4);
      opts.forEach((w, i) => { let x = 0, zz = 0; for (let k = 0; k < 14; k++) { const an = a0 + i / opts.length * Math.PI * 2 + (rnd() - .5) * (.5 + k * .3), rr = 5 + rnd() * 6.5; x = Math.sin(an) * rr; zz = Math.cos(an) * rr; if (clear(x, zz)) break; }
        H.items.push(makeItem(w, i, x, zz)); });
      placePU(rnd, clear);
      rdT.textContent = `${r >= BOSS_R ? "👑" : WD.icon}${Math.min(r, ROUNDS)}/${ROUNDS}`;
      showWord(target, T(`の ${WD.item}を さがそう！`, `: find it!`)); setTimeout(() => { if (H.r === r && !ended) say(target[lang]); }, 600);
      if (r === 1 && !H.toldHow) { H.toldHow = true; setTimeout(() => guide(`ことばを きいて、おなじ えの ${WD.item}に さわってね。いちばん はやく みつけた ひとに ほしが つくよ`, `Listen to the word and touch the ${WD.en === "Pirate island" ? "chest" : "one"} with the same picture. The fastest finder gets a star`), 1500); }
      setArrow(null); H.hintT = PET.e ? 6 : 9; FX.hintSaid = 0;
    }
    function hostRound(r) { const s = 1 + Math.floor(Math.random() * 99000); const d = { k: 20, r, s }; SC_KEYS.forEach((k, i) => d[k] = H.sc[i] | 0); N.send(d); }
    function drawScore() {
      const ps = players(); scEl.innerHTML = "";
      for (const p of ps) scEl.append(h("span", { class: "g-wsci" + (p === N.me ? " me" : "") }, (p === N.me ? "⭐" : "🌟") + (H.sc[p] | 0)));
    }
    function onHunt(p, d) {
      H.lastMsg = clock;
      if (d.k === 20) {   // a round starts (or the host repeats it for someone who just came)
        const r = d.r | 0, s = d.s | 0; if (r < 1) return;
        SC_KEYS.forEach((k, i) => { if (typeof d[k] === "number") H.sc[i] = Math.max(H.sc[i] | 0, d[k] | 0); });
        if (r === 1 && H.r >= ROUNDS) H.sc = [0, 0, 0, 0];   // a new match
        if (r > H.r || (r === 1 && H.r >= ROUNDS) || (r === H.r && s !== H.s && p < H.from && H.won < 0)) { H.from = p; closeFinal(); buildRound(r, s); }
        drawScore(); return;
      }
      if (d.k === 23) { if ((d.r | 0) === H.r && FX.pu && (d.u | 0) === FX.pu.u) takePU(p, d.u | 0); return; }
      if (d.k === 21) {   // someone touched the right picture: the first message in the room's order wins
        const r = d.r | 0, i = d.i | 0, it = H.items[i];
        if (r !== H.r || H.won >= 0 || !it || it.w !== H.target) return;
        H.won = p; H.wonT = clock; H.sc[p] = (H.sc[p] | 0) + 1; it.gone = true; drawScore();
        found(it, p); return;
      }
    }
    function found(it, p) {
      const mine = p === N.me, nm = mine ? T("あなた", "You") : N.name(p);
      burst(it.g.position.x, 1.5, it.g.position.z, 46, kind === "ghost" ? ["#E1BEE7", "#FFFFFF", "#B39DDB"] : kind === "space" ? ["#FFD54F", "#FFFFFF", "#80DEEA"] : undefined); sfx("pop");
      if (it.lid) it.lid.rotation.x = -1.6;
      if (kind === "pirate") burst(it.g.position.x, 1, it.g.position.z, 30, ["#FFC93C", "#FFE082", "#FFFFFF"], 5);
      big(`${mine ? "⭐" : "🌟"} ${nm}  ${it.w.e} ${it.w[lang]}!`);
      say(it.w[lang]); learned(it.w, mine);
      if (mine) { const bonus = X.wBonus?.(kind) || 1; FX.combo++; if (FX.combo >= 3 && FX.fever <= 0) feverOn(); earn(5 * bonus * (FX.fever > 0 ? 2 : 1)); X.sticker?.(kind, it.w); X.vib?.(40); }
      if (H.r >= BOSS_R) bossHit();
      setTimeout(() => { if (H.items.includes(it)) it.g.visible = false; }, 1100);
      if (H.r >= ROUNDS) setTimeout(final, 2600);
    }
    let finSh = null;
    function closeFinal() { finSh?.remove(); finSh = null; P.lock = false; }
    function final() {
      if (finSh || ended) return; const ps = players(), best = Math.max(...ps.map(p => H.sc[p] | 0)), myS = H.sc[N.me] | 0;
      const rank = 1 + ps.filter(p => (H.sc[p] | 0) > myS).length, stars = N.solo ? (myS >= 9 ? 3 : myS >= 6 ? 2 : 1) : rank === 1 ? 3 : rank === 2 ? 2 : 1;
      z.wmedal = z.wmedal || {}; const was = z.wmedal[kind] || 0; if (stars > was) z.wmedal[kind] = stars;
      earn((N.solo ? 10 : rank === 1 ? 30 : 15) * (X.wBonus?.(kind) || 1)); X.daily?.(kind); X.save(); X.beep("up"); X.music?.("win");
      for (let k = 0; k < 4; k++) setTimeout(() => burst(P.p.x + (Math.random() - .5) * 4, 2, P.p.z + (Math.random() - .5) * 4, 40), k * 250);
      P.lock = true;
      finSh = h("div", { class: "g-w3sheet" }, h("div", { class: "g-h center" }, `${WD.icon} ${wName}`),
        h("div", { class: "g-wpod" }, ...ps.sort((a, b) => (H.sc[b] | 0) - (H.sc[a] | 0)).map(p => h("div", { class: "g-wpodr" + (p === N.me ? " me" : "") }, h("b", {}, ["🥇", "🥈", "🥉", "🎖"][ps.filter(q => (H.sc[q] | 0) > (H.sc[p] | 0)).length] || "🎖"), h("span", {}, p === N.me ? T("あなた", "You") : N.name(p)), h("b", {}, "⭐" + (H.sc[p] | 0))))),
        h("div", { class: "g-big center g-medal" }, ["🥉", "🥈", "🥇"][stars - 1]), stars > was && was ? h("div", { class: "g-muted center" }, T("きろく こうしん！", "New best!")) : null,
        h("div", { class: "g-big coin center" }, `+${coinsGot} 🪙`), X.luckyBox(),
        X.btn(T("🔁 もういっかい", "🔁 Play again"), "main big", () => { closeFinal(); X.music?.(kind); if (iAmHost()) { H.sc = [0, 0, 0, 0]; hostRound(1); } }),
        N.solo ? X.btn(T("🌍 ほかの せかいへ", "🌍 Other worlds"), "", () => { stop(); X.worlds?.(); }) : X.btn(T("🎡 ひろばに もどる", "🎡 Back to the plaza"), "", () => { stop(); X.go("plaza"); }));
      wrap.append(finSh); H.over = true; H.overT = clock;
    }

    /* --- hazards (each player sees their own) and hearts --- */
    let napT = 0;
    ST.onOut = () => { if (napT > 0) return; napT = 3; P.lock = true; big(T("😵 ひとやすみ…", "😵 Short rest…")); setTimeout(() => { if (!alive) return; pow = POW; drawPow(); P.lock = !!finSh; napT = 0; P.hurt = 2; big(T("✨ ふっかつ！", "✨ Back again!")); }, 2600); };
    const HZ = [];
    if (kind === "pirate") for (let i = 0; i < 3; i++) { const c = new THREE.Group(); scene.add(c); mesh(rbox(.9, .45, .7, .2), "#E53935", 0, .3, 0, c); for (const sx of [-1, 1]) { mesh(rbox(.35, .25, .3, .1), "#EF5350", sx * .65, .45, .25, c); mesh(new THREE.SphereGeometry(.09, 8, 6), "#212121", sx * .18, .62, .3, c); }
      HZ.push({ g: c, t: i * 2.1, upd(dt, t, hz) { const an = t * .35 + i * 2.1, rr = 6 + i * 2.6; c.position.set(Math.sin(an) * rr + Math.sin(t * 4 + i) * .6, 0, Math.cos(an) * rr); c.rotation.y = an; }, hit: T("いたっ！ カニに はさまれた", "Ouch! A crab pinched you"), r: .9 }); }
    if (kind === "dino") { const d = new THREE.Group(); scene.add(d); const bodyC = "#66BB6A";
      mesh(rbox(2.6, 1.8, 1.6, .5), bodyC, 0, 2.2, 0, d).castShadow = true; mesh(rbox(1, 1.6, 1, .35), bodyC, 0, 3.3, 1, d); const hd = mesh(rbox(1.3, 1, 1.6, .35), bodyC, 0, 4.2, 1.5, d);
      mesh(new THREE.SphereGeometry(.14, 8, 6), "#212121", .4, 4.45, 2.2, d); mesh(new THREE.SphereGeometry(.14, 8, 6), "#212121", -.4, 4.45, 2.2, d);
      const tail = mesh(rbox(.8, .8, 2.4, .3), bodyC, 0, 1.9, -1.8, d); for (let k = 0; k < 5; k++) mesh(new THREE.ConeGeometry(.22, .5, 4), "#FFB74D", 0, 3.2 - k * .1, .5 - k * .6, d);
      const lg = [-1, 1].map(sx => { const l = mesh(rbox(.7, 1.4, .8, .25), "#4CAF50", sx * .8, .7, 0, d); return l; });
      HZ.push({ g: d, upd(dt, t) { const an = t * .22, rr = 7; d.position.set(Math.sin(an) * rr, 0, Math.cos(an * 1.3) * rr * .8); d.rotation.y = an + Math.PI / 2 + Math.sin(t) * .2; lg[0].position.y = .7 + Math.max(0, Math.sin(t * 5)) * .3; lg[1].position.y = .7 + Math.max(0, -Math.sin(t * 5)) * .3; tail.rotation.y = Math.sin(t * 3) * .3; hd.rotation.x = Math.sin(t * 2) * .1; },
        hit: T("ドシン！ きょうりゅうに ぶつかった", "Bump! The dinosaur ran into you"), r: 2, push: 5 }); }
    const MET = [];
    if (kind === "space") HZ.push({ upd(dt, t, hz) { hz.k = (hz.k || 2.5) - dt; if (hz.k > 0) return; hz.k = 2.2 + Math.random() * 1.5;
      const x = P.p.x + (Math.random() - .5) * 5, zz = P.p.z + (Math.random() - .5) * 5, ring = mesh(new THREE.RingGeometry(.6, .9, 24), new THREE.MeshBasicMaterial({ color: "#FF5252", transparent: true, opacity: .8 }), x, .08, zz); ring.rotation.x = -Math.PI / 2;
      const m = mesh(new THREE.DodecahedronGeometry(.5), "#FF7043", x + 3, 14, zz - 3); MET.push({ m, ring, x, zz, t: 0 }); } });
    if (kind === "ghost") { const bat = emojiSprite("🦇", "#7E57C2", 1.3); scene.add(bat); bat.visible = false;
      HZ.push({ upd(dt, t, hz) { hz.k = (hz.k ?? 5) - dt; if (hz.k > 0) { bat.visible = false; return; }
        if (!hz.dive) { hz.dive = { from: new V3(P.p.x + 10, 6, P.p.z - 10), to: new V3(P.p.x, 1.2, P.p.z), t: 0 }; sfx("whoosh"); X.toast(T("🦇 こうもりが くるよ！ ジャンプで よけよう", "🦇 A bat! Jump to dodge")); }
        const dv = hz.dive; dv.t += dt / 1.6; bat.visible = true; bat.position.lerpVectors(dv.from, dv.to, Math.min(1, dv.t)); bat.position.y += Math.sin(dv.t * Math.PI) * 2;
        if (dv.t >= 1 && !dv.hit) { dv.hit = true; if (Math.hypot(P.p.x - dv.to.x, P.p.z - dv.to.z) < 1.4 && (P.p.y || 0) < .6) hurt(T("きゃっ！ こうもりに ぶつかった", "Eek! The bat got you")); }
        if (dv.t >= 1.5) { hz.dive = null; hz.k = 5 + Math.random() * 4; } } }); }


    /* --- fun extras: power-ups to pick up, a combo fever, and a boss in the last rounds --- */
    const UIb = h("div", { class: "g-boss" }), UIf = h("div", { class: "g-fever" }), UIp = h("div", { class: "g-pw" });
    wrap.append(UIf); row3.append(UIb, UIp);
    const FX = { combo: 0, fever: 0, speed: 0, mag: 0, pu: null, hintSaid: 0, pwTxt: "" };
    const PU = [{ e: "⚡", c: "#FFD600", ja: "はやい くつ！ 8びょう はやく はしれるよ", en: "Fast shoes! Run fast for 8 seconds" },
      { e: "🧲", c: "#E53935", ja: "じしゃく！ ただしい えが よってくるよ", en: "Magnet! The right picture comes to you" },
      { e: "⭐", c: "#FFB300", ja: "スター！ 8びょう むてき", en: "Star! Nothing can hurt you for 8 seconds" }];
    const aura = mesh(new THREE.TorusGeometry(.8, .09, 8, 30), new THREE.MeshBasicMaterial({ color: "#FFEB3B", transparent: true, opacity: .85 }), 0, .15, 0); aura.rotation.x = Math.PI / 2; aura.visible = false;
    function placePU(rnd, clear) {
      if (FX.pu) { scene.remove(FX.pu.g); FX.pu = null; }
      if (rnd() > .6) return; const u = Math.floor(rnd() * 3), D = PU[u]; let x = 0, zz = 0;
      for (let k = 0; k < 20; k++) { const an = rnd() * Math.PI * 2, rr = 3 + rnd() * 8; x = Math.sin(an) * rr; zz = Math.cos(an) * rr; if (clear(x, zz)) break; }
      const g = new THREE.Group(); g.position.set(x, 0, zz); scene.add(g);
      const ring = mesh(new THREE.TorusGeometry(.6, .07, 8, 26), new THREE.MeshBasicMaterial({ color: D.c }), 0, .1, 0, g); ring.rotation.x = Math.PI / 2;
      const sp = emojiSprite(D.e, D.c, .95); sp.position.set(0, 1.1, 0); g.add(sp);
      FX.pu = { g, sp, u, x, z: zz, taken: false, cool: 0 };
    }
    function takePU(p, u) {
      const pu = FX.pu; if (!pu || pu.taken) return; pu.taken = true; burst(pu.x, 1, pu.z, 22, [PU[u].c, "#FFFFFF"], 5); scene.remove(pu.g);
      if (p !== N.me) { X.toast(T(`${N.name(p)}が ${PU[u].e} を とった！`, `${N.name(p)} got ${PU[u].e}!`)); return; }
      sfx("boost"); X.vib?.(30); big(`${PU[u].e} ${T(PU[u].ja.split("！")[0] + "！", PU[u].en.split("!")[0] + "!")}`, "fever"); guide(PU[u].ja, PU[u].en);
      if (u === 0) FX.speed = 8; if (u === 1) FX.mag = 10; if (u === 2) P.star = 8;
    }
    function feverOn() { FX.fever = 12; UIf.style.display = "block"; X.vib?.(80);
      setTimeout(() => { if (!alive || FX.fever <= 0) return; big(T("🔥 フィーバー！ コイン 2ばい", "🔥 Fever! Double coins"), "fever"); sfx("boost"); for (let k = 0; k < 3; k++) setTimeout(() => burst(P.p.x, 2, P.p.z, 30), k * 200); }, 1500);
      setTimeout(() => { if (alive && FX.fever > 0) guide("フィーバー！ コインが 2ばい だよ", "Fever! Double coins!"); }, 2600); }
    // the boss: comes in round BOSS_R, loses a heart every time a word is found, and throws things at everyone
    const BOSS = { g: null, hp: 0, at: new V3(0, 0, -12.5), body: null, k: 2.5, shots: [], dead: false, flash: 0, y: 0 };
    const BOSSN = { pirate: ["🐙", "タコ せんちょう", "Captain Octopus", "#7E57C2"], space: ["☄️", "いんせき キング", "Meteor King", "#FF7043"], ghost: ["👻", "おばけ キング", "Ghost King", "#B39DDB"], dino: ["🦖", "ティラノ キング", "T-rex King", "#8D6E63"] }[kind];
    function makeBoss() {
      let best = null; for (let k = 0; k < 24; k++) { const an = Math.PI + (k % 2 ? 1 : -1) * Math.floor((k + 1) / 2) * .26, x = Math.sin(an) * 12.3, zz = Math.cos(an) * 12.3;
        if (ST.solids.every(s => s.r ? Math.hypot(x - s.x, zz - s.z) > s.r + 2.2 : !(x > s.box[0] - 2.2 && x < s.box[1] + 2.2 && zz > s.box[2] - 2.2 && zz < s.box[3] + 2.2))) { best = [x, zz]; break; } }
      if (best) BOSS.at.set(best[0], 0, best[1]);
      const g = new THREE.Group(); g.position.copy(BOSS.at); scene.add(g); BOSS.g = g; const col = BOSSN[3];
      const eye = (x, y, zz, s = 1) => { mesh(new THREE.SphereGeometry(.32 * s, 12, 10), "#FFFFFF", x, y, zz, g); mesh(new THREE.SphereGeometry(.16 * s, 10, 8), "#212121", x, y, zz + .22 * s, g); };
      if (kind === "pirate") { BOSS.body = mesh(new THREE.SphereGeometry(1.6, 24, 18), col, 0, 2.6, 0, g); BOSS.body.scale.y = 1.15;
        BOSS.legs = []; for (let k = 0; k < 6; k++) { const an = k / 6 * Math.PI * 2, l = mesh(new THREE.CylinderGeometry(.18, .34, 2.4, 10), col, Math.sin(an) * 1.3, .9, Math.cos(an) * 1.3, g); l.rotation.z = Math.sin(an) * .6; l.rotation.x = -Math.cos(an) * .6; BOSS.legs.push(l); }
        eye(-.55, 2.9, 1.35); eye(.55, 2.9, 1.35); const hat = mesh(new THREE.CylinderGeometry(1.1, 1.5, .7, 20), "#212121", 0, 4.25, 0, g); mesh(new THREE.CircleGeometry(.3, 16), "#FFFFFF", 0, 4.25, 1.31, g); }
      if (kind === "space") { BOSS.body = mesh(new THREE.DodecahedronGeometry(1.8), col, 0, 3.2, 0, g); BOSS.y = 1; eye(-.6, 3.4, 1.55); eye(.6, 3.4, 1.55);
        for (let k = 0; k < 4; k++) { const f = mesh(new THREE.ConeGeometry(.3, 1.2, 8), "#FFB300", Math.sin(k * 1.57) * 1.8, 3.2, Math.cos(k * 1.57) * 1.8 - .2, g); f.rotation.z = -Math.sin(k * 1.57) * 1.57; f.rotation.x = Math.cos(k * 1.57) * 1.57; } }
      if (kind === "ghost") { BOSS.body = mesh(new THREE.SphereGeometry(1.7, 24, 18), new THREE.MeshToonMaterial({ color: "#F3E5F5", gradientMap: K.grad, transparent: true, opacity: .9 }), 0, 3, 0, g); BOSS.body.scale.y = 1.2; BOSS.y = 1;
        for (let k = 0; k < 7; k++) { const an = k / 7 * Math.PI * 2; mesh(new THREE.ConeGeometry(.4, .9, 6), "#F3E5F5", Math.sin(an) * 1.2, 1.2, Math.cos(an) * 1.2, g).rotation.x = Math.PI; }
        const face = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.3), new THREE.MeshBasicMaterial({ map: ghostFace("#3B2F2A"), transparent: true, depthWrite: false })); face.position.set(0, 3.2, 1.75); g.add(face); }
      if (kind === "dino") { const c2 = "#A1887F"; BOSS.body = mesh(rbox(3, 2.2, 2, .6), col, 0, 2.6, 0, g); mesh(rbox(1.4, 1.8, 1.2, .4), col, 0, 3.8, 1.1, g); mesh(rbox(1.8, 1.3, 2.1, .45), col, 0, 4.8, 1.8, g);
        mesh(rbox(1.5, .35, 1.4, .1), "#FFFFFF", 0, 4.25, 2.3, g); eye(-.55, 5.2, 2.8, .8); eye(.55, 5.2, 2.8, .8); mesh(rbox(1, 1, 2.8, .35), c2, 0, 2.2, -2.2, g);
        for (const sx of [-1, 1]) { mesh(rbox(.8, 1.6, .9, .3), c2, sx * .9, .8, 0, g); mesh(rbox(.3, .7, .3, .1), col, sx * .9, 3.2, 1.7, g); } }
      const crown = new THREE.Group(); crown.position.set(0, kind === "dino" ? 5.6 : kind === "pirate" ? 4.7 : 5.1, kind === "dino" ? 1.8 : 0); g.add(crown);
      mesh(new THREE.CylinderGeometry(.7, .75, .4, 16), "#FFC107", 0, 0, 0, crown); for (let k = 0; k < 5; k++) { const an = k / 5 * Math.PI * 2; mesh(new THREE.ConeGeometry(.16, .45, 6), "#FFC107", Math.sin(an) * .62, .4, Math.cos(an) * .62, crown); }
      mesh(new THREE.SphereGeometry(.12, 8, 6), "#E53935", 0, .05, .72, crown);
      g.rotation.y = Math.atan2(-BOSS.at.x, -BOSS.at.z); g.scale.setScalar(.01); BOSS.grow = 0;
      ST.solids.push(BOSS.solid = { x: BOSS.at.x, z: BOSS.at.z, r: 1.9 });
    }
    function drawBoss() { UIb.style.display = BOSS.g && !BOSS.dead ? "inline-block" : "none"; UIb.textContent = `👑 ${T(BOSSN[1], BOSSN[2])}  ${"❤️".repeat(Math.max(0, BOSS.hp))}${"🖤".repeat(Math.max(0, ROUNDS - BOSS_R + 1 - BOSS.hp))}`; }
    function bossRound(r) {
      if (r < BOSS_R) { if (BOSS.g) { scene.remove(BOSS.g); ST.solids.splice(ST.solids.indexOf(BOSS.solid), 1); BOSS.g = null; BOSS.shots.forEach(s => { scene.remove(s.m); scene.remove(s.ring); }); BOSS.shots = []; } BOSS.dead = false; drawBoss(); return; }
      const fresh = !BOSS.g; if (fresh) makeBoss(); BOSS.dead = false; BOSS.hp = ROUNDS - r + 1; BOSS.k = 3; drawBoss();
      if (fresh) { big(`👑 ${T(BOSSN[1] + "が あらわれた！", BOSSN[2] + " is here!")}`, "fever"); sfx("boss"); X.vib?.(120);
        setTimeout(() => guide(`ボスが でたよ！ ことばの えを みつけると ボスに あたるよ。なげて くる ものは あかい まるから にげてね`, `The boss is here! Each picture you find hits the boss. Run from the red circles!`), 1800); }
    }
    function bossHit() {
      if (!BOSS.g || BOSS.dead) return; BOSS.hp--; BOSS.flash = .5; drawBoss(); sfx("boss"); burst(BOSS.at.x, 3, BOSS.at.z, 40, ["#FFEB3B", "#FFFFFF", BOSSN[3]], 7);
      if (BOSS.hp <= 0) { BOSS.dead = true; BOSS.dieT = 0; drawBoss(); setTimeout(() => { if (!alive) return; big(T(`🎉 ${BOSSN[1]}を やっつけた！`, `🎉 You beat the ${BOSSN[2]}!`), "fever"); earn(20 * (X.wBonus?.(kind) || 1)); X.beep("up");
        for (let k = 0; k < 5; k++) setTimeout(() => burst(BOSS.at.x + (Math.random() - .5) * 3, 3, BOSS.at.z + (Math.random() - .5) * 3, 40), k * 180); }, 600); }
    }
    function bossTick(dt, t) {
      const g = BOSS.g; if (!g) return;
      BOSS.grow = Math.min(1, BOSS.grow + dt * 1.2); BOSS.flash = Math.max(0, BOSS.flash - dt);
      if (BOSS.dead) { BOSS.dieT += dt; g.rotation.y += dt * 8; g.scale.setScalar(Math.max(.01, 1 - BOSS.dieT * .8)); g.position.y = BOSS.dieT * 2; if (BOSS.dieT > 1.3) g.visible = false; }
      else { const sc = (.3 + .7 * (1 - Math.pow(1 - BOSS.grow, 3))) * (1 + BOSS.flash * .25 * Math.sin(t * 40)); g.scale.setScalar(sc); g.position.y = BOSS.y * Math.sin(t * 1.5) * .4 + (BOSS.y ? .3 : 0);
        g.rotation.y = Math.atan2(P.p.x - BOSS.at.x, P.p.z - BOSS.at.z) + Math.sin(t * 2) * .1; g.rotation.z = BOSS.flash * Math.sin(t * 30) * .3;
        if (BOSS.legs) BOSS.legs.forEach((l, i) => l.rotation.y = Math.sin(t * 3 + i) * .4);
        if (kind === "space") BOSS.body.rotation.y += dt * .8;
        // throw: a red circle on the ground shows where it lands
        if (H.won < 0 && !P.lock && BOSS.grow >= 1) { BOSS.k -= dt; if (BOSS.k <= 0) { BOSS.k = 2.4 + Math.random() * 1.2;
          const x = P.p.x + (Math.random() - .5) * 3, zz = P.p.z + (Math.random() - .5) * 3, ring = mesh(new THREE.RingGeometry(.6, .9, 24), new THREE.MeshBasicMaterial({ color: "#FF5252", transparent: true, opacity: .85 }), x, .08, zz); ring.rotation.x = -Math.PI / 2;
          const m = mesh(new THREE.SphereGeometry(.42, 14, 10), { pirate: "#311B92", space: "#FF7043", ghost: "#CE93D8", dino: "#8D6E63" }[kind], BOSS.at.x, 3.5, BOSS.at.z);
          BOSS.shots.push({ m, ring, x, zz, t: 0 }); sfx("whoosh"); } } }
      for (let i = BOSS.shots.length - 1; i >= 0; i--) { const s = BOSS.shots[i]; s.t += dt / 1.3; const k = Math.min(1, s.t);
        s.m.position.set(BOSS.at.x + (s.x - BOSS.at.x) * k, 3.5 * (1 - k) + Math.sin(k * Math.PI) * 4 + .4, BOSS.at.z + (s.zz - BOSS.at.z) * k); s.ring.scale.setScalar(1.3 - k * .5);
        if (k >= 1) { scene.remove(s.m); scene.remove(s.ring); BOSS.shots.splice(i, 1); burst(s.x, .4, s.zz, 16, [s.m.material.color.getStyle(), "#FFFFFF"], 4); sfx("bump");
          if (Math.hypot(P.p.x - s.x, P.p.z - s.zz) < 1.3 && (P.p.y || 0) < .6) hurt(T("ボスの こうげき！ あかい まるから にげよう", "The boss got you! Run from the red circle")); } }
    }
    function fxTick(dt, t) {
      FX.speed = Math.max(0, FX.speed - dt); FX.mag = Math.max(0, FX.mag - dt);
      if (FX.fever > 0) { FX.fever -= dt; if (FX.fever <= 0) { UIf.style.display = "none"; FX.combo = 0; } }
      ST.speed = 6.2 * (FX.speed > 0 ? 1.6 : 1);
      const pu = FX.pu; if (pu && !pu.taken) { pu.sp.position.y = 1.1 + Math.sin(t * 3) * .2; pu.g.rotation.y += dt * 2; pu.cool -= dt;
        if (pu.cool <= 0 && !P.lock && Math.hypot(pu.x - P.p.x, pu.z - P.p.z) < 1.3) { pu.cool = 1.5; N.send({ k: 23, r: H.r, u: pu.u }); } }
      if (FX.mag > 0 && H.won < 0) { const it = H.items.find(x => x.w === H.target && !x.gone); if (it) { const dx = P.p.x - it.g.position.x, dz = P.p.z - it.g.position.z, d = Math.hypot(dx, dz);
        if (d > 1.6) { it.g.position.x += dx / d * dt * 2.6; it.g.position.z += dz / d * dt * 2.6; } } }
      const on = P.star > 0 || FX.fever > 0; aura.visible = on;
      if (on) { aura.position.set(P.p.x, .15 + (P.p.y || 0), P.p.z); aura.rotation.z = t * 4; aura.material.color.setHSL(P.star > 0 ? .14 : (t * .7) % 1, 1, .55); aura.scale.setScalar(1 + Math.sin(t * 8) * .08); }
      const txt = [FX.combo > 0 && FX.fever <= 0 ? `🔥${FX.combo}/3` : "", FX.fever > 0 ? `🔥FEVER ${Math.ceil(FX.fever)}` : "", FX.speed > 0 ? `⚡${Math.ceil(FX.speed)}` : "", FX.mag > 0 ? `🧲${Math.ceil(FX.mag)}` : "", P.star > 0 ? `⭐${Math.ceil(P.star)}` : ""].filter(Boolean).join("  ");
      if (txt !== FX.pwTxt) { FX.pwTxt = txt; UIp.textContent = txt; UIp.style.display = txt ? "inline-block" : "none"; }
      bossTick(dt, t);
    }
    DBG.FX = FX; DBG.BOSS = BOSS; DBG.petPos = () => PET.sp ? PET.sp.position.clone() : null;

    /* --- jumping (space: you float for a long time) --- */
    P.p.y = 0; let vy = 0; const GRAV = kind === "space" ? 7 : 24, JV = kind === "space" ? 7 : 9;
    P.p.set((Math.random() - .5) * 4, 0, 3);
    const start = () => {
      NC.roster(); setTimeout(() => NC.sendPos(true), 150); drawScore();
      setTimeout(() => { if (!alive) return; if (H.r === 0 && iAmHost()) hostRound(1); }, N.solo ? 900 : 2600);
      setTimeout(() => guide(`${WD.ja}へ ようこそ！ ひだりの まるで あるいて、みぎの ボタンで ジャンプ。きこえた ことばの えを さがしてね`, `Welcome to ${WD.en}! Walk with the circle on the left and jump with the button on the right. Find the picture of the word you hear`), 400);
      stickHint(true);
    };
    DBG.clock = () => clock; DBG.H = H; DBG.items = () => H.items.map(it => ({ x: it.g.position.x, z: it.g.position.z, e: it.w.e, ok: it.w === H.target, gone: it.gone })); DBG.RM = RM; DBG.N = N; DBG.hostRound = hostRound;

    update = (dt, t) => {
      NC.tick(dt, t); deco.forEach(f => f(t)); fxTick(dt, t);
      // jump
      if (input.act) { input.act = false; if ((P.p.y || 0) <= .001 && !P.lock) { vy = JV; sfx("boost"); } }
      if (P.p.y > 0 || vy > 0) { vy -= GRAV * dt; P.p.y = Math.max(0, P.p.y + vy * dt); if (P.p.y === 0) vy = 0; }
      // items: bob, flee (ghosts), touch
      for (const it of H.items) {
        if (!it.g.visible) continue; it.cool -= dt;
        if (kind === "space") { it.g.position.y = Math.sin(t * 1.6 + it.ph) * .35; it.body.rotation.y += dt; }
        if (kind === "ghost" && !it.gone) { const dx = it.g.position.x - P.p.x, dz = it.g.position.z - P.p.z, d = Math.hypot(dx, dz);
          if (d < 3.2 && d > .01) { it.g.position.x += dx / d * dt * 1.6; it.g.position.z += dz / d * dt * 1.6; } else { it.g.position.x += (it.base.x - it.g.position.x) * dt * .3; it.g.position.z += (it.base.z - it.g.position.z) * dt * .3; }
          const rr = Math.hypot(it.g.position.x, it.g.position.z); if (rr > R - 1.5) { it.g.position.x *= (R - 1.5) / rr; it.g.position.z *= (R - 1.5) / rr; }
          it.g.position.y = .2 + Math.sin(t * 2 + it.ph) * .25; it.g.rotation.y = Math.atan2(P.p.x - it.g.position.x, P.p.z - it.g.position.z); }
        if (kind === "dino" && !it.gone) it.body.rotation.z = Math.sin(t * 6 + it.ph) * .08;
        it.pic.position.y = (kind === "space" || kind === "ghost" ? 2.65 : 2) + Math.sin(t * 3 + it.ph) * .12;
        if (it.gone || H.won >= 0 || P.lock || it.cool > 0) continue;
        const d = Math.hypot(it.g.position.x - P.p.x, it.g.position.z - P.p.z);
        if (d < (kind === "ghost" ? 1.2 : 1.35)) {
          if (it.w === H.target) { it.cool = 1.5; it.g.scale.setScalar(1.2); setTimeout(() => it.g.scale.setScalar(1), 200); N.send({ k: 21, r: H.r, i: it.i }); }
          else { it.cool = 1.6; say(it.w[lang]); X.beep("ng"); if (FX.fever <= 0) FX.combo = 0; hurt(T(`それは「${it.w[lang]}」！ よく きいてね`, `That's "${it.w[lang]}"! Listen again`)); setTimeout(() => { if (H.target && H.won < 0) say(H.target[lang], true); }, 1200);
            const dx = P.p.x - it.g.position.x, dz = P.p.z - it.g.position.z, dd = Math.hypot(dx, dz) || 1; P.p.x += dx / dd * .8; P.p.z += dz / dd * .8; }
        }
      }
      // hint: after a while the right one shines, then the arrow shows it
      if (H.won < 0 && H.target && !P.lock) { H.hintT -= dt; const it = H.items.find(x => x.w === H.target);
        if (H.hintT < 0 && it && !arwAt) { setArrow(it.g.position, kind === "space" || kind === "ghost" ? 4 : 3.4); say(H.target[lang], true);
          if (PET.sp && !FX.hintSaid) { FX.hintSaid = 1; PET.goTo = it.g.position; PET.goT = 5; X.toast(T(`${PET.e} こっちだよ！`, `${PET.e} Over here!`)); } } }
      else if (arwAt) setArrow(null);
      // hazards
      for (const hz of HZ) { hz.upd(dt, t, hz); if (hz.g && hz.r && (P.p.y || 0) < .5 && !P.lock) { const d = Math.hypot(hz.g.position.x - P.p.x, hz.g.position.z - P.p.z);
        if (d < hz.r) { if (hurt(hz.hit)) { const k = (hz.push || 2.2) / (d || 1); P.p.x += (P.p.x - hz.g.position.x) * k * .5; P.p.z += (P.p.z - hz.g.position.z) * k * .5; if (kind === "dino") sfx("boss"); } } } }
      for (let i = MET.length - 1; i >= 0; i--) { const m = MET[i]; m.t += dt / 1.2; const k = Math.min(1, m.t); m.m.position.set(m.x + 3 * (1 - k), 14 * (1 - k) + .3, m.zz - 3 * (1 - k)); m.m.rotation.x += dt * 5; m.ring.scale.setScalar(1.3 - k * .5);
        if (k >= 1) { scene.remove(m.m); scene.remove(m.ring); MET.splice(i, 1); burst(m.x, .4, m.zz, 18, ["#FF7043", "#FFB74D", "#BDBDBD"], 4); sfx("bump");
          if (Math.hypot(P.p.x - m.x, P.p.z - m.zz) < 1.3 && (P.p.y || 0) < .6) hurt(T("いんせきが おちてきた！ あかい まるから にげよう", "A meteor! Run from the red circle")); } }
      // the host moves the game on; if the host left, the next player does it
      if (H.won >= 0 && !H.over && H.r < ROUNDS && clock - H.wonT > 2.4 && clock - (H.nextAsk || -9) > 3) {
        const ps = players(), late = clock - H.wonT > 6; if (iAmHost() || (late && ps[1] === N.me)) { H.nextAsk = clock; hostRound(H.r + 1); } }
      if (H.r === 0 && clock > (N.solo ? 2 : 6) && clock - (H.nextAsk || -9) > 4 && iAmHost()) { H.nextAsk = clock; hostRound(1); }
      if (H.over && clock - H.overT > 10 && iAmHost() && clock - (H.nextAsk || -9) > 4) { H.nextAsk = clock; H.sc = [0, 0, 0, 0]; hostRound(1); }
      if (!N.solo && iAmHost() && H.r > 0 && clock - (H.beat || 0) > 3) { H.beat = clock; const d = { k: 20, r: H.r, s: H.s }; SC_KEYS.forEach((k, i) => d[k] = H.sc[i] | 0); N.send(d); }
    };
    start();
  }
  if (kind === "plaza") {
    const N = X.net, R = 17; ST.bounds = { r: R - .5 }; ST.speed = 6;
    ground("#8BD66E", 120);
    mesh(new THREE.CylinderGeometry(R, R, .2, 56), "#B7E59A", 0, .02, 0);
    { const rg = mesh(new THREE.RingGeometry(5.5, 7, 48), "#EADBB8", 0, .13, 0); rg.rotation.x = -Math.PI / 2; }
    for (let i = 0; i < 30; i++) { const an = i / 30 * Math.PI * 2; tree(Math.sin(an) * (R + 2.5), Math.cos(an) * (R + 2.5), .9 + (i % 3) * .2); }
    for (let i = 0; i < 48; i++) { const an = i / 48 * Math.PI * 2; mesh(rbox(.3, .9, .3, .06), i % 2 ? "#FFFFFF" : "#64B5F6", Math.sin(an) * R, .45, Math.cos(an) * R); }
    // the fountain in the middle: answer its word quiz to fill your water balloons
    mesh(new THREE.CylinderGeometry(2.4, 2.6, .6, 32), "#B0BEC5", 0, .3, 0); const wtr = mesh(new THREE.CylinderGeometry(2.2, 2.2, .1, 32), "#4FC3F7", 0, .62, 0);
    mesh(new THREE.CylinderGeometry(.18, .3, 1.8, 10), "#E0E0E0", 0, 1.2, 0);
    const jet = mesh(new THREE.SphereGeometry(.5, 14, 10), new THREE.MeshBasicMaterial({ color: "#B3E5FC", transparent: true, opacity: .8 }), 0, 2.3, 0);
    ST.solids.push({ x: 0, z: 0, r: 2.7 });
    const fSign = emojiSprite("💧", "#29B6F6", 1.3); fSign.position.set(0, 3.5, 0); scene.add(fSign);
    for (const [x, zz, ry] of [[-9, 5, .6], [9, 5, -.6], [-9.5, -5, 2.4], [9.5, -5, -2.4]]) { const b = new THREE.Group(); b.position.set(x, 0, zz); b.rotation.y = ry; scene.add(b);
      mesh(rbox(2.4, .2, .7, .06), "#A1887F", 0, .55, 0, b); mesh(rbox(2.4, .6, .15, .06), "#A1887F", 0, .95, -.3, b); for (const sx of [-1, 1]) mesh(rbox(.15, .5, .6, .04), "#6D4C41", sx, .25, 0, b);
      ST.solids.push({ x, z: zz, r: 1.1 }); }
    // the food stand: order in the language you are learning, then eat together
    const SX = 0, SZ = -11.5, stall = new THREE.Group(); stall.position.set(SX, 0, SZ); scene.add(stall);
    mesh(rbox(4, 1.1, 1.3, .12), "#FFFFFF", 0, .55, 0, stall); mesh(rbox(4.2, .2, 1.5, .06), "#FF8A65", 0, 1.15, 0, stall);
    for (const sx of [-1, 1]) mesh(new THREE.CylinderGeometry(.08, .08, 1.8, 8), "#BDBDBD", sx * 1.9, 2, .5, stall);
    for (let i = 0; i < 6; i++) mesh(rbox(.72, .15, 1.6, .04), i % 2 ? "#FFFFFF" : "#EF5350", -1.8 + i * .72, 2.95, .2, stall);
    const cook = npc("bear"); cook.root.position.set(SX, 0, SZ - 1.1);
    const stSign = labelSprite(T("🍔 たべもの やさん", "🍔 Food stand"), "#FF7043", 3.6); stSign.position.set(SX, 3.7, SZ); scene.add(stSign);
    ST.solids.push({ box: [SX - 2.1, SX + 2.1, SZ - 1.8, SZ + .7] });
    const FOOD = X.KW.filter(w => w.c === "food" && w.e !== "💧");
    P.p.set((Math.random() - .5) * 6, 0, 6); P.face = Math.PI;

    /* top bar: invite, balloons, who is here */
    const invB = h("button", { class: "g-w3b", "aria-label": "invite" }, "📤");
    row3.append(invB);
    invB.onclick = () => { pulse(invB, false); if (wrap.querySelector(".g-w3sheet")) return;
      const sh = h("div", { class: "g-w3sheet" }, h("div", { class: "g-h center" }, T("📤 ともだちや かぞくを よぶ", "📤 Invite friends or family")),
        h("div", { class: "g-muted center" }, T(`へやばんごう ${N.code}。しっている ひとにだけ おくってね`, `Room ${N.code}. Only send it to people you know`)), N.invite(), X.btn(T("◀ とじる", "◀ Close"), "", () => sh.remove()));
      wrap.append(sh); };
    const MAXB = 5; let balls = 3;
    const ballEl = h("div", { class: "g-w3pill" }), whoEl = h("div", { class: "g-w3pill" });
    const drawBalls = () => { ballEl.textContent = `🎈 ${balls}/${MAXB}`; ballEl.classList.toggle("g-hintp", balls === 0); };
    row2.append(ballEl, whoEl); drawBalls();
    actB.textContent = "💦"; actB.classList.add("water");

    const NC = netCore(N, 0, { onCount: (n, all) => { whoEl.textContent = `👥 ${n}`; if (all > 1) pulse(invB, false); drawPortals(); }, onMsg: (p, d, r) => plazaMsg(p, d, r), onAway: () => drawPortals(), onRoster: () => drawPortals() });
    const { RM, ME, bar, bubble, sendPos } = NC;

    /* water balloons */
    const BAL = [], bGeo = new THREE.SphereGeometry(.28, 14, 10), BCOL = ["#4FC3F7", "#F06292", "#FFD54F", "#81C784"];
    let lastHit = -1, outNow = false, emptyTold = false;
    function launch(from, to, col, mine) { const m = mesh(bGeo, col, from.x, 1.6, from.z); const d = Math.hypot(to.x - from.x, to.z - from.z);
      BAL.push({ m, from: new V3(from.x, 1.6, from.z), to: new V3(to.x, .2, to.z), t: 0, dur: .35 + d * .05, mine }); sfx("whoosh"); }
    function throwBall(tgt) {
      if (outNow || P.lock) return;
      if (balls <= 0) { sfx("bump"); X.toast(T("みずが ないよ！ 💧ふんすいで ことばクイズに こたえよう", "No water! Answer the word quiz at the 💧 fountain")); setArrow(new V3(0, 0, 0), 4.6);
        if (!emptyTold) { emptyTold = true; guide("みずが なくなったよ。まんなかの ふんすいに いって、ことばクイズに こたえよう", "Out of water. Go to the fountain in the middle and answer the word quiz"); } return; }
      if (!tgt) { let bd = 12; for (const r of Object.values(RM)) { if (!r.seen) continue; const d = Math.hypot(r.cur.x - P.p.x, r.cur.z - P.p.z), an = Math.atan2(r.cur.x - P.p.x, r.cur.z - P.p.z);
        let da = an - P.face; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) < 1 && d < bd) { bd = d; tgt = r; } } }
      if (tgt) P.face = Math.atan2(tgt.cur.x - P.p.x, tgt.cur.z - P.p.z);
      const dist = tgt ? Math.min(11, Math.hypot(tgt.cur.x - P.p.x, tgt.cur.z - P.p.z) + .4) : 8, to = new V3(P.p.x + Math.sin(P.face) * dist, 0, P.p.z + Math.cos(P.face) * dist);
      balls--; drawBalls(); ST.throwT = .3; launch(P.p, to, BCOL[N.me % 4], true);
      N.send({ k: 15, x: Math.round(to.x * 100), z: Math.round(to.z * 100) });
    }
    const splash = (x, zz) => { burst(x, 1.4, zz, 30, ["#29B6F6", "#E1F5FE", "#FFFFFF", "#81D4FA"], 5); sfx("pop"); };
    ST.onOut = () => {
      if (outNow) return; outNow = true; P.lock = true; P.v.set(0, 0, 0); splash(P.p.x, P.p.z); big(T("💦 びしょぬれ！", "💦 Soaked!"));
      N.send({ k: 13, b: lastHit }); X.vib?.(120);
      setTimeout(() => { if (!alive) return; P.p.set((Math.random() - .5) * 6, 0, 5); P.face = Math.PI; pow = POW; drawPow(); balls = Math.max(balls, 3); drawBalls(); outNow = false; P.lock = false; P.hurt = 2; big(T("✨ ふっかつ！", "✨ Back again!")); sendPos(true); }, 1600);
    };

    /* the fountain quiz and the food stand */
    let atF = false, atS = false;
    function quizSheet() {
      P.lock = true; P.v.set(0, 0, 0); setArrow(null);
      const cand = pool(null, 8), w = cand[Math.floor(Math.random() * cand.length)], opts = shuffle([w, ...others(w, 2)]); let miss = 0;
      const sayB = h("button", { class: "g-w3b" }, "🔊"); sayB.onclick = () => say(w[lang], miss > 0);
      const pics = h("div", { class: "g-pics" }, ...opts.map(o => { const b = h("button", { class: "g-pic", "data-ok": o === w ? "1" : "" }, o.e);
        b.onclick = () => { if (o === w) { balls = MAXB; drawBalls(); learned(w, !miss); earn(miss ? 2 : 4); say(w[lang]); sfx("pop"); big(`${w.e} ${w[lang]}!  🎈×${MAXB}`); sh.remove(); P.lock = false; }
          else { miss++; b.classList.add("ng"); b.disabled = true; X.beep("ng"); setTimeout(() => say(w[lang], true), 250); pics.querySelector('[data-ok="1"]')?.classList.add("g-hintp"); } }; return b; }));
      const sh = h("div", { class: "g-w3sheet g-plquiz" }, h("div", { class: "g-h center" }, T("💧 ことばクイズ！ あたると みずふうせんが たまるよ", "💧 Word quiz! Get it right to fill your balloons")),
        h("div", { class: "g-row center" }, sayB, h("b", { class: "g-kword" }, w[lang])), h("div", { class: "g-muted center" }, X.reading(w, lang) || ""), pics,
        X.btn(T("◀ あとで", "◀ Later"), "", () => { sh.remove(); P.lock = false; }));
      wrap.append(sh); setTimeout(() => say(w[lang]), 300); DBG.quiz = { w, sh };
    }
    function foodSheet() {
      P.lock = true; P.v.set(0, 0, 0);
      const opts = shuffle(FOOD).slice(0, 4);
      say(ph("what")); showLine("what", null, "🐻");
      const sh = h("div", { class: "g-w3sheet" }, h("div", { class: "g-h center" }, T("🐻「なにに しますか？」 たべたい ものを えらんでね", "🐻 \"What would you like?\" Pick something to eat")),
        h("div", { class: "g-pics four" }, ...opts.map(w => { const b = h("button", { class: "g-pic lbl" }, w.e, h("span", { class: "lb" }, w[lang]));
          b.onclick = () => { const txt = showLine("please", w); say(txt); bubble(me.root, txt); learned(w, true); earn(2);
            if (ME.food) me.root.remove(ME.food); ME.food = emojiSprite(w.e, "#FF7043", .8); ME.food.position.set(.45, 1.15, .4); me.root.add(ME.food);
            N.send({ k: 14, w: X.KW.indexOf(w) }); sh.remove(); P.lock = false;
            setTimeout(() => { if (!ended && ME.food) { tipOnly(T("😋 ボタンで「おいしい！」って いって たべよう", "Press 😋 to say \"Yummy!\" and eat")); pulse(bar.children[4], true); setTimeout(() => pulse(bar.children[4], false), 4000); } }, 1800); }; return b; })),
        X.btn(T("◀ あとで", "◀ Later"), "", () => { sh.remove(); P.lock = false; }));
      wrap.append(sh); DBG.food = { sh, opts };
    }

    /* gates to the worlds (they show who is inside and today's bonus), a trampoline, the sticker book */
    const PORT = [["pirate", -14, -3], ["space", 14, -3], ["ghost", -10, -11.6], ["dino", 10, -11.6]].map(([id, x, zz]) => {
      const W = WORLD[id], g = new THREE.Group(), ry = Math.atan2(-x, -zz); g.position.set(x, 0, zz); g.rotation.y = ry; scene.add(g);
      const col = { pirate: "#FF7043", space: "#5C6BC0", ghost: "#8E24AA", dino: "#43A047" }[id];
      for (const sx of [-1, 1]) { mesh(rbox(.5, 3.2, .5, .12), col, sx * 1.5, 1.6, 0, g).castShadow = true; ST.solids.push({ x: x + sx * 1.5 * Math.cos(ry), z: zz - sx * 1.5 * Math.sin(ry), r: .35 }); }
      mesh(rbox(3.6, .55, .6, .2), col, 0, 3.3, 0, g);
      const disk = mesh(new THREE.CircleGeometry(1.3, 28), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .55 }), 0, .07, 0, g); disk.rotation.x = -Math.PI / 2;
      const sw = mesh(new THREE.PlaneGeometry(2.5, 3), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .3, side: THREE.DoubleSide, depthWrite: false }), 0, 1.5, 0, g);
      const ic = emojiSprite(W.icon, col, 1.6); ic.position.set(0, 4.6, 0); g.add(ic);
      const lb = labelSprite(T(W.ja, W.en), col, 3.8); lb.position.set(0, 5.75, 0); g.add(lb);
      return { id, g, x, zz, col, sw, ic, cnt: null, key: null, bonus: (X.wBonus?.(id) || 1) > 1 };
    });
    function drawPortals() {
      for (const pt of PORT) {
        const n = Object.entries(NC.where).filter(([p, w]) => +p !== N.me && N.ids().includes(+p) && w === WORLD[pt.id].w).length, key = n + (pt.bonus ? "b" : "");
        if (pt.key === key) continue; pt.key = key; if (pt.cnt) pt.g.remove(pt.cnt); pt.cnt = null;
        const txt = [n ? `👥${n}` : "", pt.bonus ? T("✨コイン2ばい", "✨2x coins") : ""].filter(Boolean).join(" ");
        if (txt) { pt.cnt = labelSprite(txt, n ? "#E53935" : "#FFB300", 3.4); pt.cnt.position.set(0, 6.85, 0); pt.g.add(pt.cnt); }
      }
    }
    const tramp = new THREE.Group(); tramp.position.set(6.5, 0, 9); scene.add(tramp);
    mesh(new THREE.CylinderGeometry(1.5, 1.5, .35, 28), "#29B6F6", 0, .35, 0, tramp); const mat = mesh(new THREE.CylinderGeometry(1.25, 1.25, .38, 28), "#263238", 0, .36, 0, tramp);
    for (let k = 0; k < 6; k++) { const an = k / 6 * Math.PI * 2; mesh(rbox(.14, .35, .14, .04), "#90A4AE", Math.sin(an) * 1.35, .17, Math.cos(an) * 1.35, tramp); }
    const tSign = emojiSprite("🤸", "#29B6F6", 1); tSign.position.set(0, 2.4, 0); tramp.add(tSign);
    const stkB = h("button", { class: "g-w3b", "aria-label": "stickers" }, "📒"); stkB.onclick = e => { e.stopPropagation(); X.stickers?.(); };
    row3.append(stkB);
    let pvy = 0, going = false;
    function plazaExtra(dt, t) {
      for (const pt of PORT) { pt.sw.material.opacity = .22 + Math.sin(t * 3 + pt.x) * .1; pt.ic.position.y = 4.6 + Math.sin(t * 2 + pt.x) * .15;
        if (!going && !P.lock && !outNow && !wrap.querySelector(".g-w3sheet") && Math.hypot(P.p.x - pt.x, P.p.z - pt.zz) < 1.2) {
          going = true; P.lock = true; sfx("whoosh"); big(`🌀 ${WORLD[pt.id].icon} ${T(WORLD[pt.id].ja, WORLD[pt.id].en)}`); fade.classList.add("on");
          setTimeout(() => { stop(); X.go(pt.id); }, 650); } }
      // the trampoline: step on it and fly
      const dT = Math.hypot(P.p.x - 6.5, P.p.z - 9);
      if (dT < 1.3 && (P.p.y || 0) <= .001 && pvy <= 0) { pvy = 12; sfx("boost"); mat.scale.y = .4; setTimeout(() => mat.scale.y = 1, 150); }
      if ((P.p.y || 0) > 0 || pvy > 0) { pvy -= 24 * dt; P.p.y = Math.max(0, (P.p.y || 0) + pvy * dt); if (P.p.y === 0) pvy = 0; }
      if (!told && clock > 7 && !P.lock) { told = true; if (!z.toldPortal) { z.toldPortal = 1; X.save(); guide("ひろばの まわりに ある ゲートに はいると、ぼうけんの せかいに いけるよ。かいぞく、うちゅう、おばけ、きょうりゅう！", "Walk into a gate around the plaza to visit an adventure world: pirates, space, ghosts and dinosaurs!"); setArrow(new V3(PORT[0].x, 0, PORT[0].zz), 7.5); setTimeout(() => setArrow(null), 6000); } }
    }
    let told = false;
    DBG.PORT = PORT;
    /* messages from the room */
    function plazaMsg(p, d, r) {
      if (d.k === 15) { if (!r.seen) return; r.throwT = .3; launch(r.cur, { x: (d.x | 0) / 100, z: (d.z | 0) / 100 }, BCOL[p % 4], false); return; }
      if (d.k === 12) { const t = d.t | 0;
        if (t === N.me) { lastHit = p; splash(P.p.x, P.p.z); hurt(T(`ばしゃっ！ ${N.name(p)} の みずふうせん`, `Splash! ${N.name(p)}'s balloon`)); }
        else if (RM[t]?.seen) splash(RM[t].cur.x, RM[t].cur.z); return; }
      if (d.k === 13) { splash(r.cur.x, r.cur.z); burst(r.cur.x, 2, r.cur.z, 24); if ((d.b | 0) === N.me) { earn(5); big(T("⭐ やったね！ +5", "⭐ Got them! +5")); } else big(`💦 ${N.name(p)}`); return; }
      if (d.k === 14) { const w = X.KW[d.w | 0]; if (!w || w.c !== "food") return; if (r.food) r.a.root.remove(r.food); r.food = emojiSprite(w.e, "#FF7043", .8); r.food.position.set(.45, 1.15, .4); r.a.root.add(r.food);
        const txt = showLine("please", w, N.name(p)); bubble(r.a.root, txt); say(txt); return; }
    }
    NC.roster();
    setTimeout(() => sendPos(true), 200);
    stickHint(true); pulse(actB, true);
    tipOnly(T("😊 ボタンで あいさつ、💦で みずふうせん！", "Say hi with 😊, throw balloons with 💦!"));
    setTimeout(() => guide("ひろばに きたよ！ ひだりの まるで あるいてね。みぎの ボタンで あいさつ、ひかっている ボタンで みずふうせんを なげるよ。まんなかの ふんすいで ことばクイズに こたえると、みずが たまるよ",
      "Welcome to the plaza! Walk with the circle on the left. Say hello with the buttons on the right, and throw water balloons with the shining button. Answer the word quiz at the fountain to get more water"), 500);
    setTimeout(() => { if (!ended && alive && !Object.keys(RM).length) { tipOnly(T("📤で ともだちや かぞくを よぼう！", "Invite friends or family with 📤")); pulse(invB, true); } }, 9000);
    DBG.RM = RM; DBG.balls = () => balls; DBG.throwAt = p => throwBall(RM[p]); DBG.ME = ME; DBG.outNow = () => outNow; DBG.foodSheet = foodSheet; DBG.quizSheet = quizSheet;

    update = (dt, t) => {
      wtr.position.y = .62 + Math.sin(t * 3) * .03; jet.scale.setScalar(1 + Math.sin(t * 7) * .12);
      NC.tick(dt, t); ST.throwT = Math.max(0, (ST.throwT || 0) - dt); plazaExtra(dt, t);
      const tg = tapHit(Object.values(RM).filter(r => r.seen).map(r => r.a.root));
      if (tg) { let o = tg; while (o && o.parent && o.parent !== scene) o = o.parent; const r = Object.values(RM).find(x => x.a.root === o); if (r) throwBall(r); }
      if (input.act) { input.act = false; throwBall(null); }
      // the fountain and the stand open when you walk up to them
      const dF = Math.hypot(P.p.x, P.p.z), dS = Math.hypot(P.p.x - SX, P.p.z - (SZ + 1.4));
      if (dF < 3.5 && !atF && !P.lock && !wrap.querySelector(".g-w3sheet")) { atF = true; if (balls < MAXB) quizSheet(); else X.toast(T("🎈 みずふうせんは まんたん！", "🎈 Your balloons are full!")); }
      if (dF > 4.2) atF = false;
      if (dS < 1.6 && !atS && !P.lock && !wrap.querySelector(".g-w3sheet")) { atS = true; foodSheet(); }
      if (dS > 2.6) atS = false;
      if (arwAt && dF < 4) setArrow(null);
      cook.root.rotation.y = Math.atan2(P.p.x - SX, P.p.z - (SZ - 1.1)) * .5; animate(cook, 0, dt, t);
      for (let i = BAL.length - 1; i >= 0; i--) { const b = BAL[i]; b.t += dt / b.dur; const k = Math.min(1, b.t);
        b.m.position.lerpVectors(b.from, b.to, k); b.m.position.y = b.from.y * (1 - k) + b.to.y * k + Math.sin(k * Math.PI) * 2;
        let done = k >= 1;
        if (b.mine && !done) for (const r of Object.values(RM)) if (r.seen && Math.hypot(b.m.position.x - r.cur.x, b.m.position.z - r.cur.z) < .9 && b.m.position.y < 2.4) {
          done = true; splash(r.cur.x, r.cur.z); N.send({ k: 12, t: r.p }); earn(1); break; }
        if (done) { scene.remove(b.m); BAL.splice(i, 1); if (k >= 1) burst(b.to.x, .3, b.to.z, 10, ["#4FC3F7", "#E1F5FE"], 3); } }
    };
  }

  /* ---------- per frame: move, camera, particles ---------- */
  const startP = P.p.clone(); let clock = 0, last = performance.now(), alive = true, fpsN = 0;
  const TANK = () => kind !== "car" && !ST.cam.fixed && !!(VIEWS[z.view | 0]?.back || VIEWS[z.view | 0]?.eyes);
  function move(dt) {
    if (P.lock || ST.noStick) return;
    let ix = input.x, iy = input.y; const Kk = input.keys;
    if (Kk.ArrowLeft || Kk.KeyA) ix = -1; if (Kk.ArrowRight || Kk.KeyD) ix = 1; if (Kk.ArrowUp || Kk.KeyW) iy = 1; if (Kk.ArrowDown || Kk.KeyS) iy = -1;
    const il = Math.hypot(ix, iy); if (il > 1) { ix /= il; iy /= il; }
    let mx = ix, mz = -iy;   // the normal camera looks north
    const tank = TANK();
    if (tank) { P.face -= ix * dt * 2.6; const fw = Math.max(-.6, iy); mx = Math.sin(P.face) * fw; mz = Math.cos(P.face) * fw; }
    P.v.x += (mx * ST.speed - P.v.x) * Math.min(1, dt * 12); P.v.z += (mz * ST.speed - P.v.z) * Math.min(1, dt * 12);
    if (!tank && Math.hypot(mx, mz) > .1 && !(input.actHeld && kind === "water")) { const tf = Math.atan2(mx, mz); let d = tf - P.face; d = Math.atan2(Math.sin(d), Math.cos(d)); P.face += d * Math.min(1, dt * 12); }
    P.p.x += P.v.x * dt; P.p.z += P.v.z * dt;
    const b = ST.bounds; if (b?.r) { const d = Math.hypot(P.p.x, P.p.z); if (d > b.r) { P.p.x *= b.r / d; P.p.z *= b.r / d; } }
    if (b?.box) { P.p.x = Math.max(b.box[0], Math.min(b.box[1], P.p.x)); P.p.z = Math.max(b.box[2], Math.min(b.box[3], P.p.z)); }
    for (const s of ST.solids) { if (s.r) { const dx = P.p.x - s.x, dz = P.p.z - s.z, d = Math.hypot(dx, dz); if (d < s.r + .3 && d > .001) { const k = (s.r + .3) / d; P.p.x = s.x + dx * k; P.p.z = s.z + dz * k; } }
      else if (s.box) { const [x0, x1, z0, z1] = s.box; if (P.p.x > x0 - .3 && P.p.x < x1 + .3 && P.p.z > z0 - .3 && P.p.z < z1 + .3) { const o = [P.p.x - (x0 - .3), x1 + .3 - P.p.x, P.p.z - (z0 - .3), z1 + .3 - P.p.z], m = Math.min(...o);
        if (m === o[0]) P.p.x = x0 - .3; else if (m === o[1]) P.p.x = x1 + .3; else if (m === o[2]) P.p.z = z0 - .3; else P.p.z = z1 + .3; } } }
  }
  function frame(now) {
    if (!alive) return; if (!document.body.contains(wrap)) return stop();
    try { frameBody(now); } catch (e) { console.error(e); window.__scerr = String(e && e.stack || e); last = now; }
    if (alive) requestAnimationFrame(frame);
  }
  function frameBody(now) {
    const dt = Math.max(0, Math.min(.05, (now - last) / 1000)) * (DBG.warp || 1); last = Math.max(last, now); clock += dt; fpsN++;
    if (!ended) { move(dt); update(dt, clock); } else if (kind === "car") update(dt, clock);
    P.hurt = Math.max(0, P.hurt - dt); P.star = Math.max(0, (P.star || 0) - dt);
    if (arwAt) { arw.position.set(arwAt.x, arwY + Math.abs(Math.sin(clock * 4)) * .5, arwAt.z); arw.rotation.y += dt * 3; }
    if (kind !== "car") { me.root.position.copy(P.p); me.root.rotation.y = P.face; me.root.visible = !(P.hurt > 0 && Math.floor(clock * 12) % 2);
      if (!P.lock) animate(me, Math.hypot(P.v.x, P.v.z), dt, clock); if (ST.throwT > 0) me.arms[1].rotation.x = -2.4; if (input.actHeld && kind === "water") { me.arms[1].rotation.x = -1.5; me.arms[0].rotation.x = -1.3; }
      blob.position.set(P.p.x, .03, P.p.z); }
    if (PET.sp) {
      PET.goT -= dt; const back = new V3(P.p.x - Math.sin(P.face) * 1.3 + Math.cos(P.face) * .7, 0, P.p.z - Math.cos(P.face) * 1.3 - Math.sin(P.face) * .7);
      const tgt = PET.goT > 0 && PET.goTo ? new V3(PET.goTo.x + .9, 0, PET.goTo.z + .6) : kind === "car" ? new V3(P.p.x + 1.4, 0, P.p.z + 1.2) : back;
      PET.pos.lerp(tgt, Math.min(1, dt * (PET.goT > 0 ? 3 : 5))); PET.hop = Math.max(0, PET.hop - dt);
      PET.sp.position.set(PET.pos.x, .75 + Math.abs(Math.sin(clock * 9)) * .12 * Math.min(1, PET.pos.distanceTo(tgt)) + Math.sin(PET.hop / .6 * Math.PI) * 1.1, PET.pos.z);
    }
    const c = ST.cam, fx = c.fixed ? c.fixed.x : P.p.x, fz = c.fixed ? c.fixed.z : P.p.z, vw = VIEWS[z.view | 0] || VIEWS[0], tk = TANK();
    if (tk) {   // behind you, or through your eyes: look where you face
      const sx = Math.sin(P.face), sz = Math.cos(P.face), py = P.p.y || 0, eyes = vw.eyes;
      const cx = eyes ? P.p.x + sx * .25 : P.p.x - sx * 5.2, cy = eyes ? py + 1.55 : py + 3.4, cz = eyes ? P.p.z + sz * .25 : P.p.z - sz * 5.2;
      const k = Math.min(1, dt * (eyes ? 20 : 7)); cam.position.x += (cx - cam.position.x) * k; cam.position.y += (cy - cam.position.y) * k; cam.position.z += (cz - cam.position.z) * k;
      cam.lookAt(P.p.x + sx * (eyes ? 8 : 4), py + (eyes ? 1.2 : 1), P.p.z + sz * (eyes ? 8 : 4));
      if (eyes) me.root.visible = false;
    } else {
    const cx = kind === "car" ? P.p.x * .6 : fx, cy = kind === "car" ? 4.6 : c.hgt * (vw.h || 1), cz = kind === "car" ? P.p.z + 8.5 : fz + c.d * (vw.d || 1);
    const k = Math.min(1, dt * (kind === "car" ? 12 : 6)); cam.position.x += (cx - cam.position.x) * k; cam.position.y += (cy - cam.position.y) * k; cam.position.z += (cz - cam.position.z) * k;
    if (kind === "car") cam.lookAt(P.p.x * .8, 1, P.p.z - 7); else cam.lookAt(fx, c.look, fz - 1.5); }
    sun.position.set(P.p.x + 10, 26, P.p.z + 8); sun.target.position.set(P.p.x, 0, P.p.z);
    if (S.coins !== coinPill._c) { coinPill._c = S.coins; coinPill.textContent = "🪙 " + S.coins; coinPill.classList.remove("pop"); void coinPill.offsetWidth; coinPill.classList.add("pop"); }
    for (let i = PART.length - 1; i >= 0; i--) { const p = PART[i]; p.life -= dt; p.v.y -= 14 * dt; p.m.position.addScaledVector(p.v, dt); p.m.rotation.x += dt * 6; if (p.life <= 0) { scene.remove(p.m); p.m.material.dispose(); PART.splice(i, 1); } }
    renderer.render(scene, cam);
  }
  function resize() { const w = wrap.clientWidth || innerWidth, hh = wrap.clientHeight || innerHeight; renderer.setSize(w, hh, false); cam.aspect = w / hh; cam.fov = w < hh ? 66 : 55; cam.updateProjectionMatrix(); }
  window.addEventListener("resize", resize); resize();
  cam.position.set(P.p.x, 6, P.p.z + 9);
  function stop() { if (!alive) return; alive = false; window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); window.removeEventListener("resize", resize);
    try { scene.traverse(o => { o.geometry?.dispose?.(); }); renderer.dispose(); renderer.forceContextLoss(); } catch (e) {} try { if (!window.__snd) ac?.close(); } catch (e) {} if (RUN?.stop === stop) RUN = null; }
  RUN = { stop };
  requestAnimationFrame(frame);
  DBG.clock = () => clock; DBG.solids = () => ST.solids;
  window.__sc = { kind, P, input, get pow() { return pow; }, get ended() { return ended; }, fps: () => fpsN / Math.max(.1, clock), hurt, win, scene, DBG };
  return true;
}
function shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
