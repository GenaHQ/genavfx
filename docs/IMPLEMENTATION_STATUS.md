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
| Character example | Verified locally | [Bone attachment guide and limitations](guides/character.md) |
| Minimal integrations | Verified locally | [Three.js](../examples/three-minimal/src/main.ts) and [PixiJS](../examples/pixi-minimal/src/main.ts) |
| Gameplay particles | Verified locally | [Guide with measurements and limits](guides/particles.md), fifteen Rust tests, SDK tests, a browser test of the playground at desktop and phone width, and generated usage examples that run outside the repository |
| Water, plants and air | Verified locally | [Guide and limits](guides/planets.md), tests that apply every patch to the installed Three.js shaders, and a browser test of the playground that needs a moving picture without warnings |
| Strokes, paths and swarms | Verified locally | [Stroke guide](guides/strokes.md) and [swarm guide](guides/swarms.md) with their limits, integration tests of the strip, the effects, path emission and every swarm style, five Rust tests, and a browser test of the playground that draws a line with the mouse |
| Mechanical effects | Verified locally | [Guide with mapping and limits](guides/mechanical.md), [measurements](performance/mechanical.md), integration tests of every effect, seek and disposal, a browser test of the bench at desktop and phone width, and usage examples that are type-checked outside the repository |
| Temporal effects | Verified locally | [Guide with limits](guides/temporal-effects.md), [measurements](performance/temporal.md), integration tests of the event bridge and every effect, a browser test that reads pixels back after reverse, origin shifts and disposal, and usage examples that are type-checked outside the repository |
| P6 onward | Planned | [Roadmap](../ROADMAP.md) |

Initial P0–P2 Windows verification passed Rust formatting, Clippy with warnings denied, four native tests, release Wasm, frozen Bun install, strict TypeScript declarations, Biome lint, four integration tests (195 assertions), Vite production and standalone builds. Tested both Vite development and production playback. Fixed a negative initial browser timestep and invalid numeric handle coercion.

Playwright in Chrome checked lit pixels for all ten effects, playback and stopping, two simultaneous instances with 1,200 particles, quality selection, seed edit, undo/redo, downloads, persisted seed, valid and invalid JSON imports and standalone file launch. No uncaught errors in the passing run. Manually inspected the first three effect captures. The smoke test regenerates test-results/studio.png and per-effect PNGs. Additional reduced-motion mobile preview and scrub checks ran locally.

See [performance](performance/baseline.md), [architecture](architecture/overview.md) and [limitations](KNOWN_ISSUES.md).

## Cross-engine verification

The live Three.js and PixiJS paths consume one borrowed Wasm stream copied for synchronized captures. Native wgpu samples the same Rust core directly. The independent PixiJS adapter uses WebGL and the native prototype runs offscreen. Studio retains its existing renderer. See the [capability matrix](guides/cross-engine.md).

- The three required documents produced 36 PNG frames from four times on three renderers. Compare RGB over black and alpha separately in 4 × 4 pixel blocks, summing absolute differences relative to total reference energy. Reject differences of 5% or more, bounds deltas above 5 pixels, blank frames, edge contact or static output. The test also checks for non-finite browser packets and stale Pixi pixels.
- Six full example sheets cover 396 cells. Another 40 cells exercise four and sixteen directions, bottom-left coordinates, custom pivots and premultiplied output. Raw RGBA encoding avoids browser canvas rounding. Two independent Ember Arc exports with SwiftShader produced identical PNGs.
- Six Bun tests passed with 213 assertions. Studio smoke remained green for ten presets. The visual tests run locally, and CI runs only the Studio smoke test in a browser. The native path requires a compatible device. The other browser tests passed on a GitHub-hosted runner on 2026-12-22, before they were removed from CI.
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

## Character and minimal examples

The Character example loads a self-contained rigged GLB or glTF, finds its hand, head, chest, hip and foot bones by name and moves a catalog effect with the chosen bone. A second model can be imported as a weapon into one of its hands, and the effect can follow the end of that weapon. The effect either loops all the time or plays one pass each time the followed point moves faster than a chosen speed. Its sample human is built in code. The minimal examples show one preset in a host Three.js scene and in a PixiJS application. These checks ran on 2026-12-22 on one Windows 11 machine.

