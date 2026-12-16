# Travel Footprints

A front-end-only app tracking visited countries and Chinese provinces on colored maps. Data lives in the browser (IndexedDB, localStorage fallback) — no backend, no accounts.

## Getting Started

Requires Node.js 20+. Serve over HTTP(S) (`file://` won't load map JSON).

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # outputs to dist/
npm run preview    # http://localhost:4173
```

## Tech Stack

React 19 + TypeScript + Vite 8, plain CSS, d3-geo. Static build with relative base — deployable to any subpath.

## Features

- Four tabs: Overview (stats + maps), Footprints, Records (timeline), Me (export/import).
- Quick entry in ≤3 taps; batch backfill from "not visited" lists with undo.
- One visit per place (no repeat counts); maps color 177 world features (small countries as dots) + 34 Chinese provinces.
- Permanent delete (no trash); JSON import/export (merge/overwrite, validated).
- Mobile-first (375–430px), skeleton loading states, storage degradation notices.

## Notes

- 195 countries (193 UN members + 2 observers) + 34 provinces; regenerate with `npm run data:build` (already committed).
- Map geometry: China map from DataV.GeoAtlas; world map from Natural Earth 110m — illustrative, not authoritative boundaries.
- No PWA; first load needs network.
