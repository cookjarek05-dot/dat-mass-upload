# DAT mass upload

One page: paste a screenshot of open loads, tick the Van loads, choose the date, download the DAT bulk upload file.

There is one page per account. They work the same way and share the same code; only the look, the opening and the posting rules differ.

| Account | Link | Built file | Its own parts |
|---|---|---|---|
| Home Depot | https://cookjarek05-dot.github.io/dat-mass-upload/ | `index.html` | `src/home-depot/` |
| FedEx | https://cookjarek05-dot.github.io/dat-mass-upload/fedex/ | `fedex/index.html` | `src/fedex/` |

Internal dispatch tool. Not an official Home Depot or FedEx website; those names and logos belong to their owners.

- **Each built file is a whole page.** Any web host can serve it, and it also opens with a double-click.
- Screenshots are read inside the browser. Nothing is sent anywhere.
- `basic-reader.js` is shared by both pages. It is a slower copy of the text reader, downloaded only by computers whose security settings block the fast one. If a computer blocks both, the page shows the screenshot and lets people type the loads in.
- **If someone gets a yellow error box:** have them press "Copy details" and send you what it copies. It says what their computer blocked. Nothing about the loads is in it.
- `version.txt` (one next to each page) is written by the build. Open pages compare themselves with it and switch to the newest version when nobody is in the middle of something.
- **To change posting rules** (city swaps, lanes to leave off, weight, length): edit `rules.js` in that account's folder, run `npm install` once, then `npm run build`. Each account has its own copy, so a change for one does not touch the other. Don't edit the built `index.html` files by hand; the build replaces them.
- **To change how both pages work or are laid out:** `src/page.html`, `src/style.css`, `src/app.js`, `src/reader.js`, `src/engine.js`, `src/parser.js`.
- **To change one account's look:** in its folder, `parts.html` (names, logo spots, pictures), `opening.css` and `intro.js` (the opening animation), `art/` (drawings), and for FedEx `theme.css` (colors). `src/home-depot/art/logo.svg` is drawn by `build-logo.js`. `node build-icons.js` remakes the tab icons.
- **To add another account:** copy an account folder, change its parts, and add a line to `ACCOUNTS` in `build.js`.
- Tests need Playwright with Chromium: `npm test` (made-up TMS screens), then `node test/flow.js` (full click-through) `node test/paste.js` (every way to add a screenshot, and the opening), `node test/blocked.js` (restricted work computers), `node test/fallback.js` (bad files, crashes, everything blocked) and `node test/desktop.js` (screenshots of a whole desktop), `node test/layouts.js` (other column layouts), `node test/small.js` (zoomed-out, enlarged, tilted and photographed screens). `BASIC=1 npm test` runs the made-up screens through the slower reader. Tests use the Home Depot page; put `PAGE=fedex/index.html` in front to test the FedEx page. `node test/both.js` serves both the way the website does and compares them.

City list: GeoNames (CC BY 4.0) through `all-the-cities`, and `zipcodes`. Text reading: Tesseract.js core and tessdata_fast (Apache 2.0). Unpacking: fflate (MIT). FedEx logo outline: Simple Icons (CC0). Fonts: Overpass, Jost, Saira Stencil One, Stardos Stencil (OFL 1.1).
