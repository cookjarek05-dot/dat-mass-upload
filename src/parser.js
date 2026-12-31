// Turns words with positions (from the text reader, or from pasted rows) into loads.
const STATES = "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" ");
const STATE_SET = new Set(STATES);

function makeCities(raw, big = "") {
  const rank = new Map(big.split("|").map((c, i) => [c, i]));
  const squash = s => s.toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim()
    .replace(/\bsaint\b/g, "st").replace(/\bfort\b/g, "ft").replace(/\bmount\b/g, "mt").replace(/ /g, "");
  const plain = s => s.toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
  const by = {};
  for (const line of raw.split("\n")) {
    const st = line.slice(0, 2), m = new Map();
    for (const c of line.slice(3).split("|")) { const k = squash(c); if (!m.has(k)) m.set(k, []); m.get(k).push(c); }
    by[st] = m;
  }
  const title = s => s === s.toUpperCase() || s === s.toLowerCase()
    ? s.toLowerCase().replace(/(^|[\s\-'.])([a-z])/g, (_, a, b) => a + b.toUpperCase()) : s;
  // Exact match (ignoring case, spacing, dots and Saint/St style differences)
  function exact(name, st) {
    const hit = by[st]?.get(squash(name))?.toSorted((a, b) => /['.]/.test(b) - /['.]/.test(a)); // "O'Fallon" before "O Fallon"
    if (!hit) return null;
    const same = hit.find(c => plain(c) === plain(name));
    if (same) return same;
    return hit[0];
  }
  function dist(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let p = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const q = [i]; let lo = i;
      for (let j = 1; j <= b.length; j++) {
        q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (q[j] < lo) lo = q[j];
      }
      if (lo > max) return max + 1;
      p = q;
    }
    return p[b.length];
  }
  // One clear closest city, or null. Never picks between two equally close ones.
  function close(name, st) {
    const k = squash(name.replace(/0/g, "o").replace(/[1|]/g, "l").replace(/5/g, "s").replace(/8/g, "b"));
    const max = k.length >= 9 ? 2 : k.length >= 5 ? 1 : 0;
    if (!by[st]) return null;
    if (by[st].has(k)) return by[st].get(k)[0];
    if (!max) return null;
    let best = max + 1, hit = null, ties = 0;
    for (const [c, names] of by[st]) {
      const d = dist(k, c, max);
      if (d < best) { best = d; hit = names[0]; ties = 1; } else if (d === best && d <= max) ties++;
    }
    return hit && ties === 1 ? hit : null;
  }
  function suggest(text, n = 8) {
    const m = text.match(/^\s*(.*?)[,\s]*\b([A-Za-z]{2})?\s*$/); if (!m) return [];
    let q = squash(text.replace(/,.*$/, "")), st = null;
    const c = text.match(/,\s*([A-Za-z]{1,2})\s*$/); if (c) st = c[1].toUpperCase();
    if (q.length < 2) return [];
    const out = [];
    for (const s of STATES) {
      if (st && !s.startsWith(st)) continue;
      for (const [k, names] of by[s] || []) if (k.startsWith(q)) { const full = `${names[0]}, ${s}`; out.push([(rank.get(full) ?? 5000) + (k === q ? 0 : 3000), full, k.length]); }
    }
    return out.sort((a, b) => a[0] - b[0] || a[2] - b[2] || a[1].localeCompare(b[1])).slice(0, n).map(x => x[1]);
  }
  const anywhere = name => { for (const s of STATES) { const n = exact(name, s); if (n) return n; } return null; };
  return { exact, close, suggest, title, squash, anywhere };
}

// "C4" -> CA style repairs: every state the two characters could plausibly be.
const LOOKS = { "0": "OCD", "1": "IL", "|": "IL", "4": "A", "5": "S", "6": "GC", "8": "B", "L": "I", "I": "L", "C": "GO", "G": "C", "O": "CD", "D": "O", "V": "Y", "Y": "V", "N": "M", "M": "NWH", "W": "M", "H": "NM", "X": "K", "K": "X", "R": "K", "T": "I", "A": "4", "E": "F", "F": "E" };
function stateGuesses(tok) {
  const t = tok.toUpperCase(); if (t.length !== 2) return [];
  const opts = ch => [ch, ...(LOOKS[ch] || "")];
  const out = [];
  for (const a of opts(t[0])) for (const b of opts(t[1])) if (STATE_SET.has(a + b) && a + b !== t) out.push(a + b);
  return out;
}

const TAGS = [
  [/\blot\s*back\b/i, "return"], [/\bempty\s*(back|return)\b/i, "return"],
  [/\blive\s*un-?\s*load\b/i, "deliver"], [/\b(delivery|deliver|del|consignee|dropoff|drop-off)\b/i, "deliver"],
  [/\blive\s*load\b/i, "pickup"], [/\b(pick\s*-?up|pu|shipper)\b/i, "pickup"],
  [/\bhook\b/i, "hook"], [/\bdrop\b/i, "drop"],
];
const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };

const NAMES = "Alabama Alaska Arizona Arkansas California Colorado Connecticut Delaware District_of_Columbia Florida Georgia Hawaii Idaho Illinois Indiana Iowa Kansas Kentucky Louisiana Maine Maryland Massachusetts Michigan Minnesota Mississippi Missouri Montana Nebraska Nevada New_Hampshire New_Jersey New_Mexico New_York North_Carolina North_Dakota Ohio Oklahoma Oregon Pennsylvania Rhode_Island South_Carolina South_Dakota Tennessee Texas Utah Vermont Virginia Washington West_Virginia Wisconsin Wyoming".split(" ").map(n => n.replace(/_/g, " ").toLowerCase());
const CODES = "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" ");
// Screens write places in different ways: "Perris, California", "Perris/CA", "CA - Perris", or the state on the next line.
// This puts them all into the usual order, city then two-letter state. It only moves things when the city really exists in that state.
function usualOrder(W, H, cities) {
  const mid = w => (w.y0 + w.y1) / 2, bare = ws => ws.map(w => w.text).join(" ").replace(/[,.;:\-\s]+$/, "");
  const rows = () => { const out = []; for (const w of [...W].sort((a, b) => mid(a) - mid(b))) { const l = out[out.length - 1]; if (l && Math.abs(mid(l[0]) - mid(w)) < H * 0.55) l.push(w); else out.push([w]); } out.forEach(l => l.sort((a, b) => a.x0 - b.x0)); return out; };
  const joined = (ws, i) => i > 0 && ws[i].x0 - ws[i - 1].x1 <= H * 1.3;
  // The known city that ends just before word i, or starts at word i: how many words it is, or 0.
  const before = (ws, i, st) => { for (let k = 4; k > 0; k--) if (i - k >= 0 && ws.slice(i - k + 1, i).every((_, j) => joined(ws, i - k + 1 + j)) && cities.exact(bare(ws.slice(i - k, i)), st)) return k; return 0; };
  const after = (ws, i, st) => { for (let k = 4; k > 0; k--) if (i + k <= ws.length && ws.slice(i + 1, i + k).every((_, j) => joined(ws, i + 1 + j)) && cities.exact(bare(ws.slice(i, i + k)), st)) return k; return 0; };
  // "Perris/CA" and "Perris - CA"
  for (const w of [...W]) { const m = w.text.match(/^([A-Za-z][A-Za-z.']+)[\/\-]([A-Z]{2})$/); if (m && STATE_SET.has(m[2])) { const cut = w.x0 + (w.x1 - w.x0) * (m[1].length + 0.5) / w.text.length; W.splice(W.indexOf(w), 1, { ...w, text: m[1] + ",", x1: cut - 1 }, { ...w, text: m[2], x0: cut + 1 }); } }
  for (const ws of rows()) for (let i = 1; i + 1 < ws.length; i++) if (/^[-\/]$/.test(ws[i].text) && STATE_SET.has(ws[i + 1].text) && joined(ws, i) && joined(ws, i + 1) && before(ws, i, ws[i + 1].text)) { W.splice(W.indexOf(ws[i]), 1); if (!/,$/.test(ws[i - 1].text)) ws[i - 1].text += ","; }
  for (const w of [...W]) { const m = w.text.match(/^([A-Z]{2})to$/); if (m && STATE_SET.has(m[1])) { w.text = m[1]; w.x1 -= (w.x1 - w.x0) / 2; } } // "CAto", with the space lost
  // "Perris, California"
  for (const ws of rows()) for (let i = 1; i < ws.length; i++) for (const n of [3, 2, 1]) {
    if (i + n > ws.length || !ws.slice(i + 1, i + n).every((_, j) => joined(ws, i + 1 + j))) continue;
    const at = NAMES.indexOf(bare(ws.slice(i, i + n)).toLowerCase()), next = ws[i + n]; if (at < 0) continue;
    if (next && joined(ws, i + n) && !/^(\d{5}|usa?\b|[-\u2013\u2014\u2192>]|to$)/i.test(next.text)) continue;
    if (!before(ws, i, CODES[at]) && !/,$/.test(ws[i - 1].text)) continue;
    ws[i].text = CODES[at]; ws[i].x1 = ws[i + n - 1].x1; for (const w of ws.splice(i + 1, n - 1)) W.splice(W.indexOf(w), 1); break;
  }
  const lines = rows(), usual = [], flipped = [], under = [];
  lines.forEach((ws, r) => ws.forEach((w, i) => {
    if (!STATE_SET.has(w.text)) return;
    if (before(ws, i, w.text)) { usual.push(w); return; }
    const j = i + 1 + /^[-\/,|]$/.test(ws[i + 1]?.text || ""), k = after(ws, j, w.text); if (k) flipped.push({ w, last: ws[j + k - 1], dash: j > i + 1 ? ws[i + 1] : null });
    // The piece of text in the same column, on the line above
    const start = joined(ws, i) ? (() => { let s = i; while (joined(ws, s)) s--; return s; })() : i, here = ws.slice(start, i);
    for (let q = r - 1; q >= 0 && mid(w) - mid(lines[q][0]) < H * 2.6; q--) {
      const up = lines[q], s = up.findIndex((u, a) => Math.abs(u.x0 - ws[start].x0) < H * 0.8 && !joined(up, a)); if (s < 0) continue;
      let e = s + 1; while (e < up.length && joined(up, e)) e++;
      if (cities.exact(bare([...up.slice(s, e), ...here]), w.text)) under.push({ w, up: up.slice(s, e), here }); break;
    }
  }));
  const mostly = list => list.length && usual.length <= list.length * 0.2;
  if (mostly(under) || under.some(u => u.here.length)) for (const { w, up, here } of under) {
    if (here.length) up.forEach(u => Object.assign(u, { y0: here[0].y0, y1: here[0].y1, x0: here[0].x0 - 2, x1: here[0].x0 - 1 })); // "Locust" above "Grove, GA"
    else if (mostly(under)) { const l = up[up.length - 1]; if (!/,$/.test(l.text)) l.text += ","; Object.assign(w, { y0: l.y0, y1: l.y1, x0: l.x1 + H * 0.4, x1: l.x1 + H * 1.6 }); }
  } else if (mostly(flipped)) for (const { w, last, dash } of flipped) { if (dash) W.splice(W.indexOf(dash), 1); if (!/,$/.test(last.text)) last.text += ","; Object.assign(w, { x0: last.x1 + H * 0.4, x1: last.x1 + H * 1.2 }); }
}

function parseLoads(words, cities) {
  // 1. Split glued words such as "Perris,CA" and "CA92571"
  const W = [];
  for (const w of words) {
    const text = w.text.trim(); if (!text) continue;
    const parts = text.replace(/([,→>])(?=\S)/g, "$1\u0001").replace(/([^\s\u0001])([→])/g, "$1\u0001$2")
      .replace(/^([A-Z]{2})(\d{5})/, "$1\u0001$2").split("\u0001").filter(Boolean);
    let at = 0; const total = parts.reduce((n, p) => n + p.length, 0);
    for (const p of parts) {
      const x0 = w.x0 + (w.x1 - w.x0) * at / total; at += p.length;
      W.push({ text: p, x0, x1: w.x0 + (w.x1 - w.x0) * at / total, y0: w.y0, y1: w.y1, conf: w.conf ?? 100 });
    }
  }
  if (!W.length) return { loads: [], stops: 0 };
  const H = median(W.filter(w => /[A-Za-z0-9]{2}/.test(w.text)).map(w => w.y1 - w.y0)) || 12;

  usualOrder(W, H, cities);

  // 2. Gather words into text lines
  const lines = [];
  for (const w of [...W].sort((a, b) => (a.y0 + a.y1) - (b.y0 + b.y1))) {
    const cy = (w.y0 + w.y1) / 2;
    const l = lines.length && lines[lines.length - 1];
    if (l && Math.abs(l.cy - cy) < H * 0.55) { l.words.push(w); l.cy = l.words.reduce((n, x) => n + (x.y0 + x.y1) / 2, 0) / l.words.length; }
    else lines.push({ cy, words: [w] });
  }
  lines.forEach((l, i) => { l.i = i; l.words.sort((a, b) => a.x0 - b.x0); });

  // A column of 2-letter states standing on its own (city in one column, state in the next)
  const alone = (ws, i) => !ws[i + 1] || ws[i + 1].x0 - ws[i].x1 > H * 1.3 || /^\d{5}/.test(ws[i + 1].text);
  const stateCol = []; for (const l of lines) for (const [i, w] of l.words.entries()) if (STATE_SET.has(w.text) && alone(l.words, i)) { const c = stateCol.find(c => Math.abs(c.x - w.x0) < H * 0.8); if (c) c.n++; else stateCol.push({ x: w.x0, n: 1 }); }
  const inStateCol = w => stateCol.some(c => c.n >= 2 && Math.abs(c.x - w.x0) < H * 0.8);

  // 3. Find every "City, ST"
  const stops = [];
  for (const l of lines) {
    const ws = l.words; let used = -1; l.stops = [];
    // "PERRIS   92571": a known city and a zip, but the state between them was not readable.
    const bareCity = i => {
      for (let k = 4; k >= 1; k--) {
        if (i - k <= used) continue;
        const part = ws.slice(i - k, i), name = part.map(x => x.text).join(" ");
        if (part.some((w, j) => j && w.x0 - part[j - 1].x1 > H * 1.3) || !/^[A-Za-z][A-Za-z .'\-]+$/.test(name) || ws[i].x0 - part[k - 1].x1 > H * 45) continue;
        const city = cities.anywhere(name); if (!city) continue;
        const s = { city, state: "", how: "unsure", line: l, x0: part[0].x0, x1: ws[i].x0 - H, y0: Math.min(...part.map(b => b.y0)), y1: Math.max(...part.map(b => b.y1)), first: i - k, last: i - 1 };
        l.stops.push(s); stops.push(s); used = i; return;
      }
    };
    for (let i = 1; i < ws.length; i++) {
      let tok = ws[i].text.replace(/[^A-Za-z0-9|]/g, "");
      if (/^\d{5}(-\d{4})?$/.test(ws[i].text)) { bareCity(i); continue; }
      if (tok.length !== 2) continue;
      const comma = /[,.]$/.test(ws[i - 1].text);
      const zip = /^\d{5}/.test(ws[i + 1]?.text || "");
      const lined = inStateCol(ws[i]) && alone(ws, i);
      if ((comma || zip || lined) && STATE_SET.has(tok.toUpperCase())) tok = tok.toUpperCase();
      const isState = STATE_SET.has(tok);
      if (!isState && !((comma || zip || lined) && /[A-Z0-9|]/.test(tok[0]))) continue;
      const gap = ws[i].x0 - ws[i - 1].x1;
      if (gap > H * 45) continue;
      const cand = [];
      for (let k = 1; k <= 4 && i - k > used; k++) {
        const w = ws[i - k];
        if (k > 1 && ws[i - k + 1].x0 - w.x1 > H * 1.3) break;
        if (k > 1 && /[,:;)→>]$/.test(w.text)) break;
        if (!/[A-Za-z]/.test(w.text) || /^[-–—→>]+$/.test(w.text)) break;
        cand.push({ k, name: ws.slice(i - k, i).map(x => x.text).join(" ").replace(/[^A-Za-z0-9 .'\-|]/g, "").replace(/[ .]+$/, "").trim() });
      }
      if (!cand.length) continue;
      let hit = null;
      const tryAll = (fn, st, how) => { for (const c of [...cand].reverse()) { const n = fn(c.name, st); if (n) { hit = { city: n, state: st, how, k: c.k }; return true; } } };
      if (isState) tryAll(cities.exact, tok, "exact");
      const near = gap < H * 2.5 || lined;
      if (!hit && (near || zip)) {
        const alts = stateGuesses(tok).map(s => { for (const c of [...cand].reverse()) { const n = cities.exact(c.name, s); if (n) return { city: n, state: s, how: "fixed", k: c.k }; } }).filter(Boolean);
        const fuzzy = isState && near && tryAll(cities.close, tok, "fixed") ? hit : null; hit = fuzzy;
        if (!hit && alts.length === 1) hit = alts[0];
      }
      if (!hit && near && (comma || zip || lined)) {
        const c = cand[Math.min(cand.length, comma ? 3 : 2) - 1];
        const shown = [...cand].reverse().find(x => /^[A-Z][A-Za-z .'\-]*$/.test(x.name) && x.k <= c.k) || c;
        hit = { city: isState ? cities.title(shown.name) : shown.name, state: isState ? tok : "", how: "unsure", k: shown.k, weak: !comma && !zip };
      }
      if (!hit) continue;
      const box = ws.slice(i - hit.k, i + 1);
      const s = { ...hit, line: l, x0: box[0].x0, x1: ws[i].x1, y0: Math.min(...box.map(b => b.y0)), y1: Math.max(...box.map(b => b.y1)), first: i - hit.k, last: i };
      delete s.k; l.stops.push(s); stops.push(s); used = i;
    }
  }
  // "Acme CO" in a customer column is not a place: keep a doubtful one only if it lines up with real cities.
  for (const s of stops.filter(s => s.weak && !stops.some(o => o.how !== "unsure" && Math.abs(o.x0 - s.x0) < H))) { stops.splice(stops.indexOf(s), 1); s.line.stops.splice(s.line.stops.indexOf(s), 1); }

  // Lines with two dates (pickup and delivery) are one load each on a table-style screen.
  const DATE = /^\(?\d{1,2}[\/.\-]\d{1,2}([\/.\-](\d{2}|\d{4}(\d{1,2}:?\d{2})?))?\)?,?$/; // also 12/28/20261430, with the space lost
  // Smudged ones ("1228/20267430") count too.
  const isDate = t => DATE.test(t) || (/^[A-Z(]?\d{1,4}\/[\d\/]{4,13}\)?,?$/.test(t) && t.replace(/\D/g, "").length >= 6);
  const dated = lines.filter(l => l.words.filter(w => isDate(w.text)).length >= 2);
  // A known city sitting in a city column, but with its state unread, still counts as a stop to ask about.
  const cityCols = []; for (const s of stops) if (!cityCols.some(x => Math.abs(x - s.x0) < H)) cityCols.push(s.x0);
  const seenIn = new Map();
  const bare = [];
  for (const l of lines) for (let i = 0; i < l.words.length; i++) {
    if (l.stops.some(s => i >= s.first && i <= s.last) || (i && l.words[i].x0 - l.words[i - 1].x1 < H * 1.3)) continue;
    let j = i; while (j + 1 < l.words.length && l.words[j + 1].x0 - l.words[j].x1 < H * 1.3) j++;
    const part = l.words.slice(i, j + 1), name = part.map(w => w.text).join(" ").replace(/,$/, "");
    if (j - i > 3 || !/^[A-Za-z][A-Za-z .'\-]{2,}$/.test(name)) continue;
    const city = cities.anywhere(name); if (!city) continue;
    bare.push({ city, state: "", how: "unsure", line: l, x0: part[0].x0, x1: part[part.length - 1].x1, y0: Math.min(...part.map(b => b.y0)), y1: Math.max(...part.map(b => b.y1)), first: i, last: j });
  }
  for (const s of bare) { const k = Math.round(s.x0 / H); seenIn.set(k, (seenIn.get(k) || 0) + 1); }
  for (const s of bare) if (cityCols.some(x => Math.abs(x - s.x0) < H) || (dated.length >= 3 && [-1, 0, 1].reduce((n, d) => n + (seenIn.get(Math.round(s.x0 / H) + d) || 0), 0) >= dated.length * 0.7)) { s.line.stops.push(s); s.line.stops.sort((a, b) => a.x0 - b.x0); stops.push(s); }
  if (!stops.length) return { loads: [], stops: 0 };

  // 4. Stop types written beside each stop (Hook, Drop, Live Unload, Lot Back...)
  for (const l of lines) {
    const text = []; let str = "";
    for (const w of l.words) { text.push([str.length, w]); str += w.text + " "; }
    const found = [];
    let masked = str;
    for (const [re, tag] of TAGS) { const g = new RegExp(re.source, "gi"); let m; while ((m = g.exec(masked))) { const w = [...text].reverse().find(t => t[0] <= m.index)[1]; found.push({ tag, x: w.x0 }); masked = masked.slice(0, m.index) + "#".repeat(m[0].length) + masked.slice(m.index + m[0].length); } }
    if (!found.length) continue;
    found.sort((a, b) => a.x - b.x); l.tags = found;
    if (!l.stops.length) continue;
    const before = found[0].x < l.stops[0].x0 && found.length <= l.stops.length;
    for (const f of found) {
      const s = before ? l.stops.find(s => s.x0 > f.x) : [...l.stops].reverse().find(s => s.x0 < f.x);
      if (s && !s.tag) s.tag = f.tag;
    }
  }

  // 5. Load numbers, when the screen has them
  const idRe = /^[#A-Z]{0,4}-?\d{5,10}$/;
  let ids = [];
  for (const l of lines) l.words.forEach((w, i) => {
    if (idRe.test(w.text) && !l.stops.some(s => i === s.last + 1 || (i >= s.first && i <= s.last))) ids.push({ line: l, x: w.x0, text: w.text });
  });
  if (ids.length) {
    const cols = [];
    for (const d of [...ids].sort((a, b) => a.x - b.x)) { const c = cols.find(c => Math.abs(c.x - d.x) < H * 2); if (c) c.n.push(d); else cols.push({ x: d.x, n: [d] }); }
    const most = Math.max(...cols.map(c => c.n.length));
    const col = cols.find(c => c.n.length >= most * 0.7), have = new Set(col.n.map(d => d.line));
    // Smudged load numbers in the same column ("TL8B42327") still mark a new load.
    if (col.n.length > 1) for (const l of lines) if (!have.has(l)) {
      const w = l.words.find(w => Math.abs(w.x0 - col.x) < H * 2 && w.text.length >= 5 && (w.text.match(/\d/g) || []).length >= 3 && !/[\/:]/.test(w.text));
      if (w) col.n.push({ line: l, x: w.x0, text: w.text });
    }
    ids = col.n.sort((a, b) => a.line.cy - b.line.cy);
  }

  // 6. Group stops into loads
  const withStops = lines.filter(l => l.stops.length);
  const multi = withStops.filter(l => l.stops.length > 1).length;
  let groups, sure = true, mode;
  const BLANK = { city: "", state: "", how: "missing" };
  // Every row has its own load number: each row is a load, even if only one city was readable.
  const idLines = new Map(ids.map(d => [d.line, d.text])), numbered = withStops.filter(l => idLines.has(l));
  const rowEach = numbered.length >= 2 && numbered.length >= withStops.length * 0.8 && new Set(numbered.map(l => idLines.get(l))).size === numbered.length;
  // Two dates per line and cities in two separate columns: a table with one load per line.
  const across = Math.max(...stops.map(s => s.x0)) - Math.min(...stops.map(s => s.x0)) > H * 8;
  const datedRows = dated.length >= 1 && across && dated.length >= withStops.length * 0.7;
  // A state standing alone in a column of states, with no city read beside it: that city is cut off or unreadable, but the line is still a whole load.
  const lost = l => l.words.find((w, i) => STATE_SET.has(w.text) && inStateCol(w) && !l.stops.some(s => i >= s.first && i <= s.last));
  const halves = withStops.length >= 2 && withStops.filter(l => l.stops.length === 1 && lost(l)).length >= withStops.length * 0.6;
  if (multi >= withStops.length * 0.5 || rowEach || datedRows || halves) {
    mode = "row";
    groups = withStops.map(l => ({ stops: [...l.stops], line: l }));
    // A row that lost one city still counts as a load. Work out which side is missing.
    const full = withStops.filter(l => l.stops.length > 1);
    const xs = stops.map(s => s.x0);
    const ox = full.length ? median(full.map(l => l.stops[0].x0)) : Math.min(...xs), dx = full.length ? median(full.map(l => l.stops[l.stops.length - 1].x0)) : Math.max(...xs);
    for (const g of groups) if (g.stops.length === 1) {
      const s = g.stops[0], other = lost(g.line);
      if (other) { if (other.x0 > s.x0) g.stops.push({ ...BLANK }); else g.stops.unshift({ ...BLANK }); continue; }
      if (Math.abs(s.x0 - ox) <= Math.abs(s.x0 - dx)) g.stops.push({ ...BLANK }); else g.stops.unshift({ ...BLANK });
    }
    // A numbered row where neither city could be read is still a load.
    const have = new Set(withStops);
    if (ids.filter(d => have.has(d.line)).length >= withStops.length * 0.6)
      for (const d of ids) if (!have.has(d.line)) { have.add(d.line); groups.push({ stops: [{ ...BLANK }, { ...BLANK }], line: d.line }); }
    // So is a line with a pickup and a delivery date, unless it belongs to a city line right beside it.
    for (const l of dated) if (!have.has(l) && ![...have].some(o => Math.abs(o.cy - l.cy) < H * 1.25)) { have.add(l); groups.push({ stops: [{ ...BLANK }, { ...BLANK }], line: l }); }
    // Column headings are not a load: no numbers on the line and no clear city, while the real rows have numbers.
    const hasNumber = g => g.line.words.some(w => /\d/.test(w.text)), clearCity = g => g.stops.some(s => s.how === "exact" || s.how === "fixed");
    if (groups.filter(hasNumber).length >= groups.length * 0.7) groups = groups.filter(g => hasNumber(g) || clearCity(g));
    const TITLE = /^(load|loads|(?:o|d|orig|dest|origin)\.?city|order|origin|orig|pickup|pick|up|dest|destination|delivery|del|city|state|st|zip|from|to|o|d|p\/?u|date|time|equip|equipment|weight|miles|rate|status|customer|ship|shipper|consignee|#|no)[.:#]?$/i;
    groups = groups.filter(g => clearCity(g) || hasNumber(g) || g.line.words.filter(w => TITLE.test(w.text)).length < g.line.words.length * 0.6);
    groups.sort((a, b) => a.line.cy - b.line.cy);
  } else {
    mode = "stack";
    const S = [...stops].sort((a, b) => a.line.cy - b.line.cy || a.x0 - b.x0);
    // Side-by-side columns whose rows do not line up exactly
    const colX = []; for (const s of S) { const c = colX.find(c => Math.abs(c.x - s.x0) < H * 4); if (c) c.n.push(s); else colX.push({ x: s.x0, n: [s] }); }
    colX.sort((a, b) => a.x - b.x);
    if (colX.length === 2 && Math.abs(colX[0].n.length - colX[1].n.length) <= 1 && !S.some(s => s.tag === "return")) {
      mode = "columns";
      const [A, B] = colX.map(c => c.n), pitch = median(A.slice(1).map((s, i) => s.line.cy - A[i].line.cy)) || H * 6, left = new Set(B);
      groups = A.map(a => {
        const b = [...left].sort((p, q) => Math.abs(p.line.cy - a.line.cy) - Math.abs(q.line.cy - a.line.cy))[0];
        if (b && Math.abs(b.line.cy - a.line.cy) < pitch / 2) { left.delete(b); return { stops: [a, b], line: a.line }; }
        return { stops: [a, { ...BLANK }], line: a.line };
      });
      for (const b of left) groups.push({ stops: [{ ...BLANK }, b], line: b.line });
      groups.sort((a, b) => a.line.cy - b.line.cy);
    } else {
      const cut = starts => { const out = []; S.forEach((s, i) => { if (!i || starts(s, i)) out.push([]); out[out.length - 1].push(s); }); return out; };
      const good = g => g && g.length && g.filter(x => x.length >= 2).length >= g.length * 0.8;
      let g = null;
      const uniq = new Set(ids.map(d => d.text));
      if (uniq.size >= 2 || (ids.length === 1 && S.length >= 2)) {
        if (S[0].line.cy > ids[0].line.cy - H) {
          const own = s => [...ids].reverse().find(d => d.line.cy <= s.line.cy + H * 0.6);
          g = cut((s, i) => own(s)?.text !== own(S[i - 1])?.text);
          if (!good(g)) g = null;
        }
      }
      if (!g) {
        const gaps = S.slice(1).map((s, i) => s.line.cy - S[i].line.cy), so = [...gaps].sort((a, b) => a - b);
        let thr = 0, jump = 1.3;
        for (let i = 1; i < so.length; i++) if (so[i] / so[i - 1] > jump) { jump = so[i] / so[i - 1]; thr = (so[i] + so[i - 1]) / 2; }
        if (thr) { g = cut((s, i) => gaps[i - 1] > thr); if (!good(g)) g = null; }
      }
      if (!g && S.some(s => s.tag)) {
        let out = false;
        g = cut((s, i) => {
          const p = S[i - 1]; if (p.tag === "deliver" || p.tag === "drop") out = true;
          const b = p.tag === "return" ? s.tag !== "return" : out && (s.tag === "pickup" || s.tag === "hook");
          if (b) out = false; return b;
        });
        if (good(g)) sure = false; else g = null; // only the stop types to go on, so ask for a look
      }
      if (!g) { sure = S.length <= 2; g = cut((s, i) => i % 2 === 0); }
      groups = g.map(stops => ({ stops, line: stops[0].line }));
    }
  }

  // 7. Origin = first stop. Destination = last delivery, ignoring trailer returns.
  const loads = groups.map(({ stops, line }) => {
    const o = stops[0]; let tail = stops.slice(1).filter(s => s.tag !== "return");
    while (tail.length > 1 && tail[tail.length - 1].city === o.city && tail[tail.length - 1].state === o.state) tail.pop();
    const d = tail[tail.length - 1] || { ...BLANK };
    const boxes = stops.filter(s => s.line);
    const pick = s => ({ city: s.city, state: s.state, how: s.how, box: s.line ? { x0: s.x0, y0: s.y0, x1: s.x1, y1: s.y1 } : null });
    return {
      origin: pick(o), dest: pick(d),
      y0: boxes.length ? Math.min(...boxes.map(s => s.y0)) : line.cy - H / 2,
      y1: boxes.length ? Math.max(...boxes.map(s => s.y1)) : line.cy + H / 2,
    };
  });
  // The screen shows a different number of load numbers than loads we built.
  const numbers = new Set(ids.map(d => d.text)).size;
  if (numbers >= 3 && numbers !== loads.length) sure = false;
  if (dated.length > loads.length) sure = false;
  // Some rows show two cities and some show one: easy to join the wrong ones.
  if (mode === "stack" && multi) sure = false;
  return { loads, sure, numbers, mode, textHeight: H, stops: stops.length };
}

// Counts the rows in the picture itself. A row that lines up with the loads but didn't become one is added, to be asked about.
function skippedRows(r, lines, cap) {
  if (r.mode !== "row" && r.mode !== "columns") return [];
  const inside = (l, x) => { const m = (l.y0 + l.y1) / 2; return m >= x.y0 - cap * 0.5 && m <= x.y1 + cap * 0.5; };
  const rows = lines.filter(l => r.loads.some(x => inside(l, x))), usual = median(rows.map(l => l.xs.length)); if (usual < 3) return [];
  const columns = []; for (const x of rows.flatMap(l => l.xs)) { const c = columns.find(c => Math.abs(c.x - x) < cap); if (c) c.n++; else columns.push({ x, n: 1 }); }
  const lined = l => l.xs.filter(x => columns.some(c => c.n >= Math.max(1, rows.length * 0.4) && Math.abs(c.x - x) < cap)).length;
  return lines.filter(l => !rows.includes(l) && l.xs.length >= usual * 0.6 && lined(l) >= Math.max(3, usual * 0.6) && (/\d/.test(l.text) || l.text.length < 6))
    .map(l => ({ origin: { city: "", state: "", how: "missing", box: null }, dest: { city: "", state: "", how: "missing", box: null }, y0: l.y0, y1: l.y1 }));
}

// Pasted rows: give each line a row and each tab-separated cell a column, then reuse the same logic.
function wordsFromText(text) {
  const out = [];
  text.replace(/\r/g, "").split("\n").forEach((line, r) => {
    let x = 0;
    line.split("\t").forEach((cell, c) => {
      x = Math.max(x + 20, c * 300);
      for (const w of cell.split(/\s+/).filter(Boolean)) { out.push({ text: w, x0: x, x1: x + w.length * 7, y0: r * 20, y1: r * 20 + 12, conf: 100 }); x += w.length * 7 + 5; }
    });
  });
  return out;
}

function parseCityState(text, cities) {
  const m = text.trim().match(/^(.*?)[,\s]+([A-Za-z]{2})\.?$/); if (!m) return null;
  const st = m[2].toUpperCase(), name = m[1].replace(/[,\s]+$/, "").replace(/\s+/g, " ");
  if (!STATE_SET.has(st) || !/^[A-Za-z][A-Za-z .'\-]*$/.test(name)) return null;
  const known = cities.exact(name, st);
  return { city: known || cities.title(name), state: st, how: known ? "exact" : "typed" };
}

// ---- DAT file ---------------------------------------------------------------
const HEADER = "Pickup Earliest*,Pickup Latest,Length (ft)*,Weight (lbs)*,Full/Partial*,Equipment*,Use Private Network*,Private Network Rate,Allow Private Network Booking,Allow Private Network Bidding,Use DAT Loadboard*,DAT Loadboard Rate,Allow DAT Loadboard Booking,Use Extended Network,Contact Method*,Origin City*,Origin State*,Origin Postal Code,Destination City*,Destination State*,Destination Postal Code,Comment,Commodity,Reference ID";
const same = (a, b) => a.toLowerCase() === b.toLowerCase();
function swapped(p, rules) {
  const key = Object.keys(rules.swaps).find(k => same(k, `${p.city}, ${p.state}`)); if (!key) return p;
  const [city, state] = rules.swaps[key].split(", "); return { city, state };
}
function isSkipped(l, rules) {
  const hit = (p, rule) => rule.includes(",") ? same(rule, `${p.city}, ${p.state}`) : same(rule, p.city);
  return rules.skip.some(([o, d]) => hit(l.origin, o) && hit(l.dest, d));
}
const mdY = d => `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`;
// Comments: plain keyboard characters on one line, whatever was typed or pasted in.
const PLAIN = { "\u2018": "'", "\u2019": "'", "\u201c": '"', "\u201d": '"', "\u2013": "-", "\u2014": "-", "\u2026": "...", "\u2022": "", "\u00a0": " ", "\u00bd": "1/2", "\u00bc": "1/4", "\u00be": "3/4", "\u00d7": "x" };
const cleanNote = s => (s || "").replace(/[^\x00-\x7f]/g, c => PLAIN[c] ?? c).normalize("NFD").replace(/\s*[\r\n]+\s*/g, "\n").trim().replace(/([.,;:!?-]?)\n/g, (_, p) => (p || ",") + " ").replace(/\t/g, " ").replace(/[^\x20-\x7e]/g, "").replace(/ {2,}/g, " ").trim();
const commentFor = (l, notes) => [l.ready && "READY NOW", cleanNote(notes)].filter(Boolean).join(" - ");
const cell = v => /[",]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
function buildCsv(loads, start, end, rules, notes) {
  const bad = [];
  if (!loads.length) bad.push("There are no loads to post.");
  if (!(start && end) || end < start) bad.push("The dates are not right.");
  const rows = loads.map((l, i) => {
    const o = swapped(l.origin, rules), d = swapped(l.dest, rules);
    for (const p of [o, d]) if (!/^[A-Za-z][A-Za-z .'\-]*$/.test(p.city) || !STATE_SET.has(p.state)) bad.push(`Load ${i + 1} has a city that needs fixing.`);
    return [mdY(start), mdY(end), rules.length, rules.weight, rules.size, l.van ? "V" : "PO", rules.privateNetwork, "", "", "", rules.datLoadboard, "", "", "", rules.contact, o.city, o.state, "", d.city, d.state, "", commentFor(l, notes), "", ""];
  });
  if (rows.some(r => r.length !== 24 || r.some((c, i) => (i === 21 ? /[^\x20-\x7e]/ : /[",]|[^\x20-\x7e]/).test(c)))) bad.push("A row came out in the wrong format.");
  if (bad.length) return { errors: [...new Set(bad)] };
  const p2 = n => String(n).padStart(2, "0");
  return { errors: [], text: [HEADER, ...rows.map(r => r.map(cell).join(","))].join("\r\n") + "\r\n", name: `dat_upload_${p2(start.getMonth() + 1)}${p2(start.getDate())}${start.getFullYear()}.csv` };
}
if (typeof module !== "undefined") module.exports = { skippedRows, cleanNote, commentFor, makeCities, parseLoads, wordsFromText, parseCityState, buildCsv, swapped, isSkipped, HEADER };
