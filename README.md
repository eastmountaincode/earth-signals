# Seismic Bass

A browser bass voice built directly from live EarthScope ground-motion data at `CO.BIRD.00.HHZ`.

The app continuously loops the newest user-selected number of consecutive samples from the rolling seismic waveform at a user-selected repetition rate. Incoming EarthScope packets replace the sounding loop with a short crossfade. It contains no clock or sequencer; external instruments such as Cicada should supply note and rhythm events.

## Routes

- `/` — Seismic Bass
- `/earthscope/steps` — compatibility route

## Run

```bash
npm install
npm run dev
```

The app uses the Next.js App Router through vinext and Tailwind CSS. Zo previews use `npm run build && npm start` through `zosite.json`; vinext development mode is not proxy-safe there.
