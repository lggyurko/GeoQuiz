# Geo Quiz

Countries, capitals and flags quiz. Static files only; installable on a phone and works offline.

**Modes:** country→capital, capital→country, country→flag, flag→country, and all mixed.
**Scope:** global mix or one continent. **Choices:** easy (random) or hard (same subregion, look-alike flags).
**Countries:** the 193 UN members plus Vatican City (194 in total).

## Publish on GitHub Pages
1. Create a repo and upload everything in this folder, with `index.html` at the repo root (omit `tools/` if you like).
2. Repo Settings → Pages → Source: *Deploy from a branch*, branch `main`, folder `/ (root)`.
3. Open `https://<user>.github.io/<repo>/` on your phone and keep the page open for a few seconds so it caches.
   - iPhone (Safari): Share → Add to Home Screen.
   - Android (Chrome): menu → Install app.
4. After the first load, it runs without a connection.

## Updating
Change `VERSION` at the top of `sw.js` (e.g. `geoquiz-v2`) whenever any file changes. Phones then refresh their cache on the next online launch.

## Data
`tools/build.js` regenerates `data.js` and `flags/` from the `world-countries` and `flag-icons` npm packages. If you rerun it, regenerate the file list in `sw.js` too.
