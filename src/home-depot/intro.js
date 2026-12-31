// The opening: the sign hangs from a crane, a semi skids in, the sign slams onto the trailer,
// and the truck pulls the upload page in behind it. Any key or click during it skips to the end.
const Intro = (() => {
  const $ = id => document.getElementById(id), body = document.body;
  const splash = $("splash"), sign = $("hdsign"), hoist = $("hoist"), truck = $("truck"), hull = $("hull"), wheels = [...document.querySelectorAll("#wheels .w")];
  const decal = $("decal"), beams = $("beams"), ring = $("ring"), wipe = $("wipe"), fx = $("fx"), g = fx.getContext("2d");
  const far = splash.querySelector(".far"), near = splash.querySelector(".near"), dashes = splash.querySelector(".dashes"), hello = splash.querySelector(".hello"), fine = splash.querySelector(".fine"), scene = splash.querySelector(".scene");
  const HIT = 1640, GO = 2280, END = 3350, SLANT = 0.2;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), part = (t, a, b) => clamp((t - a) / (b - a)), mix = (a, b, p) => a + (b - a) * p;
  const out = p => 1 - (1 - p) ** 3, inn = p => p ** 3, both = p => p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
  let t = 0, on = false, done = false, last = 0, L = {}, bits = [], rolled = 0, prevX = 0, timer = 0, owed = {}, ended = () => {};

  // Soft round puff, drawn once and reused for all the smoke
  const puff = document.createElement("canvas"); puff.width = puff.height = 64;
  { const c = puff.getContext("2d"), r = c.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, "rgba(255,250,245,.9)"); r.addColorStop(.5, "rgba(255,244,234,.5)"); r.addColorStop(1, "rgba(255,240,228,0)"); c.fillStyle = r; c.fillRect(0, 0, 64, 64); }

  function measure() {
    const W = innerWidth, H = innerHeight, RW = Math.min(1080, H * 1.3, W > 760 ? W * 0.86 : W * 1.7), k = RW / 580, box = sign.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    fx.width = W * dpr; fx.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const ground = H - Math.max(34, H * 0.055);
    truck.style.width = `${RW}px`;
    L = { W, H, RW, k, ground, rest: W / 2 - 204 * k, top: ground - 150 * k, sx: box.left + box.width / 2, sy: box.top + box.height / 2, size: box.width, dx: 204 * k, dy: 60 * k, slant: H * SLANT / 2 };
  }
  // Something that happens "rate" times a second between two moments
  const every = (name, rate, a, b, dt, make) => { if (t < a || t > b) return; owed[name] = (owed[name] || 0) + rate * dt / 1000; while (owed[name] >= 1) { owed[name]--; make(); } };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const smoke = (x, y, vx, vy, size, life, a = .8) => bits.push({ kind: 0, x, y, vx, vy, size, life, max: life, a, grow: size * 1.6, spin: 0 });
  const spark = (x, y) => { const a = rnd(0, Math.PI * 2), v = rnd(260, 1150); bits.push({ kind: 1, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 160, life: rnd(260, 720), max: 720, w: rnd(1.5, 4), c: ["#fff", "#ffd36b", "#ffb000", "#241d17"][Math.random() * 4 | 0] }); };
  const streak = () => bits.push({ kind: 2, x: L.W + 200, y: rnd(L.H * .08, L.ground - 10), vx: -rnd(2600, 4600), len: rnd(120, 420), w: rnd(2, 6), life: 900, max: 900 });

  function step(dt) {
    t += dt;
    const d = Math.min(dt, 40), { W, H, k } = L;
    // Button and title clear out
    const bye = part(t, 60, 330); hello.style.opacity = fine.style.opacity = 1 - bye; hello.style.transform = `translateY(${inn(bye) * 60}px) scale(${1 - bye * .12})`;

    // Truck: skids in, takes the hit, rocks back, launches
    const arrive = out(part(t, 140, 1240)), over = Math.sin(part(t, 860, 1400) * Math.PI) * 16 * k * .6;
    const rock = both(part(t, 2020, GO)) * 16 * k, go = part(t, GO, END - 60);
    let x = mix(-L.RW - 160, L.rest, arrive) + over - rock * (1 - part(t, GO, GO + 160)) + (W - L.rest + 140) * go ** 2.5;
    const after = t - HIT, bounce = after > 0 ? Math.sin(after / 46) * Math.exp(-after / 170) * 11 : 0;
    const dive = Math.sin(part(t, 620, 1420) * Math.PI) * 1.5, lift = -Math.sin(part(t, GO - 60, GO + 620) * Math.PI) * 2.6, rumble = t > 1880 && t < END ? Math.sin(t / 9) * .8 : 0;
    truck.style.transform = `translate3d(${x}px,${L.top}px,0)`;
    hull.setAttribute("transform", `translate(0 ${(after > 0 ? Math.max(-3, bounce) : 0) + rumble}) rotate(${dive + lift} 230 132)`);
    // Wheels lock up while it skids, and spin faster than the road when it launches
    const locked = t > 720 && t < 1300; if (!locked) rolled += (x - prevX) / k; if (t > 2040 && t < GO + 420) rolled += d * 1.5; prevX = x;
    for (const w of wheels) w.setAttribute("transform", `translate(${w.dataset.x} 132) rotate(${rolled / 17 * 57.3 % 360})`);
    const flash = (t > 1840 && t < 1920) || (t > 1990 && t < 2090) ? 1 : t > GO ? .8 : .35 * arrive; beams.setAttribute("opacity", flash);

    // Sign: lets go of the crane, spins down, slams onto the trailer
    const pull = part(t, 1000, 1160), fall = part(t, 1160, HIT), f = fall ** 2.2;
    const tx = x + L.dx, ty = L.top + L.dy + 0, goal = 84 * k / L.size;
    if (t < HIT) {
      const sc = mix(1, goal, f) + Math.sin(fall * Math.PI) * .34;
      sign.style.transform = `translate(${mix(0, tx - L.sx, f)}px,${mix(-out(pull) * 34, ty - L.sy, f) - Math.sin(fall * Math.PI) * H * .06}px) perspective(900px) rotateY(${720 * both(fall)}deg) rotateZ(${Math.sin(fall * Math.PI) * -14}deg) scale(${sc})`;
    } else if (decal.getAttribute("visibility") !== "visible") {
      sign.style.visibility = "hidden"; decal.setAttribute("visibility", "visible");
      for (let i = 0; i < 90; i++) spark(tx, ty);
      for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; smoke(tx + Math.cos(a) * 40 * k, ty + Math.sin(a) * 34 * k, Math.cos(a) * 300, Math.sin(a) * 180, 34 * k, 620, .75); }
    }
    hoist.style.transform = `translate(-50%,${-inn(part(t, 1120, 1560)) * H * .7}px)`;
    const r = part(t, HIT, HIT + 520); ring.style.transform = `translate(${tx}px,${ty}px) translate(-50%,-50%) scale(${out(r) * 9 * k})`; ring.style.opacity = r > 0 && r < 1 ? 1 - r : 0;

    // Camera: shake on the hit, background races by on launch
    const shake = after > 0 ? Math.exp(-after / 110) * 17 : 0, race = part(t, GO - 120, END) ** 2 * W * 2.2;
    scene.style.transform = shake > .3 ? `translate(${Math.sin(t / 11) * shake}px,${Math.cos(t / 8) * shake}px)` : "";
    far.style.transform = `translate3d(${-race * .12}px,0,0)`; near.style.transform = `translate3d(${-race * .34}px,0,0)`; dashes.style.backgroundPositionX = `${-race}px`;

    // Smoke from the tires and stack, speed lines
    const tires = [72, 370]; const gy = L.ground - 4;
    every("skid", 95, 560, 1260, d, () => { const w = tires[Math.random() * 2 | 0]; smoke(x + w * k + rnd(-20, 20) * k, gy, rnd(60, 260), rnd(-120, -20), rnd(13, 26) * k, rnd(500, 1000)); });
    every("burn", 130, 2060, GO + 520, d, () => { const w = tires[Math.random() * 2 | 0]; smoke(x + w * k + rnd(-24, 10) * k, gy, rnd(-620, -160), rnd(-190, -10), rnd(16, 34) * k, rnd(600, 1200), .9); });
    every("trail", 70, GO + 400, END - 40, d, () => smoke(x + rnd(-30, 60) * k, gy - rnd(0, 40) * k, rnd(-260, 60), rnd(-120, 10), rnd(18, 40) * k, rnd(500, 950), .8));
    every("stack", 42, 1780, GO + 260, d, () => smoke(x + 407 * k, L.top + 2 * k, rnd(-140, 0), rnd(-320, -160), rnd(8, 15) * k, rnd(420, 800), .7));
    every("lines", 80, GO + 60, END - 180, d, streak);

    // The page arrives right behind the trailer
    const e = part(t, GO + 60, GO + 520), edge = mix(-L.slant - 260, x - 6 * k, out(e));
    if (t >= GO + 60) {
      if (!body.classList.contains("arrive")) body.classList.add("arrive");
      splash.style.clipPath = `polygon(${edge + L.slant}px 0,${W + 2000}px 0,${W + 2000}px 100%,${edge - L.slant}px 100%)`;
      wipe.style.visibility = "visible"; wipe.style.transform = `translate3d(${edge}px,0,0) translateX(-100%) skewX(${-Math.atan(SLANT)}rad)`;
    }
    draw(d);
    if (t >= END) finish();
  }

  function draw(d) {
    g.clearRect(0, 0, L.W, L.H); const s = d / 1000;
    bits = bits.filter(b => (b.life -= d) > 0);
    for (const b of bits) {
      b.x += b.vx * s; b.y += b.vy * s; const p = b.life / b.max;
      if (b.kind === 0) { b.vx *= .965; b.vy *= .97; b.size += b.grow * s; g.globalAlpha = b.a * Math.min(1, p * 1.6); g.drawImage(puff, b.x - b.size, b.y - b.size, b.size * 2, b.size * 2); }
      else if (b.kind === 1) { b.vy += 1700 * s; g.globalAlpha = Math.min(1, p * 3); g.strokeStyle = b.c; g.lineWidth = b.w; g.lineCap = "round"; g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x - b.vx * .026, b.y - b.vy * .026); g.stroke(); }
      else if (b.x + b.len > Math.max(0, prevX)) { g.globalAlpha = .5; g.fillStyle = "#fff"; g.fillRect(Math.max(b.x, prevX), b.y, b.x + b.len - Math.max(b.x, prevX), b.w); }
    }
    g.globalAlpha = 1;
  }

  function finish() {
    if (done) return; done = true; on = false; clearTimeout(timer);
    splash.remove(); wipe.remove(); body.classList.remove("intro"); body.classList.add("arrive"); setTimeout(() => body.classList.remove("arrive"), 1500); ended();
    // Let the last smoke drift off over the page
    for (const b of bits) { b.life *= .5; b.a *= .6; }
    let n = 0; const fade = () => { if (!bits.length || n++ > 90) return fx.remove(); draw(16); requestAnimationFrame(fade); }; bits.length ? fade() : fx.remove();
  }
  function frame(now) { if (!on) return; const dt = Math.min(120, now - (last || now)); last = now; if (dt) step(dt); if (on) requestAnimationFrame(frame); }
  function start(manual) {
    if (on || done) return; $("open").disabled = true;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { splash.classList.add("calm"); return void setTimeout(finish, 260); }
    sign.style.animation = "none"; hoist.style.animation = "none"; measure(); prevX = -L.RW - 160; truck.style.visibility = "visible"; on = true;
    if (manual) return;
    timer = setTimeout(finish, 8000); requestAnimationFrame(frame);
  }
  $("open").addEventListener("click", e => { e.stopPropagation(); start(); });
  addEventListener("keydown", e => { if (on && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat) { bits = []; finish(); } });
  splash.addEventListener("pointerdown", () => { if (on && t > 400) { bits = []; finish(); } });
  addEventListener("resize", () => { if (on) finish(); });
  $("open").focus({ preventScroll: true });
  return { start, step, skip: () => { bits = []; finish(); }, whenDone: fn => { ended = fn; if (done) fn(); }, get done() { return done; }, get time() { return t; } };
})();