- `node tests/character.mjs` passed against the standalone page in Chrome. It covers the sample character, generated glTF and GLB files with Mixamo-style names, and rejection of unrigged and external files. For weapons it covers a generated model in either hand, the size, grip and turn controls, the weapon tip as an attachment point, rejection of external and empty files, and a change of character with and without a hand bone. For the swing trigger it covers a still clip, the time before, during and after a pass, a lower swing speed, a weapon in the resting hand, and the switch to On swing when a weapon is imported. Captures are in test-results/character.
- `bun test tests/integration/humanoid-anchors.test.ts` passed 5 tests of the bone naming rules, `bun test tests/integration/weapon-grip.test.ts` passed 3 tests of the starting grip and the weapon tip, and `bun test tests/integration/swing-detection.test.ts` passed 5 tests of when a swing starts and how long its pass lasts.
- `bun run test-examples` passed with 11,051 lit pixels for Three.js and 19,780 for PixiJS. The threshold is 3,000.
- One real export was loaded by hand on 2026-12-22: a character from Tripo Studio, retopologized to 25,337 triangles and rigged with its Mixamo skeleton preset (65 joints, four clips, embedded textures, 8.8 MB). The standalone page resolved all seven anchors to `mixamorig` bones, listed the four clips and kept the effect on the hand through `cast_a_spell` and `slash`, without page errors. This is a manual check with captures, not part of the automated test, and the model is not in the repository.
- The same character held one real weapon by hand on the same day: a fan from Tripo Studio, retopologized to 23,055 triangles, with embedded 2K textures and no skeleton (4.6 MB). With Grip X 0.85, Turn Y 180 and Size 0.7 the pivot stayed in the right hand through `idle`, `slash` and `cast_a_spell`, and the effect at Weapon tip came from the arc of the fan, without page errors. One capture in an earlier run timed out and did not recur in three repeats. The fan is not in the repository either.
- The same pair was checked with Trigger on On swing at the starting speed of 3 and the effect Ember Arc, whose pass lasts 3 s, sampling the standalone page every 0.25 s. In `slash` (6.58 s) the effect was on screen from 2.00 s to 4.75 s, which is the pass that starts at the main cut. In `cast_a_spell` it was on screen at every sampled time, because its swings are less than 3 s apart and the last pass continues into the next loop. In `walk` and `idle` it never appeared. There were no page errors.
- No model exported from Mixamo itself, VRoid or Unreal has been tested.

## Generated Wasm and native renderer

The generated glue in packages/core/src/generated is meant to be committed, so TypeScript work needs no Rust toolchain. `bun run wasm` rebuilds it and records a fingerprint of the Rust sources. `node tools/wasm-stamp.mjs --check` compares the two. These checks ran on 2026-12-22 on the same machine.

- `cargo test --locked --workspace` passed. `cargo doc` passed with warnings denied.
- The native renderer moved to wgpu 31.0.1 and png 0.18.1. Twelve proof frames were pixel-identical before and after on Vulkan. Linux and macOS remain untested.
- The Verify workflow passed on GitHub-hosted Ubuntu, Windows and macOS runners on 2026-12-22. The Pages workflow ran on 2026-12-22 and published the standalone pages at https://genahq.github.io/genavfx/. Studio, Lab, Scenes, Survival, Combat and Character were each opened there once, in a Chromium browser on one Windows machine, and drew their scene without console errors. The Release workflow has not run.

## Installable SDK packages

`bun run build-packages` writes each of the five SDK packages to dist/npm with ES modules, type declarations and, for core, the Wasm binary. On 2026-12-23 all five were published on npm as 0.1.0-alpha.1 from commit 8f9a0a0, by hand and without npm provenance.

- `bun run test-packages` passed. It installed the built folders in a project outside the repository, type-checked against the shipped declarations, bundled with Vite and rendered 11,056 lit pixels with Three.js and 19,775 with PixiJS, each after loading the packaged Wasm file.
- The recorder, combat, Lab and Scenes entry points are type-checked in that project but not run in the browser.
- On 2026-12-23 the published packages were installed from npm with Bun in a new project outside the repository on one Windows machine. Every installed file was identical to the local build. The two minimal examples and the README samples type-checked, and both examples rendered in Chrome: 10,852 lit pixels with Three.js and 19,979 with PixiJS.
- Each package has its own README. Core's package carries the notices of the Rust crates and the Rust standard library compiled into its Wasm.

## Full local run

On 2026-12-22, on one Windows 11 machine with Chrome, these passed: `cargo fmt --all --check`, `cargo clippy` with warnings denied, `cargo test` (21 tests), `cargo doc` with warnings denied, `bun x tsc`, `bun run lint`, `bun run test` (30 tests), `node tools/wasm-stamp.mjs --check`, `bun run build`, `bun run build-examples`, `bun run build-packages`, `node tools/check-workspace.mjs`, `bun run smoke`, `bun run test-workspaces`, `bun run test-lab`, `bun run test-combat`, `bun run test-character`, `bun run test-examples`, `bun run test-packages`, `bun run compare` including native wgpu, and `bun run test-sheets`.

One check did not pass in that run: `bun run format` reported `examples/three-combat/src/combat.css` and `packages/core/src/index.ts`, which were being edited at the time. `bun run test-workspaces` failed in its Scenes half while those scenes were being changed and passed once they settled.
