# DAT mass upload

One page: paste a screenshot of open loads, tick the Van loads, choose the date, download the DAT bulk upload file.

Internal dispatch tool. Not an official Home Depot website; The Home Depot name and logo belong to Home Depot.

- **`index.html` is the whole site.** Any web host can serve it, and it also opens with a double-click.
- Screenshots are read inside the browser. Nothing is sent anywhere.
- **To change posting rules** (city swaps, lanes to leave off, weight, length): edit `src/rules.js`, run `npm install` once, then `npm run build`. Don't edit `index.html` by hand; the build replaces it.
- **To change the look:** `src/style.css` (colors), `src/art/` (truck, dock and warehouse drawings), `src/intro.js` (the opening animation). `src/art/logo.svg` is drawn by `build-logo.js`; to use an official logo file, replace it with a square SVG and run `npm run build`. `node build-icons.js` remakes the tab icon.
- Tests need Playwright with Chromium: `npm test` (made-up TMS screens), then `node test/flow.js` (full click-through) and `node test/paste.js` (every way to add a screenshot, and the opening).

City list: GeoNames (CC BY 4.0) through `all-the-cities`, and `zipcodes`. Text reading: Tesseract.js (Apache 2.0). Fonts: Overpass, Saira Stencil One, Stardos Stencil (OFL 1.1).
