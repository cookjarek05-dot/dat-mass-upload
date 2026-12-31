// Cleans up a screenshot and reads the words from it. Everything runs on this computer.
const pause = ms => new Promise(r => setTimeout(r, ms));
const within = (job, ms, what) => { let t; return Promise.race([job, new Promise((_, no) => { t = setTimeout(() => no(new Error(what)), ms); })]).finally(() => clearTimeout(t)); };
const packed = text => Uint8Array.from(atob(text.trim()), c => c.charCodeAt(0));
async function unzip(bytes) {
  if (typeof DecompressionStream === "function") try { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()); } catch {}
  return fflate.gunzipSync(bytes); // older browsers
}

// ---- Starting the reader -----------------------------------------------------
// Work computers block different things, so there are four ways to run it, fastest first.
// Each one has a time limit. If it is blocked, stalls or breaks, the next one takes over.
const Reader = (() => {
  const WAYS = [{ name: "fast, background", fast: true, back: true }, { name: "fast, in page", fast: true }, { name: "basic, background", back: true }, { name: "basic, in page" }];
  const trouble = []; let at = 0, going = null, noBackground = false;
  const text = async bytes => new TextDecoder().decode(await unzip(bytes)), lang = plain => unzip(packed(plain ? self.BASIC_READER[1] : document.getElementById("ocr-lang").textContent));
  const SIMD = [0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11];
  const fastOk = () => { try { return WebAssembly.validate(new Uint8Array(SIMD)); } catch { return false; } };

  // The basic engine is a separate file, fetched only by computers that need it.
  function basicEngine() {
    const load = src => new Promise((yes, no) => { const s = document.createElement("script"); s.src = src; s.onload = () => { s.remove(); self.BASIC_READER ? yes() : no(new Error("empty")); }; s.onerror = () => { s.remove(); no(new Error("couldn't download the basic reader")); }; document.head.append(s); });
    return (self.BASIC_READER ? Promise.resolve() : within(load("basic-reader.js"), 60000, "the basic reader took too long to download").catch(() => within(load(LIVE_SITE + "basic-reader.js"), 60000, "the basic reader took too long to download"))).then(() => text(packed(self.BASIC_READER[0])));
  }
  async function background(engine, data, plain) {
    const url = URL.createObjectURL(new Blob([`postMessage({alive:1});\n${engine}\n;${startReader}
let read; onmessage = async e => { const d = e.data; try { if (d.lang) { read = await startReader(TesseractCore, d.lang, ${!!plain}); postMessage({ ready: 1 }); } else postMessage({ id: d.id, words: read(d.job) }); } catch (x) { postMessage({ id: d.id, failed: String(x && x.message || x) }); } };`], { type: "text/javascript" }));
    let w; try { w = new Worker(url); } catch (e) { noBackground = true; throw e; }
    const jobs = new Map(); let alive, ready, dead = null, n = 0;
    const isAlive = new Promise((y, no) => { alive = [y, no]; }), isReady = new Promise((y, no) => { ready = [y, no]; }); isAlive.catch(() => {}); isReady.catch(() => {});
    const die = why => { dead = new Error(why); alive[1](dead); ready[1](dead); for (const j of jobs.values()) j[1](dead); jobs.clear(); };
    w.onmessage = ({ data: d }) => { if (d.alive) alive[0](); else if (d.ready) ready[0](); else if (!d.id) die(d.failed); else { const j = jobs.get(d.id); jobs.delete(d.id); if (j) d.failed ? j[1](new Error(d.failed)) : j[0](d.words); } };
    w.onerror = e => { e.preventDefault?.(); die(e.message || "background script was blocked"); }; w.onmessageerror = () => die("background script sent something unreadable");
    try {
      await within(isAlive, 12000, "background script never started").catch(e => { noBackground = true; throw e; });
      w.postMessage({ lang: data }); await within(isReady, plain ? 120000 : 60000, "reader took too long to start");
    } catch (e) { w.terminate?.(); throw e; } finally { URL.revokeObjectURL(url); }
    return { read: job => dead ? Promise.reject(dead) : new Promise((y, no) => { jobs.set(++n, [y, no]); w.postMessage({ id: n, job }); }), stop: () => w.terminate() };
  }
  async function inPage(engine, data, plain) {
    const s = document.createElement("script"); s.textContent = engine.replace(/^var TesseractCore/, "self.TesseractCore"); delete self.TesseractCore; document.head.append(s); s.remove();
    if (!self.TesseractCore) throw new Error("the page wasn't allowed to run the reader");
    const read = await within(startReader(self.TesseractCore, data, plain), 60000, "reader took too long to start");
    return { read: async job => { await pause(0); return read(job); }, stop() {} };
  }
  async function begin() {
    for (; at < WAYS.length; at++) {
      const way = WAYS[at];
      try {
        if (way.fast && !fastOk()) throw new Error("fast engine is turned off in this browser");
        if (way.back && noBackground) throw new Error("background scripts are blocked");
        const engine = way.fast ? await text(packed(document.getElementById("ocr-core").textContent)) : await basicEngine();
        const make = async () => ({ ...await (way.back ? background : inPage)(engine, await lang(!way.fast), !way.fast), way });
        return { ...await make(), another: way.back && make };
      } catch (e) { trouble.push(`${way.name}: ${e?.message || e}`.slice(0, 220)); }
    }
    throw Object.assign(new Error("No way of reading pictures works on this computer"), { kind: "noreader" });
  }
  const start = () => going ??= begin().catch(e => { going = null; at = 0; noBackground = false; throw e; });
  // How long one line may take: generous at first, then judged by how fast this computer has been.
  const helpers = [], batches = new Set(); let slowest = 0, hired = null;
  // Helpers: more copies of the reader on the other processor cores, for computers where reading is slow.
  function hire(r) {
    if (!r.another || hired === r.way) return; hired = r.way;
    for (let i = Math.min(4, navigator.hardwareConcurrency || 2) - 1 - helpers.length; i > 0; i--) r.another().then(h => { helpers.push(h); batches.forEach(join => join(h)); }).catch(() => {});
  }
  const timed = async (r, job) => { const t = performance.now(), got = await within(r.read(job), slowest ? Math.min(90000, Math.max(20000, slowest * 12)) : 90000, "reader stopped answering"); slowest = Math.max(slowest, performance.now() - t); return got; };
  // Reads one line. If the reader breaks or stalls part way, the next way takes over on the same line.
  async function read(job) {
    for (;;) {
      const mine = start(), r = await mine;
      try { return await timed(r, job); }
      catch (e) {
        trouble.push(`${r.way.name}, while reading: ${e?.message || e}`.slice(0, 220)); r.stop();
        if (going === mine) { going = null; if (++at >= WAYS.length) { at = 0; throw Object.assign(new Error("The reader kept stopping"), { kind: "noreader" }); } }
      }
    }
  }
  // Reads many lines. On a slow computer, helpers join in so several lines are read at once.
  function readAll(jobs, each = () => {}) {
    return new Promise((yes, no) => {
      const out = []; let next = 0, done = 0; if (!jobs.length) return yes(out);
      const work = async one => { while (next < jobs.length) { const i = next++; out[i] = await one(jobs[i]); each(++done / jobs.length); if (done === jobs.length) yes(out); } };
      const help = h => work(job => timed(h, job).catch(() => { h.stop(); helpers.splice(helpers.indexOf(h) >>> 0, 1); return read(job); })).catch(no);
      const t = performance.now(), end = f => v => { batches.delete(help); f(v); }; yes = end(yes); no = end(no);
      batches.add(help); helpers.slice().forEach(help);
      work(async job => {
        const r = await start(); if (!r.way.fast) hire(r);
        const got = await read(job); if (performance.now() - t > 1500 && jobs.length - next > 1) hire(await start());
        return got;
      }).catch(no);
    });
  }
  // Get the helpers ready early when it is already clear they will be needed.
  const ready = () => start().then(r => { if (!r.way.fast) hire(r); return r; });
  return { start: ready, trouble, readAll, get how() { return going && WAYS[at]?.name; } };
})();

