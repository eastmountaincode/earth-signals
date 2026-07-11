# Earth Signals

Minimal experiments with continuous geophysical data.

## Routes

- `/earthscope` — EarthScope DataLink, `CO.BIRD.00.HHZ`, 100 Hz
- `/orfeus` — ORFEUS WebSocket, `NL.HGN`, 100 Hz
- `/ground-motion` — EarthScope DataLink, `IU.ANMO.10.HHZ`, 100 Hz
- `/hydrophone` — MBARI deep-sea audio
- `/infrasound` — route reserved until an unrestricted live endpoint is selected
- `/das` — route reserved until an unrestricted live endpoint is selected

The seismic routes draw the incoming waveform without smoothing. `hear 30 s ×32`
plays the latest raw window thirty-two times faster, with DC removal and peak
normalization only.

## Run

```bash
npm install
npm run dev
```

The app uses the Next.js App Router through vinext and Tailwind CSS.
