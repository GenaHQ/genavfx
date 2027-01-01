<p align="center"><img src="docs/media/logo.webp" alt="GenaVFX" width="220"></p>

# GenaVFX

**Create Once. Render Anywhere.** · 0.1.0-alpha.1 · [Tiếng Việt](README.vi.md) · [简体中文](README.zh.md) · [Live demo](https://vfx.quickplaynow.com/)

GenaVFX is a local procedural VFX runtime with a Studio for browsing and tuning effects. Thirty original presets run through one Rust simulation compiled to WebAssembly. The simulation outputs plain numeric packets, so the same effect plays in Three.js, in PixiJS and in an offscreen native wgpu prototype, or exports as a transparent sprite sheet. Everything runs on your machine, without a service, an account or telemetry. This is pre-release software. The SDK packages are [on npm](https://www.npmjs.com/~genavfx) as an alpha.

<p align="center"><img src="docs/media/showcase-hero.webp" alt="Four summoned ultimates in the Scenes workspace: a dragon of fire flies across a temple court at an armored hero, a phoenix swoops out of a pillar of fire, a great bird stoops between a sun and a moon above a ring of rune stones, and a white tiger leaps over its caster" width="100%"></p>

## Effects in motion

Every clip here is recorded from the apps and examples in this repository.

### Summoned ultimates

33 ultimates call a form that is sculpted in code, with its own bones and surface shaders. The scenes Celestial Court and Astral Altar show 19 of them in duels, either fighter can cast them in Combat, and the Effects library of the Studio plays them without fighters. The [Combat guide](docs/guides/combat.md) describes all 33.

| Myriad Swords | Black Tortoise | Thunder Suanni |
|:-:|:-:|:-:|
| ![Myriad Swords: rings of swords form behind the caster in a temple court and pour onto the target](docs/media/showcase-myriad-swords.webp) | ![Black Tortoise: a green tortoise with a snake on its shell walks across the temple court toward the other hero](docs/media/showcase-black-tortoise.webp) | ![Thunder Suanni: a golden lion gallops across a ring of rune stones under the stars](docs/media/showcase-thunder-suanni.webp) |
| **Divine Willow** | **Six Realms Wheel** | **Heavenly Tribulation** |
| ![Divine Willow: a willow with glowing shoots rises over the target](docs/media/showcase-divine-willow.webp) | ![Six Realms Wheel: floating worlds turn on a chained wheel around the target](docs/media/showcase-six-realms-wheel.webp) | ![Heavenly Tribulation: a storm opens above the target and lightning comes down](docs/media/showcase-heavenly-tribulation.webp) |

### Workspaces

| Studio | [Combat](docs/guides/combat.md) | Survival |
|:-:|:-:|:-:|
| ![Studio: summoned forms play one after another in the viewport, chosen from the effect library below it](docs/media/showcase-studio.webp) | ![Combat in Cinema: a dragon and a phoenix of fire meet between two fighters](docs/media/showcase-combat.webp) | ![Survival: a hero casts the Imperial Dragon ultimate among enemies in the arena, seen from above](docs/media/showcase-survival.webp) |
| Browse and play 158 effects | 59 techniques, combos and editable Fight Plans | Six heroes, 47 ultimates and six waves |

![GenaVFX Studio with the Ember Arc fire effect in the viewport, the timeline below it and the effect catalog along the bottom](docs/media/studio.jpg)

| Lab editor | Character example |
|---|---|
| ![Lab editing the Celestial Rebirth showcase: the library on the left, layered magic circles and a glowing dome in the center, layer properties on the right](docs/media/lab-editor.jpg) | ![Character example: a 3D character in a wide hat and layered clothes thrusts its right hand forward while the Ember Arc effect follows the hand](docs/media/character.jpg) |

![Contact sheet of the five Lab showcases, one per row, each sampled at 10, 30, 50, 70 and 90 percent of its timeline: Solar Rupture, Glacial Judgment, Tempest Fang, Astral Singularity and Celestial Rebirth](docs/media/lab-showcases.jpg)

### Examples

Each example is a small app for one family of effects. The table under **Apps and examples** lists what each one shows and how to run it.

| [Skills](docs/guides/skill-effects.md) | [Parcel](docs/guides/parcel.md) | [Temporal](docs/guides/temporal-effects.md) | [Mechanical](docs/guides/mechanical.md) |
|:-:|:-:|:-:|:-:|
| ![Skills: combat effects go off in a crowded fight on a green field, seen from above](docs/media/showcase-skills.webp) | ![Parcel: a pile of cardboard parcels opens and then turns to glass](docs/media/showcase-parcel.webp) | ![Temporal: a rider speeds along a track through a ring portal, with speed streaks](docs/media/showcase-temporal.webp) | ![Mechanical: the sequence of effects runs on a bench](docs/media/showcase-mechanical.webp) |
| **[Attached effects](docs/guides/attached-effects.md)** | **[Planet](docs/guides/planets.md)** | **[Drawing](docs/guides/strokes.md)** | **[Particles](docs/guides/particles.md)** |
| ![Attached effects: a plume follows a spinning nozzle, then arcs jump between two moving points](docs/media/showcase-attached.webp) | ![Planet: a small planet with a moving ocean, then a waterfall](docs/media/showcase-planet.webp) | ![Drawing: a rune draws itself in glowing ink, then butterflies fly along a path](docs/media/showcase-drawing.webp) | ![Particles: particle presets play in a small room that turns](docs/media/showcase-particles.webp) |

## Try it

You need [Bun](https://bun.sh) 1.5.0, Node 24 and Chrome. Rust is not required, because the generated WebAssembly files are part of the repository.

```sh
bun install --frozen-lockfile
bun run dev
```

Visit http://localhost:4285 and stop with Ctrl+C.

To get standalone HTML files, run `bun run build`. Each file contains its scripts, shaders, presets and Wasm, and opens directly in Chrome without a server. Third-party notices are embedded in each file and also written to a text file beside it. If Cargo is not installed during the build, those notices are marked incomplete and the files must not be redistributed. See [third-party notices](THIRD_PARTY.md).

### Apps and examples

| Name | What it shows | Development command | Standalone file after `bun run build` |
|---|---|---|---|
| Studio | Browse and play 158 effects, export 125 of them and tune the 30 layered ones | `bun run dev`, then [/](http://localhost:4285) | `apps/studio/dist/GenaVFX.html` |
| [Lab](docs/guides/laboratory.md) | Compose layers from 20 primitives, with five showcases | `bun run dev`, then [/lab](http://localhost:4285/lab) | `apps/studio/dist/GenaVFX-Lab.html` |
| Scenes | Ten original animated scenes with authored cameras | `bun run dev`, then [/scenes](http://localhost:4285/scenes) | `apps/studio/dist/GenaVFX-Scenes.html` |
| Survival | Survive six waves | `bun run dev`, then [/survival](http://localhost:4285/survival) | `apps/studio/dist/GenaVFX-Survival.html` |
| [Combat](docs/guides/combat.md) | Attacks, combos and editable Fight Plans | `bun run dev`, then [/combat](http://localhost:4285/combat) | `apps/studio/dist/GenaVFX-Combat.html` |
| [Character](docs/guides/character.md) | Attach an effect to a bone of your own rigged GLB or glTF, or to a weapon in its hand | `bun run dev`, then [/character](http://localhost:4285/character) | `apps/studio/dist/GenaVFX-Character.html` |
| [Particles](docs/guides/particles.md) | Gameplay effects: play, tune and edit 95 particle presets, and watch them in a room that turns | `bun run particles` (port 4291) | None. `bun run build-examples` makes a regular web build |
| [Planet](docs/guides/planets.md) | Ocean, rivers, waterfall, swaying and growing plants, clouds, halo, light beam and particles on a small planet, with sliders | `bun run planet` (port 4292) | None. `bun run build-examples` makes a regular web build |
| [Drawing](docs/guides/strokes.md) | Live ink, caps, dashes, reveal, dissolve, rune, laser, effects along a path, and [swarms](docs/guides/swarms.md) of butterflies, fish and fireflies | `bun run drawing` (port 4293) | None. `bun run build-examples` makes a regular web build |
| [Attached effects](docs/guides/attached-effects.md) | Effects on moving parts: a plume on a spinning nozzle, sockets that are swapped, contact puffs, a bubble wake and arcs between two moving points | `bun run attached` (port 4297) | None. `bun run build-examples` makes a regular web build |
| [Mechanical](docs/guides/mechanical.md) | Impacts by material, path pulses, spring, bell, airflow, magnetic field, light beam, splash, wake and trail on a bench, with a sequence that can be sought and slowed down | `bun run mechanical` (port 4294) | None. `bun run build-examples` makes a regular web build |
| [Temporal](docs/guides/temporal-effects.md) | Speed streaks, ribbon, dash, afterimages, clock fragments, portals, breaking ground, outfit sweep, foot dust and air around a ride that can be reversed, sought and shifted | `bun run temporal` (port 4296) | None. `bun run build-examples` makes a regular web build |
| [Skills](docs/guides/skill-effects.md) | Combat effects seen from above: slashes, rings, lightning, impacts, fire, frost, beams, projectiles, ground fields, shields, warnings and auras, one at a time or in a crowded fight | `bun run skills` (port 4298) | None. `bun run build-examples` makes a regular web build |
| [Parcel](docs/guides/parcel.md) | A pile of cardboard parcels that turns to glass, shakes and opens, with scraps, tape, foam peanuts, hearts and paw prints | `bun run parcel` (port 4299) | None. `bun run build-examples` makes a regular web build |
| [Weather](docs/guides/weather.md) | Rain, snow, dust and leaves around a camera, with a room that stays dry and a scope, lightning, and the wake of a fast projectile | `bun run weather` (port 4300) | None. `bun run build-examples` makes a regular web build |
| [Kicks](docs/guides/kick-effects.md) | Twenty-one creatures and other forms for a ball game: an ox of lava, a golden carp, a wall of game tiles, a sleeping tiger and more | `bun run kicks` (port 4301) | None. `bun run build-examples` makes a regular web build |
| [Events](docs/guides/event-effects.md) | A runner with a burning fuse dashes away: a timed sequence, a mesh shockwave, animated atlas sprites, silhouettes of a skinned mesh and an adaptive budget | `bun run events` (port 4302) | None. `bun run build-examples` makes a regular web build |
| [three-minimal](examples/three-minimal/src/main.ts) | Smallest Three.js integration | `bun x vite examples/three-minimal` | None. `bun run build-examples` makes a regular web build |
| [pixi-minimal](examples/pixi-minimal/src/main.ts) | Smallest PixiJS integration | `bun x vite examples/pixi-minimal` | None. `bun run build-examples` makes a regular web build |

Select the GenaVFX logo in any workspace for the workspace chooser. The workspace tabs link Lab, VFX (the Studio), Combat, Scenes, Survival and Character. Offline, each HTML file runs independently, but keep the files in one folder for links between them.

### Studio

- Use **Effects** to browse the catalog by name, tag or category. Try Ember Arc, Frost Needle or Golden Ascension.
- Open **Tune** to change color, intensity, emission and seed, or to add a second instance. Scroll the panel to Performance for live frame percentiles, simulation and rendering costs, instance counts and memory.
- Drag the preview to orbit 360°, right-drag to pan and scroll to zoom. Pause and scrub to inspect single frames.
- Select Auto to adapt quality to frame time.
- Export JSON before switching machines or clearing browser storage. Autosave is a single browser-local draft, and storage for files opened from disk varies by browser.
- **Grid** toggles a viewport backdrop. It is omitted from transparent PNG captures.

To make room for the preview, collapse **Library**, **Properties** or the timeline in Lab. In VFX use **Effects** and **Tune**, with **Detailed metrics** inside Tune. **Tools** hides Combat controls, the camera button above a scene hides its camera controls, and **Loadout** hides Survival setup. Reopening a panel keeps its current selections.

### Lab

Start an empty composition with **New**, then click items in the **Library** or drag them to the preview or the timeline. It offers the five showcases as presets, the 20 primitives, the single layers of the showcases and your own compositions under **My FX**. Select, move, rotate and scale layers on the preview with the tools in its corner or the keys 1 to 4. Use Save and Load to keep compositions as JSON files. My FX keeps them in this browser only. Save before you leave, because Lab has no autosave. Its grid is a camera-aware ground guide. See the [showcase comparisons and timings](docs/performance/visual-quality.md).

### Survival

Pick one of six heroes, one of 12 auto attacks and one of 47 ultimates. Select **Begin run**. Move with **WASD**, dodge with **Space**, cast with **Q** and pause with **Esc**. On level-up, press **1–3** or select one of the three upgrades. Skills evolve at rank III. Clear the sixth wave to win. Floating numbers show normal hits in gold, ultimates in purple and incoming hits in red. **Damage dealt** tracks enemy HP removed during the run and on the results screen, excluding overkill.

The offline build embeds the original articulated armor library in `apps/studio/src/astral-guard.glb`. After editing the model sources, run `node apps/studio/tools/survival-models/bake.mjs` from the repository root before rebuilding.

To refresh the six embedded portraits after changing the armor, run `node apps/studio/tools/survival-models/capture-portraits.mjs`.

### Scenes

The ten scenes use the six Survival heroes in roles chosen for each setting. Dragon Boss retains its dragon and Army Battle retains its supporting ranks. The library holds the mage duels Vault of Embers and Afterglow, plus Samurai Duel, Dragon Boss, Floating Islands, Cyber Arena, Frozen Lake, Army Battle, Celestial Court, a temple above the clouds, and Astral Altar, ruins under the stars. The last two show the summoned ultimates. Choose Play or start at an act. Switch from Cinematic to Side view to orbit freely. The arrows step through shots. Export saves the current frame as a PNG. Stars are stored locally when browser storage is available.

### Combat

- **Training:** test 59 techniques, including 47 **Ultimate Skills**, against a dummy. Try Frost Needle with Shield enabled, then Solar Furnace against three unshielded targets. For a duel, open Fight Plans, load Crimson Moon and switch to Cinema to see Time Fracture. Both fighters can use every Ultimate Skill. 33 of them [summon a sculpted form](docs/guides/combat.md), from Imperial Dragon and Kun Peng to the eighteen dragon palms. Select **Side** to switch to **Cinema**, where the camera follows each attack, and **Cinema** to return.
- **Combo:** choose 2–6 to fight a red opponent. The blue knight dodges, blocks and counters automatically. Choose 1 to return to training.
- **Elements:** choose a pair of elements. Two training attacks then span eight seconds. A hit leaves a colored area for 4.5 seconds, and a compatible hit from either side inside it triggers a reaction. Choose **None** for the original clip.
- **Fight Plans:** choose one of 62 examples and select **Load**. Try Solar Nova for two simultaneous casts. Choose **Ultimate Clash** as the response to an ultimate to set the opposing skill. Crimson Moon shows a Time Fracture counter, Phoenix Rebirth a phoenix that rises from the caster, Chain Lightning a strike into water left by the other knight, and Finisher a clash, teleport, shield break and air combo.
- **Edit a plan:** set the attacker, technique, movement, element and response of each step. **Add attack** adds a step, and dragging or the arrows change the order. An attack right after a successful dodge or block is a counter. Perfect Parry deflects a strike, Block adds cracks to the shield and Shield Break shatters it. **Cinema Director** sets the camera, speed, shake and depth of field per step. **Replay** plays from the start. Named saves stay in the browser.

See the [Combat guide](docs/guides/combat.md) for the remaining controls and the attachment API.

## Use it in your project

The SDK packages are [on npm](https://www.npmjs.com/~genavfx) under the `alpha` tag. Use them through a bundler that handles Wasm assets. The examples use Vite. For Three.js:

```sh
npm install @genavfx/core@alpha @genavfx/three@alpha three@^0.188.0
npm install --save-dev @types/three
```

For PixiJS, install `@genavfx/core@alpha`, `@genavfx/pixi@alpha` and `pixi.js@^8.24.0`. There are two ways to use the source of this repository instead:

- **Inside this workspace**, packages resolve as TypeScript source. The quickest start is to edit [three-minimal](examples/three-minimal/src/main.ts) or [pixi-minimal](examples/pixi-minimal/src/main.ts). For a new app, add a folder under `apps/` whose `package.json` depends on `"@genavfx/core": "workspace:*"` and an adapter, then run `bun install`.
- **In another project, from source**, run `bun run build-packages` here. It writes one installable folder per package to `dist/npm/<name>` with ES modules, type declarations and, for core, the Wasm binary. Depend on those folders by path, for example `"@genavfx/core": "file:../genavfx/dist/npm/core"`, and install the adapter's peer dependency yourself (`three` with `@types/three`, or `pixi.js`). `@genavfx/recorder` depends on core and three by version, so add an `overrides` entry that points both at their folders. `bun run test-packages` checks this route: it installs the built folders in a project outside the repository, type-checks against the shipped declarations, bundles with Vite and renders with Three.js and PixiJS. The recorder, combat, Lab and Scenes entry points are type-checked there but not run in the browser.

This is the core of three-minimal, written for a scene, camera and renderer that you already have:

```ts
import { createRuntime, presets } from "@genavfx/core"
import { ThreeAdapter } from "@genavfx/three"
import type { Camera, Scene, WebGLRenderer } from "three"

export async function play(renderer: WebGLRenderer, scene: Scene, camera: Camera) {
  const runtime = await createRuntime()
  const adapter = new ThreeAdapter()
  scene.add(adapter.object)

  const preset = presets.find(({ name }) => name === "Ember Arc")
  if (!preset) throw Error("Ember Arc preset missing")
  const definition = runtime.compileEffect(preset)
  runtime.spawnEffect(definition, [0, 0, 0])
  runtime.releaseEffect(definition)

  let previous = performance.now()
  renderer.setAnimationLoop((now) => {
    const dt = Math.max(0, now - previous) / 1000
    previous = now
    runtime.updateRuntime(dt)
    // A view into Wasm memory. Use it before calling the runtime again.
    adapter.update(runtime.getRenderPackets())
    renderer.render(scene, camera)
  })

  return () => {
    renderer.setAnimationLoop(null)
    runtime.disposeRuntime()
    adapter.dispose()
  }
}
```

Without a scene of your own, `Preview` from `@genavfx/three` draws the same packets to an explicitly sized canvas. Use `seek` instead of `updateRuntime` to sample an exact time. See [buffer lifetime](docs/architecture/render-packets.md), [quality policies](docs/performance/quality.md) and the [PixiJS guide](docs/guides/cross-engine.md).

### Packages

| Import | Provides | Peer dependency |
|---|---|---|
| `@genavfx/core` | `createRuntime`, the runtime, the presets and Lab compositions, `createParticleStage` for gameplay particles, `impactResponse`, `PresentationTimeline`, `TemporalEventBridge`, `ShiftableStage`, `CameraImpulse`, `FootImpacts`, `AmbientEmitter` | None |
| `@genavfx/three` | `ThreeAdapter`, `Preview`, `AtlasCache` | `three` ^0.188.0 |
| `@genavfx/three/particles` | `ParticleView` for [gameplay particles](docs/guides/particles.md), `GlowPulse` for mesh highlights | `three` ^0.187.0 or ^0.188.0 |
| `@genavfx/three/flow`, `/water`, `/foliage`, `/atmosphere`, `/surface-presets` | [Flowing strips](docs/guides/surface-flow.md), and [water, plants and air](docs/guides/planets.md) | `three` ^0.187.0 or ^0.188.0 |
| `@genavfx/three/weather`, `/projectile-wake` | [Weather around a camera, lightning, and the air around a projectile](docs/guides/weather.md) | `three` ^0.187.0 or ^0.188.0 |
| `@genavfx/three/stroke`, `/swarm` | [Strokes and paths](docs/guides/strokes.md), and [swarms](docs/guides/swarms.md) | `three` ^0.187.0 or ^0.188.0 |
| `@genavfx/three/mount` | `objectMount`, which makes an object of the scene the mount of an [effect on a moving part](docs/guides/attached-effects.md) | `three` ^0.187.0 or ^0.188.0 |
| `@genavfx/three/mechanical` | `MechanicalEffects` for [machines and contraptions](docs/guides/mechanical.md), next to a particle stage | `three` ^0.187.0 or ^0.188.0 |
| `@genavfx/three/temporal` | [Seekable effects for moving worlds](docs/guides/temporal-effects.md): streaks, ribbon, dash, echo, clock, portal, fracture front and material sweep | `three` ^0.187.0 or ^0.188.0 |
| `@genavfx/three/skills` | `SkillEffects` for [combat](docs/guides/skill-effects.md): instanced slashes, rings, lightning, impacts, cones, beams, projectiles, fields, shields, warnings and auras | `three` ^0.187.0 or ^0.188.0 |
| `@genavfx/three/parcel` | `XrayReveal`, `StackRipple` and `PanelBurst` for [piles of boxes](docs/guides/parcel.md) | `three` ^0.187.0 or ^0.188.0 |
| `@genavfx/three/kicks` | `KickEffects` for [ball games](docs/guides/kick-effects.md): forms that carry a shot, a run, a wall or a goal | `three` ^0.187.0 or ^0.188.0 |
| `@genavfx/three/shockwave` | `Shockwaves`: [waves as meshes](docs/guides/event-effects.md) in one draw call | `three` ^0.187.0 or ^0.188.0 |
| `@genavfx/three/atlas-sprites` | `AtlasSprites` and `paintAtlas`: [animated sprites](docs/guides/event-effects.md) from one texture | `three` ^0.187.0 or ^0.188.0 |
| `@genavfx/three/lab` | `LabRenderer` for Lab compositions | `three` ^0.188.0 |
| `@genavfx/three/scenes` | `cue`, `duels` and `createDuelStage` for the animated scenes | `three` ^0.188.0 |
| `@genavfx/pixi` | `PixiAdapter`, `createPreview` for PixiJS WebGL | `pixi.js` ^8.24.0 |
| `@genavfx/recorder` | `exportSpriteSheet` for directional PNG sheets | `three` ^0.188.0 |
| `@genavfx/combat` | Combat timing, `Combo`, `Attachments` and weapon trails | None |

Effect documents follow the [effect schema](packages/schema/effect.schema.json) and particle documents the [particle schema](packages/schema/particles.schema.json). Lab documents follow the [composition schema](packages/schema/composition.schema.json).

To use the packages in a repository that must install without this one, run `bun run build-packages` and `node tools/pack-local.mjs <folder> core three`. It writes one tarball per package, which the other repository commits and depends on by relative path.

## Cross-engine rendering

The [capability matrix and usage guide](docs/guides/cross-engine.md) covers PixiJS integration, native rendering and export options. Sprite sheets support 1, 4, 8 or 16 directions.

```sh
bun run compare --web-only
bun run test-sheets
bun run export-sheet presets/fire/ember-arc.genavfx.json examples/directional.json output/ember
```

`bun run compare` without the flag also renders with native wgpu, which needs Rust and a wgpu adapter.

## Build from source

`bun run build` type-checks the workspace and builds Studio, Combat and Character with the committed WebAssembly files. You need Rust only for these tasks:

- changing the simulation: `bun run wasm` and every `cargo` command;
- running the native renderer: `cargo run -p genavfx-wgpu` and the full `bun run compare`;
- generating complete third-party notices during `bun run build`;
- running `node tools/check-workspace.mjs`.

Use stable Rust via rustup with a native linker. The toolchain file requests the Wasm target. To rebuild the WebAssembly files, install the matching wasm-bindgen CLI once, or use its official 0.2.130 binary:

```sh
cargo install wasm-bindgen-cli --version 0.2.130 --locked
bun run wasm
bun run build
```

Run `bun run wasm` after every Rust change. It also records a fingerprint of the Rust sources, and `node tools/wasm-stamp.mjs --check` fails when the committed files are older than those sources.

In the original Windows workspace, the local toolchain under `.local` is excluded from Git. Run `. ./tools/local-rust.ps1` in PowerShell to use those binaries in the current shell instead of installing the CLI.

## Verify

These checks do not need a browser:

```sh
bun run lint
bun run format
bun run test
node tools/wasm-stamp.mjs --check
```

`bun run format` only reports formatting problems. The browser tests use your local Chrome, and CI is configured for Playwright Chromium. Build first:

```sh
bun run build
bun run smoke
bun run test-combat
bun run test-lab
bun run test-workspaces
bun run test-character
bun run build-examples
bun run test-examples
bun run build-packages
bun run test-packages
```

For Rust changes:

```sh
cargo fmt --all --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
cargo doc --workspace --no-deps
```

Benchmarks:

```sh
bun tools/benchmark/runtime.ts
bun run benchmark
bun run benchmark-lab
```

Smoke tests start and close a preview server on 127.0.0.1 port 4286. Captures go to `test-results`. `bun run benchmark` records the actual GPU and writes JSON and Markdown under `test-results/performance`. See [quality policies and memory checks](docs/performance/quality.md) and [measured results](docs/performance/browser-report.md). [Contributing](CONTRIBUTING.md) lists which checks to run for each kind of change.

## Status and limits

- This is an alpha. Local verification ran on one Windows machine. The Verify workflow passed on GitHub-hosted Ubuntu, Windows and macOS runners on 2026-12-22. The Pages workflow published the demo site on 2026-12-22. The Release workflow has not run yet.
- Studio needs WebAssembly and WebGL2. There is no JavaScript simulation fallback.
- The PixiJS adapter is WebGL-only and draws an orthographic XY view. Native wgpu is an offscreen prototype, checked only on Windows with Vulkan.
- Mobile GPUs, other browsers and sessions of several hours have not been verified.
- The npm packages are an alpha, published by hand without npm provenance. Publication on crates.io is undecided.

Read more: [implementation status and evidence](docs/IMPLEMENTATION_STATUS.md) · [known limitations](docs/KNOWN_ISSUES.md) · [roadmap](ROADMAP.md) · [changelog](CHANGELOG.md) · [architecture](docs/architecture/overview.md)

## Contributing and security

See [Contributing](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md). Report vulnerabilities privately as described in the [security policy](SECURITY.md).

## License

- **Source code**, including shaders, is under [Apache-2.0](LICENSE). See [NOTICE](NOTICE).
- **Original presets** under `presets/` and the bundled character model are under CC BY 4.0. See the [asset terms](ASSETS-LICENSE.md) for attribution. Using Studio does not change ownership of the effects you create.
- **Third-party code** is covered in the [third-party notices](THIRD_PARTY.md). [Names](TRADEMARKS.md) covers the project name and third-party brands.
