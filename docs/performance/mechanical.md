# Mechanical effects measurements

Measured on 2026-12-23 on an Intel Core i5-9400F at 2.90 GHz with 32 GB of memory, Windows 11 x64 (build 26300) and Bun 1.4.4. The computer was also doing other work, so times vary between runs.

## Without a renderer

`bun tools/benchmark/mechanical.ts` ([source](../../tools/benchmark/mechanical.ts)) times one update: the handles, the stage and the copy into the buffers of the view, without drawing. The first update also starts the effects. Each scenario runs 50 times for half a second at 60 updates per second, after ten rounds of warm-up. Impacts alternate between the three materials at an impulse of 6.

| Scenario | Most particles | Most line vertices | First update µs, median | Later updates µs, median | Later updates µs, p95 |
|---|---|---|---|---|---|
| Empty stage | 0 | 0 | 2 | 2 | 4 |
| 1 simultaneous impacts | 20 | 0 | 27 | 3 | 6 |
| 10 simultaneous impacts | 212 | 0 | 125 | 19 | 30 |
| 50 simultaneous impacts | 1078 | 0 | 451 | 92 | 298 |
| 1 path pulse | 0 | 64 | 34 | 9 | 28 |
| 20 path pulses | 0 | 1196 | 136 | 76 | 211 |

The seek test holds 1,200 impacts and 300 pulses in one minute. One rebuild jumps to another second and plays the last two seconds again in steps of 1/30 s or shorter. A round is 100 rebuilds. Heap sizes are taken after a forced collection, and one round of warm-up comes before the first row.

| 100 seek rebuilds | Median ms | p95 ms | Particles after | JS heap before → after, bytes | Wasm bytes | Line buffer, vertices |
|---|---|---|---|---|---|---|
| Round 1 | 3.81 | 8.55 | 163 | 8,115,436 → 8,123,685 (8,249) | 1,703,936 → 1,703,936 | 2,048 → 2,048 |
| Round 2 | 4.77 | 14.10 | 163 | 8,125,198 → 8,130,205 (5,007) | 1,703,936 → 1,703,936 | 2,048 → 2,048 |
| Round 3 | 3.64 | 8.77 | 163 | 8,129,270 → 8,133,651 (4,381) | 1,703,936 → 1,703,936 | 2,048 → 2,048 |
| Round 4 | 3.97 | 15.26 | 163 | 8,131,481 → 8,138,050 (6,569) | 1,703,936 → 1,703,936 | 2,048 → 2,048 |
| Round 5 | 3.03 | 6.68 | 163 | 8,135,877 → 8,137,299 (1,422) | 1,703,936 → 1,703,936 | 2,048 → 2,048 |

The Wasm memory and the line buffer kept their size. The JS heap grew by 1,422 to 8,249 bytes per round, and by 21,863 bytes from the first snapshot to the last, over 500 rebuilds. This short run does not prove the absence of leaks. Two runs earlier on the same day gave seek medians of 2.47 to 2.72 ms and a median of 87 to 88 µs for 50 impacts.

## In the browser

`bun run build-examples`, then `node tests/mechanical.mjs --benchmark`. It reads the counters of the bench 40 times per scenario.

Chrome 159.0.8154.108, ANGLE (NVIDIA, NVIDIA GeForce RTX 2060 (0x00001F08) Direct3D11 vs_5_0 ps_5_0, D3D11), 1280 × 760

| Scenario | Frame ms, median | Frame ms, highest | FPS, median | Most particles | Most draw calls | Most handles | Most line vertices |
|---|---|---|---|---|---|---|---|
| Bench without effects | 0.98 | 1.63 | 60 | 0 | 16 | 1 | 0 |
| 1 impact | 0.65 | 1.11 | 60 | 23 | 7 | 0 | 0 |
| 10 impacts at once | 0.63 | 1.68 | 60 | 230 | 7 | 0 | 0 |
| 50 impacts at once | 0.84 | 1.86 | 60 | 1150 | 7 | 0 | 0 |
| 1 path pulse | 0.9 | 1.99 | 60 | 0 | 25 | 1 | 64 |
| 20 path pulses | 1.07 | 1.71 | 60 | 0 | 25 | 20 | 1196 |

Frame time is the CPU time of the bench for one frame including draw submission. FPS is limited to 60 by the display. Draw calls include the shapes of the bench, which differ between scenarios, so compare rows of the same effect: 50 impacts need as many draw calls as one, and 20 pulses as many as one. Each effect adds at most the three calls of `ParticleView` and one for all lines.

GPU time, phones and other browsers were not measured.
