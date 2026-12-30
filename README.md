# Shield

A standalone, privacy-hardened Chromium Manifest V3 ad blocker for **Dia browser**, forked from [uBlock Origin](https://github.com/gorhill/uBlock) (GPLv3).

## Quick Start

```bash
npm install
npm run build
```

1. Open Dia browser → `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked** and select `dist/shield`

## Live Development

```bash
npm run dev          # Watch extension/ (instant sync) and filters/ (ruleset rebuild)
npm run build:fast   # One-off instant sync of extension/ → dist/shield/
npm run build:update # Clear cached filter lists and fetch fresh uAssets
npm run lint         # Run ESLint
npm run clean        # Remove dist/
```

When `npm run dev` is running, any edit to `extension/` syncs to `dist/shield/` in milliseconds—just click **Reload (↻)** on the Shield card in `chrome://extensions`.

## Project Structure

```text
Shield/
├── extension/       # Chromium MV3 extension source (1:1 with dist/shield/)
│   ├── manifest.json
│   ├── popup.html
│   ├── dashboard.html
│   ├── css/
│   ├── img/
│   ├── js/
│   ├── lib/         # Vendored libraries (CodeMirror, CSSTree, RegexAnalyzer, s14e-serializer)
│   └── _locales/
├── filters/         # Personal filter lists
│   ├── personal-filters.txt
│   └── site-tweaks.txt
├── scripts/         # Build & DNR ruleset compiler
│   ├── build.mjs
│   ├── make-rulesets.js
│   ├── rulesets.json
│   ├── scriptlets/
│   └── compiler/
└── dist/            # Build output (gitignored)
    ├── shield/      # Unpacked extension for Dia
    └── cache/       # Cached downloaded uAssets
```

## License

GPLv3 — see [LICENSE.txt](LICENSE.txt). Forked from [gorhill/uBlock](https://github.com/gorhill/uBlock) by Raymond Hill.
