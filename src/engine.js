// The text reader itself. The same code runs in a background script or, on computers that block those, in the page.
// core: the reading engine, lang: its English data, plain: true when the engine is the plain JavaScript copy.
async function startReader(core, lang, plain) {
  const M = await core({ ...(plain && { wasmBinary: new Uint8Array(8) }), print() {}, printErr() {}, TesseractProgress() {} });
  M.FS.writeFile("/eng.traineddata", lang);
  const api = new M.TessBaseAPI();
  if (api.Init("/", "eng", 1, "") === -1) throw new Error("The reader's English data didn't load");
  for (const [k, v] of Object.entries({ tessedit_pageseg_mode: "7", user_defined_dpi: "200", tessedit_char_whitelist: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 ,.'-/:#&()$%>" })) api.SetVariable(k, v);
  // One line of text in (dark on white, one byte per dot), its words out.
  return ({ gray, w, h }) => {
    const head = new TextEncoder().encode(`P5\n${w} ${h}\n255\n`), file = new Uint8Array(head.length + gray.length); file.set(head); file.set(gray, head.length);
    M.FS.writeFile("/input", file);
    if (api.SetImageFile(1, 0) === 1) throw new Error("The reader couldn't open the picture");
    api.Recognize(null);
    const out = [];
    for (const b of JSON.parse(api.GetJSONText()).blocks || []) for (const p of b.paragraphs) for (const l of p.lines) for (const x of l.words) out.push({ text: x.text, conf: x.confidence, x0: x.bbox.x0, x1: x.bbox.x1 });
    return out;
  };
}
