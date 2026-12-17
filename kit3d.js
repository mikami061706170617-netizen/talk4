// Shared 3D look for Talk4 kids scenes: renderer, sky, light, toon materials, soft boxes, sprites and the blocky chibi avatar.
import * as THREE from "./lib/three.module.min.js";
const V3 = THREE.Vector3;
export { THREE };
export function makeKit(X) {
  const { h } = X;
  const wrap = h("div", { class: "g-w3" }), cv = document.createElement("canvas"); cv.className = "g-w3cv";
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: "high-performance" }); if (!renderer.getContext()) throw 0; }
  catch (e) { return null; }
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

  return { wrap, cv, renderer, scene, cam, sun, grad, M, rbox, mesh, tex, rr, emojiSprite, labelSprite, makeAvatar, avMix };
}
