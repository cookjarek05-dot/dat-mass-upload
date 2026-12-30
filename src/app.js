{
const $ = id => document.getElementById(id);
const cities = makeCities($("cities").textContent, $("big").textContent);
const fresh = () => ({ shots: [], loads: [], left: [], start: null, end: null, day: "", reading: 0, sure: true, editing: null, saved: null, error: "" });
let S = fresh(), nextId = 1;
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); for (const k of kids.flat()) if (k != null && k !== false) n.append(k); return n; };
const icon = d => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("class", "ico"); s.setAttribute("aria-hidden", "true"); const p = document.createElementNS(s.namespaceURI, "path"); p.setAttribute("d", d); s.append(p); return s; };
const ARROW = "M4 12h15M13 6l6 6-6 6", PENCIL = "M4 20l1-4L16 5l3 3L8 19zM14 7l3 3";
// Tractor alone for Power Only, tractor with a trailer for Van
const NS = "http://www.w3.org/2000/svg";
function rig(van, both) {
  const s = document.createElementNS(NS, "svg"), group = (cls, uses) => { const g = document.createElementNS(NS, "g"); g.setAttribute("class", cls); for (const [id, x, y, w, h] of uses) { const u = document.createElementNS(NS, "use"); u.setAttribute("href", id); for (const [k, v] of Object.entries({ x, y, width: w, height: h })) u.setAttribute(k, v); g.append(u); } s.append(g); };
  s.setAttribute("aria-hidden", "true"); s.setAttribute("viewBox", van || both ? "0 0 580 152" : "328 0 252 152");
  if (van || both) group("tr", [["#trailer-body", 0, 0, 410, 160], ["#hd", 164, 20, 80, 80], ["#wheel", 34, 114, 36, 36], ["#wheel", 74, 114, 36, 36]]);
  group("solo", [["#tractor-body", 330, 0, 250, 160], ["#wheel", 334, 114, 36, 36], ["#wheel", 372, 114, 36, 36], ["#wheel", 517, 114, 36, 36]]);
  if (!van && !both) s.classList.add("bob");
  return s;
}
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const needs = p => !p.city || !p.state || p.how === "unsure" || p.how === "missing";
const open = l => needs(l.origin) || needs(l.dest);
const day0 = (add = 0) => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + add); };
const long = d => d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

// ---- Taking in screenshots ---------------------------------------------------
async function takeImages(files) {
  Intro.skip();
  const imgs = [...files].filter(f => f.type.startsWith("image/"));
  if (!imgs.length) { S.error = "That file isn't a picture. Use a screenshot (PNG or JPG)."; return render(); }
  S.error = ""; S.saved = null; S.reading += imgs.length; const run = S; render();
  for (const f of imgs) {
    try {
      const shot = await readScreenshot(f, p => { $("reading").firstElementChild.style.setProperty("--p", Math.round(4 + p * 96)); });
      if (run !== S) return;
      const r = parseLoads(shot.words, cities);
      shot.id = S.shots.length; S.shots.push(shot); shot.found = r.loads.length;
      if (!r.loads.length) S.error = "No loads found in that picture. Make sure the origin and destination columns are showing, zoom your TMS in a bit, and take it again.";
      await secondLook(shot, r); if (run !== S) return;
      if (r.sure === false) S.sure = false;
      addLoads(r.loads, shot.id);
    } catch (e) {
      console.error(e); if (run !== S) return;
      S.error = "That picture couldn't be read. Try again in an up-to-date Chrome or Edge.";
    }
    S.reading--; render();
  }
}
// Before asking a person about an unclear city, zoom in on that spot and read it again.
async function secondLook(shot, r) {
  const H = r.textHeight, clear = side => r.loads.filter(l => !needs(l[side])).map(l => l[side].box);
  for (const l of r.loads) for (const side of ["origin", "dest"]) {
    const p = l[side]; if (!needs(p)) continue;
    const col = r.mode === "stack" ? [] : clear(side); if (!col.length && !p.box) continue;
    const x0 = Math.min(...(col.length ? col.map(b => b.x0) : [p.box.x0])) - H * 0.4, x1 = Math.max(...(col.length ? col.map(b => b.x1) : [p.box.x1 + H * 3]), p.box?.x1 || 0) + H * 0.6;
    const seen = (await shot.lookAgain({ x0, x1, y0: (p.box?.y0 ?? l.y0) - H * 0.35, y1: (p.box?.y1 ?? l.y1) + H * 0.35 }))
      .map(w => parseLoads(w, cities)).filter(x => x.stops === 1).map(x => x.loads[0].origin).filter(x => !needs(x));
    // Only trust it when every readable try says the same thing.
    if (seen.length && seen.every(x => x.city === seen[0].city && x.state === seen[0].state)) l[side] = { ...seen[0], how: "fixed" };
  }
}
function addLoads(list, shot) {
  for (const l of list) { l.id = nextId++; l.van = false; l.shot = shot; place(l); }
}
// Lanes on the never-post list are set aside, everything else goes on the list.
function place(l) {
  S.loads = S.loads.filter(x => x !== l); S.left = S.left.filter(x => x !== l);
  (!open(l) && isSkipped(l, RULES) ? S.left : S.loads).push(l);
  S.loads.sort((a, b) => a.id - b.id);
}
function takeText(text) {
  Intro.skip();
  const r = parseLoads(wordsFromText(text), cities);
  if (!r.loads.length) { S.error = "No loads found in what you pasted. Copy the rows with the origin and destination, or paste a screenshot."; return render(); }
  S.error = ""; S.saved = null; if (r.sure === false) S.sure = false; addLoads(r.loads, null); render();
}

