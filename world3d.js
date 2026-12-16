// Talk4 kids 3D world: walk and jump around an island, hear a word, land on / run through the right one.
// Original design (blocky chibi characters, island hub, word obstacle course).
import * as THREE from "./lib/three.module.min.js";

const V3 = THREE.Vector3;
let RUN = null;
export function stopWorld() { if (RUN) RUN.stop(); RUN = null; }

export function startWorld(X) {
  stopWorld();
  const { h, T, S } = X, lang = S.target, z = X.kz(), av = X.myAv();
  const wrap = h("div", { class: "g-w3" }), cv = document.createElement("canvas"); cv.className = "g-w3cv";
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: "high-performance" }); if (!renderer.getContext()) throw 0; }
  catch (e) { return false; }
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  wrap.append(cv); X.screen(wrap);

  /* ---------- look ---------- */
  const scene = new THREE.Scene();
  const sky = document.createElement("canvas"); sky.width = 2; sky.height = 256; { const g = sky.getContext("2d"), gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, "#5EB8FF"); gr.addColorStop(.55, "#A9DEFF"); gr.addColorStop(1, "#FFF3D6"); g.fillStyle = gr; g.fillRect(0, 0, 2, 256); }
  const skyT = new THREE.CanvasTexture(sky); skyT.colorSpace = THREE.SRGBColorSpace; scene.background = skyT;
  scene.fog = new THREE.Fog(0xCDEBFF, 55, 170);
  const cam = new THREE.PerspectiveCamera(60, 1, .1, 400);
  scene.add(new THREE.HemisphereLight(0xFFFFFF, 0x7FB069, 1.5));
  const sun = new THREE.DirectionalLight(0xFFFFFF, 1.9); sun.position.set(12, 30, 8); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 80 }); sun.shadow.bias = -.002;
  scene.add(sun, sun.target);
  const grad = new THREE.DataTexture(new Uint8Array([110, 190, 255]), 3, 1, THREE.RedFormat); grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
  const mats = {}; const M = (c, o) => { const k = c + JSON.stringify(o || ""); return mats[k] ||= new THREE.MeshToonMaterial({ color: c, gradientMap: grad, ...(o || {}) }); };
  const geos = {};
  // a box with soft corners (cute, toy-like)
  function rbox(w, hh, d, r = .1, s = 3) {
    const k = [w, hh, d, r, s].join(); if (geos[k]) return geos[k];
    const g = new THREE.BoxGeometry(w, hh, d, s * 2, s * 2, s * 2), p = g.attributes.position, n = g.attributes.normal, v = new V3(), c = new V3();
    const ix = w / 2 - r, iy = hh / 2 - r, iz = d / 2 - r;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.set(Math.max(-ix, Math.min(ix, v.x)), Math.max(-iy, Math.min(iy, v.y)), Math.max(-iz, Math.min(iz, v.z)));
      v.sub(c).normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r).add(c); p.setXYZ(i, v.x, v.y, v.z); }
    return geos[k] = g;
  }
  const mesh = (geo, col, x = 0, y = 0, zz = 0, par = scene, o) => { const m = new THREE.Mesh(geo, typeof col === "object" ? col : M(col, o)); m.position.set(x, y, zz); m.castShadow = false; m.receiveShadow = true; par.add(m); return m; };
  const tex = (w, hh, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = hh; draw(c.getContext("2d"), w, hh); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const rr = (g, x, y, w, hh, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + hh, r); g.arcTo(x + w, y + hh, x, y + hh, r); g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  function emojiSprite(e, ring = "#FFB300", size = 2.3) {
    const t = tex(256, 256, (g) => { g.fillStyle = "#fff"; g.beginPath(); g.arc(128, 128, 118, 0, 7); g.fill(); g.lineWidth = 14; g.strokeStyle = ring; g.stroke();
      g.font = `150px ${EMOJI_FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(e, 128, 140); });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false })); s.scale.set(size, size, 1); return s;
  }
  function labelSprite(txt, bg = "#FF7043", w = 3.4) {
    const t = tex(512, 128, (g) => { g.font = `900 54px "Hiragino Maru Gothic ProN","Hiragino Sans",sans-serif`; const tw = Math.min(490, g.measureText(txt).width + 60);
      g.fillStyle = bg; rr(g, 256 - tw / 2, 14, tw, 100, 50); g.fill(); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(txt, 256, 66, 460); });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false })); s.scale.set(w, w / 4, 1); return s;
  }

  /* ---------- my character, made of soft blocks ---------- */
  const hex = c => c?.hex || c;
  function makeAvatar(a) {
    const root = new THREE.Group(), ani = a.kind && a.kind !== "human";
    const fur = a.kind === "panda" ? "#FAFAFA" : hex(X.AVH[a.hairC]) || "#E3BE5C";
    const skin = ani ? fur : X.AVSKIN[a.skin] || X.AVSKIN[1];
    const topC = hex(X.AVC[a.topC]) || "#1E6FE0", botC = hex(X.AVC[a.botC]) || "#1E6FE0", shoeC = hex(X.AVC[a.shoeC]) || "#E53935", hairC = hex(X.AVH[a.hairC]) || "#24201E";
    const cast = m => { m.castShadow = true; return m; };
    const part = (geo, col, x, y, zz, par) => cast(mesh(geo, col, x, y, zz, par));
    // legs (pivot at the hip)
    const legs = [-1, 1].map(sx => { const p = new THREE.Group(); p.position.set(sx * .15, .52, 0); root.add(p);
      const skirt = a.bot === "skirt" || a.top === "dress";
      if (a.bot === "shorts" && a.top !== "dress") { part(rbox(.25, .2, .27, .06), botC, 0, -.1, 0, p); part(rbox(.2, .3, .22, .06), skin, 0, -.32, 0, p); }
      else part(rbox(.24, .5, .26, .07), skirt ? skin : botC, 0, -.24, 0, p);
      if (a.shoe === "boots") part(rbox(.29, .26, .36, .07), shoeC, 0, -.4, .03, p);
      else if (a.shoe === "sandals") { part(rbox(.28, .07, .36, .03), shoeC, 0, -.5, .04, p); }
      else { part(rbox(.29, .15, .38, .07), shoeC, 0, -.46, .05, p); part(rbox(.3, .04, .39, .02), "#FFFFFF", 0, -.52, .05, p); }
      return p; });
    // body
    const body = new THREE.Group(); body.position.y = .5; root.add(body);
    part(rbox(.62, .56, .4, .13), topC, 0, .3, 0, body);
    if (a.top === "dress" || a.bot === "skirt") { const sk = part(new THREE.CylinderGeometry(.3, .46, .4, 20), a.top === "dress" ? topC : botC, 0, -.02, 0, body); }
    if (a.top === "hoodie") { part(rbox(.5, .28, .16, .07), avMix(topC, -.15), 0, .47, -.22, body); part(rbox(.3, .14, .05, .03), avMix(topC, -.12), 0, .18, .21, body); }
    if (a.top === "jacket") { part(rbox(.16, .5, .05, .03), "#FFFFFF", 0, .3, .2, body); }
    if (a.top === "sweater") { part(rbox(.64, .08, .42, .03), avMix(topC, .35), 0, .38, 0, body); }
    if (a.top === "kimono") { part(rbox(.64, .12, .42, .04), "#3B2F2A", 0, .14, 0, body); const pc = X.AVP?.[a.pat]; if (pc && a.pat !== "plain") { const pm = new THREE.MeshToonMaterial({ gradientMap: grad, map: patTex(a.pat, topC) }); part(new THREE.PlaneGeometry(.56, .4), pm, 0, .36, .206, body); } }
    if (a.top === "tee") { part(rbox(.3, .05, .42, .02), avMix(topC, .4), 0, .56, 0, body); }
    // arms (pivot at the shoulder)
    const wide = a.top === "kimono";
    const arms = [-1, 1].map(sx => { const p = new THREE.Group(); p.position.set(sx * .4, .55, 0); body.add(p);
      part(rbox(wide ? .24 : .17, .4, wide ? .3 : .2, .07), topC, sx * .02, -.17, 0, p);
      part(new THREE.SphereGeometry(.1, 12, 10), skin, sx * .02, -.42, 0, p); return p; });
    // tail for animals
    if (ani) { const tl = part(a.kind === "fox" ? new THREE.ConeGeometry(.13, .45, 10) : new THREE.SphereGeometry(a.kind === "rabbit" ? .12 : .1, 12, 10), a.kind === "panda" ? "#222" : fur, 0, .12, -.25, body); tl.rotation.x = a.kind === "fox" ? -2.1 : 0; if (a.kind === "cat" || a.kind === "dog") { tl.scale.set(.6, 2.6, .6); tl.rotation.x = -.8; tl.position.set(0, .25, -.3); } }
    // head
    const head = new THREE.Group(); head.position.y = 1.43; root.add(head);
    part(rbox(.84, .76, .76, .26, 4), skin, 0, 0, 0, head);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(.78, .58), new THREE.MeshBasicMaterial({ map: faceTex(a), transparent: true, depthWrite: false })); face.position.set(0, -.05, .385); head.add(face);
    if (ani) animalHead(a, head, fur, part);
    else hairOn(a, head, hairC, part);
    hatOn(a, head, part);
    if (a.glasses) { const gm = a.glasses === "sunglasses" ? "#1A1A1A" : "#33302E";
      for (const sx of [-1, 1]) { if (a.glasses === "sunglasses") part(rbox(.22, .14, .03, .04), gm, sx * .18, -.02, .4, head); else { const r = part(new THREE.TorusGeometry(.1, .018, 8, 20), gm, sx * .18, -.02, .4, head); } }
      part(rbox(.14, .025, .02, .01), gm, 0, .01, .405, head); }
    return { root, legs, arms, body, head };
  }
  function avMix(hx, t) { return X.avMix ? X.avMix(hx, t) : hx; }
  function patTex(pat, base) { return tex(128, 96, (g, w, hh) => { g.fillStyle = base; g.fillRect(0, 0, w, hh); g.fillStyle = "rgba(255,255,255,.85)";
    if (pat === "check") { for (let y = 0; y < 6; y++) for (let x = 0; x < 8; x++) if ((x + y) % 2) g.fillRect(x * 16, y * 16, 16, 16); }
    else if (pat === "dot") { for (let y = 8; y < hh; y += 22) for (let x = 8; x < w; x += 22) { g.beginPath(); g.arc(x + (y % 44 ? 11 : 0), y, 5, 0, 7); g.fill(); } }
    else if (pat === "stripe") { for (let x = 0; x < w; x += 24) g.fillRect(x, 0, 10, hh); }
    else if (pat === "wave") { g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 4; for (let y = 10; y < hh; y += 18) { g.beginPath(); for (let x = 0; x <= w; x += 4) g.lineTo(x, y + Math.sin(x / 8) * 5); g.stroke(); } }
    else if (pat === "star") { g.font = "18px sans-serif"; for (let y = 16; y < hh; y += 28) for (let x = 6; x < w; x += 30) g.fillText("★", x + (y % 56 ? 14 : 0), y); } }); }
  function faceTex(a) {
    return tex(256, 192, (g) => {
      const eyeC = hex(X.AVE?.[a.eyeC]) || "#6D4630", ani = a.kind && a.kind !== "human";
      if (a.kind === "panda") { g.fillStyle = "#222"; for (const x of [80, 176]) { g.save(); g.translate(x, 88); g.rotate(x < 128 ? .5 : -.5); g.beginPath(); g.ellipse(0, 0, 36, 46, 0, 0, 7); g.fill(); g.restore(); } }
      if (a.kind === "fox" || a.kind === "dog" || a.kind === "bear" || a.kind === "cat") { g.fillStyle = "rgba(255,255,255,.85)"; g.beginPath(); g.ellipse(128, 140, 56, 40, 0, 0, 7); g.fill(); }
      g.fillStyle = "rgba(255,120,140,.45)"; for (const x of [46, 210]) { g.beginPath(); g.ellipse(x, 124, 20, 12, 0, 0, 7); g.fill(); }
      const open = (x, big) => { g.fillStyle = "#1E1A18"; g.beginPath(); g.ellipse(x, 86, big ? 24 : 20, big ? 32 : 27, 0, 0, 7); g.fill();
        g.fillStyle = eyeC; g.beginPath(); g.ellipse(x, 94, big ? 17 : 14, big ? 20 : 16, 0, 0, 7); g.fill();
        g.fillStyle = "#fff"; g.beginPath(); g.arc(x - 7, 74, big ? 9 : 7, 0, 7); g.fill(); g.beginPath(); g.arc(x + 8, 102, big ? 5 : 3.5, 0, 7); g.fill();
        if (big) { g.font = "16px sans-serif"; g.fillText("✦", x + 6, 82); } };
      const shut = x => { g.strokeStyle = "#1E1A18"; g.lineWidth = 8; g.lineCap = "round"; g.beginPath(); g.arc(x, 96, 18, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); };
      const e = a.eye || "round";
      if (e === "smile") { shut(80); shut(176); } else if (e === "wink") { open(80); shut(176); } else { open(80, e === "sparkle"); open(176, e === "sparkle"); }
      if (ani) { g.fillStyle = "#3A2A24"; g.beginPath(); g.moveTo(116, 122); g.lineTo(140, 122); g.lineTo(128, 134); g.closePath(); g.fill(); }
      g.strokeStyle = "#7A2E2E"; g.lineWidth = 6; g.lineCap = "round";
      const m = a.mouth || "smile";
      if (m === "open") { g.fillStyle = "#C8414B"; g.beginPath(); g.moveTo(108, 142); g.quadraticCurveTo(128, 178, 148, 142); g.closePath(); g.fill(); g.fillStyle = "#FF8A9A"; g.beginPath(); g.ellipse(128, 160, 10, 6, 0, 0, 7); g.fill(); }
      else if (m === "small") { g.beginPath(); g.moveTo(120, 148); g.quadraticCurveTo(128, 154, 136, 148); g.stroke(); }
      else { g.beginPath(); g.moveTo(108, 142); g.quadraticCurveTo(128, 162, 148, 142); g.stroke(); }
    });
  }
  function hairOn(a, head, c, part) {
    const hs = a.hair || "short";
    if (hs === "afro") { part(new THREE.SphereGeometry(.62, 18, 14), c, 0, .2, -.1, head); return; }
    if (hs === "curly") { for (const [x, y, zz] of [[-.3, .34, .1], [0, .4, .14], [.3, .34, .1], [-.36, .2, -.2], [0, .38, -.2], [.36, .2, -.2], [-.2, .05, -.36], [.2, .05, -.36]]) part(new THREE.SphereGeometry(.2, 12, 10), c, x, y, zz, head); return; }
    part(rbox(.9, .26, .82, .12), c, 0, .32, -.02, head);                         // top
    part(rbox(.8, .14, .12, .06), c, 0, .25, .36, head);                          // bangs
    const backLen = hs === "long" ? 1.0 : hs === "bob" ? .6 : .42;
    part(rbox(.88, backLen, .18, .08), c, 0, .3 - backLen / 2, -.34, head);       // back
    if (hs === "bob" || hs === "long") for (const sx of [-1, 1]) part(rbox(.12, hs === "long" ? .9 : .55, .5, .06), c, sx * .44, hs === "long" ? -.08 : .05, -.05, head);
    if (hs === "ponytail") { const t = part(rbox(.22, .55, .22, .1), c, 0, -.05, -.56, head); t.rotation.x = .35; part(new THREE.SphereGeometry(.07, 8, 8), "#FF5C8A", 0, .22, -.48, head); }
    if (hs === "pigtails") for (const sx of [-1, 1]) { const t = part(rbox(.2, .5, .2, .09), c, sx * .55, -.05, -.12, head); t.rotation.z = sx * .35; part(new THREE.SphereGeometry(.07, 8, 8), "#FF5C8A", sx * .47, .2, -.12, head); }
    if (hs === "spiky") for (const [x, zz, r] of [[-.28, .1, .3], [0, .15, 0], [.28, .1, -.3], [-.2, -.22, .4], [.2, -.22, -.4], [0, -.25, 0]]) { const s = part(new THREE.ConeGeometry(.13, .38, 6), c, x, .55, zz, head); s.rotation.z = r; }
    if (hs === "bun") part(new THREE.SphereGeometry(.2, 14, 12), c, 0, .58, -.12, head);
  }
  function animalHead(a, head, fur, part) {
    const k = a.kind, dark = k === "panda" ? "#222" : avMix(fur, -.25);
    if (k === "cat" || k === "fox") for (const sx of [-1, 1]) { const e = part(new THREE.ConeGeometry(.17, .34, 4), fur, sx * .27, .48, 0, head); e.rotation.y = Math.PI / 4; e.rotation.z = -sx * .2; part(new THREE.ConeGeometry(.09, .2, 4), "#FFB0C0", sx * .27, .46, .05, head).rotation.y = Math.PI / 4; }
    if (k === "rabbit") for (const sx of [-1, 1]) { const e = part(rbox(.16, .6, .1, .07), fur, sx * .17, .62, 0, head); e.rotation.z = -sx * .12; part(rbox(.08, .44, .02, .03), "#FFB0C0", sx * .17, .6, .055, head).rotation.z = -sx * .12; }
    if (k === "bear" || k === "panda") for (const sx of [-1, 1]) part(new THREE.SphereGeometry(.15, 12, 10), dark, sx * .33, .4, 0, head);
    if (k === "dog") for (const sx of [-1, 1]) { const e = part(rbox(.14, .42, .24, .06), dark, sx * .46, .02, 0, head); e.rotation.z = sx * .15; }
  }
  function hatOn(a, head, part) {
    if (!a.hat) return; const c = hex(X.AVC[a.hatC]) || "#E53935";
    if (a.hat === "cap") { part(new THREE.SphereGeometry(.46, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), c, 0, .3, 0, head); part(rbox(.5, .05, .3, .02), c, 0, .31, .42, head); }
    if (a.hat === "beanie") { part(rbox(.9, .32, .84, .14), c, 0, .42, 0, head); part(rbox(.92, .1, .86, .04), avMix(c, .35), 0, .28, 0, head); part(new THREE.SphereGeometry(.1, 10, 8), "#FFFFFF", 0, .62, 0, head); }
    if (a.hat === "bow") for (const sx of [-1, 1]) { const b = part(new THREE.ConeGeometry(.13, .24, 10), c, sx * .14 + .22, .44, .05, head); b.rotation.z = sx * Math.PI / 2; }
    if (a.hat === "crown") { part(new THREE.CylinderGeometry(.26, .26, .14, 16, 1, true), M("#FFC93C", { side: THREE.DoubleSide }), 0, .5, 0, head); for (let i = 0; i < 5; i++) { const an = i / 5 * Math.PI * 2; part(new THREE.ConeGeometry(.06, .16, 6), "#FFC93C", Math.sin(an) * .24, .62, Math.cos(an) * .24, head); } }
  }

  /* ---------- the world ---------- */
  const COL = [];            // colliders: {t:"box", m, w,h,d} or {t:"cyl", x,z,r,y0,y1}
  const addBox = (m, w, hh, d, extra) => { const c = { t: "box", m, w, h: hh, d, ...extra }; COL.push(c); return c; };
  const addCyl = (x, zz, r, y0, y1, extra) => { const c = { t: "cyl", x, z: zz, r, y0, y1, ...extra }; COL.push(c); return c; };
  // water
  const water = mesh(new THREE.CircleGeometry(400, 48), new THREE.MeshToonMaterial({ color: "#3FB6F0", gradientMap: grad }), 0, -4, 0); water.rotation.x = -Math.PI / 2;
  // island
  const IR = 24;
  mesh(new THREE.CylinderGeometry(IR, IR - 1, .7, 48), "#7FD36B", 0, -.35, 0);
  mesh(new THREE.CylinderGeometry(IR - 1, IR - 5, 5, 48), "#C8935A", 0, -3.2, 0);
  const foam = mesh(new THREE.RingGeometry(IR - .6, IR + 1.4, 48), new THREE.MeshBasicMaterial({ color: "#FFFFFF", transparent: true, opacity: .6 }), 0, -3.95, 0); foam.rotation.x = -Math.PI / 2;
  addCyl(0, 0, IR, -6, 0);
  // path stones toward the rainbow
  for (let k = 0; k < 7; k++) { const s = mesh(new THREE.CylinderGeometry(.9, .9, .12, 14), "#F4E7C8", Math.sin(k * 1.3) * .5, .03, 5 - k * 3.2); }
  // rainbow gate to the course
  const ARCH_Z = -IR + 1.5;
  ["#FF5252", "#FF9800", "#FFEB3B", "#4CAF50", "#2196F3", "#7E57C2"].forEach((c, k) => { const t = mesh(new THREE.TorusGeometry(4.6 - k * .32, .17, 8, 36, Math.PI), c, 0, 0, ARCH_Z); t.castShadow = true; });
  for (const sx of [-1, 1]) addCyl(sx * 4.3, ARCH_Z, .5, 0, 3);
  const archSign = labelSprite(T("🌈 ことば アスレチック", "🌈 Word obstacle course"), "#7E57C2", 5); archSign.position.set(0, 5.6, ARCH_Z); scene.add(archSign);
  // trees, flowers, clouds
  let seed = 11; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const PORTALS = X.places.filter(p => p.id !== "words" || true);
  const nL = Math.ceil(PORTALS.length / 2), nR = PORTALS.length - nL;   // two rows of gates: left and right; the course is ahead, the view behind stays open
  const portalSpots = PORTALS.map((p, k) => { const left = k < nL, j = left ? k : k - nL, n = left ? nL : nR, t = n > 1 ? j / (n - 1) : .5;
    const an = left ? .8 + t * 1.6 : 2 * Math.PI - .8 - t * 1.6; return { p, an, x: Math.sin(an) * 15.5 * -1, z: Math.cos(an) * 15.5 * -1 }; });
  // angle measured from north (-z): position = (-sin, -cos)*R; north (an=0) is the course
  const clear = (x, zz, d) => Math.hypot(x, zz - 8) > 4 && Math.abs(x) > 2.5 + (zz < 0 ? 2 : 0) && portalSpots.every(s => Math.hypot(s.x - x, s.z - zz) > d);
  for (let k = 0; k < 60; k++) { const an = rnd() * Math.PI * 2, r = 6 + rnd() * (IR - 8), x = Math.sin(an) * r, zz = Math.cos(an) * r;
    if (!clear(x, zz, 4)) continue;
    if (rnd() < .55) { const tr = new THREE.Group(); tr.position.set(x, 0, zz); scene.add(tr); const s = .8 + rnd() * .6;
      const t = mesh(rbox(.45 * s, 1.4 * s, .45 * s, .1), "#8D5A3B", 0, .7 * s, 0, tr); t.castShadow = true;
      const lc = ["#4CAF50", "#66BB6A", "#43A047", "#9CCC65", "#F48FB1"][Math.floor(rnd() * 5)];
      const l1 = mesh(rbox(1.7 * s, 1.1 * s, 1.7 * s, .35 * s), lc, 0, 1.8 * s, 0, tr); l1.castShadow = true;
      const l2 = mesh(rbox(1.1 * s, .8 * s, 1.1 * s, .3 * s), lc, 0, 2.6 * s, 0, tr); l2.castShadow = true;
      addCyl(x, zz, .45 * s, 0, 3.2 * s); }
    else { const f = mesh(new THREE.SphereGeometry(.16, 8, 6), ["#FF5C8A", "#FFEB3B", "#FFFFFF", "#BA68C8"][Math.floor(rnd() * 4)], x, .2, zz); mesh(new THREE.CylinderGeometry(.03, .03, .2, 5), "#43A047", x, .08, zz); } }
  const clouds = [];
  for (let k = 0; k < 14; k++) { const g = new THREE.Group(); const an = rnd() * 7, r = 40 + rnd() * 70; g.position.set(Math.sin(an) * r, 18 + rnd() * 16, Math.cos(an) * r - 40);
    for (let j = 0; j < 4; j++) mesh(rbox(3 + rnd() * 3, 1.6 + rnd(), 2.4 + rnd() * 2, .7), new THREE.MeshBasicMaterial({ color: "#FFFFFF", fog: false }), j * 2.2 - 3, rnd() * .6, rnd() - .5, g);
    scene.add(g); clouds.push(g); }
  // portals to the other games
  const SWIRL = ["#FF7043", "#AB47BC", "#29B6F6", "#66BB6A", "#FFCA28", "#EC407A"];
  portalSpots.forEach((s, k) => { const g = new THREE.Group(); g.position.set(s.x, 0, s.z); g.rotation.y = s.an; scene.add(g); const c = SWIRL[k % SWIRL.length];
    for (const sx of [-1, 1]) { const pl = mesh(rbox(.5, 3, .5, .15), c, sx * 1.4, 1.5, 0, g); pl.castShadow = true; }
    const topb = mesh(rbox(3.4, .5, .6, .2), c, 0, 3.1, 0, g); topb.castShadow = true;
    const sw = mesh(new THREE.CircleGeometry(1.15, 32), new THREE.MeshBasicMaterial({ map: swirlTex(c), transparent: true, opacity: .85, side: THREE.DoubleSide }), 0, 1.45, 0, g);
    sw.scale.y = 1.25; s.swirl = sw;
    const pad = mesh(new THREE.CylinderGeometry(1.7, 1.7, .1, 28), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .45 }), 0, .06, 1.4, g);
    const ic = emojiSprite(s.p.icon, c, 1.6); ic.position.set(0, 4.4, 0); g.add(ic); s.icon = ic;
    const lb = labelSprite(X.nm(s.p.name), c, 3.2); lb.position.set(0, 5.5, 0); g.add(lb);
    // where you stand to go in: in front of the gate, facing the middle of the island
    s.fx = s.x + Math.sin(s.an) * 1.4 * 1; s.fz = s.z + Math.cos(s.an) * 1.4;
    const wx = Math.cos(s.an) * 1.4, wz = -Math.sin(s.an) * 1.4;
    addCyl(s.x + wx, s.z + wz, .32, 0, 3.4); addCyl(s.x - wx, s.z - wz, .32, 0, 3.4); });
  function swirlTex(c) { return tex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, "#FFFFFF"); gr.addColorStop(.5, c); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 5; for (let k = 0; k < 3; k++) { g.beginPath(); for (let t = 0; t < 6; t += .1) g.lineTo(64 + Math.cos(t + k * 2.1) * t * 9, 64 + Math.sin(t + k * 2.1) * t * 9); g.stroke(); } }); }
  // coins
  const COINS = [], coinGeo = new THREE.CylinderGeometry(.34, .34, .08, 22), coinMat = new THREE.MeshToonMaterial({ color: "#FFC93C", gradientMap: grad, emissive: "#6B4A00" });
  const addCoin = (x, y, zz) => { const m = new THREE.Mesh(coinGeo, coinMat); m.rotation.x = Math.PI / 2; m.position.set(x, y, zz); m.castShadow = true; scene.add(m); const c = { m, y }; COINS.push(c); return c; };
  for (let k = 0; k < 14; k++) { const an = k / 14 * Math.PI * 2 + .2, r = 9 + (k % 2) * 2.5; addCoin(Math.sin(an) * r, 1, Math.cos(an) * r); }

  /* ---------- the word course ---------- */
  const NST = 6, firstToday = !S.daily.kids;
  S.kw = S.kw || {};
  const words = X.KW.map(w => [w, (S.kw[X.keyOf(w, lang)] || 0) + Math.random() * 2]).sort((a, b) => a[1] - b[1]).slice(0, NST).map(x => x[0]);
  const STG = []; let zc = ARCH_Z - 4;
  // a short bridge from the island to the first stage
  for (let k = 0; k < 2; k++) { const b = mesh(rbox(3, .6, 2.4, .15), "#FFE0A3", 0, -.3, zc - k * 3.2); addBox(b, 3, .6, 2.4); }
  zc -= 7.4;
  words.forEach((w, k) => {
    const type = k % 2 ? "gate" : "jump", st = { k, w, type, miss: 0, done: false, z0: zc };
    const opts = shuffle([w, ...shuffle(X.KW.filter(x => x !== w && x.e !== w.e && x[lang] !== w[lang])).slice(0, 2)]); st.opts = opts;
    const baseC = ["#FFD54F", "#81D4FA", "#A5D6A7", "#F8BBD0", "#FFCC80", "#B39DDB"][k % 6];
    // start pad with a flag (checkpoint)
    st.pad = mesh(rbox(12, 1, 5, .3), baseC, 0, -.5, zc); st.padC = addBox(st.pad, 12, 1, 5, { stage: st, role: "pad" });
    if (k > 0) { st.pad.position.y = -9; st.padC.hidden = true; }
    const pole = mesh(new THREE.CylinderGeometry(.06, .06, 2.4, 8), "#FFFFFF", 5.2, 1.2, 0, st.pad); const flag = mesh(new THREE.PlaneGeometry(.9, .55), new THREE.MeshBasicMaterial({ color: "#FF5252", side: THREE.DoubleSide }), 4.75, 2.1, 0, st.pad); st.flag = flag;
    const num = labelSprite(`${k + 1} / ${NST}`, "#5C6BC0", 2.2); num.position.set(-4.6, 1.6, 0); st.pad.add(num);
    if (type === "jump") {
      const s1 = mesh(rbox(3, .6, 2.4, .2), "#FFFFFF", 0, .2, zc - 5.2); addBox(s1, 3, .6, 2.4); addCoin(0, 1.7, zc - 5.2);
      if (k >= 2) { const tr = mesh(new THREE.CylinderGeometry(1.7, 1.8, .5, 28), "#FF4081", 0, -.15, zc - 4.4); s1.visible = false; COL.pop(); addBox(tr, 3.4, .5, 3.4, { bounce: true }); st.tramp = tr;
        mesh(new THREE.CylinderGeometry(1.55, 1.55, .06, 28), "#FFFFFF", 0, .26, 0, tr); }
      const d2 = st.tramp ? 5 : 2.6, z2 = st.tramp ? zc - 10.5 : zc - 10;
      const s2 = mesh(rbox(11, .6, d2, .2), "#FFFFFF", 0, .7, z2); addBox(s2, 11, .6, d2); addCoin(-3.5, 2.2, z2); addCoin(3.5, 2.2, z2);
      st.choices = opts.map((o, j) => { const x = (j - 1) * 4.6, m = mesh(rbox(3.2, .8, 3.2, .25), "#FFFFFF", x, .9, zc - 15.6);
        const c = addBox(m, 3.2, .8, 3.2, { stage: st, role: "choice", word: o, x0: x }); const sp = emojiSprite(o.e, baseC, 2.2); sp.position.set(x, 3.1, zc - 15.6); scene.add(sp);
        return { o, m, c, sp, x }; });
      st.endZ = zc - 15.6; zc -= 22;
    } else {
      const run = mesh(rbox(13, 1, 14, .25), "#FFFFFF", 0, -.5, zc - 9.5); addBox(run, 13, 1, 14);
      addCoin(-2, 1, zc - 5); addCoin(2, 1, zc - 5);
      const gz = zc - 10; st.gz = gz;
      for (const [a0, b0] of [[-6.5, -5.3], [-2.7, -1.3], [1.3, 2.7], [5.3, 6.5]]) { const wm = mesh(rbox(b0 - a0, 2.6, 1, .35), "#66BB6A", (a0 + b0) / 2, 1.3, gz); wm.castShadow = true; addBox(wm, b0 - a0, 2.6, 1); }
      st.choices = opts.map((o, j) => { const x = (j - 1) * 4, g = new THREE.Group(); g.position.set(x, 0, gz); scene.add(g);
        for (const sx of [-1, 1]) { const pl = mesh(rbox(.36, 3, .36, .12), baseC, sx * 1.2, 1.5, 0, g); pl.castShadow = true; }
        mesh(rbox(2.8, .4, .5, .15), baseC, 0, 3.1, 0, g);
        const mem = mesh(new THREE.PlaneGeometry(2.1, 2.7), new THREE.MeshBasicMaterial({ color: "#B3E5FC", transparent: true, opacity: .55, side: THREE.DoubleSide }), 0, 1.4, 0, g);
        const sp = emojiSprite(o.e, baseC, 1.8); sp.position.set(0, 1.5, .08); g.add(sp);
        addCyl(x - 1.2, gz, .22, 0, 3.3); addCyl(x + 1.2, gz, .22, 0, 3.3);
        return { o, g, mem, sp, x }; });
      st.endZ = zc - 16.5; zc -= 21;
    }
    STG.push(st);
  });
  // goal
  const goal = mesh(rbox(9, 1, 9, .3), "#FFD54F", 0, -9, zc - 1); const goalC = addBox(goal, 9, 1, 9, { role: "goal" }); goalC.hidden = true;
  const star = emojiSprite("⭐", "#FFB300", 3.4); star.position.set(0, 3, 0); goal.add(star);
  const tro = labelSprite(T("🏆 ゴール！", "🏆 Goal!"), "#FF7043", 3.6); tro.position.set(0, 5.2, 0); goal.add(tro);
  STG.goal = goal;

  /* ---------- me ---------- */
  const me = makeAvatar(av); scene.add(me.root);
  const blob = mesh(new THREE.CircleGeometry(.42, 20), new THREE.MeshBasicMaterial({ color: "#000", transparent: true, opacity: .22, depthWrite: false }), 0, .02, 0); blob.rotation.x = -Math.PI / 2;
  const start = z.w3 && Math.hypot(z.w3.x, z.w3.z) < IR - 2 ? z.w3 : { x: 0, z: 8 };
  const P = { p: new V3(start.x, 0, start.z), v: new V3(), face: start.face ?? Math.PI, ground: true, coyote: 0, jbuf: 0, on: null, cp: new V3(start.x, 0, start.z), stage: -1, walk: 0 };
  let camYaw = start.face != null ? start.face + Math.PI : 0, camPitch = .42, lastDrag = -9;

  /* ---------- particles ---------- */
  const PART = []; const pGeo = new THREE.BoxGeometry(.14, .14, .14);
  function burst(x, y, zz, n = 24, cols = ["#FF5252", "#FFEB3B", "#4CAF50", "#29B6F6", "#AB47BC", "#FFFFFF"], sp = 6) {
    for (let k = 0; k < n; k++) { const m = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ color: cols[k % cols.length] })); m.position.set(x, y, zz); scene.add(m);
      PART.push({ m, v: new V3((Math.random() - .5) * sp, Math.random() * sp + 2, (Math.random() - .5) * sp), life: .9 + Math.random() * .5 }); } }

  /* ---------- sounds ---------- */
  let ac = null;
  function sfx(kind) { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.connect(g).connect(ac.destination);
    const f = { jump: [[320, 0], [640, .12]], boing: [[180, 0], [520, .1], [240, .3]], land: [[140, 0], [90, .08]], whoosh: [[900, 0], [200, .35]], splash: [[500, 0], [120, .3]] }[kind] || [[440, 0]];
    o.type = kind === "land" ? "sine" : "triangle"; o.frequency.setValueAtTime(f[0][0], t); for (const [fr, d] of f.slice(1)) o.frequency.exponentialRampToValueAtTime(fr, t + d);
    const len = f[f.length - 1][1] + .08; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(kind === "land" ? .12 : .16, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.start(t); o.stop(t + len + .02); } catch (e) {} }

  /* ---------- screen controls ---------- */
  const coinPill = h("div", { class: "g-w3pill" }, "🪙 " + S.coins);
  const qBox = h("div", { class: "g-w3q" });
  const menuB = h("button", { class: "g-w3b", "aria-label": "menu" }, "☰");
  const topBar = h("div", { class: "g-w3top" }, coinPill, qBox, menuB);
  const jumpB = h("button", { class: "g-w3jump" }, T("ジャンプ", "Jump"));
  const actB = h("button", { class: "g-w3act" });
  const stick = h("div", { class: "g-w3stick" }, h("div", { class: "g-w3knob" })); stick.style.cssText = "left:90px;bottom:auto;top:calc(100% - 120px);opacity:.55";
  const fade = h("div", { class: "g-w3fade" });
  wrap.append(topBar, stick, jumpB, actB, fade);
  const big = txt => { const e = h("div", { class: "g-w3big" }, txt); wrap.append(e); setTimeout(() => e.remove(), 1500); };
  function hubQuest() { qBox.innerHTML = ""; qBox.append(h("div", { class: "tip" }, T("🌈 にじの アーチから アスレチックへ！ まわりの ゲートは いろんな あそびだよ", "🌈 Go through the rainbow to the course! The gates around are other games"))); }
  hubQuest();
  const input = { x: 0, y: 0, keys: {}, jump: false };
  let stickId = null, stickO = null, camId = null, camLast = null;
  const onDown = e => { if (e.target.closest("button") || e.target.closest(".g-w3sheet") || e.target.closest(".g-w3q")) return; X.unlockAudio(); try { ac?.resume(); } catch {}
    const r = wrap.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (x < r.width * .5 && stickId == null) { stickId = e.pointerId; stickO = { x, y }; stick.style.cssText = `left:${x}px;top:${y}px;opacity:1`; }
    else if (camId == null) { camId = e.pointerId; camLast = { x, y }; }
    try { wrap.setPointerCapture(e.pointerId); } catch {} e.preventDefault(); };
  const onMove = e => { const r = wrap.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (e.pointerId === stickId) { let dx = x - stickO.x, dy = y - stickO.y; const d = Math.hypot(dx, dy), m = 50; if (d > m) { dx *= m / d; dy *= m / d; }
      stick.firstChild.style.transform = `translate(${dx}px,${dy}px)`; input.x = dx / m; input.y = -dy / m; }
    else if (e.pointerId === camId) { camYaw -= (x - camLast.x) * .009; camPitch = Math.max(.12, Math.min(1.1, camPitch + (y - camLast.y) * .005)); camLast = { x, y }; lastDrag = clock; } };
  const onUp = e => { if (e.pointerId === stickId) { stickId = null; input.x = input.y = 0; stick.firstChild.style.transform = ""; stick.style.opacity = ".55"; }
    if (e.pointerId === camId) camId = null; };
  wrap.addEventListener("pointerdown", onDown); wrap.addEventListener("pointermove", onMove); wrap.addEventListener("pointerup", onUp); wrap.addEventListener("pointercancel", onUp);
  jumpB.addEventListener("pointerdown", e => { e.preventDefault(); X.unlockAudio(); input.jump = true; jumpB.classList.add("on"); });
  jumpB.addEventListener("pointerup", () => jumpB.classList.remove("on")); jumpB.addEventListener("pointerleave", () => jumpB.classList.remove("on"));
  const kd = e => { if (e.target.tagName === "INPUT") return; input.keys[e.code] = true; if (e.code === "Space") { input.jump = true; e.preventDefault(); } if (e.code === "Enter" && actB.classList.contains("on")) actB.click(); };
  const ku = e => { input.keys[e.code] = false; };
  window.addEventListener("keydown", kd); window.addEventListener("keyup", ku);
  menuB.onclick = () => openMenu();
  function openMenu() { if (wrap.querySelector(".g-w3sheet")) return; const sh = h("div", { class: "g-w3sheet" },
      h("div", { class: "g-h" }, T("メニュー", "Menu")),
      X.btn(T("👗 きせかえ", "👗 Dress up"), "egg", () => leave(() => X.wardrobe())),
      X.btn(T("🔤 ことば ずかん", "🔤 Word book"), "", () => leave(() => X.words())),
      X.btn(T("🗺 まちで ことば さがし", "🗺 Word hunt in town"), "", () => leave(() => X.town())),
      X.btn(T("🏝 ひろばに もどる", "🏝 Back to the island"), "", () => { sh.remove(); respawn(new V3(0, 0, 8), -1); hubQuest(); }),
      X.btn(T("👪 おうちの かたへ", "👪 For grown-ups"), "small", () => leave(() => X.parent())),
      X.btn(T("👔 おとなモードへ", "👔 Grown-up mode"), "small", () => leave(() => X.grown())),
      X.btn(T("とじる", "Close"), "small", () => sh.remove()));
    wrap.append(sh); }
  function leave(go) { z.w3 = { x: P.p.x, z: P.p.z, face: P.face }; if (P.stage >= 0) delete z.w3; X.save(); stop(); go(); }

  /* ---------- stage logic ---------- */
  let clock = 0, shake = null, done = false;
  function stageQuest(st) {
    const w = st.w, sayB = h("button", { class: "g-w3b" }, "🔊"); sayB.onclick = () => { X.unlockAudio(); X.say(w[lang], lang, st.miss > 0); };
    const tip = st.type === "jump" ? T("の えに ジャンプ！", "— jump onto it!") : T("の ゲートを くぐろう！", "— run through its gate!");
    qBox.innerHTML = ""; qBox.append(sayB, h("div", {}, h("span", { class: "w" }, w[lang]), " ", h("span", { class: "tip" }, tip), h("div", { class: "rd" }, X.reading(w, lang) || "")));
    if (X.listenOnce && st.type === "gate") { const mic = h("button", { class: "g-w3b" }, "🎤"); mic.onclick = async () => { X.unlockAudio(); mic.textContent = "👂"; const res = await X.listenOnce(lang); mic.textContent = "🎤";
        if (res?.err === "nosr") return X.toast(T("この スマホは こえが つかえないみたい", "No voice input on this phone"));
        const sc = Math.max(0, ...(res?.alts || []).map(x => X.scoreOf(w[lang], x, lang)));
        if (sc >= .5) { X.beep("up"); big(T("🌟 じょうず！", "🌟 Great!")); st.hint = true; X.prLog?.(w, "s"); if (!st.voiced) { st.voiced = 1; X.earn(5); X.mission?.("voice"); } }
        else X.toast(T("もう いっかい きかせてね", "Say it one more time!")); };
      qBox.append(mic); }
  }
  function activate(st) {
    if (st.active || st.done || done) return; st.active = true; P.stage = st.k; P.cp.set(0, 0, st.z0);
    stageQuest(st); X.beep("coin"); setTimeout(() => X.say(st.w[lang], lang), 250);
    st.flag.material.color.set("#4CAF50");
  }
  function miss(st, ch) {
    st.miss++; X.beep("ng"); X.vib?.(30); if (X.puu) X.puu();
    X.toast(st.miss >= 2 ? T(`おしい！ ひかっている ${st.type === "jump" ? "えだよ" : "ゲートだよ"}`, "Almost! It's the shining one") : T("おしい！ もういちど きいてね", "Almost! Listen again"));
    if (st.miss >= 2) st.hint = true;
    setTimeout(() => X.say(st.w[lang], lang, true), 900); stageQuest(st);
  }
  function win(st, at) {
    st.done = true; st.active = false; const first = st.miss === 0;
    const c = (first ? 10 : 5) * (firstToday ? 2 : 1); X.earn(c);
    const k = X.keyOf(st.w, lang); S.kw[k] = (S.kw[k] || 0) + (first ? 1 : .5); X.prLog?.(st.w, "g"); X.save();
    X.beep("ok"); X.vib?.(20); burst(at.x, at.y + 1.5, at.z, 46); big(`${st.w.e} ${st.w[lang]}!  +${c}`);
    setTimeout(() => X.say(st.w[lang], lang), 300);
    const next = STG[st.k + 1];
    if (next) { rise(next.pad, next.padC); qBox.innerHTML = ""; qBox.append(h("div", { class: "tip" }, T("やったね！ つぎの しまへ ジャンプ！", "You did it! Jump to the next island!"))); }
    else { rise(goal, goalC); qBox.innerHTML = ""; qBox.append(h("div", { class: "tip" }, T("さいごだよ！ ゴールの ほしに さわろう ⭐", "Last one! Touch the goal star ⭐"))); }
  }
  const RISE = [];
  function rise(m, c) { c.hidden = false; RISE.push({ m, c, t: 0 }); sfx("whoosh"); }
  function finish() {
    if (done) return; done = true; S.daily.kids = (S.daily.kids || 0) + 1; X.earn(30); X.save(); X.beep("up");
    for (let k = 0; k < 4; k++) setTimeout(() => burst(P.p.x + (Math.random() - .5) * 4, P.p.y + 2, P.p.z + (Math.random() - .5) * 4, 40), k * 250);
    big(T("🏆 クリア！ +30", "🏆 Clear! +30"));
    setTimeout(() => { const sh = h("div", { class: "g-w3sheet" }, h("div", { class: "g-h center" }, T("🎉 ぜんぶ クリア！", "🎉 All clear!")),
      h("div", { class: "g-muted center" }, words.map(w => `${w.e} ${w[lang]}`).join("  ")), X.luckyBox(),
      X.btn(T("🔄 もういっかい（あたらしい ことば）", "🔄 Again (new words)"), "main big", () => { stop(); delete z.w3; X.save(); X.restart(); }),
      X.btn(T("🏝 ひろばに もどる", "🏝 Back to the island"), "", () => { stop(); z.w3 = { x: 0, z: 8 }; X.save(); X.restart(); }));
      wrap.append(sh); }, 1600);
  }
  function respawn(to, stage) { fade.classList.add("on"); sfx("splash"); P.frozen = true;
    setTimeout(() => { P.p.copy(to); P.p.y += .2; P.v.set(0, 0, 0); P.on = null; P.frozen = false; fade.classList.remove("on"); if (stage != null) P.stage = stage;
      const st = STG[P.stage]; if (st && !st.done) setTimeout(() => X.say(st.w[lang], lang, st.miss > 0), 300);
      // wrong platforms come back
      STG.forEach(s => s.choices?.forEach(ch => { if (ch.fall) { ch.fall = 0; ch.m.position.y = .9; ch.c.hidden = false; ch.m.material = M("#FFFFFF"); } })); }, 260); }

  /* ---------- physics ---------- */
  const GRAV = 28, JUMP = 11.2, SPEED = 6.4, R = .34;
  const tmp = new V3(), tmp2 = new V3();
  function boxOf(c) { const p = c.m.getWorldPosition(tmp); return { x0: p.x - c.w / 2, x1: p.x + c.w / 2, y0: p.y - c.h / 2, y1: p.y + c.h / 2, z0: p.z - c.d / 2, z1: p.z + c.d / 2 }; }
  function physics(dt) {
    if (P.frozen) return;
    // move intent, relative to the camera
    let ix = input.x, iy = input.y; const K = input.keys;
    if (K.ArrowLeft || K.KeyA) ix = -1; if (K.ArrowRight || K.KeyD) ix = 1; if (K.ArrowUp || K.KeyW) iy = 1; if (K.ArrowDown || K.KeyS) iy = -1;
    const il = Math.hypot(ix, iy); if (il > 1) { ix /= il; iy /= il; }
    const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw), rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
    const mx = rx * ix + fx * iy, mz = rz * ix + fz * iy, ml = Math.hypot(mx, mz);
    const acc = P.ground ? 14 : 6;
    P.v.x += (mx * SPEED - P.v.x) * Math.min(1, dt * acc); P.v.z += (mz * SPEED - P.v.z) * Math.min(1, dt * acc);
    if (ml > .1) { const tf = Math.atan2(mx, mz); let d = tf - P.face; d = Math.atan2(Math.sin(d), Math.cos(d)); P.face += d * Math.min(1, dt * 12);
      if (clock - lastDrag > 1.2 && Math.abs(iy) > Math.abs(ix) * 1.3 && iy > 0) { let cd = (P.face + Math.PI) - camYaw; cd = Math.atan2(Math.sin(cd), Math.cos(cd)); camYaw += cd * Math.min(1, dt * 1.5); } }
    if (input.jump) { P.jbuf = .15; input.jump = false; }
    P.jbuf -= dt; P.coyote -= dt;
    if (P.jbuf > 0 && P.coyote > 0) { P.v.y = JUMP; P.coyote = 0; P.jbuf = 0; P.ground = false; P.on = null; sfx("jump"); }
    P.v.y = Math.max(-26, P.v.y - GRAV * dt);
    // ride a moving platform
    if (P.on && !P.on.hidden) { const b = P.on.t === "box" ? boxOf(P.on) : null; if (b && P.onY != null) P.p.y += b.y1 - P.onY; }
    const py = P.p.y, pz = P.p.z;
    P.p.addScaledVector(P.v, dt);
    const wasGround = P.ground; P.ground = false; let landOn = null;
    for (const c of COL) { if (c.hidden) continue;
      if (c.t === "box") { const b = boxOf(c);
        if (P.p.x > b.x0 - R && P.p.x < b.x1 + R && P.p.z > b.z0 - R && P.p.z < b.z1 + R) {
          if (P.v.y <= 0 && py >= b.y1 - .3 && P.p.y <= b.y1 + .02) { P.p.y = b.y1; P.v.y = 0; P.ground = true; landOn = c; }
          else if (P.p.y < b.y1 - .3 && P.p.y + 1.6 > b.y0) { const ox0 = P.p.x - (b.x0 - R), ox1 = b.x1 + R - P.p.x, oz0 = P.p.z - (b.z0 - R), oz1 = b.z1 + R - P.p.z, m = Math.min(ox0, ox1, oz0, oz1);
            if (m === ox0) P.p.x = b.x0 - R; else if (m === ox1) P.p.x = b.x1 + R; else if (m === oz0) P.p.z = b.z0 - R; else P.p.z = b.z1 + R; } } }
      else { const dx = P.p.x - c.x, dz = P.p.z - c.z, d = Math.hypot(dx, dz);
        if (d < c.r + R) { if (P.v.y <= 0 && py >= c.y1 - .3 && P.p.y <= c.y1 + .02) { P.p.y = c.y1; P.v.y = 0; P.ground = true; landOn = c; }
          else if (P.p.y < c.y1 - .3 && P.p.y + 1.6 > c.y0 && d > .001) { const k = (c.r + R) / d; P.p.x = c.x + dx * k; P.p.z = c.z + dz * k; } } } }
    P.on = landOn; P.onY = landOn?.t === "box" ? boxOf(landOn).y1 : null;
    if (P.ground) { P.coyote = .12; if (landOn?.bounce || (!wasGround && py - P.p.y > -.01)) { if (landOn?.bounce) { P.v.y = 14; P.ground = false; sfx("boing"); burst(P.p.x, P.p.y, P.p.z, 10, ["#FF4081", "#FFFFFF"], 4); } else sfx("land"); onLand(landOn); } }
    // walking through gates
    STG.forEach(st => { if (st.type !== "gate" || st.done || !st.active) return;
      if (pz > st.gz + .55 && P.p.z <= st.gz + .55) { const ch = st.choices.find(ch => Math.abs(P.p.x - ch.x) < 1.1);
        if (!ch) return;
        if (ch.o === st.w) { ch.mem.visible = false; win(st, new V3(ch.x, 0, st.gz)); }
        else { P.p.z = st.gz + .7; P.v.z = 10; P.v.y = 6; sfx("boing"); ch.flash = .5; if (clock - (st.lastMiss ?? -9) > 1.5) { st.lastMiss = clock; miss(st, ch); } } } });
    if (P.p.y < -7) { const st = STG[P.stage]; respawn(st ? new V3(0, 0, st.z0) : new V3(0, 0, 8)); }
  }
  function onLand(c) {
    if (!c) return;
    if (c.role === "pad") activate(c.stage);
    if (c.role === "goal") finish();
    if (c.role === "choice") { const st = c.stage; if (!st.active || st.done) return; const ch = st.choices.find(x => x.c === c);
      if (ch.o === st.w) { ch.m.material = M("#FFD54F"); win(st, ch.m.position); }
      else if (!ch.fall) { ch.fall = 1; ch.t = 0; ch.m.material = M("#FFAB91"); miss(st, ch); } }
  }

  /* ---------- per frame ---------- */
  let fpsN = 0, near = null, coinsShown = S.coins, last = performance.now(), alive = true;
  actB.onclick = () => { if (!near) return; const p = near.p; leave(() => X.enter(p.id)); };
  const FIX = 1 / 60; let stepAcc = 0;
  function frame(now) {
    if (!alive) return; if (!document.body.contains(cv)) return stop();
    const dt = Math.min(.1, (now - last) / 1000); last = now; clock += dt; fpsN++;
    stepAcc += dt; while (stepAcc >= FIX) { stepAcc -= FIX; W3D.auto?.(FIX); physics(FIX); }
    // the character
    const sp = Math.hypot(P.v.x, P.v.z); P.walk += dt * sp * 2.2;
    const sw = P.ground ? Math.sin(P.walk) * Math.min(1, sp / 4) * .8 : 0;
    me.root.position.copy(P.p); me.root.rotation.y = P.face;
    me.legs[0].rotation.x = sw; me.legs[1].rotation.x = -sw;
    if (P.ground) { me.arms[0].rotation.x = -sw; me.arms[1].rotation.x = sw; me.arms[0].rotation.z = me.arms[1].rotation.z = 0; }
    else { me.arms[0].rotation.x = me.arms[1].rotation.x = -2.6; me.arms[0].rotation.z = -.3; me.arms[1].rotation.z = .3; me.legs[0].rotation.x = .4; me.legs[1].rotation.x = -.2; }
    me.body.position.y = .5 + (P.ground ? Math.abs(Math.sin(P.walk)) * .05 * Math.min(1, sp / 3) + Math.sin(clock * 2) * .01 : 0);
    me.head.position.y = 1.43 + (me.body.position.y - .5);
    // shadow under me
    let gy = -99; for (const c of COL) { if (c.hidden) continue; if (c.t === "box") { const b = boxOf(c); if (P.p.x > b.x0 && P.p.x < b.x1 && P.p.z > b.z0 && P.p.z < b.z1 && b.y1 <= P.p.y + .05) gy = Math.max(gy, b.y1); }
      else if (Math.hypot(P.p.x - c.x, P.p.z - c.z) < c.r && c.y1 <= P.p.y + .05) gy = Math.max(gy, c.y1); }
    blob.visible = gy > -50; blob.position.set(P.p.x, gy + .03, P.p.z); const hgt = P.p.y - gy; blob.scale.setScalar(Math.max(.4, 1 - hgt * .08)); blob.material.opacity = Math.max(.08, .26 - hgt * .02);
    // camera
    const D = 8.2, tgt = tmp.set(P.p.x, P.p.y + 1.3, P.p.z);
    const cx = tgt.x + Math.sin(camYaw) * D * Math.cos(camPitch), cy = tgt.y + Math.sin(camPitch) * D + .6, cz = tgt.z + Math.cos(camYaw) * D * Math.cos(camPitch);
    const k = Math.min(1, dt * 8); cam.position.x += (cx - cam.position.x) * k; cam.position.y += (cy - cam.position.y) * k; cam.position.z += (cz - cam.position.z) * k;
    cam.lookAt(tgt);
    sun.position.set(P.p.x + 12, P.p.y + 30, P.p.z + 8); sun.target.position.copy(P.p);
    // coins
    for (const c of COINS) { if (c.got) continue; c.m.rotation.z += dt * 3; c.m.position.y = c.y + Math.sin(clock * 3 + c.y * 5 + c.m.position.x) * .12;
      if (c.m.position.distanceTo(tmp.set(P.p.x, P.p.y + .8, P.p.z)) < 1.0) { c.got = true; scene.remove(c.m); X.earn(1); X.beep("coin"); burst(c.m.position.x, c.m.position.y, c.m.position.z, 8, ["#FFC93C", "#FFF59D"], 3); } }
    if (S.coins !== coinsShown) { coinsShown = S.coins; coinPill.textContent = "🪙 " + S.coins; coinPill.classList.remove("pop"); void coinPill.offsetWidth; coinPill.classList.add("pop"); }
    // portals
    let nr = null; for (const s of portalSpots) { s.swirl.rotation.z -= dt * 2; s.icon.position.y = 4.4 + Math.sin(clock * 2 + s.an) * .15;
      if (Math.hypot(P.p.x - s.fx, P.p.z - s.fz) < 2.1 && P.p.y < 1) nr = s; }
    if (nr !== near) { near = nr; actB.classList.toggle("on", !!near); if (near) { actB.textContent = `${near.p.icon} ${X.nm(near.p.name)} ▶`; X.beep("coin"); } }
    // stages
    for (const st of STG) { st.choices?.forEach((ch, j) => {
        ch.sp.position.y = (st.type === "jump" ? 3.1 : 1.5) + Math.sin(clock * 2.4 + j) * .12;
        const dc = cam.position.distanceTo(ch.sp.getWorldPosition(tmp2)); const dn = st.type === "jump" ? 4 : 2.5; ch.sp.material.opacity = Math.max(0, Math.min(1, (dc - dn) / 3)); ch.sp.visible = dc > dn;
        const glow = st.hint && ch.o === st.w && !st.done; ch.sp.scale.setScalar((st.type === "jump" ? 2.2 : 1.8) * (glow ? 1.15 + Math.sin(clock * 8) * .1 : 1));
        if (ch.mem) { ch.mem.material.color.set(ch.flash > 0 ? "#FF8A80" : glow ? "#FFF59D" : "#B3E5FC"); if (ch.flash > 0) ch.flash -= dt; }
        if (ch.fall) { ch.t += dt; if (ch.t < .5) ch.m.position.x = ch.x + Math.sin(ch.t * 60) * .08; else { ch.m.position.x = ch.x; ch.m.position.y -= dt * (ch.t - .5) * 18; if (ch.m.position.y < -12) ch.c.hidden = true; } } });
      if (st.tramp) st.tramp.scale.y = 1 + Math.sin(clock * 6) * .06; }
    for (let i = RISE.length - 1; i >= 0; i--) { const r = RISE[i]; r.t += dt; const e = Math.min(1, r.t / .9), ease = 1 - Math.pow(1 - e, 3); r.m.position.y = -9 + (8.5 * ease); if (e >= 1) RISE.splice(i, 1); }
    star.material.rotation += dt; goal.children.forEach(ch => { if (ch === star) ch.position.y = 3 + Math.sin(clock * 3) * .25; });
    for (let i = PART.length - 1; i >= 0; i--) { const p = PART[i]; p.life -= dt; p.v.y -= 14 * dt; p.m.position.addScaledVector(p.v, dt); p.m.rotation.x += dt * 6; p.m.rotation.y += dt * 5;
      if (p.life <= 0) { scene.remove(p.m); p.m.material.dispose(); PART.splice(i, 1); } }
    clouds.forEach((c, i) => { c.position.x += dt * (.4 + i % 3 * .2); if (c.position.x > 120) c.position.x = -120; });
    water.position.y = -4 + Math.sin(clock * .8) * .06;
    renderer.render(scene, cam);
    requestAnimationFrame(frame);
  }
  function resize() { const w = wrap.clientWidth || innerWidth, hh = wrap.clientHeight || innerHeight; renderer.setSize(w, hh, false); cam.aspect = w / hh; cam.fov = w < hh ? 66 : 55; cam.updateProjectionMatrix(); }
  window.addEventListener("resize", resize); resize();
  cam.position.set(P.p.x + Math.sin(camYaw) * 8, 4.5, P.p.z + Math.cos(camYaw) * 8);
  function stop() { if (!alive) return; alive = false; window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); window.removeEventListener("resize", resize);
    try { scene.traverse(o => { o.geometry?.dispose?.(); }); renderer.dispose(); renderer.forceContextLoss(); } catch (e) {} try { ac?.close(); } catch (e) {} if (RUN?.stop === stop) RUN = null; }
  RUN = { stop };
  requestAnimationFrame(frame);
  if (!z.toldW3) { z.toldW3 = 1; X.save(); X.toast(T("ひだりを さわって あるく・みぎを なぞると まわりが みえる", "Touch the left side to walk, drag the right side to look around"), 3500); }
  const W3D = window.__w3 = { fps: () => fpsN / Math.max(.1, clock), P, STG, COL, input, near: () => near, actB, portalSpots, cam: () => ({ yaw: camYaw }), setYaw: y => { camYaw = y; lastDrag = clock; }, finish, words };
  return true;
}
function shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
