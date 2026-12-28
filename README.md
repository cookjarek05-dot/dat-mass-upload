# DAT mass upload

One page: drop in a screenshot of open loads, tick the Van loads, choose the date, download the DAT bulk upload file.

- **`index.html` is the whole site.** Any web host can serve it, and it also opens with a double-click.
- Screenshots are read inside the browser. Nothing is sent anywhere.
- **To change posting rules** (city swaps, lanes to leave off, weight, length): edit `src/rules.js`, run `npm install` once, then `npm run build`. Don't edit `index.html` by hand; the build replaces it.
- Tests need Playwright with Chromium: `npm test` (made-up TMS screens), then `node test/flow.js` (full click-through).

City list: GeoNames (CC BY 4.0) through `all-the-cities`, and `zipcodes`. Text reading: Tesseract.js (Apache 2.0). Fonts: Overpass (OFL 1.1).
