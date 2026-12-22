# Geo Quiz

Countries, capitals, flags and maps quiz. Static files only; installable on a phone and works offline.

**Capitals and flags:** country→capital, capital→country, country→flag, flag→country, all mixed.
**Maps:** find a country on a map with borders (tap, pinch/drag to zoom), name→outline, outline→name, all mixed.
**Revision (no scoring):** lists of every pair for the chosen scope (country→flag, flag→country, country→capital, capital→country) with Shuffle and A–Z buttons and an optional "Cover answers" mode (tap a row to reveal), and a map with every country named (zoom in for more names; tap a country for its flag and capital).
**Scope:** global mix or one continent. **Difficulty:** Easy (random choices, larger countries only on maps) or Hard (look-alike choices, small countries and islands included).
**Countries:** the 193 UN members plus Vatican City (194). Tuvalu has no outline in the map data, so it appears only in the capital and flag modes.

## Publish on GitHub Pages
1. Upload everything in this folder to the repo root, replacing the old files (`tools/` is optional).
2. Settings → Pages → deploy from branch `main`, folder `/ (root)`.
3. **Important:** `sw.js` now says `geoquiz-v4`. Phones that installed v1 pick up the update on the next online launch (you may need to close and reopen the app once or twice).
4. IPhone: Safari → Share → Add to Home Screen. Android: Chrome → Install app.

## Updating
Change `VERSION` at the top of `sw.js` whenever any file changes.

## Data (tools/)
- `build.js` → `data.js` and `flags/` (npm: world-countries, flag-icons, svgo).
- `maps.mjs` → `maps.js` (npm: d3-geo, topojson-client, world-atlas, world-countries). Outlines use Natural Earth 50m; overseas territories (e.g. French Guiana, Alaska/Hawaii) are left out of single-country outlines.
- If you rerun either, regenerate the file list in `sw.js`.
