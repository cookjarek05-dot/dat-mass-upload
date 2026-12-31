# DAT mass upload

One page: paste a screenshot of open loads, tick the Van loads, choose the date, download the DAT bulk upload file.

Internal dispatch tool. Not an official Home Depot website; The Home Depot name and logo belong to Home Depot.

- **`index.html` is the whole site.** Any web host can serve it, and it also opens with a double-click.
- Screenshots are read inside the browser. Nothing is sent anywhere.
- `basic-reader.js` sits next to it. It is a slower copy of the text reader, downloaded only by computers whose security settings block the fast one. If a computer blocks both, the page shows the screenshot and lets people type the loads in.
- **If someone gets a yellow error box:** have them press "Copy details" and send you what it copies. It says what their computer blocked. Nothing about the loads is in it.
- `version.txt` is written by the build. Open pages compare themselves with it and switch to the newest version when nobody is in the middle of something.
- **To change posting rules** (city swaps, lanes to leave off, weight, length): edit `src/rules.js`, run `npm install` once, then `npm run build`. Don't edit `index.html` by hand; the build replaces it.
- **To change the look:** `src/style.css` (colors), `src/art/` (truck, dock and warehouse drawings), `src/intro.js` (the opening animation). `src/art/logo.svg` is drawn by `build-logo.js`; to use an official logo file, replace it with a square SVG and run `npm run build`. `node build-icons.js` remakes the tab icon.
- Tests need Playwright with Chromium: `npm test` (made-up TMS screens), then `node test/flow.js` (full click-through) `node test/paste.js` (every way to add a screenshot, and the opening), `node test/blocked.js` (restricted work computers), `node test/fallback.js` (bad files, crashes, everything blocked) and `node test/desktop.js` (screenshots of a whole desktop), `node test/layouts.js` (other column layouts), `node test/small.js` (zoomed-out, enlarged, tilted and photographed screens). `BASIC=1 npm test` runs the made-up screens through the slower reader.

City list: GeoNames (CC BY 4.0) through `all-the-cities`, and `zipcodes`. Text reading: Tesseract.js core and tessdata_fast (Apache 2.0). Unpacking: fflate (MIT). Fonts: Overpass, Saira Stencil One, Stardos Stencil (OFL 1.1).
