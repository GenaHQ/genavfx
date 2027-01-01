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
| Gameplay particles | Verified locally | [Guide with measurements and limits](guides/particles.md), sixteen Rust tests, SDK tests, a browser test of the playground at desktop and phone width, and generated usage examples that run outside the repository |
| Water, plants and air | Verified locally | [Guide and limits](guides/planets.md), tests that apply every patch to the installed Three.js shaders, and a browser test of the playground that needs a moving picture without warnings |
| Strokes, paths and swarms | Verified locally | [Stroke guide](guides/strokes.md) and [swarm guide](guides/swarms.md) with their limits, integration tests of the strip, the effects, path emission and every swarm style, five Rust tests, and a browser test of the playground that draws a line with the mouse |
| Effects on moving parts | Verified locally | [Guide with measurements and limits](guides/attached-effects.md), eleven Rust tests, 32 SDK tests, a browser test of the playground in Chrome on one Windows computer with software rendering, and nine generated usage examples that type-check against the built packages, five of which run outside the repository. Not checked on phones or other browsers |
| Mechanical effects | Verified locally | [Guide with mapping and limits](guides/mechanical.md), [measurements](performance/mechanical.md), integration tests of every effect, seek and disposal, a browser test of the bench at desktop and phone width, and usage examples that are type-checked outside the repository |
| Temporal effects | Verified locally | [Guide with limits](guides/temporal-effects.md), [measurements](performance/temporal.md), integration tests of the event bridge and every effect, a browser test that reads pixels back after reverse, origin shifts and disposal, and usage examples that are type-checked outside the repository |
| Event effects | Verified locally | [Guide with limits](guides/event-effects.md), unit tests in Rust and TypeScript, a browser test that plays one round, compares it with reduced flash and disposes everything. All 80 presets gave the same packets, bit for bit, with the Wasm before and after the new fields. GPU time and phones were not measured |
| Skill effects | Verified locally | [Guide with limits](guides/skill-effects.md), [measurements](performance/skills.md), integration tests of pools, handles and seeds, a browser test that reads pixels back for every effect and quality, and usage examples that are type-checked outside the repository |
| Parcel effects | Verified locally | [Guide with measurements and limits](guides/parcel.md), integration tests that apply both patches in every order to the installed Three.js shaders, and a browser test that reads pixels back for closed, open, shaking and opening boxes and for disposal |
| Weather and projectile wakes | Verified locally | [Guide with limits](guides/weather.md), integration tests of seeds, wrapping, the scope, limits, the flash and disposal, and a browser test of the playground that needs a moving picture without warnings for all six entries and through the scope |
| Kick effects | Verified locally | [Guide with costs](guides/kick-effects.md), integration tests of every form, act and level of detail, and a browser test that reads pixels back for every form in every act and checks disposal |
| Summoned ultimates | Verified locally | [Combat guide](guides/combat.md), the checks and measurements under Summoned ultimates below, integration tests of all 33 forms, and the browser tests of the Studio, Combat, Scenes and Survival |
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

Rust playback checks cover all 30 authored documents. Studio smoke compares the pixels of 158 decoded thumbnails and saves test-results/catalog.png. Chrome exercises six attacks in the standalone build, compares charge and travel frames, checks hit and block markers, verifies a three-target event sequence and loads embedded glTF and GLB. Captures are in test-results/combat. Cross-engine comparisons still cover the original three proof effects.

## Character and minimal examples

The Character example loads a self-contained rigged GLB or glTF, finds its hand, head, chest, hip and foot bones by name and moves a catalog effect with the chosen bone. A second model can be imported as a weapon into one of its hands, and the effect can follow the end of that weapon. The effect either loops all the time or plays one pass each time the followed point moves faster than a chosen speed. It opens with a bundled character from Tripo Studio, described in the [asset terms](../ASSETS-LICENSE.md). The minimal examples show one preset in a host Three.js scene and in a PixiJS application. These checks ran on 2026-12-22 on one Windows 11 machine, except where another date is given.

