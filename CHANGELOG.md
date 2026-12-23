# Changelog

This file follows the structure of [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). The five SDK packages were first published on npm as 0.1.0-alpha.1 on 2026-12-23. There is no GitHub release yet.

## Unreleased

### Added

**Runtime and rendering**

- Initial Rust/Wasm simulation, TypeScript workspace SDK, Three.js adapter, ten procedural presets and local Studio with JSON and PNG export.
- PixiJS WebGL, native wgpu frame capture, directional PNG sheets with JSON metadata, and cross-renderer comparison tests.
- Pooled playback, adaptive quality, visibility and priority budgets, native GPU instancing, shader warm-up, atlas caching, Studio performance metrics and repeatable browser stress tests.

**Studio, Lab, Scenes and Survival**

- Offline Survival arena with six playable heroes, 12 auto attacks, 14 ultimates, skill evolution and six waves.

- Standalone VFX laboratory and /lab route with 20 composable primitives, five animated showcases, instanced rendering, shader diagnostics and local JSON round trips.
- Workspace chooser, floating preview controls, catalog filters and a layer timeline.
- Scenes with two original 3D duels, act and shot navigation, cinematic and orbit cameras, local favorites and PNG capture.
- Six more cinematic scenes with original procedural sets and casts.

**Combat**

- Standalone combat scene, training dummies, equipment attachments, trails, projectile paths, shields and impact events.
- Combos of two to six strikes with a sparring opponent, scripted dodge, guard and counter beats, a seekable timeline and shot tracking in Cinema.
- Editable Fight Plans for both knights with mixed attacks, per-step movement and defense, automatic counterattacks, local saves and Cinema tracking.
- Six more Fight Plans, per-shot Cinema controls, afterimages, parries, weapon clashes, shield fractures, aerial chains, teleport strikes and finishers for both knights.
- Fourteen Ultimate Skills and eleven editable plans showcasing them, including six with simultaneous casts, a shared impact and Cinematic camera tracking.
- Spatial elemental reactions, interactive terrain and six mixed-element Fight Plans. Training and quick combos support elemental pairs.

**Examples**

- [Character example](docs/guides/character.md) that attaches any catalog effect to a bone of an imported GLB or glTF character and plays the clips in the file. A weapon model can be imported into either hand and fitted with size, grip and turn controls, and the effect can follow the end of the weapon. The effect loops all the time or, with the trigger On swing, plays one pass each time the followed point moves faster than a chosen speed. It starts with a sample human built in code and also builds as a standalone HTML file.
- Minimal Three.js and PixiJS integrations in `examples/three-minimal` and `examples/pixi-minimal`, with a browser test that checks both draw an effect.

**Project**

- Fingerprint of the Rust sources behind the generated Wasm glue. `node tools/wasm-stamp.mjs --check` fails when the glue is older than its sources.
- `bun run build-packages` builds each SDK package into an installable folder under `dist/npm` with ES modules, type declarations and, for core, the Wasm binary. `bun run test-packages` installs them in a project outside the repository, type-checks, bundles with Vite and renders with Three.js and PixiJS. Each package has its own README, and all five are on npm under the `alpha` tag.
- Manually started workflows for a GitHub Pages deployment of the standalone pages and for a draft release archive. The Pages workflow has run and published the pages at https://genahq.github.io/genavfx/. The release workflow has not run yet.
- Third-party notices embedded in every standalone HTML file and written beside it as `THIRD-PARTY-NOTICES.txt`.
- Notices for the Rust crates and the Rust standard library beside the committed Wasm module and in the built core package.
- API documentation for all public Rust items and for the exported symbols of the core, three, pixi and recorder packages.
- `bun run format` check, Biome, EditorConfig and Git attributes configuration with LF line endings.
- Contributing guide, Code of Conduct, security policy with private vulnerability reporting, issue and pull request templates, and Dependabot configuration.
- Simplified Chinese version of the README in `README.zh.md`.

### Changed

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
- Replaced `latest` in the root development dependencies with version ranges.

### Fixed

- Documentation of the render packet fields, the PixiJS view and the sprite-sheet frame size limits.

### Removed

- The outer pillars and high wall of the Combat arena, for clear orbit views.
- Working plans from version control.
