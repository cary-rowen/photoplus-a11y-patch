# Photoplus A11y Patch

Photoplus A11y Patch is a Chrome MV3 extension that improves keyboard and screen reader access on public Photoplus live photo pages.

The extension injects a content script and a small stylesheet on Photoplus live pages:

```text
https://live.photoplus.cn/live/*
```

This is not an official Photoplus project, and it does not claim that the third-party page becomes WCAG conformant.

## What It Does

- Makes the live photo stream keyboard-accessible, including browsing photos and opening the existing preview.
- Keeps focus and scroll position stable while moving through photos with the arrow keys, scrolling only enough to keep the current photo in view.
- Adds the necessary accessible names, roles, keyboard support, and focus management for existing interactions such as photos, popular thumbnails, venue entries, sorting, activity information, and draw controls.
- Adds dialog semantics to real overlays such as photo preview, venue selection, activity information, and draw album selection.
- Adds a main landmark, a skip link, visible focus styles, and mobile zoom support.

Real photos remain `img` elements. The extension does not generate image descriptions; it uses stable numbered labels such as `图片 1`. It also does not change the site's theme, layout, or image presentation.

## Permissions And Scope

The extension has no background script and does not use storage, network requests, remote code, analytics, or extra Chrome extension API permissions.

This is a client-side patch for the current public Photoplus page structure. It depends on the site's DOM and class names, so parts of the patch may need updates if Photoplus changes its templates.

We strongly encourage Photoplus to improve accessibility in the product itself by providing proper semantics, keyboard support, focus management, and image alternatives at the source.

## Installation

1. Open `chrome://extensions`.
2. Enable Developer mode.
3. Click **Load unpacked**.
4. Select this project directory.

## Release

- License: [MIT](LICENSE)
- Privacy policy: [PRIVACY.md](PRIVACY.md)
- Chrome Web Store listing notes: [CHROME_STORE.md](CHROME_STORE.md)

Build the Chrome Web Store upload zip:

```powershell
powershell -ExecutionPolicy Bypass -File tools/package.ps1
```

GitHub Releases are created from version tags. The tag must match the extension version in `manifest.json`:

```bash
git tag v0.2.23
git push origin v0.2.23
```

## Development Checks

```bash
node --check content.js
node -e "JSON.parse(require('fs').readFileSync('manifest.json', 'utf8'))"
```