- `node tests/character.mjs` passed against the standalone page in Chrome on 2026-12-24, with the bundled character as the sample. It covers the sample character, generated glTF and GLB files with Mixamo-style names, and rejection of unrigged and external files. For weapons it covers a generated model in either hand, the size, grip and turn controls, the weapon tip as an attachment point, rejection of external and empty files, and a change of character with and without a hand bone. For the swing trigger it covers a still clip, the time before, during and after a pass, a lower and a higher swing speed, a weapon in either hand, and the switch to On swing when a weapon is imported. Captures are in test-results/character.
- `bun test tests/integration/humanoid-anchors.test.ts` passed 5 tests of the bone naming rules, `bun test tests/integration/weapon-grip.test.ts` passed 3 tests of the starting grip and the weapon tip, and `bun test tests/integration/swing-detection.test.ts` passed 5 tests of when a swing starts and how long its pass lasts.
- `bun run test-examples` passed with 11,051 lit pixels for Three.js and 19,780 for PixiJS. The threshold is 3,000.
- The bundled character was first loaded by hand on 2026-12-22 as its original export: retopologized to 25,337 triangles and rigged with its Mixamo skeleton preset (65 joints, four clips, embedded textures, 8.8 MB). The standalone page resolved all seven anchors to `mixamorig` bones, listed the four clips and kept the effect on the hand through `cast_a_spell` and `slash`, without page errors. The bundled file has the same mesh, skeleton and motion. Its textures are 2048-pixel WebP images instead of JPEG images of up to 4096 pixels, which makes it 3.3 MB, and its clips are named Idle, Cast, Slash and Walk. The standalone page grew from 1.3 to 5.7 MB, and to 6.7 MB as part of the shared app.
- The same character held one real weapon by hand on the same day: a fan from Tripo Studio, retopologized to 23,055 triangles, with embedded 2K textures and no skeleton (4.6 MB). With Grip X 0.85, Turn Y 180 and Size 0.7 the pivot stayed in the right hand through `idle`, `slash` and `cast_a_spell`, and the effect at Weapon tip came from the arc of the fan, without page errors. One capture in an earlier run timed out and did not recur in three repeats. The fan is not in the repository.
- The same pair was checked with Trigger on On swing at the starting speed of 3 and the effect Ember Arc, whose pass lasts 3 s, sampling the standalone page every 0.25 s. In `slash` (6.58 s) the effect was on screen from 2.00 s to 4.75 s, which is the pass that starts at the main cut. In `cast_a_spell` it was on screen at every sampled time, because its swings are less than 3 s apart and the last pass continues into the next loop. In `walk` and `idle` it never appeared. There were no page errors.
- No model exported from Mixamo itself, VRoid or Unreal has been tested.

## Shared page frame

Lab, VFX, Combat, Scenes, Survival and Character use one layout from [workspace-frame.css](../apps/studio/src/workspace-frame.css) and one color scheme from [ink-and-flame-skin.css](../apps/studio/src/ink-and-flame-skin.css). These checks ran on 2026-12-23 against the standalone pages in Chrome on one Windows 11 machine.

- `node tests/workspaces.mjs` passed. It opens all six pages through the workspace tabs and finds no sideways scrolling at widths from 320 to 820 pixels. Scenes is opened there but not resized.
- `node tests/workspace-panels.mjs` passed. It folds and reopens the panels of Lab, VFX, Combat, Scenes and Survival at 1366 and 320 pixels.
- All six pages were also compared by eye in captures at 1440, 1024 and 390 pixels.
- On 2026-12-24 Combat and Character moved from their own packages into the React app of the other four. Before and after were compared in 40 pairs of captures at 1440, 1024, 700 and 390 pixels. The largest difference was 0.59% of the pixels, from the shared button icons. `node tests/combat.mjs`, `node tests/combo.mjs`, `node tests/fight-plans.mjs` and `node tests/character.mjs` passed against the new files, as did the two tests above.
- `node tests/survival-damage.mjs` failed once that day while other tests were running and passed alone. It reads the damage labels right after Play again, before the next frame hides the old ones.
- The website folder from `node tools/site.mjs` was served with `wrangler dev` on the same day. All six paths opened in Chrome with the right title and current tab, without errors or requests to other hosts.
- The folder was then published to https://vfx.quickplaynow.com with `wrangler deploy`. All six paths opened there over HTTPS in Chrome without errors. Cloudflare adds its Web Analytics script to pages on this domain, so the hosted pages load one script from `static.cloudflareinsights.com`; the built files do not contain it. Plain HTTP answers without a redirect to HTTPS.
- Later that day the workspaces began to change inside the open page. Before, a change on the published site took 0.6 to 1.7 s and requested the document and 13 to 17 files again each time. The new version was published the same day. There the first change to each workspace took 0.1 to 1.2 s and every later one 0.1 to 0.3 s, without a new document or another request for a file of the site. The analytics script still sends two reports for each change. The times come from one run before and one after, in headless Chrome, from the click until the page of the workspace is in place. All six paths answer with their own title, files under `assets/` are cached for a year, and a missing file or an unknown address answers 404.
- `node tests/workspace-switching.mjs` passed. It goes through the menu three times and covers the chooser, Back and Forward, quick clicks in a row, the keyboard, Ctrl+click, a slow download and a file that is gone. It finds one document, one frame loop per workspace and no WebGL context warning. Over eight rounds the JavaScript heap grew from 10.0 to 11.4 MB and the number of page elements stayed the same.
- `node tests/survival-damage.mjs` failed again while the machine was busy, on the first hit as well as after Play again. The version before the change failed on the first hit in the same way when both ran side by side, and the new one then passed twice.
- Leaving the Lab for another workspace still drops a composition that was not saved, without asking.
- No other browser, no physical phone and no screen reader was tested.

