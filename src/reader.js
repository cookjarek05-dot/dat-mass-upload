// Cleans up a screenshot and reads the words from it. Everything runs on this computer.
let workerPromise = null;
const packed = id => Uint8Array.from(atob(document.getElementById(id).textContent.trim()), c => c.charCodeAt(0));
const unzip = async id => new Response(new Blob([packed(id)]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
function getWorker() {
  return workerPromise ??= (async () => {
    // The reader, its engine and its English data go into one script, so the page
    // never downloads anything and also works when opened straight from a folder.
    const [engine, reader] = await Promise.all([unzip("ocr-core"), unzip("ocr-worker")]);
    const lang = document.getElementById("ocr-lang").textContent.trim();
    const code = [engine, `;self.TesseractCore = TesseractCore; self.fetch = async () => new Response(Uint8Array.from(atob("${lang}"), c => c.charCodeAt(0)));\n`, reader];
    const w = await Tesseract.createWorker("eng", 1, {
      workerPath: URL.createObjectURL(new Blob(code, { type: "text/javascript" })), workerBlobURL: false, langPath: "packed", cacheMethod: "none",
    });
    await w.setParameters({ tessedit_pageseg_mode: "7", user_defined_dpi: "200", tessedit_char_whitelist: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 ,.'-/:#&()$%>" });
    return w;
  })().catch(e => { workerPromise = null; throw e; });
}

// Dark text on white, whatever the row colors were, with table lines removed.
function cleanUp(src) {
  const w = src.width, h = src.height, px = src.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h), d = px.data;
  const g = new Uint8Array(w * h);
  for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
  // Background = the most common shade in a small window around each spot
  const SX = 16, SY = 2, RX = 32, RY = 6, bw = Math.ceil(w / SX), bh = Math.ceil(h / SY), bg = new Uint8Array(bw * bh), hist = new Uint16Array(32);
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
    hist.fill(0);
    const cx = bx * SX + SX / 2, cy = by * SY + 1, xa = Math.max(0, cx - RX), xb = Math.min(w, cx + RX), ya = Math.max(0, cy - RY), yb = Math.min(h, cy + RY);
    for (let y = ya; y < yb; y++) for (let x = xa, k = y * w + xa; x < xb; x += 2, k += 2) hist[g[k] >> 3]++;
    let m = 0; for (let i = 1; i < 32; i++) if (hist[i] > hist[m]) m = i;
    bg[by * bw + bx] = m * 8 + 4;
  }
  const ink = new Uint8Array(w * h);
  for (let y = 0, k = 0; y < h; y++) { const r = (y / SY | 0) * bw; for (let x = 0; x < w; x++, k++) { const v = Math.abs(g[k] - bg[r + (x / SX | 0)]); ink[k] = v < 14 ? 0 : v; } }
  // Table lines: long unbroken runs of ink
  const HR = 60, VR = 34;
  for (let y = 0; y < h; y++) for (let x = 0, s = 0; x <= w; x++) if (x === w || !ink[y * w + x]) { if (x - s > HR) for (let q = s; q < x; q++) ink[y * w + q] = 0; s = x + 1; }
  for (let x = 0; x < w; x++) for (let y = 0, s = 0; y <= h; y++) if (y === h || !ink[y * w + x]) { if (y - s > VR) for (let q = s; q < y; q++) ink[q * w + x] = 0; s = y + 1; }
  for (let k = 0, i = 0; k < ink.length; k++, i += 4) { d[i] = d[i + 1] = d[i + 2] = Math.max(0, 255 - ink[k] * 1.35); d[i + 3] = 255; }
  const flat = document.createElement("canvas"); flat.width = w; flat.height = h; flat.getContext("2d").putImageData(px, 0, 0);
  return { flat, ink, w, h };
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
async function readLine(worker, flat, line, cells, cap, size) {
  const k = size / cap, gap = cap * 1.7, m = 2, top = Math.max(0, line.y0 - 3), hgt = Math.min(flat.height, line.y1 + 3) - top;
  let x = 0; const spots = cells.map(c => { const s = { at: x, c, w: c.x1 - c.x0 + m * 2 }; x += s.w + gap; return s; });
  const c = document.createElement("canvas"); c.width = Math.ceil(x * k) + 30; c.height = Math.ceil(hgt * k) + 30;
  const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
  for (const s of spots) g.drawImage(flat, s.c.x0 - m, top, s.w, hgt, 15 + s.at * k, 15, s.w * k, hgt * k);
  const { data } = await worker.recognize(c, {}, { blocks: true, text: false }), out = [];
  for (const b of data.blocks || []) for (const p of b.paragraphs) for (const l of p.lines) for (const w of l.words) {
    const a = (w.bbox.x0 - 15) / k, z = (w.bbox.x1 - 15) / k, s = spots.findLast(s => s.at <= (a + z) / 2) || spots[0];
    out.push({ text: w.text, conf: w.confidence, x0: s.c.x0 - m + Math.max(0, a - s.at), x1: s.c.x0 - m + Math.min(s.w, z - s.at), y0: line.y0, y1: line.y1 });
  }
  return out;
}

async function readScreenshot(blob, progress) {
  const bmp = await createImageBitmap(blob);
  const src = document.createElement("canvas"); src.width = bmp.width; src.height = bmp.height;
  const c = src.getContext("2d", { willReadFrequently: true }); c.fillStyle = "#fff"; c.fillRect(0, 0, src.width, src.height); c.drawImage(bmp, 0, 0);
  const worker = await getWorker(), clean = cleanUp(src), { cap, lines } = findLines(clean), words = [];
  for (let i = 0; i < lines.length; i++) { words.push(...await readLine(worker, clean.flat, lines[i], lines[i].cells, cap, 26)); progress((i + 1) / lines.length); }
  // A closer second look at one spot, at three other sizes.
  const lookAgain = async box => {
    const cy = (box.y0 + box.y1) / 2, line = lines.filter(l => l.y0 <= cy && l.y1 >= cy).sort((a, b) => Math.abs(a.y0 + a.y1 - 2 * cy) - Math.abs(b.y0 + b.y1 - 2 * cy))[0];
    const cells = line ? line.cells.filter(c => c.x1 > box.x0 && c.x0 < box.x1) : [], tries = [];
    if (cells.length) for (const size of [20, 32, 40]) tries.push(await readLine(worker, clean.flat, line, cells, cap, size));
    return tries;
  };
  return { image: src, words, lookAgain };
}