// ---- Opening the picture -----------------------------------------------------
// Goes by what is inside the file. Windows doesn't always label pictures correctly.
const KINDS = [["png", [0x89, 0x50, 0x4e, 0x47]], ["jpeg", [0xff, 0xd8, 0xff]], ["gif", [0x47, 0x49, 0x46]], ["bmp", [0x42, 0x4d]], ["webp", [0x52, 0x49, 0x46, 0x46]], ["pdf", [0x25, 0x50, 0x44, 0x46]], ["tiff", [0x49, 0x49, 0x2a]], ["tiff", [0x4d, 0x4d, 0x00, 0x2a]]];
async function openPicture(file) {
  let bytes; try { bytes = new Uint8Array(await file.arrayBuffer()); } catch (e) { throw Object.assign(new Error(`file wouldn't open: ${e?.message || e}`), { kind: "nofile" }); }
  if (!bytes.length) throw Object.assign(new Error("file is empty"), { kind: "nofile" });
  let kind = KINDS.find(([, sig]) => sig.every((b, i) => bytes[i] === b))?.[0];
  if (!kind && String.fromCharCode(...bytes.slice(4, 8)) === "ftyp") kind = /avif/.test(String.fromCharCode(...bytes.slice(8, 32))) ? "avif" : "heic";
  if (!kind && !/^image\//.test(file.type)) throw Object.assign(new Error(`not a picture (${file.type || "no type"})`), { kind: "notpicture" });
  const blob = new Blob([bytes], { type: kind ? `image/${kind}` : file.type });
  const viaTag = src => new Promise((y, no) => { const i = new Image(); i.onload = () => i.naturalWidth ? y(i) : no(new Error("empty picture")); i.onerror = () => no(new Error("picture wouldn't open")); i.src = src; });
  const tries = [() => createImageBitmap(blob), async () => { const u = URL.createObjectURL(blob); try { return await viaTag(u); } finally { URL.revokeObjectURL(u); } }, () => new Promise((y, no) => { const f = new FileReader(); f.onload = () => y(viaTag(f.result)); f.onerror = () => no(f.error); f.readAsDataURL(blob); })];
  let im, why; for (const t of tries) try { im = await within(t(), 20000, "picture took too long to open"); break; } catch (e) { why = e; }
  if (!im) throw Object.assign(new Error(`${kind || "unknown"} picture wouldn't open: ${why?.message || why}`), { kind: kind === "heic" || kind === "tiff" || kind === "pdf" ? "wrongkind" : "badpicture" });
  const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0);
  return c;
}
// Some privacy tools scramble pictures when a page looks at them. Checks with a picture whose colors are known.
function scrambled() {
  const c = document.createElement("canvas"); c.width = c.height = 16; const g = c.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#fff"; g.fillRect(0, 0, 16, 16); g.fillStyle = "#000"; g.fillRect(8, 0, 8, 16);
  const d = g.getImageData(0, 0, 16, 16).data; let off = 0; for (let i = 0; i < d.length; i += 4) off += Math.abs(d[i] - ((i / 4) % 16 < 8 ? 255 : 0)) > 40; return off > 12;
}

