# Chrome Web Store Notes

This file contains suggested listing text and release checks for publishing Photoplus A11y Patch to the Chrome Web Store.

## Listing

Name:

```text
Photoplus A11y Patch
```

Short description:

```text
Improves keyboard and screen reader access on public Photoplus live photo pages.
```

Detailed description:

```text
Photoplus A11y Patch improves accessibility on public Photoplus live photo pages.

It adds keyboard access, focus management, visible focus styles, dialog semantics, a main landmark, a skip link, and simple stable labels for live photo streams. It keeps real photos as img elements and does not change the site's theme, layout, or image presentation.

The extension runs only on https://live.photoplus.cn/live/* and does not collect user data. It has no background script, no storage, no analytics, no network requests, and no extra Chrome extension API permissions.

This is an independent client-side accessibility patch and is not affiliated with Photoplus.
```

Category:

```text
Accessibility
```

Language:

```text
English
```

## Privacy Answers

Data collection:

```text
The extension does not collect user data.
```

Remote code:

```text
The extension does not use remote code. All code is included in the extension package.
```

Host access justification:

```text
The extension needs access to https://live.photoplus.cn/live/* so its content script can add keyboard access, focus management, and accessibility semantics to Photoplus live photo pages.
```

Single purpose:

```text
The extension's single purpose is to improve accessibility on public Photoplus live photo pages.
```

## Manual Store Assets

Prepare these in the Chrome Web Store Developer Dashboard:

- 128x128 extension icon: `icons/icon128.png`
- Screenshot: `store-assets/photoplus-live-focus.png`
- Small promotional tile: `store-assets/small-promo.png`
- Marquee promotional tile, optional: `store-assets/marquee-promo.png`
- Privacy policy URL, for example the GitHub URL for `PRIVACY.md`
- Support URL, usually the GitHub issues page
- Homepage URL, usually the GitHub repository

## Release Checks

Run:

```bash
node --check content.js
node -e "JSON.parse(require('fs').readFileSync('manifest.json', 'utf8'))"
powershell -ExecutionPolicy Bypass -File tools/package.ps1
```

Then upload the zip from `dist/` to the Chrome Web Store Developer Dashboard.
