# Taiwan Legal Letter (20x10) · 郵局存證信函格線

- **Region**: `TW` (Taiwan — Chunghwa Post standard 20×10 certified legal letter format)
- **Website**: https://peterkuo.github.io/tw-legal-letter/
- **Public Directory**: https://peterkuo.github.io/webApps/

Formats Taiwan Post standard **20×10 grid (200 characters per page)** certified legal letters (*存證信函*) with sender, recipient, and copy (CC) headers, ROC date, live character/page/fee telemetry, and **print-ready A4 triplicate output** (*一式三份* or more when extra recipients/CCs are added). **100% local in your browser — zero uploads.**

> **Disclaimer**: For local formatting reference only; not formal legal advice. Actual acceptance, copy counts, certification fees, and double-registered postage follow Chunghwa Post's latest Postal Operating Rules (base triplicate: NT$50 first page + NT$30 per extra page; extra copies at 50%; up to 20 edited chars per page).

## Features

- **Exact 20×10 Grid Pagination**: Automatically flows text into 10 rows × 20 columns (200 cells/page), placing one character (including punctuation) per cell and advancing cleanly on line breaks.
- **Auto Full-Width Normalization**: Optional toggle (enabled by default) converts half-width punctuation, spaces, and digits to full-width equivalents for Chunghwa Post grid alignment.
- **Multi-Recipient & Copy Support**: Add multiple recipients and copy recipients (CC); automatically calculates total required copies (`2 + recipients + copies`) and renders distinct **Original / Sender Copy / Post Office Copy / CC Copy** print headers.
- **Print-Ready A4 Output**: Prints all required copies on A4 portrait sheets with traditional red grid lines or monochrome photocopy lines.
- **Local-First Privacy**: All drafts and preferences stay strictly in `localStorage` on your device. Share links only share summary counts and the tool URL.

## Page views

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/tw-legal-letter/`. The request uses a fixed title and a random cache buster. It excludes URL parameters, fragments, user input and actions. Local previews, offline launches and downloaded files skip counting.

## Updates and offline use

Browser tabs check for a new release each time you open or reload the page. An installed app keeps a separate copy. Use **? → Check for updates and install** in the installed app to upgrade it. Both modes can use their last complete copy offline.

With the page focused, use Ctrl+S, ⌘S or **? → Download offline HTML** to save a self-contained single-file HTML copy.

For iPhone and iPad, use Safari’s Share menu and Add to Home Screen. For Android phones and tablets, open Chrome’s menu and choose Install or Add to Home screen.

Languages: `zh-TW` (Traditional Chinese) and `en` (English), per the region-locked `(A)` Taiwan format specification; unsupported languages fall back safely to `en` (or `zh-TW` for `zh-Hant`/`zh-HK`/`zh-MO`).

## Development

Use Node.js 22.15+ or 24+ and Git. Run from the project root:

```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