// ---- Drawing the page --------------------------------------------------------
function crop(l, tight) {
  const shot = S.shots[l.shot]; if (!shot) return null;
  const all = S.loads.concat(S.left).filter(x => x.shot === l.shot).flatMap(x => [x.origin.box, x.dest.box]).filter(Boolean);
  const pad = 14, x0 = Math.max(0, (all.length ? Math.min(...all.map(b => b.x0)) : 0) - pad), x1 = Math.min(shot.image.width, (all.length ? Math.max(...all.map(b => b.x1)) : shot.image.width) + pad);
  const y0 = Math.max(0, l.y0 - 7), y1 = Math.min(shot.image.height, l.y1 + 7);
  const c = el("canvas", { width: (x1 - x0) * 2, height: (y1 - y0) * 2, className: "crop" });
  c.getContext("2d").drawImage(shot.image, x0, y0, x1 - x0, y1 - y0, 0, 0, c.width, c.height);
  c.setAttribute("role", "img"); c.setAttribute("aria-label", "This load on your screenshot");
  return c;
}
function placeName(p) {
  const s = swapped(p, RULES), n = el("span", { className: "place" }, el("b", { textContent: `${s.city}, ${s.state}` }));
  if (s !== p) n.append(el("small", { textContent: `screen says ${p.city}` }));
  else if (p.how === "fixed") n.append(el("small", { className: "check", textContent: "hard to read, please check" }));
  return n;
}
function cityInput(l, side) {
  const p = l[side], id = `${side}-${l.id}`, name = side === "origin" ? "Origin" : "Destination";
  const input = el("input", { id, type: "text", autocomplete: "off", spellcheck: false, placeholder: "City, ST", value: p.city ? `${p.city}${p.state ? ", " + p.state : ""}` : "" });
  input.setAttribute("list", "suggest"); input.dataset.side = side;
  input.oninput = () => { $("suggest").replaceChildren(...cities.suggest(input.value).map(v => el("option", { value: v }))); input.classList.remove("bad"); };
  return el("div", { className: "field" }, el("label", { htmlFor: id, textContent: name }), input);
}
function editor(l, asking) {
  const sides = asking && !l.manual ? ["origin", "dest"].filter(s => needs(l[s])) : ["origin", "dest"];
  const note = el("p", { className: "note", role: "alert" });
  const form = el("form", { className: "editor", noValidate: true },
    el("p", { className: "ask", textContent: l.manual ? "Type in the load" : asking ? "Part of this load wasn't clear. What does it say?" : "Fix this load" }),
    l.shot != null && crop(l),
    el("div", { className: "fields" }, sides.map(s => cityInput(l, s)), el("button", { className: "solid", textContent: "Save" })),
    note,
    el("div", { className: "row" },
      el("button", { type: "button", className: "text", textContent: l.manual ? "Cancel" : "Not a load, remove it", onclick: () => { S.loads = S.loads.filter(x => x !== l); S.editing = null; render(); } }),
      !asking && el("button", { type: "button", className: "text", textContent: "Cancel", onclick: () => { S.editing = null; render(); } })));
  form.onsubmit = e => {
    e.preventDefault(); const got = {};
    for (const i of form.querySelectorAll("input")) {
      const v = parseCityState(i.value, cities);
      if (!v) { i.classList.add("bad"); i.focus(); note.textContent = "Type it as City, ST. For example: Aurora, CO"; return; }
      if (v.how === "typed" && i.dataset.ok !== i.value) { i.dataset.ok = i.value; i.focus(); note.textContent = `${v.city}, ${v.state} isn't in our city list. Check the spelling, or press Save again to use it.`; return; }
      got[i.dataset.side] = v;
    }
    for (const s in got) l[s] = { ...got[s], box: l[s].box }; l.manual = false; S.editing = null; S.saved = null; place(l); render();
    document.querySelector(".load.asking input")?.focus();
  };
  return form;
}
function loadRow(l, i) {
  const asking = open(l), li = el("li", { className: `load${asking ? " asking" : ""}${l.van ? " van" : ""}${S.just === l.id ? " just" : ""}` });
  li.onmouseenter = () => hot(l.id, true); li.onmouseleave = () => hot(l.id, false);
  if (asking || S.editing === l.id) { li.append(el("span", { className: "num", textContent: i + 1 }), editor(l, asking)); return li; }
  const box = el("input", { type: "checkbox", id: `van-${l.id}`, checked: l.van, onchange: () => { l.van = box.checked; S.saved = null; S.just = l.id; render(); S.just = null; $(`van-${l.id}`)?.focus(); } });
  box.setAttribute("aria-label", `Load ${i + 1}, ${l.origin.city} to ${l.dest.city}, is Van`);
  li.append(el("label", { htmlFor: box.id }, el("span", { className: "num", textContent: i + 1 }),
    el("span", { className: "lane" }, placeName(l.origin), icon(ARROW), placeName(l.dest)), box,
    el("span", { className: "kind" }, rig(l.van, true), l.van ? "Van" : "Power Only")),
    (() => { const b = el("button", { type: "button", className: "edit", title: "Fix this load", onclick: () => { S.editing = l.id; render(); $(`origin-${l.id}`)?.focus(); } }, icon(PENCIL)); b.setAttribute("aria-label", `Fix load ${i + 1}`); return b; })());
  return li;
}
function hot(id, on) { document.querySelectorAll(`[data-pin="${id}"]`).forEach(p => p.classList.toggle("hot", on)); }
function shotView(shot) {
  const mine = S.loads.map((l, i) => ({ l, n: i + 1 })).filter(x => x.l.shot === shot.id).concat(S.left.filter(l => l.shot === shot.id).map(l => ({ l, n: "off" })));
  const boxes = mine.flatMap(x => [x.l.origin.box, x.l.dest.box]).filter(Boolean), im = shot.image;
  let x0 = 0, x1 = im.width, y0 = 0, y1 = im.height;
  if (boxes.length && !shot.full) {
    const H = boxes[0].y1 - boxes[0].y0;
    x0 = Math.max(0, Math.min(...boxes.map(b => b.x0)) - H * 3.5); x1 = Math.min(im.width, Math.max(...boxes.map(b => b.x1)) + H * 1.5);
    y0 = Math.max(0, Math.min(...mine.map(x => x.l.y0)) - H * 3); y1 = Math.min(im.height, Math.max(...mine.map(x => x.l.y1)) + H * 2);
  }
  const c = el("canvas", { width: x1 - x0, height: y1 - y0 }); c.getContext("2d").drawImage(im, -x0, -y0);
  c.setAttribute("role", "img"); c.setAttribute("aria-label", "Your screenshot");
  const wrap = el("div", { className: "shot" }, c);
  for (const { l, n } of mine) {
    const p = el("span", { className: `pin${n === "off" ? " off" : ""}${open(l) ? " ask" : ""}`, textContent: n }); p.dataset.pin = l.id;
    const ox = l.origin.box?.x0 ?? (boxes.length ? Math.min(...boxes.map(b => b.x0)) : 0);
    p.style.left = `${Math.max(0, (ox - x0) / (x1 - x0) * 100)}%`; p.style.top = `${((l.y0 + (l.origin.box ? l.origin.box.y1 : l.y1)) / 2 - y0) / (y1 - y0) * 100}%`; wrap.append(p);
  }
  return el("figure", {}, el("div", { className: "board" }, wrap), el("button", { type: "button", className: "text", textContent: shot.full ? "Zoom in on the loads" : "Show the whole screenshot", onclick: () => { shot.full = !shot.full; render(); } }));
}
function setDay(which) {
  S.day = which; S.saved = null;
  if (which === "today") S.start = S.end = day0();
  else if (which === "tomorrow") S.start = S.end = day0(1);
  else { S.start = S.end = null; }
  render(); if (which === "pick") $("start").focus();
}
function readDates() {
  const get = id => { const m = $(id).value.match(/^(\d{4})-(\d\d)-(\d\d)$/); return m ? new Date(+m[1], m[2] - 1, +m[3]) : null; };
  S.start = get("start"); S.end = get("end") || S.start; S.saved = null; foot();
}
function problem() {
  const o = S.loads.filter(open).length;
  if (S.reading) return "Reading your screenshot";
  if (!S.loads.length) return "No loads yet";
  if (o) return `${plural(o, "load")} above ${o === 1 ? "needs" : "need"} your help first`;
  if (!S.start) return "Choose a date to finish";
  if (S.start < day0()) return "That date has already passed";
  if (S.end < S.start) return "The last day is before the first day";
  return "";
}
function foot() {
  const v = S.loads.filter(l => l.van).length, n = S.loads.length, why = problem();
  const when = S.start && !(S.end < S.start) ? ` Posting ${mdY(S.start)}${+S.end !== +S.start ? " to " + mdY(S.end) : ""}.` : "";
  $("sum").textContent = S.saved ? `Saved ${S.saved}` : why || `${plural(n, "load")}: ${n - v} Power Only, ${v} Van.${when}`;
  $("sub").textContent = S.saved ? "Upload it to DAT just as it is. Opening it in Excel first can break the dates." : why ? "" : "Check that the count matches your screen.";
  $("get").textContent = S.saved ? "Download again" : "Download DAT file"; $("get").classList.toggle("wait", !!why);
}
function render() {
  const busy = S.reading > 0, any = S.shots.some(s => s.found) || S.loads.length || S.left.length || busy;
  document.body.classList.toggle("working", !!any);
  $("error").textContent = S.error; $("error").hidden = !S.error;
  $("reading").hidden = !busy; if (!busy) $("reading").firstElementChild.style.setProperty("--p", 4);
  $("work").hidden = !any; $("foot").hidden = !any; $("again").hidden = !any; $("more").hidden = busy;
  $("shots").replaceChildren(...S.shots.filter(s => s.found).map(shotView)); $("work").classList.toggle("noshots", !S.shots.some(s => s.found));
  $("q1").textContent = S.loads.length ? `${plural(S.loads.length, "load")} found. Are any of them Van?` : busy ? "Reading your screenshot" : "No loads to post";
  $("q1sub").textContent = S.loads.length ? "Tick the Van loads. Everything else posts as Power Only." : "";
  $("unsure").hidden = S.sure || !S.loads.length;
  $("loads").replaceChildren(...S.loads.map(loadRow));
  $("left").hidden = !S.left.length;
  $("left").textContent = S.left.length ? `Left off on purpose: ${S.left.map(l => `${l.origin.city}, ${l.origin.state} to ${l.dest.city}, ${l.dest.state}`).join("; ")}.` : "";
  for (const d of ["today", "tomorrow", "pick"]) $(`d-${d}`).setAttribute("aria-pressed", S.day === d);
  $("t0").textContent = long(day0()); $("t1").textContent = long(day0(1)); $("dates").hidden = S.day !== "pick";
  foot();
}
function download() {
  if (problem()) { (document.querySelector(".load.asking") || (S.loads.length ? $("when") : $("work"))).scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); return; }
  const f = buildCsv(S.loads, S.start, S.end, RULES);
  if (f.errors.length) { S.error = `The file was not made. ${f.errors.join(" ")}`; return render(); }
  const a = el("a", { href: URL.createObjectURL(new Blob([f.text], { type: "text/csv" })), download: f.name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000);
  S.saved = f.name; S.error = ""; render(); convoy();
}
// One truck rolls out for every load in the file: vans pull a trailer, Power Only runs as a tractor.
function convoy() {
  const road = $("convoy"); if (matchMedia("(prefers-reduced-motion: reduce)").matches || !road.animate) return;
  const train = el("div", { className: "train" }, S.loads.slice(0, 14).reverse().map(l => rig(l.van, false))); road.replaceChildren(train); road.classList.add("go");
  const w = train.offsetWidth, run = train.animate([{ transform: `translateX(${-w}px)` }, { transform: `translateX(${innerWidth + 20}px)` }], { duration: Math.min(6500, 1500 + (w + innerWidth) * 1.1), easing: "cubic-bezier(.45,.1,.7,.9)" });
  run.onfinish = () => { if (road.firstChild === train) { road.classList.remove("go"); road.replaceChildren(); } };
}