// Dark text on white, whatever the row colors were, with table lines removed.
function cleanUp(src, size = 8) {
  const w = src.width, h = src.height, px = src.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h), d = px.data;
  const g = new Uint8Array(w * h);
  for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
  // Background = the most common shade in a small window around each spot
  const SX = 16, SY = 2, RY = Math.max(6, Math.round(size)), RX = Math.max(32, RY * 4), hop = RY > 9 ? 2 : 1, bw = Math.ceil(w / SX), bh = Math.ceil(h / SY), bg = new Uint8Array(bw * bh), hist = new Uint16Array(32);
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
    hist.fill(0);
    const cx = bx * SX + SX / 2, cy = by * SY + 1, xa = Math.max(0, cx - RX), xb = Math.min(w, cx + RX), ya = Math.max(0, cy - RY), yb = Math.min(h, cy + RY);
    for (let y = ya; y < yb; y += hop) for (let x = xa, k = y * w + xa; x < xb; x += 2, k += 2) hist[g[k] >> 3]++;
    let m = 0; for (let i = 1; i < 32; i++) if (hist[i] > hist[m]) m = i;
    bg[by * bw + bx] = m * 8 + 4;
  }
  const ink = new Uint8Array(w * h);
  for (let y = 0, k = 0; y < h; y++) { const r = (y / SY | 0) * bw; for (let x = 0; x < w; x++, k++) { const v = Math.abs(g[k] - bg[r + (x / SX | 0)]); ink[k] = v < 14 ? 0 : v; } }
  // Table lines: long unbroken runs of ink
  // that are also thin. Letters that touch each other make long runs too, but they are never thin.
  const cap = textSize(ink, w, h) || 8, HR = Math.max(60, cap * 6), VR = Math.max(34, cap * 3), thin = Math.max(3, Math.round(cap * 0.4)), tallAt = new Uint16Array(w * h), gone = [];
  for (let x = 0; x < w; x++) for (let y = 0, s = 0; y <= h; y++) if (y === h || !ink[y * w + x]) { for (let q = s; q < y; q++) tallAt[q * w + x] = y - s; s = y + 1; }
  for (let y = 0; y < h; y++) for (let x = 0, s = 0; x <= w; x++) if (x === w || !ink[y * w + x]) {
    const n = x - s;
    if (n > HR) { let t = 0; for (let q = s; q < x; q++) t += tallAt[y * w + q] <= thin; if (t > n * 0.8) gone.push([y * w + s, n, 1]); }
    else if (n > 0 && n <= thin) for (let q = s; q < x; q++) if (tallAt[y * w + q] > VR) tallAt[y * w + q] = 65535; // part of something tall and thin
    s = x + 1;
  }
  for (let x = 0; x < w; x++) for (let y = 0, s = 0; y <= h; y++) if (y === h || !ink[y * w + x]) { if (y - s > VR) { let t = 0; for (let q = s; q < y; q++) t += tallAt[q * w + x] === 65535; if (t > (y - s) * 0.6) gone.push([s * w + x, y - s, w]); } s = y + 1; }
  for (const [at, n, step] of gone) for (let i = 0, k = at; i < n; i++, k += step) ink[k] = 0;
  // Pale or blurry text is brought up to full black.
  const seen = new Uint32Array(256); let total = 0; for (const v of ink) if (v > 40) { seen[v]++; total++; }
  let top = 255; for (let n = 0; top > 60 && n < total * 0.1; top--) n += seen[top];
  const boost = Math.min(3, Math.max(1.35, 235 / top));
  for (let k = 0, i = 0; k < ink.length; k++, i += 4) { d[i] = d[i + 1] = d[i + 2] = Math.max(0, 255 - ink[k] * boost); d[i + 3] = 255; }
  const flat = document.createElement("canvas"); flat.width = w; flat.height = h; flat.getContext("2d").putImageData(px, 0, 0);
  return { flat, ink, w, h, cap };
}