## Festival presets

Fifteen particle presets and the emitter field `offset` were checked on 2026-12-31 on one Windows 11 machine with a GeForce RTX 2060, while other programs kept its processor busy.

- `bun test tests/integration` passed with 319 tests. The eleven in `festival-presets.test.ts` check every preset against the schema and Rust, its length or its loop, its most particles at once, equal output for equal seeds and one color for all parts. They also check that a shell opens where its spark ends at four strengths and scales, the reach of the sound wave, the circle of the stars, the sphere of the shield, that the parts of a lantern stay together in wind, and that petals follow the wind.
- `cargo test`, `cargo clippy` and `cargo doc` passed for the workspace, and the Wasm module was rebuilt. `node tests/particles.mjs` and `bun run test-packages` passed.
- `node tests/visual/particle-sheets.mjs` draws each preset at three to five moments with `ParticleView` in Chrome on the graphics card, by day or by night. All fifteen were looked at in both lights and saved under test-results/particle-sheets.
- `node tests/browser.mjs` passed twice, the second time on 2027-01-01, and failed three times while the processor was at 90 to 100%: twice the software-rendered library took longer than the 30 s limit, and once the picture after a full turn of the camera differed slightly too much. Loading that library took 2.4 to 6.6 s in four measurements, against 2.9 to 5.5 s without the new presets.
- Joined with the event effects on 2027-01-01, 338 integration tests and all Rust tests passed and the fifteen contact sheets came out byte for byte the same. `node tests/particles.mjs` failed once and passed once: it waits in real time, and on a processor at 100% it caught `coin-pop`, which lasts 0.4 s, only at its end.
- No phone and no other browser was tested, and the time that the effects take on the graphics card was not measured.

## Summoned ultimates

33 ultimates are sculpted in code under `packages/three/src/summon`, without imported models or textures. Combat, Survival, the scenes Celestial Court and Astral Altar, and the Effects library of the Studio share them. These checks of the first seven ran on 2026-12-24 in Chrome on one Windows 11 machine with a GeForce RTX 2060.

- `bun test tests/integration` passed with 215 tests. The new ones draw every form from both sides, on a miss and in a clash, and get exactly the same matrices and uniforms after a seek. They also check for finite unit normals, valid triangles and fewer than 150,000 vertices for each ultimate.
- `node tests/combat.mjs`, `node tests/combo.mjs`, `node tests/fight-plans.mjs`, `node tests/survival.mjs`, `node tests/survival-damage.mjs`, `node tests/scenes.mjs` and `node tests/browser.mjs` passed against the built pages. The Scenes test compares pixels of the new scene after a seek. The Studio test does the same for each of the seven forms.
- The pixel comparisons after a seek use the software rasterizer, where every form is identical. On the GeForce card two draws of the same moment with identical WebGL commands differ in up to about 1,000 pixels by at most 33 of 255 levels, because the depth pass and the color pass do not always round alike.
- Every form was looked at in captures of Training, both clashes of its sample plan, its act in Celestial Court and a Survival cast. Evolved Survival casts were captured with the evolution forced in the test page, not reached by playing.
- `cargo test`, `cargo clippy` and `cargo doc` passed for the workspace, and the Wasm module was rebuilt. In Survival, Imperial Dragon, Dharma Colossus and Myriad Swords hit along a line and the other four hit an area. Their damage and cooldown are those of the other ultimates.
- `node tests/particles.mjs` and `node tests/drawing.mjs` each failed once while other programs kept the processor at 100%, because a short effect was over before it was sampled. Both passed when run again. For the same reason two tests of attached particles went past the 5 s limit of `bun test` in two runs. They pass when nothing else is running.
- After `main` with the skill and parcel effects was merged in, the Wasm module was rebuilt from both sets of Rust sources. `bun test tests/integration` then passed with 244 tests, `cargo test` and `cargo clippy` passed, and so did every browser test. `node tests/survival-damage.mjs` failed once and passed when run again: it counts the damage numbers right after **Play again**, and they are hidden one frame later.

