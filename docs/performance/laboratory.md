# Laboratory measurements

Run `bun run benchmark-lab` after building Wasm. The [browser harness](../../tests/visual/laboratory.ts) uses an 800 × 600 WebGL2 canvas in local Chrome. The adapter reported ANGLE (NVIDIA, NVIDIA GeForce RTX 2060 (0x00001F08) Direct3D11 vs_5_0 ps_5_0, D3D11). Each scene uses independently seeded Solar Rupture compositions in a grid. The camera fits the grid, so screen coverage per effect decreases with instance count. The sample covers the action from 1.950 to 2.601 seconds in 32 steps, with one warm-up cycle and three measured cycles per row.

| Effects | CPU ms | GPU ms | Particles | Draw calls | Triangles | JS heap Δ B | Wasm B | Buffers B |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 1.00 | 0.68 | 443.1 | 8.16 | 8713.8 | 138628 | 1310720 | 4029692 |
| 10 | 2.89 | 0.85 | 4430.9 | 8.16 | 87119.5 | 166272 | 1310720 | 4534252 |
| 25 | 4.34 | 0.97 | 11077.3 | 8.16 | 217795.8 | 36936 | 1310720 | 5374188 |
| 50 | 7.94 | 2.93 | 22154.7 | 8.16 | 435589.5 | 85464 | 1441792 | 6775532 |

CPU wall time covers Wasm sampling, packet copies, instance packing and draw submission. GPU time is the mean of the latest available asynchronous timer readings and can repeat between frames. Neither value measures end-to-end FPS. Counts are per-frame means. Particle counts include emitter records and exclude ribbon segments, surface fields and rings.

Chrome garbage collection precedes both memory snapshots. Wasm linear memory and estimated geometry, instance and target capacity were unchanged between snapshots in every row. Estimates exclude driver allocations and wireframe indices. This short run does not establish absence of leaks. See test-results/lab/measurements.json for raw values.

Power-of-two batch buffers persist across frames. Draw call counts remain tied to active geometry batches and passes. Each Wasm seek still creates an owned snapshot. Profile that copy path before changing ownership or adopting a borrowed ABI.