// How tall the letters are, going by the pieces of ink that are shaped like letters.
function textSize(ink, w, h) {
  const tall = blobs(ink, w, h, 0).map(b => ({ h: b.y1 - b.y0, w: b.x1 - b.x0 })).filter(b => b.h >= 3 && b.h <= 90 && b.w >= 2 && b.w <= b.h * 3).map(b => b.h).sort((a, b) => a - b);
  return tall.length < 4 ? 0 : tall[Math.floor(tall.length * 0.7)];
}

// Groups touching ink into boxes. "reach" joins ink that is up to that many pixels apart sideways.
function blobs(ink, w, h, reach) {
  const runs = [], up = [], root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  let prev = 0, prevEnd = 0;
  for (let y = 0; y < h; y++) {
    const start = runs.length;
    for (let x = 0, s = -1, last = -1; x <= w; x++) {
      const on = x < w && ink[y * w + x] > 40;
      if (on) { if (s < 0) s = x; last = x; } else if (s >= 0 && (x === w || x - last > reach)) { up.push(runs.length); runs.push([s, last, y]); s = -1; }
    }
    for (let i = start, j = prev; i < runs.length; i++) {
      while (j < prevEnd && runs[j][1] < runs[i][0] - 1) j++;
      for (let k = j; k < prevEnd && runs[k][0] <= runs[i][1] + 1; k++) up[root(i)] = root(k);
    }
    prev = start; prevEnd = runs.length;
  }
  const out = new Map();
  runs.forEach(([a, b, y], i) => { const r = root(i), o = out.get(r); if (!o) out.set(r, { x0: a, x1: b + 1, y0: y, y1: y + 1 }); else { o.x0 = Math.min(o.x0, a); o.x1 = Math.max(o.x1, b + 1); o.y1 = y + 1; } });
  return [...out.values()];
}

