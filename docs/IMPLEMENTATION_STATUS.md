# 0.1.0-alpha.1 · Local implementation

| Area | Status | Evidence |
|---|---|---|
| P0 foundation | Verified | Cargo and Bun workspaces, JSON Schema, seeded math, looping and seek, native and Wasm builds |
| P1 runtime | Verified | genavfx-core, genavfx-wasm, @genavfx/core and @genavfx/three. Ten visible Chrome renders including Ember Arc, Frost Needle and Golden Ascension |
| P2 Studio | Implemented | Shared playground and editor in apps/studio. One procedural track, thumbnail search, inspector, seed, quality, two instances, scrub, history, local draft, PNG and JSON |
| P3 cross-engine proof | Verified | [PixiJS WebGL, native wgpu, sprite sheets and directional exports](guides/cross-engine.md) |
| P4 onward | Planned | [Roadmap](../ROADMAP.md) |

Initial P0–P2 Windows verification passed Rust formatting, Clippy with warnings denied, four native tests, release Wasm, frozen Bun install, strict TypeScript declarations, Biome lint, four integration tests (195 assertions), Vite production and standalone builds. Tested both Vite development and production playback. Fixed a negative initial browser timestep and invalid numeric handle coercion.

Playwright in Chrome checked lit pixels for all ten effects, playback and stopping, two simultaneous instances with 1,200 particles, quality selection, seed edit, undo/redo, downloads, persisted seed, valid and invalid JSON imports and standalone file launch. No uncaught errors in the passing run. Manually inspected the first three effect captures. The smoke test regenerates test-results/studio.png and per-effect PNGs. Additional reduced-motion mobile preview and scrub checks ran locally.

See [performance](performance/baseline.md), [architecture](architecture/overview.md) and [limitations](KNOWN_ISSUES.md). The next milestone is performance and quality.

## Cross-engine verification

The live Three.js and PixiJS paths consume one borrowed Wasm stream copied for synchronized captures. Native wgpu samples the same Rust core directly. The independent PixiJS adapter uses WebGL and the native prototype runs offscreen. Studio retains its existing renderer. See the [capability matrix](guides/cross-engine.md).

- The three required documents produced 36 PNG frames from four times on three renderers. Compare RGB over black and alpha separately in 4 × 4 pixel blocks, summing absolute differences relative to total reference energy. Reject differences of 5% or more, bounds deltas above 5 pixels, blank frames, edge contact or static output. The test also checks for non-finite browser packets and stale Pixi pixels.
- Six full example sheets cover 396 cells. Another 40 cells exercise four and sixteen directions, bottom-left coordinates, custom pivots and premultiplied output. Raw RGBA encoding avoids browser canvas rounding. Two independent Ember Arc exports with SwiftShader produced identical PNGs.
- Six Bun tests passed with 213 assertions. Studio smoke remained green for ten presets. The visual tests run locally and the browser subset is configured for CI. The native path requires a compatible device. Hosted runners remain unverified.
- Captures and metrics regenerate under test-results/cross-engine and test-results/sheets. The comparison uses a fixed 7.5 × 6.25 view after the initial 6 × 5 camera cropped some particles. Atlas framing uses all sampled times and angles.
- Final local run used Chrome SwiftShader and NVIDIA GeForce RTX 2060 Vulkan (617.42). Peak relative color and alpha error against Three.js were 0.0029% and 0.0024% for PixiJS and 1.136% and 0.999% for wgpu. Bounds differed by at most one pixel. Five native tests, strict Clippy, formatting, Wasm generation, TypeScript, lint, workspace checks and the production build passed. Vite retained its existing size and client-directive warnings. Next work is P4 profiling and resource budgeting.
