# GenaVFX browser benchmark

ANGLE (NVIDIA, NVIDIA GeForce RTX 2060 (0x00001F08) Direct3D11 vs_5_0 ps_5_0, D3D11)

Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/159.0.0.0 Safari/537.36

640 × 360, 15 warm-up frames (120 for Auto) and 120 measured animation frames per load. Overlapping effects, 1,000 requested particles each. Frustum places 90 offscreen, Distance places all 70 m away, Screen simulates a 10× zoom out. Counts reflect the final frame. Fixed 1/60 s simulation step. CPU time covers the Wasm update. GPU time is the latest available asynchronous sample. Times in ms.

Mode | Instances | Particles | FPS | Median | P95 | P99 | CPU | GPU | Draws | Triangles
---|---|---|---|---|---|---|---|---|---|---
Ultra | 1 | 1000 | 60.0 | 16.70 | 17.20 | 17.80 | 0.199 | 0.03 | 2 | 3008
Ultra | 10 | 10000 | 60.0 | 16.70 | 16.90 | 17.20 | 1.010 | 0.23 | 2 | 31232
Ultra | 25 | 25000 | 60.0 | 16.70 | 16.90 | 17.10 | 2.483 | 0.55 | 2 | 78272
Ultra | 50 | 50000 | 60.1 | 16.70 | 17.10 | 18.10 | 5.472 | 1.08 | 2 | 156544
Ultra | 100 | 100000 | 56.7 | 16.70 | 22.50 | 29.00 | 10.335 | 2.18 | 2 | 313472
Auto | 100 | 100000 | 60.0 | 16.70 | 17.20 | 17.50 | 9.555 | 2.60 | 2 | 313472
Frustum | 100 | 10000 | 60.0 | 16.70 | 16.80 | 16.80 | 0.964 | 0.22 | 2 | 31232
Distance | 100 | 45000 | 60.0 | 16.70 | 16.90 | 17.00 | 4.435 | 1.05 | 2 | 146736
Screen | 100 | 45000 | 60.0 | 16.70 | 16.80 | 16.90 | 4.423 | 0.31 | 2 | 146736

Wasm startup 17.60 ms. Shader warm-up 31.00 ms for 2 programs.

100,000 spawn and destroy operations after preallocation. Wasm stayed at 22544384 bytes. Estimated geometry buffers stayed at 11010108 bytes before trim and fell to 0 bytes after trim. No active instances remained. Retained JS heap after forced GC went from 3366300 to 3483696 bytes. JS heap readings are browser estimates. No textures used.
