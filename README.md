# 🍃 Trailbook

**Live Site:** [trailbook.hawee.workers.dev](https://trailbook.hawee.workers.dev/)

A local-first travel itinerary and budget planner built with Angular and Tailwind CSS. Plan multi-day trips, discover places, track expenses across currencies, export clean PDF itineraries, and back up your trips as portable JSON files—all right in the browser with no account required.

> **Note:** Trailbook is currently designed for desktop viewports; mobile/responsive layouts are not yet implemented.

## Features

- **Local-First Trip Dashboard** — Create, browse, and manage multiple trips stored directly in your browser's `localStorage`, complete with custom cover imagery and an interactive hover-art preview.
- **Day-by-Day Itinerary Builder** — Organize each day of your trip with:
  - Color-coded timeline **schedules** with start/end times and subtitles
  - **Places to Visit** powered by OpenStreetMap ([Nominatim](https://nominatim.openstreetmap.org/)) search and automatic place photography via the [Unsplash API](https://unsplash.com/developers)
  - Resizable, color-coded **sticky notes** with optional image attachments
- **Budget & Expense Tracker** — Set a trip budget, monitor spent vs. remaining balance with a visual progress bar, and categorize expenses across Accommodation, Food, Transportation, Attractions, and Miscellaneous.
- **Real-Time Currency Converter** — Convert individual expenses and trip totals across 12 major currencies (USD, EUR, GBP, JPY, PHP, AUD, CAD, CHF, CNY, SGD, THB, KRW) using live rates from ExchangeRate-API with 24-hour local caching.
- **PDF Itinerary Export** — Generate formatted, multi-page A4 PDF itineraries client-side with jsPDF for offline access while traveling.
- **JSON Backup & Import** — Export full workspace backups or single-trip `.json` files from Settings and import them on another device using Replace, Merge, or Copy modes.
- **10 Light & Dark Themes** — Switch between five nature-inspired palettes (Forest, Ocean, Sakura, Sunset, Lavender) in both light and dark modes.

## Tech Stack

- **Framework:** Angular 22 (standalone components, signals)
- **Language:** TypeScript
- **Styling:** Tailwind CSS v4
- **APIs & Integrations:** OpenStreetMap Nominatim, Unsplash API, ExchangeRate-API, jsPDF
- **Testing:** Vitest & jsdom
- **Deployment:** Cloudflare Workers (`wrangler.jsonc`) / Vercel (`vercel.json`)

## Getting Started

### Prerequisites

- Node.js 20+
- npm 10+

### Installation

```bash
npm install
```

### Development Server

```bash
npm start
```

Open `http://localhost:4200/` in your browser. The app reloads automatically when source files change.

### Build & Test

```bash
# Production build (outputs to dist/trailbook/browser)
npm run build

# Run unit tests with Vitest
npm test
```

## Additional Guides

- [Budget & Expense Feature](./BUDGET_FEATURE.md)
- [PDF Export Guide](./PDF_EXPORT.md)
- [Nominatim Place Search Setup](./NOMINATIM_SETUP.md)
- [Unsplash API Setup](./UNSPLASH_SETUP.md)

## Deployment

Trailbook is configured as a single-page application for Cloudflare Workers via [`wrangler.jsonc`](./wrangler.jsonc) (serving `./dist/trailbook/browser`) and Vercel via [`vercel.json`](./vercel.json).
