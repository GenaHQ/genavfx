# 0.1.0-alpha.1 · Local implementation

| Area | Status | Evidence |
|---|---|---|
| P0 foundation | Verified | Cargo and Bun workspaces, JSON Schema, seeded math, looping and seek, native and Wasm builds |
| P1 runtime | Verified | genavfx-core, genavfx-wasm, @genavfx/core and @genavfx/three. Ten visible Chrome renders including Ember Arc, Frost Needle and Golden Ascension |
| P2 Studio | Implemented | Shared playground and editor in apps/studio. One procedural track, thumbnail search, inspector, seed, quality, two instances, scrub, history, local draft, PNG and JSON |
| P3 onward | Planned | [Roadmap](../ROADMAP.md) |

Local Windows verification passed Rust formatting, Clippy with warnings denied, four native tests, release Wasm, frozen Bun install, strict TypeScript declarations, Biome lint, four integration tests (195 assertions), Vite production and standalone builds. Tested both Vite development and production playback. Fixed a negative initial browser timestep and invalid numeric handle coercion.

Playwright in Chrome checked lit pixels for all ten effects, playback and stopping, two simultaneous instances with 1,200 particles, quality selection, seed edit, undo/redo, downloads, persisted seed, valid and invalid JSON imports and standalone file launch. No uncaught errors in the passing run. Manually inspected the first three effect captures. The smoke test regenerates test-results/studio.png and per-effect PNGs. Additional reduced-motion mobile preview and scrub checks ran locally.

See [performance](performance/baseline.md), [architecture](architecture/overview.md) and [limitations](KNOWN_ISSUES.md). Next cross-engine check should compare three shared documents in PixiJS and Three.js with identical times and seeds.