Cost of one Combat frame at 990 × 758 pixels, from 60 frames across each clip:

| Ultimate | JavaScript, median / 95th percentile | Graphics card, median / 95th percentile |
|---|---|---|
| Thunder Dragon (earlier) | 3.4 / 5.1 ms | 1.1 / 2.5 ms |
| Phoenix Rebirth (earlier) | 2.7 / 5.0 ms | 1.1 / 2.0 ms |
| Imperial Dragon | 3.1 / 4.3 ms | 0.8 / 1.2 ms |
| Vermilion Phoenix | 3.0 / 4.5 ms | 0.9 / 1.0 ms |
| White Tiger | 3.2 / 4.2 ms | 3.4 / 4.9 ms |
| Black Tortoise | 3.5 / 5.4 ms | 1.9 / 2.8 ms |
| Dharma Colossus | 3.1 / 5.4 ms | 2.0 / 3.6 ms |
| Myriad Swords | 3.6 / 5.3 ms | 1.6 / 2.4 ms |
| Buddha Palm | 3.0 / 4.2 ms | 1.7 / 2.3 ms |

The White Tiger costs the most because its fur is drawn in 14 layers. Celestial Court played at 60 frames per second at 1328 × 766 pixels, with a median of 16.5 ms on the graphics card. The earlier scene Samurai Duel took 16.6 ms in the same run. In the Studio all seven forms played at 60 frames per second with no frame above 33 ms.

Building the forms takes longer than drawing them. Loading the Dharma Colossus plan held the page for 0.4 and 1.3 s and loading the White Tiger plan for 0.5 and 1.7 s. Neither had a frame above 0.1 s during playback. In the Studio the first choice of a form took 0.3 to 2.0 s. In Survival the first cast had frames of up to 0.2 s. Other programs were using the processor during these measurements, so the times are upper estimates.

### Mythic forms, dragon palms and Astral Altar

Eight more forms, eighteen palms that call dragons and the tenth scene, Astral Altar, followed on the same day. They were checked in the same browser on the same machine.

- `bun test tests/integration` passed with 270 tests. The tests of the forms now cover all 33. The test that plays every pair of ultimates in a clash grew from 21 by 21 to 47 by 47 pairs, so its time limit is 90 s.
- `node tests/browser.mjs`, `node tests/combat.mjs`, `node tests/combo.mjs`, `node tests/fight-plans.mjs`, `node tests/scenes.mjs`, `node tests/survival.mjs`, `node tests/survival-damage.mjs`, `node tests/workspaces.mjs` and `node tests/workspace-switching.mjs` passed against the built pages. The Studio test draws all 33 forms and compares pixels after a seek for fifteen of them and for three dragon palms, which share one dragon.
- The 21 earlier ultimates did not change. At 1,134 moments, from both sides, on a hit, on a miss and in a clash, their matrices, counts, instance data and uniforms equal those of the version before.
- Every new ultimate was looked at in Combat and in its library picture. The acts of Astral Altar, five clashes, six dodged ultimates, and Survival casts of the eight forms and eight of the palms were looked at as well. The storm of Heavenly Tribulation hid the ground from the high camera of Survival, so its clouds now thin out when seen from above.
- `cargo fmt`, `cargo clippy` and `cargo test` passed, and the Wasm module was rebuilt. In Survival, Kun Peng, Nine-Leaf Sword and the Repentant, Field, Wild Goose, River, Coiling, Waning, Warring, Frost and Ram Horn palms hit along a line. The others hit an area. Six Realms Wheel, Bell of Ages, Divine Willow and the Cloud and Frost palms also slow, and Six Realms Wheel pulls. Damage and cooldown are those of the other ultimates.

