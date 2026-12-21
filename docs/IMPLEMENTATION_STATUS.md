# 0.1.0-alpha.1 · Local implementation

| Area | Status | Evidence |
|---|---|---|
| P0 foundation | Verified | Cargo and Bun workspaces, JSON Schema, seeded math, looping and seek, native and Wasm builds |
| P1 runtime | Verified | genavfx-core, genavfx-wasm, @genavfx/core and @genavfx/three. Ten visible Chrome renders including Ember Arc, Frost Needle and Golden Ascension |
| P2 Studio | Implemented | Shared playground and editor in apps/studio. One procedural track, thumbnail search, inspector, seed, quality, two instances, scrub, history, local draft, PNG and JSON |
| P3 cross-engine proof | Verified | [PixiJS WebGL, native wgpu, sprite sheets and directional exports](guides/cross-engine.md) |
| P4 performance | Verified | [Quality policies and measurements](performance/quality.md) |
| P5 library and combat | Verified locally | [Catalog, choreography and attachment API](guides/combat.md) |
| Rendering laboratory | Verified locally | [Audit](audits/phase-02-audit.md), [20 primitives and five showcases](guides/laboratory.md), [browser measurements](performance/laboratory.md) |
| P6 onward | Planned | [Roadmap](../ROADMAP.md) |

Initial P0–P2 Windows verification passed Rust formatting, Clippy with warnings denied, four native tests, release Wasm, frozen Bun install, strict TypeScript declarations, Biome lint, four integration tests (195 assertions), Vite production and standalone builds. Tested both Vite development and production playback. Fixed a negative initial browser timestep and invalid numeric handle coercion.

Playwright in Chrome checked lit pixels for all ten effects, playback and stopping, two simultaneous instances with 1,200 particles, quality selection, seed edit, undo/redo, downloads, persisted seed, valid and invalid JSON imports and standalone file launch. No uncaught errors in the passing run. Manually inspected the first three effect captures. The smoke test regenerates test-results/studio.png and per-effect PNGs. Additional reduced-motion mobile preview and scrub checks ran locally.

See [performance](performance/baseline.md), [architecture](architecture/overview.md) and [limitations](KNOWN_ISSUES.md).

## Cross-engine verification

The live Three.js and PixiJS paths consume one borrowed Wasm stream copied for synchronized captures. Native wgpu samples the same Rust core directly. The independent PixiJS adapter uses WebGL and the native prototype runs offscreen. Studio retains its existing renderer. See the [capability matrix](guides/cross-engine.md).

- The three required documents produced 36 PNG frames from four times on three renderers. Compare RGB over black and alpha separately in 4 × 4 pixel blocks, summing absolute differences relative to total reference energy. Reject differences of 5% or more, bounds deltas above 5 pixels, blank frames, edge contact or static output. The test also checks for non-finite browser packets and stale Pixi pixels.
- Six full example sheets cover 396 cells. Another 40 cells exercise four and sixteen directions, bottom-left coordinates, custom pivots and premultiplied output. Raw RGBA encoding avoids browser canvas rounding. Two independent Ember Arc exports with SwiftShader produced identical PNGs.
- Six Bun tests passed with 213 assertions. Studio smoke remained green for ten presets. The visual tests run locally and the browser subset is configured for CI. The native path requires a compatible device. Hosted runners remain unverified.
- Captures and metrics regenerate under test-results/cross-engine and test-results/sheets. The comparison uses a fixed 7.5 × 6.25 view after the initial 6 × 5 camera cropped some particles. Atlas framing uses all sampled times and angles.
- Final local run used Chrome SwiftShader and NVIDIA GeForce RTX 2060 Vulkan (617.42). Peak relative color and alpha error against Three.js were 0.0029% and 0.0024% for PixiJS and 1.136% and 0.999% for wgpu. Bounds differed by at most one pixel. Five native tests, strict Clippy, formatting, Wasm generation, TypeScript, lint, workspace checks and the production build passed. Vite retained its existing size and client-directive warnings.

## Performance and quality

The Wasm runtime now pools instance slots, bounds work by priority and applies view-based culling and LOD. Three.js reuses strip topology and primes both shaders. Native wgpu uses one particle record per instance and one retained upload buffer. Studio adds automatic quality and a live inspector dashboard. See the [measured browser report](performance/browser-report.md).

- The first run in Chrome on an RTX 2060 at 640 × 360 with 100 overlapping effects measured 47.9 FPS on Ultra and 57.1 FPS on Auto. Auto used High for the 120 measured frames. Both used two draw calls. A repeat measured 56.7 FPS on Ultra and 60.0 FPS on Auto, which stayed on Ultra. Culling 90 offscreen effects measured 60.0 FPS in both runs.
- After preallocation, 100,000 spawns and destroys left Wasm and estimated geometry capacity unchanged. Retained JS heap rose 119,092 and 117,396 bytes after forced collection in the two runs. Geometry estimates fell to zero after trimming idle batches.
- Ten Rust tests, eight Bun tests, formatting, strict Clippy, lint, typechecking, build, Studio smoke, 36 cross-engine captures, export checks and GPU atlas eviction checks passed locally. Atlas decode plus upload took 40.7 ms in one software-rendered Chrome sample. Vite still warns about bundle size and Lucide directives.
- Dashboard capture is test-results/dashboard.png. No mobile measurements or multi-hour soak yet.

## Library and combat

Rust playback checks cover all 30 authored documents. Studio smoke compares the pixels of 30 decoded thumbnails and saves test-results/catalog.png. Chrome exercises six attacks in the standalone build, compares charge and travel frames, checks hit and block markers, verifies a three-target event sequence and loads embedded glTF and GLB. Captures are in test-results/combat. Cross-engine comparisons still cover the original three proof effects.