// Finds every piece of text on the screen and which pieces share a line.
function findLines({ ink, w, h }) {
  const tall = blobs(ink, w, h, 0).map(b => ({ h: b.y1 - b.y0, w: b.x1 - b.x0 })).filter(b => b.h >= 5 && b.h <= 70 && b.w <= b.h * 3).map(b => b.h).sort((a, b) => a - b);
  if (!tall.length) return { cap: 10, lines: [] };
  const cap = tall[Math.floor(tall.length * 0.7)];
  const cells = blobs(ink, w, h, Math.max(3, Math.round(cap * 0.9))).filter(b => b.y1 - b.y0 >= cap * 0.55 && b.y1 - b.y0 <= cap * 3.4 && b.x1 - b.x0 >= 2);
  const lines = [];
  // Colored badges and buttons are taller than text. They join a line but never stretch it.
  const isTall = c => c.y1 - c.y0 > cap * 1.75;
  for (const c of cells.filter(c => !isTall(c)).sort((a, b) => a.y0 + a.y1 - b.y0 - b.y1)) {
    const l = lines.find(l => { const o = Math.min(l.y1, c.y1) - Math.max(l.y0, c.y0); return o >= 0.6 * Math.min(l.y1 - l.y0, c.y1 - c.y0) && Math.max(l.y1, c.y1) - Math.min(l.y0, c.y0) <= cap * 1.75; });
    if (l) { l.cells.push(c); l.y0 = Math.min(l.y0, c.y0); l.y1 = Math.max(l.y1, c.y1); } else lines.push({ y0: c.y0, y1: c.y1, cells: [c] });
  }
  for (const c of cells.filter(isTall)) {
    const mid = (c.y0 + c.y1) / 2, l = lines.filter(l => l.y0 <= mid && l.y1 >= mid).sort((a, b) => Math.abs(a.y0 + a.y1 - 2 * mid) - Math.abs(b.y0 + b.y1 - 2 * mid))[0];
    if (l) l.cells.push(c); else lines.push({ y0: c.y0, y1: c.y1, cells: [c] });
  }
  for (const l of lines) l.cells.sort((a, b) => a.x0 - b.x0);
  return { cap, lines: lines.sort((a, b) => a.y0 - b.y0) };
}

// Reads one line. Wide empty gaps between columns are closed up first, because the
// text reader tends to skip short words such as "TX" when they sit on their own.
function lineJob(flat, line, cells, cap, size) {
  const k = size / cap, gap = cap * 1.7, m = 2, top = Math.max(0, line.y0 - 3), hgt = Math.min(flat.height, line.y1 + 3) - top;
  let x = 0; const spots = cells.map(c => { const s = { at: x, c, w: c.x1 - c.x0 + m * 2 }; x += s.w + gap; return s; });
  const c = document.createElement("canvas"); c.width = Math.ceil(x * k) + 30; c.height = Math.ceil(hgt * k) + 30;
  const g = c.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
  for (const s of spots) g.drawImage(flat, s.c.x0 - m, top, s.w, hgt, 15 + s.at * k, 15, s.w * k, hgt * k);
  const px = g.getImageData(0, 0, c.width, c.height).data, gray = new Uint8Array(c.width * c.height); for (let i = 0; i < gray.length; i++) gray[i] = px[i * 4];
  const place = words => words.map(w => {
    const a = (w.x0 - 15) / k, z = (w.x1 - 15) / k, s = [...spots].reverse().find(s => s.at <= (a + z) / 2) || spots[0];
    return { text: w.text, conf: w.conf, x0: s.c.x0 - m + Math.max(0, a - s.at), x1: s.c.x0 - m + Math.min(s.w, z - s.at), y0: line.y0, y1: line.y1 };
  });
  return { job: { gray, w: c.width, h: c.height }, place };
}
const readLines = async (list, progress) => { const got = await Reader.readAll(list.map(l => l.job), progress); return list.map((l, i) => l.place(got[i])); };

