# Temporal effects measurements

Measured on 2026-12-23 on an Intel Core i5-9400F at 2.90 GHz with 32 GB of memory, Windows 11 x64 (build 26300) and Bun 1.4.4. The computer was also doing other work. A loop of plain arithmetic stalled about 40 times in 6 seconds, for up to 800 ms, so the highest values say nothing about the effects. Use the medians.

## Without a renderer

`bun tools/benchmark/temporal.ts` ([source](../../tools/benchmark/temporal.ts)) times one frame before drawing: the event bridge, the particle stage and all effects at high quality. Each scenario runs 20 times for 600 frames after four rounds of warm-up. The rewinds go back one second after every two seconds and continue on a new branch. Heap sizes are taken after a forced collection.

| Scenario | Update µs, median | Update µs, p95 | Update µs, highest | Instances at the end | Most particles | Heap kept after 20 rounds, bytes |
|---|---|---|---|---|---|---|
| Effects off | 0 | 0 | 106 | 0 | 0 | 27874 |
| Normal run | 17 | 74 | 27997 | 213 | 61 | 274418 |
| Dash every 0.75 s | 17 | 62 | 5324 | 262 | 61 | 158383 |
| Repeated rewinds | 14 | 43 | 195814 | 262 | 61 | 57903 |
| Two portals and dashes | 17 | 56 | 448536 | 412 | 61 | 12837 |

## In the browser

`node tests/temporal.mjs --benchmark` plays stretches of the track in `examples/three-temporal` through the development server. Each stretch runs eight times for one second. The rewinds run for four seconds and turn every half second.

Chrome 159.0.8154.108, ANGLE (NVIDIA, NVIDIA GeForce RTX 2060 (0x00001F08) Direct3D11 vs_5_0 ps_5_0, D3D11), 1280 × 760

| Scenario | Frame ms, median | Frame ms, p95 | Interval ms, median | Most instances | Most particles | Effect calls | All draw calls | Triangles | Heap per frame, bytes | Heap kept, bytes |
|---|---|---|---|---|---|---|---|---|---|---|
| Effects off, first | 0.60 | 1.22 | 16.7 | 0 | 0 | 0 | 5 | 1708 | 24997 | 175299 |
| Normal run, high | 0.78 | 1.98 | 16.7 | 221 | 18 | 5 | 11 | 5372 | 35425 | 187656 |
| Dash, high | 0.89 | 1.99 | 16.7 | 296 | 17 | 6 | 12 | 5518 | 40428 | 113067 |
| Repeated rewinds, high | 0.93 | 1.38 | 16.7 | 398 | 16 | 8 | 14 | 5720 | 37142 | 233848 |
| Portal overlap, high | 1.11 | 2.29 | 16.7 | 296 | 41 | 6 | 14 | 6016 | 55456 | 214831 |
| Effects off, second | 0.52 | 0.82 | 16.7 | 0 | 0 | 0 | 5 | 1708 | 19707 | 92140 |
| Normal run, low | 0.91 | 1.52 | 16.7 | 81 | 3 | 5 | 11 | 2950 | 31680 | 223504 |
| Dash, low | 0.85 | 1.22 | 16.7 | 111 | 3 | 6 | 12 | 3010 | 34878 | 93956 |
| Repeated rewinds, low | 0.94 | 1.33 | 16.7 | 152 | 4 | 8 | 14 | 3088 | 35133 | 146220 |
| Portal overlap, low | 0.92 | 1.99 | 16.7 | 111 | 5 | 6 | 14 | 3460 | 66629 | 144164 |

Frame time is the CPU time of the page for one frame, including the track model and draw submission. The interval is limited to 60 per second by the display. "All draw calls" includes the five of the scene and those of the particle view. "Heap per frame" is everything the page allocates, including its own model and Three.js, so compare it with the rows without effects. "Heap kept" is the growth over a scenario after a forced collection. It is of the same size without effects.

### One update

| Effect alone | Heap per update, bytes | Update µs, mean |
|---|---|---|
| SpeedStreaks | 23.8 | 0.02 |
| TravelRibbon | 1572.8 | 3.98 |
| DashBurst | 11.8 | 0.02 |
| TemporalEcho | 11.8 | 0.13 |
| ClockFragments | 12.0 | 0.05 |
| LayeredPortal | 23.7 | 0.05 |
| FractureFront | 21.4 | 0.07 |
| MaterialSweep | 12.0 | 0.00 |
| CameraImpulse | 115.8 | 0.25 |
| TemporalEventBridge | 72.0 | 0.02 |
| Origin shift of a ribbon | 0.0 | 0.07 |

Mean of the fastest of five rounds of 4,000 updates, with inputs that the caller reuses. What remains are numbers that the engine boxes, and for `TravelRibbon` also the two upload ranges of its buffer. In Node.js, after longer warm-up, an update of the ribbon needed 128 bytes and one of `CameraImpulse` 16.

### Resources of the renderer

| State | Geometries | Textures | Programs |
|---|---|---|---|
| Scene without effects | 5 | 1 | 2 |
| Effects loaded | 12 | 2 | 10 |
| After 21 more disposals | 5 | 1 | 2 |

GPU time, phones, other browsers and long sessions were not measured.
