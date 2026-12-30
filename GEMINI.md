# Shield

**Shield** is a standalone, GPLv3-licensed Chromium Manifest V3 ad blocker forked from [uBlock Origin (uBO)](https://github.com/gorhill/uBlock).

## Project Decisions & Context
- **License**: GPLv3 (`LICENSE.txt`). Preserve all existing copyright and attribution notices.
- **Target Browser**: **Dia** (Chromium-based, MV3).
- **Structure**:
  - `extension/`: 1:1 Chromium MV3 extension source (`manifest.json`, `popup.html`, `dashboard.html`, `css/`, `img/`, `js/`, `lib/`, `_locales/`).
  - `filters/`: Personal filter lists (`personal-filters.txt`, `site-tweaks.txt`).
  - `scripts/`: Node.js build & DNR ruleset compiler (`build.mjs`, `make-rulesets.js`, `rulesets.json`, `scriptlets/`, `compiler/`).
  - `dist/shield/`: Unpacked extension output.

## Build & Verification
```bash
npm install
npm run lint
npm run build        # Full build (extension + DNR rulesets) -> dist/shield/
npm run build:fast   # Instant sync of extension/ -> dist/shield/
npm run dev          # Watch mode for live development
```
Load unpacked in **Dia** via `chrome://extensions` → **Developer mode** → **Load unpacked** → `dist/shield`.
