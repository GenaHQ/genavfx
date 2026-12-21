# Laboratory showcase comparison

The revised [showcases](../../apps/studio/src/showcases.ts) layer converging trails around Solar Rupture's ignition, surround Astral Singularity with ribbons and distortion, and combine concentric circles with beams in Celestial Rebirth. The [shader fields](../../packages/three/src/lab-fields.ts) add turbulence to flames and moving filaments to plasma. The extra layers increased draw calls and particle counts in every workload.

## Inspect the frames

The [capture runner](../../tests/lab-quality.mjs) pairs front, side and high views at 0.5, 1.5, 2.5, 3.5 and 4.5 seconds. Each version has 75 frames at 360 × 302. The lit-pixel check catches blank frames. Inspect the pairs for readability and overlap between layers. These stills cannot establish motion continuity.

With both capture sets under `test-results/quality/{before,after}`, run `node tests/visual/compare-lab-previews.mjs` and open `test-results/quality/comparison.html`. The stage argument to `node tests/lab-quality.mjs after` selects the output folder. To reproduce the baseline, use an isolated build of `193bdd2` with the same [sampling harness](../../tests/visual/laboratory.ts) and fresh GPU query tracking.

## Local measurements

Each cell shows **baseline → revised** from the two `performance.json` files. Chrome WebGL2 used an NVIDIA GeForce RTX 2060 via ANGLE D3D11 at 800 × 600. Each workload warmed up for 32 frames, then repeated 32 evenly spaced samples across five seconds three times. Mixed grids cycle through all five effects with separate seeds.

| Workload | CPU ms | GPU ms | GPU samples | Draw calls | Triangles | Particles | Buffers MiB |
|---|---:|---:|---:|---:|---:|---:|---:|
| Solar Rupture | 0.66 → 1.10 | 0.31 → 0.37 | 95 → 95 | 5.44 → 7.41 | 6087.81 → 6886.94 | 253.13 → 297.63 | 3.84 → 3.88 |
| Glacial Judgment | 0.97 → 0.98 | 1.87 → 0.78 | 53 → 55 | 5.09 → 6.44 | 1648.38 → 2539.06 | 159.63 → 238.66 | 3.74 → 3.77 |
| Tempest Fang | 1.14 → 1.33 | 0.45 → 1.74 | 49 → 54 | 4.28 → 7.84 | 5162.69 → 7599.19 | 82.19 → 133.75 | 3.77 → 3.91 |
| Astral Singularity | 1.02 → 1.30 | 0.15 → 0.55 | 95 → 72 | 5.66 → 7.91 | 6770.50 → 10328.56 | 222.13 → 399.63 | 3.90 → 3.93 |
| Celestial Rebirth | 0.99 → 1.01 | 0.12 → 0.85 | 95 → 52 | 6.63 → 7.69 | 5145.31 → 6752.50 | 116.81 → 192.56 | 3.81 → 3.84 |
| Mixed ×10 | 1.78 → 2.99 | 0.35 → 1.82 | 95 → 54 | 15.84 → 19.28 | 49611.38 → 68194.50 | 1667.75 → 2524.44 | 4.24 → 4.76 |
| Mixed ×25 | 3.29 → 4.84 | 0.70 → 0.45 | 55 → 95 | 15.84 → 19.28 | 124025.44 → 170483.25 | 4169.38 → 6311.09 | 4.68 → 5.65 |
| Mixed ×50 | 5.03 → 7.13 | 2.57 → 0.51 | 95 → 95 | 15.84 → 19.28 | 248048.88 → 340964.50 | 8338.75 → 12622.19 | 5.42 → 7.36 |

CPU time covers Wasm seek through render submission. CPU and draw statistics are means over 96 frames. GPU means include only newly completed timer queries. Query availability and timings varied substantially, even across grid sizes. A single run per version cannot establish GPU speedups or predict playback FPS.

Buffer estimates include the render target and instance batches. They stayed constant between the post-warmup and final snapshots within each run. They exclude total driver allocations, JS heap and Wasm memory. These short runs cannot establish long-term memory stability.
