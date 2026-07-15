# Seismic Bass

## Purpose

A browser bass voice whose only audible source is a controllable-length loop from the live EarthScope waveform at `CO.BIRD.00.HHZ` at 100 Hz. The user controls both samples per loop and repeats per second. Sequencing belongs in Cicada or another external transport.

## Constraints

- The audible source material must come from the live seismic waveform. It must not trigger an unrelated synthesizer or sample.
- While playback is active, incoming EarthScope packets must refresh the sounding loop. Playback must never silently freeze a snapshot of the stream.
- DataLink miniSEED samples are raw digitizer counts unless instrument-response metadata is fetched and applied. Do not label them calibrated velocity.
- Keep this single-channel instrument mono.
- Use the keyed external store in `app/lib/useDataLink.ts` so the rolling buffer survives route changes.
- Zo preview must run the production build through `zosite.json`. Vinext/Vite dev mode is not proxy-safe behind Zo's proxy.
- Keep the interface restrained and instrument-like. Add controls only when they improve performance or make a data transformation legible.

## Verification

Run `npm run lint` and `npm test`, then verify `/` and `/earthscope/steps`, live packet arrival, hold/release, start/stop, sustained playback, control changes, and absence of runtime overlays.