Cost of one Combat frame, measured as above while other programs kept the processor at 100%. White Tiger from the same run is there for comparison:

| Ultimate | JavaScript, median / 95th percentile | Graphics card, median / 95th percentile |
|---|---|---|
| White Tiger (earlier) | 2.9 / 6.1 ms | 3.8 / 5.8 ms |
| Kun Peng | 3.5 / 7.0 ms | 2.4 / 8.3 ms |
| Thunder Suanni | 2.8 / 4.9 ms | 4.7 / 6.0 ms |
| Six Realms Wheel | 2.9 / 5.6 ms | 2.9 / 6.2 ms |
| Bell of Ages | 2.9 / 7.1 ms | 2.9 / 6.5 ms |
| Nine-Leaf Sword | 3.4 / 5.6 ms | 3.2 / 6.6 ms |
| Mirrored Selves | 4.2 / 5.8 ms | 2.2 / 4.1 ms |
| Divine Willow | 5.5 / 8.1 ms | 4.3 / 14.8 ms |
| Heavenly Tribulation | 3.6 / 6.6 ms | 1.8 / 3.8 ms |
| Six Dragon Palm | 4.5 / 8.0 ms | 2.5 / 3.8 ms |
| River Dragon Palm | 4.1 / 10.0 ms | 2.5 / 5.3 ms |
| Cloud Dragon Palm | 3.9 / 7.0 ms | 2.2 / 5.2 ms |
| Warring Dragon Palm | 4.1 / 7.2 ms | 1.9 / 5.1 ms |
| Frost Dragon Palm | 3.9 / 6.5 ms | 2.2 / 4.0 ms |
| Repentant Dragon Palm | 3.8 / 6.2 ms | 2.3 / 4.7 ms |

The other twelve palms were not measured one by one. In the Studio the first choice of a new form held the page for 0.2 to 0.8 s, and then it played at 58 to 60 frames per second.

Astral Altar builds twelve forms when it opens. With shaders that no cache had seen, the first two seconds stuttered, with single frames of up to 0.6 s, and from then on the scene played at 54 to 60 frames per second. The scene clock moves at most 0.1 s per frame, so a stall delays the opening and does not skip it. Two runs directly after the source files had changed, with the processor at 100%, stuttered for up to 22 s. That did not happen again in the next two runs.

## Lab editing

New, rename, undo, the stage tools and the question about unsaved changes are described in the [Lab guide](guides/laboratory.md). These checks ran on 2026-12-23 in Chrome on one Windows 11 machine.

- `node tests/lab-editing.mjs` passed against the built Studio. It moves, scales and rotates a layer with the handles, undoes each drag in one step, selects layers by clicking at one and two pixels per point, and checks the controls at widths of 1366, 1024, 390 and 320 pixels.
- `bun test tests/integration` passed with 47 tests. Five of them cover the undo history and check that the Rust simulation places a layer where Three.js draws its handles.
- `node tests/lab-ui.mjs`, `node tests/laboratory.mjs`, `node tests/workspaces.mjs`, `node tests/workspace-panels.mjs` and `node tests/browser.mjs` passed after the change.
- The handles were driven with a mouse only. Touch input, other browsers and screen readers were not tested.
- The handles, picking and `ground` in `@genavfx/three/lab` are not in the published 0.1.0-alpha.1 package.

The library was added on 2026-12-24 and checked the same day on the same machine.

- `node tests/lab-library.mjs` passed against the built Studio. It adds items by click and by dragging them to the stage and the timeline, and compares where they land with the pointer. It also covers the search, the limit of 64 layers, undo, the arrow keys on the tabs, and the controls at widths of 1366, 1024, 390 and 320 pixels.
- For My FX it covers saving, updating, deleting and restoring, a second page that reads the stored list, stored entries that are not valid, and a browser that refuses to store.
- `bun test tests/integration` passed with 56 tests. Nine of them cover the library sections and how an item is inserted, including that the Rust runtime accepts every inserted showcase.
- Dragging was driven with a mouse only. Browsers do not start this kind of drag from touch everywhere, so on a phone a tap adds the item.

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