// ---- Wiring ------------------------------------------------------------------
for (const id of ["file", "file2"]) $(id).onchange = e => { takeImages(e.target.files); e.target.value = ""; };
const ready = () => { if (matchMedia("(pointer: fine)").matches) $("paste").focus({ preventScroll: true }); };
$("again").onclick = () => { S = fresh(); render(); scrollTo(0, 0); ready(); };
Intro.whenDone(() => { if (!document.body.classList.contains("working")) ready(); });
if (/Mac|iPhone|iPad/.test(navigator.platform || "")) document.querySelectorAll("kbd.key").forEach(k => { k.textContent = "Cmd+V"; });
// The paste box takes pastes only: nothing can be typed or left behind in it.
$("paste").addEventListener("beforeinput", e => e.preventDefault());
$("paste").addEventListener("input", () => $("paste").replaceChildren());
const NOPIC = "There's no picture to paste yet. Take the screenshot first (Windows+Shift+S on a PC), then paste it here.";
if (navigator.clipboard?.read && isSecureContext) {
  $("pastebtn").hidden = false;
  $("pastebtn").onclick = async () => {
    try {
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find(t => t.startsWith("image/")); if (type) return takeImages([await item.getType(type)]);
        if (item.types.includes("text/plain")) { const t = await (await item.getType("text/plain")).text(); if (t.trim()) return takeText(t); }
      }
      S.error = NOPIC;
    } catch { S.error = "Your browser didn't allow that button to paste. Click the box and press Ctrl+V instead."; }
    render(); ready();
  };
}
$("add").onclick = () => { const l = { id: nextId++, van: false, shot: null, manual: true, origin: { city: "", state: "", how: "missing" }, dest: { city: "", state: "", how: "missing" } }; S.saved = null; place(l); render(); $(`origin-${l.id}`).focus(); };
for (const d of ["today", "tomorrow", "pick"]) $(`d-${d}`).onclick = () => setDay(d);
$("start").onchange = $("end").onchange = readDates; $("get").onclick = download;
addEventListener("paste", e => {
  let files = [...(e.clipboardData?.files || [])].filter(f => f.type.startsWith("image/"));
  if (!files.length) files = [...(e.clipboardData?.items || [])].filter(i => i.kind === "file" && i.type.startsWith("image/")).map(i => i.getAsFile()).filter(Boolean);
  if (files.length) { e.preventDefault(); return takeImages(files); }
  if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName) && e.target.type === "text") return;
  const t = e.clipboardData?.getData("text/plain"); e.preventDefault(); if (t?.trim()) return takeText(t);
  Intro.skip(); S.error = NOPIC; render();
});
let depth = 0;
addEventListener("dragenter", e => { e.preventDefault(); depth++; document.body.classList.add("over"); });
addEventListener("dragleave", () => { if (--depth <= 0) { depth = 0; document.body.classList.remove("over"); } });
addEventListener("dragover", e => e.preventDefault());
addEventListener("drop", e => { e.preventDefault(); depth = 0; document.body.classList.remove("over"); if (e.dataTransfer.files.length) takeImages(e.dataTransfer.files); });
window.__loads = () => S.loads.concat(S.left).sort((a, b) => a.id - b.id).map(l => ({ t: `${l.origin.city}, ${l.origin.state} > ${l.dest.city}, ${l.dest.state}`, ask: open(l), fixed: l.origin.how === "fixed" || l.dest.how === "fixed" })); // used by the tests
render();
setTimeout(() => getWorker().catch(() => {}), 50); // get the reader ready while they grab a screenshot
}
