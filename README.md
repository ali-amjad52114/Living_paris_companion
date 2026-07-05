# Living Paris Companion

Integrated **Living Paris** backend + **Companion UI** (`new_ui`) — persona-aware Paris routing, live context APIs, and a mobile-first map experience with street-level route playback.

## What's included

| Part | Path | Stack | Port |
|------|------|-------|------|
| **Backend API** | repo root | Next.js 16, experience engine, personas | `3000` |
| **Companion UI** | `new_ui/` | TanStack Start, Vite, Mapbox, Zustand | `8080` |

### Backend highlights
- Persona presets (asthma, wheelchair, halal, sensory, night-safety, date-night, visually-impaired)
- `POST /api/chat` — integrated pipeline (intent → map → route → reply)
- Live APIs: air quality, prayer times, WAQI AQI
- GeoJSON layers: lighting, halal, metro-accessibility

### UI highlights
- Wired to Living Paris backend (`VITE_LIVING_PARIS_API`)
- Default location: Saint-Séverin, Paris
- Tap marker → route preview → **Play route** → Google Maps–style nav camera
- Route scrubber with arrow + building-level zoom
- Demo Data: six persona routes Gare du Nord → Louvre
- Persona sidebar, voice orb, live persona panels

## Quick start

### 1. Backend

```bash
cp .env.example .env.local
# Set: NEXT_PUBLIC_MAPBOX_TOKEN, OPENROUTER_API_KEY
# Optional: WAQI_API_KEY

npm install
npm run dev
```

Runs at **http://localhost:3000**

### 2. Companion UI

```bash
cd new_ui
cp .env.example .env
# Set: VITE_MAPBOX_TOKEN, VITE_LIVING_PARIS_API=http://localhost:3000

npm install
npm run dev
```

Runs at **http://localhost:8080** (or next free port).

### 3. Try it
- Open the UI → location pill shows **Saint-Séverin**
- Tap a **persona** (left) or type in chat
- Tap a **map marker** → route line appears → **Play route**
- Toggle **Demo Data** (top-right) for six comparison routes

## Tests

```bash
npm run test:api
npm run test:persona
```

## Repo layout

```
├── app/                 # Next.js routes (chat, live APIs, voice)
├── lib/                 # Personas, types, intent
├── services/            # Experience engine, chat pipeline
├── public/data/         # Paris GeoJSON layers
├── new_ui/              # Companion UI (this is the Lovable/TanStack app)
│   ├── src/
│   └── .env.example
└── scripts/             # Data fetch, probes
```

## Origin

Exported from [Living_paris](https://github.com/samshanmukh/Living_paris) (`feature/persona-data-layers` + companion UI integration).
