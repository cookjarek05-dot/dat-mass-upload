// The opening: the arrow hidden in the FedEx logo breaks out, loops around the sky and hits a blank cargo jet.
// The jet gets its colors, the logo lands on its side, the engines light, and it takes off pulling the upload page in behind it.
// Any key or click during it skips to the end.
const Intro = (() => {
  const $ = id => document.getElementById(id), body = document.body;
  const splash = $("splash"), sign = $("sign"), arrow = $("arrow"), jet = $("jetliner"), craft = $("craft"), gear = $("gear"), wheels = [...gear.querySelectorAll(".w")];
  const decal = $("decal"), paint = $("paint"), flame = $("flame"), beacon = $("beacon"), ring = $("ring"), wipe = $("wipe"), fx = $("fx"), g = fx.getContext("2d");
  const far = splash.querySelector(".far"), near = splash.querySelector(".near"), dashes = splash.querySelector(".dashes"), lights = splash.querySelector(".lights"), hello = splash.querySelector(".hello"), fine = splash.querySelector(".fine"), scene = splash.querySelector(".scene");
  // When things happen, in milliseconds: arrow leaves, arrow hits the jet, logo lands on the jet, brakes off, done
  const FREE = 520, HIT = 1500, STAMP = 1640, GO = 2240, END = 3600, SLANT = 0.24;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), part = (t, a, b) => clamp((t - a) / (b - a)), mix = (a, b, p) => a + (b - a) * p;
  const out = p => 1 - (1 - p) ** 3, inn = p => p ** 3, both = p => p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
  let t = 0, on = false, done = false, last = 0, L = {}, bits = [], trail = [], rolled = 0, prevX = 0, timer = 0, owed = {}, ended = () => {};

  // Soft round glows, drawn once and reused
  const glow = (...stops) => { const c = document.createElement("canvas"); c.width = c.height = 64; const q = c.getContext("2d"), r = q.createRadialGradient(32, 32, 1, 32, 32, 31); stops.forEach(([at, col]) => r.addColorStop(at, col)); q.fillStyle = r; q.fillRect(0, 0, 64, 64); return c; };
  const puff = glow([0, "rgba(240,230,255,.75)"], [.5, "rgba(214,196,240,.4)"], [1, "rgba(190,165,230,0)"]), fire = glow([0, "rgba(255,255,255,1)"], [.25, "rgba(255,196,120,.95)"], [.6, "rgba(255,98,0,.55)"], [1, "rgba(255,98,0,0)"]);

  function measure() {
    const W = innerWidth, H = innerHeight, RW = Math.min(1320, H * 1.62, W > 760 ? W * 0.92 : W * 1.45), k = RW / 900, box = sign.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    fx.width = W * dpr; fx.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const ground = H - Math.max(30, H * 0.075), u = box.width / 22.6, top = ground - 250 * k, rest = W > 760 ? W / 2 - 455 * k : W - 14 - 708 * k;
    jet.style.width = `${RW}px`;
    const ax = box.left + (15.9 + .4) * u, ay = box.top + (12.98 - 8.2) * u, tx = Math.max(rest + 150 * k, W * .07), ty = top + 116 * k;
    // The arrow's flight: back a little, out to the right, up and over, down the left side, into the jet
    const stops = [[ax, ay], [ax + W * .16, ay - H * .01], [W * .88, ay - H * .03], [W * .93, H * .17], [W * .7, H * .06], [W * .36, H * .055], [W * .1, H * .17], [W * .035, H * .42], [W * .06, mix(H * .42, ty, .72)], [tx, ty]];
    L = { W, H, RW, k, u, ground, top, rest, stops, ax, ay, sx: box.left + box.width / 2, sy: box.top + box.height / 2, lx: 528 + 8.2 * 10.9, ly: 40 + 8.2 * 11.95, slant: H * SLANT / 2 };
  }
  // A smooth line through all the stops; p goes from 0 to 1
  function along(p) {
    const s = L.stops, n = s.length - 1, f = clamp(p) * n, i = Math.min(n - 1, f | 0), q = f - i, at = j => s[clamp(j, 0, n)];
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    return [0, 1].map(z => .5 * (2 * b[z] + (c[z] - a[z]) * q + (2 * a[z] - 5 * b[z] + 4 * c[z] - d[z]) * q * q + (3 * b[z] - a[z] - 3 * c[z] + d[z]) * q ** 3));
  }
  // Something that happens "rate" times a second between two moments
  const every = (name, rate, a, b, dt, make) => { if (t < a || t > b) return; owed[name] = (owed[name] || 0) + rate * dt / 1000; while (owed[name] >= 1) { owed[name]--; make(); } };
  const rnd = (a, b) => a + Math.random() * (b - a), pick = list => list[Math.random() * list.length | 0];
  const smoke = (x, y, vx, vy, size, life, a = .8) => bits.push({ kind: 0, x, y, vx, vy, size, life, max: life, a, grow: size * 1.7 });
  const ember = (x, y, vx, vy, size, life) => bits.push({ kind: 3, x, y, vx, vy, size, life, max: life });
  // Little shipping labels in the FedEx colors
  const label = (x, y, force) => { const a = rnd(0, Math.PI * 2), v = rnd(.2, 1) * force; bits.push({ kind: 1, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - force * .3, life: rnd(420, 1000), max: 1000, w: rnd(5, 13), h: rnd(4, 8), r: rnd(0, 6), vr: rnd(-14, 14), c: pick(["#ff6200", "#ff6200", "#fff", "#8a45d8", "#ffb27a"]) }); };
  const streak = () => bits.push({ kind: 2, x: L.W + 200, y: rnd(L.H * .06, L.ground - 10), vx: -rnd(2800, 5000), len: rnd(140, 460), w: rnd(2, 5), life: 900, max: 900, c: pick(["#fff", "#ffb27a", "#c9a6f5"]) });

  function step(dt) {
    t += dt;
    const d = Math.min(dt, 40), { W, H, k } = L;
    // Button and title clear out
    const bye = part(t, 40, 300); hello.style.opacity = fine.style.opacity = 1 - bye; hello.style.transform = `translateY(${inn(bye) * 50}px) scale(${1 - bye * .12})`;

    // Arrow: lights up, draws back, shoots off along its path
    const back = Math.sin(part(t, 260, FREE + 60) * Math.PI) * 1.1 * L.u;
    if (t < FREE) { arrow.style.opacity = part(t, 60, 220); arrow.style.transform = `translateX(${-back / L.u}px)`; }
    else if (t < HIT) {
      arrow.style.opacity = 0;
      const p = part(t, FREE, HIT), at = along(p ** 1.25), prev = trail[trail.length - 1];
      if (prev) for (let i = 1; i <= 5; i++) { const q = along(mix(part(t - dt, FREE, HIT) ** 1.25, p ** 1.25, i / 5)); trail.push({ x: q[0], y: q[1], t: mix(t - dt, t, i / 5) }); } else trail.push({ x: at[0], y: at[1], t });
      every("embers", 90, FREE, HIT, d, () => ember(at[0] + rnd(-8, 8), at[1] + rnd(-8, 8), rnd(-90, 90), rnd(-60, 120), rnd(3, 9), rnd(260, 620)));
    }
    trail = trail.filter(q => t - q.t < 520);

    // Jet: rolls in blank, rocks when the arrow hits, holds on the brakes, launches and climbs
    const arrive = out(part(t, 120, 1240)), go = part(t, GO, END - 50), climb = part(t, GO + 500, END), hit = t - HIT, stamp = t - STAMP;
    const x = mix(-L.RW - 120, L.rest, arrive) + (W - L.rest + 220 * k) * go ** 2.3, y = L.top - climb ** 1.9 * H * .8;
    const spool = part(t, STAMP + 60, GO), rumble = t > STAMP + 60 && t < GO + 700 ? Math.sin(t / 8) * 1.1 * Math.max(spool, .2) : 0;
    const settle = -Math.sin(part(t, 900, 1500) * Math.PI) * -.8, squat = both(spool) * 1 * (1 - part(t, GO, GO + 180)), nose = both(part(t, GO + 380, GO + 860)) * 15;
    const bounce = stamp > 0 ? Math.sin(stamp / 44) * Math.exp(-stamp / 160) * 7 : 0, nudge = hit > 0 ? Math.sin(hit / 60) * Math.exp(-hit / 150) * 9 : 0;
    jet.style.transform = `translate3d(${x + nudge * k}px,${y}px,0)`;
    craft.setAttribute("transform", `translate(0 ${bounce + rumble}) rotate(${settle + squat - nose} 408 238)`);
    rolled += (x - prevX) / k; prevX = x; for (const w of wheels) w.setAttribute("transform", `translate(${w.dataset.x} 238) rotate(${rolled / 12 * 57.3 % 360})`);
    const up = part(t, GO + 860, GO + 1060); gear.setAttribute("transform", `translate(0 ${-46 * up})`); gear.setAttribute("opacity", 1 - up);
    beacon.setAttribute("opacity", t % 420 < 90 ? 1 : .15);

    // Colors sweep up the jet from the tail
    paint.setAttribute("width", hit > 0 ? out(part(t, HIT, HIT + 460)) * 1040 : 0);
    if (hit > 0 && !L.hit) { L.hit = 1; const [hx, hy] = L.stops[L.stops.length - 1]; for (let i = 0; i < 46; i++) label(hx, hy, 820); for (let i = 0; i < 26; i++) ember(hx, hy, rnd(-620, 620), rnd(-620, 420), rnd(8, 26) * k, rnd(260, 620)); }

    // Logo: kicks when the arrow leaves, then swoops down onto the side of the jet
    const kick = t > FREE - 40 ? Math.sin((t - FREE) / 34) * Math.exp(-(t - FREE) / 130) * 12 : 0, f = part(t, 1020, STAMP) ** 1.9, arc = Math.sin(part(t, 1020, STAMP) * Math.PI);
    const tx = x + L.lx * k, ty = L.top + L.ly * k;
    if (stamp < 0) { const sc = mix(1, 8.2 * k / L.u, f) + arc * .16; sign.style.transform = `translate(-50%,-50%) translate(${mix(-kick, tx - L.sx, f)}px,${mix(0, ty - L.sy, f) - arc * H * .07}px) rotate(${arc * -7}deg) scale(${sc})`; sign.style.setProperty("--fed", f > .985 ? "#4d148c" : "#fff"); }
    else if (decal.getAttribute("visibility") !== "visible") { sign.style.visibility = "hidden"; decal.setAttribute("visibility", "visible"); for (let i = 0; i < 60; i++) label(tx + rnd(-70, 70) * k, ty + rnd(-20, 20) * k, 980); }
    const r = part(t, STAMP, STAMP + 480); ring.style.transform = `translate(${tx}px,${ty}px) translate(-50%,-50%) scale(${out(r) * 9 * k})`; ring.style.opacity = r > 0 && r < 1 ? 1 - r : 0;

    // Engines
    const thrust = Math.max(spool ** 2 * .75, part(t, GO - 80, GO + 160)) * (.86 + Math.random() * .14); flame.setAttribute("opacity", thrust); flame.setAttribute("transform", `translate(${410 - 80 * thrust} 196) scale(${.35 + thrust * .75} ${.5 + thrust * .6})`);

    // Camera: shake on the hits and on full power, background races by on launch
    const shake = (stamp > 0 ? Math.exp(-stamp / 110) * 14 : 0) + (hit > 0 ? Math.exp(-hit / 90) * 8 : 0) + spool * 2.4 * (1 - part(t, GO + 300, GO + 700)), race = part(t, GO - 60, END) ** 2 * W * 2.4;
    scene.style.transform = shake > .3 ? `translate(${Math.sin(t / 11) * shake}px,${Math.cos(t / 8) * shake}px)` : "";
    far.style.transform = `translate3d(${-race * .1}px,${climb * H * .1}px,0)`; near.style.transform = `translate3d(${-race * .32}px,${climb * H * .14}px,0)`; dashes.style.backgroundPositionX = `${-race}px`; lights.style.backgroundPositionX = `${-race}px`;

    // Tire smoke on arrival, jet wash, speed lines
    const gy = L.ground - 4, ex = x + 300 * k, ey = L.top + 196 * k - (L.top - y);
    every("tires", 46, 260, 980, d, () => smoke(x + rnd(370, 440) * k, gy, rnd(-160, 60), rnd(-90, -10), rnd(7, 15) * k, rnd(380, 800), .6));
    every("wash", 120, STAMP + 260, GO + 620, d, () => smoke(ex + rnd(-40, 30) * k, ey + rnd(-6, 26) * k, rnd(-980, -360), rnd(-90, 70), rnd(12, 28) * k, rnd(420, 950), .62));
    every("fire", 70, STAMP + 200, END - 200, d, () => ember(ex + rnd(20, 80) * k, ey + rnd(-7, 7) * k, rnd(-900, -300), rnd(-30, 40), rnd(6, 16) * k, rnd(160, 380)));
    every("contrail", 90, GO + 560, END - 30, d, () => smoke(x + rnd(-20, 40) * k, y + rnd(110, 170) * k, rnd(-260, 40), rnd(-40, 60), rnd(18, 40) * k, rnd(500, 1000), .75));
    every("lines", 85, GO + 60, END - 180, d, streak);

    // The page arrives right behind the tail
    const e = part(t, GO + 60, GO + 560), edge = mix(-L.slant - 260, x + 4 * k, out(e));
    if (t >= GO + 60) {
      if (!body.classList.contains("arrive")) body.classList.add("arrive");
      splash.style.clipPath = `polygon(${edge + L.slant}px 0,${W + 3000}px 0,${W + 3000}px 100%,${edge - L.slant}px 100%)`;
      wipe.style.visibility = "visible"; wipe.style.transform = `translate3d(${edge}px,0,0) translateX(-100%) skewX(${-Math.atan(SLANT)}rad)`;
    }
    draw(d);
    if (t >= END) finish();
  }

  function draw(d) {
    g.clearRect(0, 0, L.W, L.H); const s = d / 1000;
    // Runway lights chase each other toward takeoff
    if (t > STAMP && t < GO + 420 && !done) for (let i = 0; i < 3; i++) { const p = ((t - STAMP) / 420 + i / 3) % 1, lx = p * (L.W + 200) - 100; g.globalAlpha = .9; g.drawImage(fire, lx - 70, L.ground - 6, 140, 26); }
    // The arrow's ribbon: orange up front, purple behind
    if (trail.length > 2) {
      g.lineCap = "round"; const n = trail.length;
      for (const [wide, alpha] of [[2.6, .16], [1, .95]]) for (let i = 1; i < n; i++) { const a = trail[i - 1], b = trail[i], p = i / n; g.globalAlpha = alpha * p; g.strokeStyle = p > .55 ? "#ff6200" : p > .3 ? "#d8468a" : "#9a4df0"; g.lineWidth = (2 + p * 20) * wide * Math.min(1, L.W / 900 + .35); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }
      if (t < HIT) {
        const a = trail[Math.max(0, n - 6)], b = trail[n - 1], z = L.u * mix(1, 1.35, part(t, FREE, FREE + 300)); g.globalAlpha = 1; g.drawImage(fire, b.x - z * 5, b.y - z * 5, z * 10, z * 10);
        g.save(); g.translate(b.x, b.y); if (t > FREE + 60) g.rotate(Math.atan2(b.y - a.y, b.x - a.x)); g.scale(z, z); g.fillStyle = "#fff"; g.beginPath(); [[-1.8, -.41], [.1, -.41], [.1, -1.95], [1.83, 0], [.1, 1.95], [.1, .41], [-1.8, .41]].forEach(([px, py], i) => i ? g.lineTo(px, py) : g.moveTo(px, py)); g.fill(); g.restore();
      }
    }
    bits = bits.filter(b => (b.life -= d) > 0);
    for (const b of bits) {
      b.x += b.vx * s; b.y += b.vy * s; const p = b.life / b.max;
      if (b.kind === 0) { b.vx *= .965; b.vy *= .97; b.size += b.grow * s; g.globalAlpha = b.a * Math.min(1, p * 1.6); g.drawImage(puff, b.x - b.size, b.y - b.size, b.size * 2, b.size * 2); }
      else if (b.kind === 3) { g.globalAlpha = Math.min(1, p * 1.5); g.drawImage(fire, b.x - b.size, b.y - b.size, b.size * 2, b.size * 2); }
      else if (b.kind === 1) { b.vy += 1300 * s; b.vx *= .985; b.r += b.vr * s; g.globalAlpha = Math.min(1, p * 3); g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.fillStyle = b.c; g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); g.restore(); }
      else if (b.x + b.len > Math.max(0, prevX)) { g.globalAlpha = .55; g.fillStyle = b.c; g.fillRect(Math.max(b.x, prevX), b.y, b.x + b.len - Math.max(b.x, prevX), b.w); }
    }
    g.globalAlpha = 1;
  }

  function finish() {
    if (done) return; done = true; on = false; clearTimeout(timer); trail = [];
    splash.remove(); wipe.remove(); body.classList.remove("intro"); body.classList.add("arrive"); setTimeout(() => body.classList.remove("arrive"), 1500); ended();
    // Let the last of the contrail drift off over the page
    for (const b of bits) { b.life *= .5; b.a *= .6; }
    let n = 0; const fade = () => { if (!bits.length || n++ > 90) return fx.remove(); draw(16); requestAnimationFrame(fade); }; bits.length ? fade() : fx.remove();
  }
  function frame(now) { if (!on) return; const dt = Math.min(120, now - (last || now)); last = now; if (dt) step(dt); if (on) requestAnimationFrame(frame); }
  function start(manual) {
    if (on || done) return; $("open").disabled = true;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { splash.classList.add("calm"); return void setTimeout(finish, 260); }
    arrow.style.animation = "none"; measure(); prevX = -L.RW - 120; jet.style.visibility = "visible"; on = true;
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

// When the DAT file downloads, a jet takes off over the trucks.
addEventListener("shipped", () => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || document.querySelector(".liftoff")) return;
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), u = document.createElementNS("http://www.w3.org/2000/svg", "use"); s.setAttribute("viewBox", "0 0 900 260"); s.setAttribute("class", "liftoff"); s.setAttribute("aria-hidden", "true"); u.setAttribute("href", "#jet"); s.append(u); document.body.append(s);
  const w = s.getBoundingClientRect().width, at = (x, y, r) => ({ transform: `translate(${x}px,${y}px) rotate(${r}deg)` });
  const run = s.animate([{ ...at(-w, 0, 0), offset: 0 }, { ...at(innerWidth * .3 - w * .5, 0, 0), offset: .5 }, { ...at(innerWidth * .52 - w * .3, -innerHeight * .1, -11), offset: .7 }, { ...at(innerWidth + w * .2, -innerHeight * .72, -16), offset: 1 }], { duration: 3000, delay: 250, fill: "backwards", easing: "cubic-bezier(.5,.05,.75,.75)" });
  run.onfinish = run.oncancel = () => s.remove();
});