// Opens a picture and finds its lines of text. This part needs no reader, so it works everywhere.
async function lookAt(file) {
  const image = await openPicture(file);
  if (scrambled()) return { image, lines: [], scrambled: true };
  let v = view(image); const letters = v.clean.cap, k = fit(v), size = k === 1 ? v.clean.cap || 8 : BEST;
  if (k !== 1 || size > 9) v = view(k === 1 ? image : turned(image, k, 0), size);
  const tilt = tiltOf(v.clean, v.cap);
  if (tilt) v = view(turned(image, k, -tilt), size);
  // Another try at a different size, for when the first one doesn't give much.
  const again = () => view(turned(image, k * 1.5 * v.image.width * v.image.height > 16e6 ? k * 0.7 : k * 1.5, -tilt), size * 1.5);
  return { ...v, original: image, letters, again };
}
const view = (image, size) => { const clean = cleanUp(image, size); return { image, clean, ...findLines(clean) }; };
// The text reader and the steps above work best with letters about 11 pixels tall.
const BEST = 11, fit = (v, cap = v.clean.cap) => {
  const px = v.image.width * v.image.height; if (!cap || (cap >= 8 && cap <= 15)) return 1;
  return Math.min(4, Math.sqrt(16e6 / px), Math.max(0.2, BEST / cap));
};
// A copy of the picture at another size, straightened.
function turned(src, k, deg) {
  const r = deg * Math.PI / 180, sin = Math.abs(Math.sin(r)), cos = Math.abs(Math.cos(r)), w = src.width * k, h = src.height * k, c = document.createElement("canvas");
  c.width = Math.round(w * cos + h * sin); c.height = Math.round(h * cos + w * sin);
  const g = c.getContext("2d", { willReadFrequently: true }), e = src.getContext("2d").getImageData(0, 0, 1, 1).data;
  g.fillStyle = `rgb(${e[0]},${e[1]},${e[2]})`; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
  g.translate(c.width / 2, c.height / 2); g.rotate(r); g.drawImage(src, -w / 2, -h / 2, w, h); return c;
}
// How many degrees the picture leans. Straight rows of text leave clear gaps between them, so the right angle is the one with the clearest gaps.
function tiltOf({ ink, w, h }, cap) {
  const pts = []; const step = Math.max(1, Math.floor(cap / 5)); for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) if (ink[y * w + x] > 60) pts.push(x - w / 2, y);
  if (pts.length < 400) return 0;
  const skip = 2 * Math.max(1, Math.ceil(pts.length / 80000)), size = Math.max(2, cap / 4), span = Math.ceil(w * 0.12), rows = new Float64Array(Math.ceil((h + span * 2) / size) + 2);
  const sharp = deg => { rows.fill(0); const t = Math.tan(deg * Math.PI / 180); for (let i = 0; i < pts.length; i += skip) rows[((pts[i + 1] - pts[i] * t + span) / size) | 0]++; let s = 0; for (const r of rows) s += r * r; return s; };
  const flat = sharp(0); let best = flat, at = 0;
  for (let d = -6; d <= 6; d += 0.5) { const s = sharp(d); if (s > best) { best = s; at = d; } }
  for (let d = at - 0.4; d <= at + 0.41; d += 0.1) { const s = sharp(d); if (s > best) { best = s; at = d; } }
  return Math.abs(at) >= 0.3 && best > flat * 1.12 ? at : 0;
}
async function readScreenshot({ image, clean, cap, lines }, progress, size = 26) {
  const read = await readLines(lines.map(l => lineJob(clean.flat, l, l.cells, cap, size)), progress);
  // Now and then a clear line comes back empty. Try those again at other sizes and keep the fullest answer.
  const thin = (words, l) => l.cells.length > 2 && words.length < l.cells.length * 0.7;
  for (const other of [size + 8, size - 5]) {
    const poor = lines.map((l, i) => i).filter(i => thin(read[i], lines[i])); if (!poor.length) break;
    (await readLines(poor.map(i => lineJob(clean.flat, lines[i], lines[i].cells, cap, other)))).forEach((w, j) => { if (w.length > read[poor[j]].length) read[poor[j]] = w; });
  }
  const words = read.flat();
  // A closer second look at one spot, at three other sizes.
  const lookAgain = async box => {
    const cy = (box.y0 + box.y1) / 2, line = lines.filter(l => l.y0 <= cy && l.y1 >= cy).sort((a, b) => Math.abs(a.y0 + a.y1 - 2 * cy) - Math.abs(b.y0 + b.y1 - 2 * cy))[0];
    const cells = line ? line.cells.filter(c => c.x1 > box.x0 && c.x0 < box.x1) : [];
    return cells.length ? readLines([20, 32, 40].map(size => lineJob(clean.flat, line, cells, cap, size))) : [];
  };
  return { image, words, lines: lines.map((l, i) => ({ y0: l.y0, y1: l.y1, xs: l.cells.map(c => c.x0), text: read[i].map(w => w.text).join(" ") })), cap, lookAgain };
}
