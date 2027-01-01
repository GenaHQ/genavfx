# Changelog

This file follows the structure of [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). The five SDK packages were first published on npm as 0.1.0-alpha.1 on 2026-12-23. There is no GitHub release yet.

## Unreleased

### Added

**Runtime and rendering**

- Initial Rust/Wasm simulation, TypeScript workspace SDK, Three.js adapter, ten procedural presets and local Studio with JSON and PNG export.
- Particle stage for gameplay: pooled, seeded and stateful particle effects and trails in Rust, 35 presets, a JSON format with schema, `createParticleStage` in `@genavfx/core` and `ParticleView` and `GlowPulse` in `@genavfx/three/particles`. See the [guide](docs/guides/particles.md).
- Particle playground in `examples/three-particles` with an inspector, quality profiles, camera views, JSON import and export, generated usage examples and a showcase room. The new preset categories `energy` and `transition` hold `energy-charge`, `energy-burst`, `cloud-wipe` and `pixel-dissolve`.
- `SurfaceFlow` in `@genavfx/three/flow`: lit strips on any surface that fill along their length and keep flowing. See the [guide](docs/guides/surface-flow.md).
- `Stroke` and `StrokeGeometry` in `@genavfx/three/stroke`: paths that grow point by point, with caps, joins, dashes, gradients, textures, a lit relief, and reveal, erase, dissolve, drying, shine and hit effects. `Path` and `PathEmitter` in `@genavfx/core` start effects at equal distances. See the [guide](docs/guides/strokes.md) and the playground in `examples/three-drawing`.
- `Swarm`, `createSwarm` and `swarmStyles` in `@genavfx/core` with `SwarmView` in `@genavfx/three/swarm`. See the [guide](docs/guides/swarms.md).
- Effects on moving parts: `AttachedEmitter`, `AttachedEmitterSet`, `LinkEmitter` and `pointVelocity` in `@genavfx/core`, `objectMount` in `@genavfx/three/mount`, and `warp`, `setVelocity`, `setStrength`, `pause` and `resume` on `ParticleEffect`. Ten presets: `thruster-plume` and `nozzle-glow` in the new category `propulsion`, `skid-dust`, `foot-puff`, `spring-ring`, `wing-ribbons`, `bubble-wake`, `magnet-arcs`, `snap-sparks` and `swap-poof`. See the [guide](docs/guides/attached-effects.md) and the playground in `examples/three-attached`.
- 15 particle presets in `ink/`, `honey/`, `impact/`, `status/`, `movement/`, `vegetation/`, `collectible/` and `environment/`.
- `MechanicalEffects` in `@genavfx/three/mechanical`: impacts by material, path pulses, springs, bells, airflow, magnetic fields, light beams, splashes, wakes, trails and a goal flourish next to a particle stage. `impactResponse` and `PresentationTimeline` in `@genavfx/core` bound impacts and replay recorded events after a seek. Five particle presets: `wood-dust`, `rubber-puff`, `bell-resonance`, `beam-spark` and `surface-wake`. See the [guide](docs/guides/mechanical.md) and the bench in `examples/three-mechanical`.
- `fitScale` in `@genavfx/core` prepares a particle document for a small or large world.
- `MechanicalEffects.update(seconds, time)` takes the time of the host, so that air, magnetic arcs and running light show the same phase at the same moment after a seek. `beam` takes `core` (0 leaves the bright line to a host that draws the ray itself), `flow` (light that runs along the ray), and `hitScale` and `hitOffset` for the size and the place of the sparkle at its end. `magnet` takes `speed`, and `trail` takes `spacing`.
- `@genavfx/three/temporal`: effects for moving worlds that can be sought and played backward: `SpeedStreaks`, `TravelRibbon`, `DashBurst`, `TemporalEcho`, `ClockFragments`, `LayeredPortal`, `FractureFront`, `MaterialSweep` and `TemporalGroup`. In `@genavfx/core`: `TemporalEventBridge` for runs with branches, `ShiftableStage` for origin shifts, `CameraImpulse`, `FootImpacts` and `AmbientEmitter`. `PresentationTimeline` gained `has` and `truncate`. Three particle presets: `foot-strike`, `blowing-sand` and `autumn-leaves`. See the [guide](docs/guides/temporal-effects.md) and the track in `examples/three-temporal`.
- `SkillEffects` in `@genavfx/three/skills`: instanced combat effects for fights seen from above. Slashes, rings, lightning, impacts, wind, fire and frost cones, beams, projectiles, ground fields, shields, warnings and auras, with fixed pools and one draw call per class. Seven particle presets: `leech-drops`, `frost-flakes`, `web-threads`, `stink-bubbles`, `goo-bubbles`, `merge-flare` and `part-pop`. See the [guide](docs/guides/skill-effects.md) and the page in `examples/three-skills`.
- `@genavfx/three/parcel` for piles of boxes: `XrayReveal` turns patched materials to glass around a point, `StackRipple` shakes every box as one rigid piece, and `PanelBurst` opens a cardboard box that tumbles apart or folds flat. The patches keep other patches and hooks of the host, and all three switch reduced motion while they run. Five particle presets: `cardboard-scraps`, `tape-snap`, `packing-peanuts`, `heart-puff` and `paw-steps`, and the sprites `heart` and `paw`. See the [guide](docs/guides/parcel.md) and the pile in `examples/three-parcel`.
- `WeatherVolume`, `WEATHER_LOOKS` and `SkyBolt` in `@genavfx/three/weather`: endless rain, snow, dust and leaves around a camera in one draw call, with dry rooms and a scope, and lightning with branches. `ProjectileWake` in `@genavfx/three/projectile-wake` draws the air around a projectile in slow motion. See the [guide](docs/guides/weather.md) and the playground in `examples/three-weather`.
- `KickEffects` in `@genavfx/three/kicks`: twenty-one creatures and other forms sculpted in code for ball games. They carry a shot, a run, a wall or a goal, or guard a player, in three acts whose time comes from the host, and `detail` thins them out for phones. `size` draws all of them larger or smaller, and `wear`, `breadth` and `part` of a moment change single forms while they work. See the [guide](docs/guides/kick-effects.md) and the playground in `examples/three-kicks`.
- Parts for events, see the [guide](docs/guides/event-effects.md) and the page in `examples/three-events`. In `@genavfx/core`: `IntensityCurve`, `EffectSequence` and `SequencePlayer` for one timeline of particles, meshes and calls on the time of the host, and `EffectBudget` with `desktopEffects` and `mobileEffects`, which thins effects by frame time, load, distance and priority. `play` takes `density` and `essential`, `ParticleEffect` has `setDensity`, an emitter takes `colorCurve` for up to eight colors over life, and `cloud` is a new sprite: the crisp, shaded puff of a comic. In `@genavfx/three`: `Shockwaves` in `./shockwave`, `AtlasSprites` and `paintAtlas` in `./atlas-sprites`, `SkinnedEcho` in `./temporal` and `matrixMount` in `./mount`. Existing documents and defaults give the same particles as before.
- `OceanMaterial`, `Waterfall`, `Foliage`, `WindField`, `CloudMaterial`, `AtmosphereGlow` and `LightBeam` with tuned `surfacePresets`. See the [guide](docs/guides/planets.md) and the playground in `examples/three-planet`.
- Particles on round surfaces: `setGravityCenter`, `setGround` and the emitter fields `align`, `cling` and `contact`, and 14 presets in `water/`, `vegetation/`, `planetary/` and `environment/`.
- `ParticleView` takes `nearFade`: sprites and trails fade right in front of the camera, for cameras that fly through them.
- 15 particle presets for festivals: `firework-shell`, `firework-burst`, `firework-fountain`, `sky-lantern-rise`, `envelope-open`, `finish-burst`, `coin-pop`, `ready-glint`, `dizzy-halo`, `shield-shimmer`, `petal-wind`, `cloud-puff-trail`, `sound-wave`, `geyser-jet` and `jump-ring`. The emitter field `offset` moves a volume away from the emitter, so that one emitter can begin where another ends. See the [guide](docs/guides/particles.md#fireworks-and-festivals).
- PixiJS WebGL, native wgpu frame capture, directional PNG sheets with JSON metadata, and cross-renderer comparison tests.
- `LabRenderer` in `@genavfx/three/lab` can show drag handles for a layer, find the layer or the ground under a point and outline a snapshot.
- Pooled playback, adaptive quality, visibility and priority budgets, native GPU instancing, shader warm-up, atlas caching, Studio performance metrics and repeatable browser stress tests.

**Studio, Lab, Scenes and Survival**

- The 68 particle presets in the Effects library of the Studio, with thumbnails, search, playback, scrubbing by seed, a second instance, autosave, and JSON import and export. The view frames each effect by the room that its particles take. Their colors and emitters are not editable there.
- `Preview.add` in `@genavfx/three` shows another object, such as a `ParticleView`, with the effects. `Preview.compile` prepares the shaders of what was added.
- Offline Survival arena with six playable heroes, 12 auto attacks, 47 ultimates, skill evolution and six waves.

- Standalone VFX laboratory and /lab route with 20 composable primitives, five animated showcases, instanced rendering, shader diagnostics and local JSON round trips.
- Workspace chooser, floating preview controls, catalog filters and a layer timeline.
- Studio changes workspaces inside the open page, so code, models and Wasm load once per visit. The other workspaces load in the background, unless the browser asks to save data.
- Lab editing: **New** starts an empty composition, the name is editable in the bar, and Undo and Redo cover every edit. Select, Move, Rotate and Scale work on the preview itself, with the keys 1 to 4.
- Lab library with presets, blocks, parts and **My FX**, which keeps your own compositions in the browser. Click an item to add it at the playhead, or drag it to the preview or the timeline.
- Scenes with two original 3D duels, act and shot navigation, cinematic and orbit cameras, local favorites and PNG capture.
- Eight more cinematic scenes with original procedural sets and casts. Celestial Court is a temple court above the clouds where two heroes trade the first seven summoned ultimates. Astral Altar is a ring of rune stones under the stars where two others trade the eight mythic forms and four dragon palms.

**Combat**

- Standalone combat scene, training dummies, equipment attachments, trails, projectile paths, shields and impact events.
- Combos of two to six strikes with a sparring opponent, scripted dodge, guard and counter beats, a seekable timeline and shot tracking in Cinema.
- Editable Fight Plans for both knights with mixed attacks, per-step movement and defense, automatic counterattacks, local saves and Cinema tracking.
- Six more Fight Plans, per-shot Cinema controls, afterimages, parries, weapon clashes, shield fractures, aerial chains, teleport strikes and finishers for both knights.
- 47 Ultimate Skills and 44 editable plans showcasing them, including 39 with simultaneous casts, a shared impact and Cinematic camera tracking.
- 33 of the Ultimate Skills summon a form sculpted in code: Imperial Dragon, Vermilion Phoenix, White Tiger, Black Tortoise, Dharma Colossus, Myriad Swords, Buddha Palm, Kun Peng, Thunder Suanni, Six Realms Wheel, Bell of Ages, Nine-Leaf Sword, Mirrored Selves, Divine Willow, Heavenly Tribulation and eighteen palms that call dragons. They work in Training, Combo, Fight Plans, Ultimate Clash, Survival and Scenes, and the Effects library of the Studio lists them first, in the category `summon`. See the [guide](docs/guides/combat.md#summoned-forms).
- Spatial elemental reactions, interactive terrain and six mixed-element Fight Plans. Training and quick combos support elemental pairs.

**Examples**

- [Character example](docs/guides/character.md) that attaches any catalog effect to a bone of an imported GLB or glTF character and plays the clips in the file. A weapon model can be imported into either hand and fitted with size, grip and turn controls, and the effect can follow the end of the weapon. The effect loops all the time or, with the trigger On swing, plays one pass each time the followed point moves faster than a chosen speed. It starts with a bundled 3D character that has the clips Idle, Cast, Slash and Walk, and also builds as a standalone HTML file.
- Minimal Three.js and PixiJS integrations in `examples/three-minimal` and `examples/pixi-minimal`, with a browser test that checks both draw an effect.

**Project**

- `tools/pack-local.mjs` packs the built packages into tarballs for another repository. `@genavfx/three` accepts Three.js 0.187 as well as 0.188.
- Fingerprint of the Rust sources behind the generated Wasm glue. `node tools/wasm-stamp.mjs --check` fails when the glue is older than its sources.
- `bun run build-packages` builds each SDK package into an installable folder under `dist/npm` with ES modules, type declarations and, for core, the Wasm binary. `bun run test-packages` installs them in a project outside the repository, type-checks, bundles with Vite and renders with Three.js and PixiJS. Each package has its own README, and all five are on npm under the `alpha` tag.
- Manually started workflows for a GitHub Pages deployment of the standalone pages and for a draft release archive. The Pages workflow has run and published the pages at https://genahq.github.io/genavfx/. The release workflow has not run yet.
- `node tools/site.mjs` collects the Studio build and its notices in `dist/site`, and `wrangler.jsonc` describes the Cloudflare site that serves it.
- Third-party notices embedded in every standalone HTML file and written beside it as `THIRD-PARTY-NOTICES.txt`.
- Notices for the Rust crates and the Rust standard library beside the committed Wasm module and in the built core package.
- API documentation for all public Rust items and for the exported symbols of the core, three, pixi and recorder packages.
- `bun run format` check, Biome, EditorConfig and Git attributes configuration with LF line endings.
- Contributing guide, Code of Conduct, security policy with private vulnerability reporting, issue and pull request templates, and Dependabot configuration.
- Simplified Chinese version of the README in `README.zh.md`.

### Changed

- Combat and Character are pages of the same React app as Lab, VFX, Scenes and Survival, and share its menu, buttons and timeline controls. They open at `/combat` and `/character` on the Studio dev server, and `bun run build` writes all six standalone files to `apps/studio/dist`. Each file now contains only the code of its own workspace. The `combat` and `character` scripts and the packages `examples/three-combat` and `examples/three-character` are gone.
- Expanded the catalog to 30 original compositions with metadata, tag search and authored preview times.
- Updated the five Lab compositions with timed lighting, material detail and secondary motion.
- Reworked the two duels with articulated casting, aerial footwork, layered magic and shot-specific camera paths.
- Updated all six original Combat attacks with articulated motion, weapon-specific trails, hit and shield responses, and a Side/Cinema camera toggle.
- Expanded training, automatic combos and Fight Plans to twelve techniques with six editable examples, blended footwork and continuous Cinema transitions.
- The generated Wasm glue is now meant to be committed, so TypeScript work no longer needs a Rust toolchain.
- **Breaking:** `@genavfx/three` has three entry points. Import `LabRenderer` from `@genavfx/three/lab`, and `cue`, `duels` and `createDuelStage` from `@genavfx/three/scenes`.
- **Breaking:** `three` is now a peer dependency of `@genavfx/three` and `@genavfx/recorder`.
- Upgraded the native renderer to wgpu 31.0.1 and png 0.18.1.
- Split the effect simulation and the Studio and Lab interfaces into smaller modules.
- Lab, VFX, Combat, Scenes, Survival and Character share one page frame and one color scheme: workspace tabs on the left, a name and tool bar on top, panels docked beside the preview instead of over it, and playback at the bottom. On narrow screens the panels stack under the preview.
- Character is part of the workspace tabs and the workspace chooser.
- The Lab library takes the place of the lists Showcase and Test alone. A showcase is now added to the open composition instead of replacing it.
- Lab asks before New or Load replaces unsaved changes. The last layer can be removed.
- Replaced `latest` in the root development dependencies with version ranges.

### Fixed

- A path pulse no longer throws and stops the picture when its tail is shorter than a rounding step at the end of the path.
- Documentation of the render packet fields, the PixiJS view and the sprite-sheet frame size limits.

### Removed

- The outer pillars and high wall of the Combat arena, for clear orbit views.
- Working plans from version control.
