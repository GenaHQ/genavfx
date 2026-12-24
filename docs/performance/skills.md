# Skill effects measurements

Measured on 2026-12-24 on an Intel Core i5-9400F at 2.90 GHz with 32 GB of memory, Windows 11 x64 (build 26300). The computer was also doing other work, so use the medians.

`node tests/skills.mjs --benchmark` plays the crowded fight of `examples/three-skills` through the development server: eight creatures with 45 skills at once, all twelve classes among them. "canvas" draws straight to the canvas with multisampling, "hdr" into a target with half floats, followed by bloom and tone mapping.

Chrome 159.0.8154.113, ANGLE (NVIDIA, NVIDIA GeForce RTX 2060 (0x00001F08) Direct3D11 vs_5_0 ps_5_0, D3D11)

| Crowded fight | Skills | Effect calls | Triangles | Update ms, median / p95 | Submit ms, median / p95 | GPU ms, median / p95 |
|---|---|---|---|---|---|---|
| 1920 × 1080, canvas, off | 0 | 0 | 0 | 0.10 / 0.30 | 0.50 / 1.50 | 0.19 / 0.21 |
| 1920 × 1080, canvas, low | 45 | 12 | 5828 | 0.00 / 0.20 | 0.60 / 1.80 | 0.64 / 1.69 |
| 1920 × 1080, canvas, medium | 45 | 12 | 10818 | 0.00 / 0.20 | 0.60 / 1.60 | 0.68 / 2.32 |
| 1920 × 1080, canvas, high | 45 | 12 | 15492 | 0.00 / 0.10 | 0.50 / 1.30 | 0.70 / 2.41 |
| 1920 × 1080, hdr, off | 0 | 0 | 0 | 0.00 / 0.10 | 0.60 / 1.40 | 1.99 / 3.42 |
| 1920 × 1080, hdr, low | 45 | 12 | 5828 | 0.00 / 0.10 | 0.70 / 1.40 | 2.40 / 3.41 |
| 1920 × 1080, hdr, medium | 45 | 12 | 10818 | 0.00 / 0.10 | 0.70 / 1.50 | 2.37 / 3.62 |
| 1920 × 1080, hdr, high | 45 | 12 | 15492 | 0.00 / 0.10 | 0.70 / 1.50 | 2.45 / 4.40 |
| 844 × 390, canvas, off | 0 | 0 | 0 | 0.00 / 0.10 | 0.40 / 0.90 | 0.04 / 0.04 |
| 844 × 390, canvas, low | 45 | 12 | 5828 | 0.00 / 0.10 | 0.60 / 1.10 | 0.27 / 0.30 |
| 844 × 390, canvas, medium | 45 | 12 | 10818 | 0.00 / 0.10 | 0.60 / 1.40 | 0.27 / 0.30 |
| 844 × 390, canvas, high | 45 | 12 | 15492 | 0.00 / 0.10 | 0.60 / 1.30 | 0.28 / 0.31 |

The rows with quality off show the scene alone. The difference is the cost of the effects: about 0.5 ms of GPU time at 1920 × 1080. The browser rounds times on the CPU to 0.1 ms.

Setting 140 handles, 20 of each class, and one update took 6.4 µs and 12 bytes of heap per frame, which is the time that the engine boxes as a number. In Node.js the poses alone needed less than one byte. The memory of the renderer does not change while the pools fill up.

Phones, other browsers and long sessions were not measured.
