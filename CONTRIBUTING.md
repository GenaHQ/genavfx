# Contributing to GenaVFX

Thank you for helping. GenaVFX is a pre-release project, so keep each change small, independent and focused on one thing.

By taking part you agree to the [Code of Conduct](CODE_OF_CONDUCT.md). Report security problems privately as described in [SECURITY.md](SECURITY.md), never in a public issue.

## Set up

What you need depends on what you touch.

| You change | You need |
|---|---|
| TypeScript, documentation | Bun 1.5.0, Node 24, and Chrome for the browser tests. `node tools/check-workspace.mjs` also needs Cargo |
| Anything under `crates/` | All of the above, stable Rust via rustup with a native linker, and `wasm-bindgen-cli` 0.2.130 |

The generated Wasm glue in `packages/core/src/generated/` is committed, so TypeScript work does not need Rust:

```sh
bun install --frozen-lockfile
bun run build
bun run dev
```

Studio runs at http://localhost:4285, with the other workspaces at /lab, /combat, /scenes, /survival and /character.

For Rust work, install the CLI once and rebuild the glue after every change under `crates/`:

```sh
cargo install wasm-bindgen-cli --version 0.2.130 --locked
bun run wasm
```

The README covers [other setup options](README.md#build-from-source), including the local Windows toolchain script `. ./tools/local-rust.ps1`.

### Keep the Wasm glue fresh

If you change anything under `crates/genavfx-core` or `crates/genavfx-wasm`, or their dependencies, run `bun run wasm` and include the regenerated files in the same change. The command also records a fingerprint of the Rust sources. This check fails when the glue is older than those sources:

```sh
node tools/wasm-stamp.mjs --check
```

CI runs the same check, tests with the committed glue and rebuilds the glue in a separate job.

Do not edit files in `packages/core/src/generated/` by hand.

## Project rules

- **Simulation stays in Rust.** Renderers and Studio consume its output. Do not add a JavaScript simulation path.
- **Respect the dependency direction** in [dependency rules](docs/architecture/dependency-rules.md). Editor, browser and engine dependencies stay out of the Rust simulation.
- **Never copy reference code or media.** Contribute only work you have the right to submit. See the [independence statement](docs/research/independent-implementation.md).
- **Validate new documents twice**, against both Rust and the [JSON Schema](packages/schema/effect.schema.json).
- **Record evidence and limitations.** Say what you tested, on what hardware where it matters, and what remains unverified. Known gaps belong in [known limitations](docs/KNOWN_ISSUES.md).

## What a change must include

- **Behavior change:** a reproducible test.
- **Rendering change:** before and after captures.
- **Any asset:** its provenance, meaning who made it, where it came from and its license.
- **User-visible change:** an update to the documentation that describes it.

## Add a preset

Every catalog preset has its own motion `shape`, and a Rust test rejects two presets that share one. A new preset therefore needs Rust work as well as a JSON file. To share a variation of an existing shape, export its JSON from Studio instead.

1. **Add the shape in Rust.** Extend the `Shape` enum in `crates/genavfx-core/src/lib.rs`. In `crates/genavfx-core/src/simulation/`, add its curve to `library.rs`, its lanes and strips to `details.rs` and, where the defaults do not fit, its particle motion to `particles.rs`. Some `match` blocks there end in `unreachable!()`, so a missing case can compile and then fail when it runs.
2. **Add the same shape name** in lowercase to the `shape` list in `packages/schema/effect.schema.json` and to the `Shape` type in `packages/core/src/catalog.ts`.
3. **Create the document** at `presets/<folder>/<id>.genavfx.json`, directly inside one folder level. Use [Ember Arc](presets/fire/ember-arc.genavfx.json) as a model.
   - The schema defines the required fields and their ranges.
   - `metadata` is optional in the schema but required for catalog presets, with `kind` set to `original`.
   - Existing presets use the author `GenaVFX contributors` and the license `CC-BY-4.0`.
4. **Register it** in `packages/core/src/catalog.ts`: import the file and append it to `presets`. Append rather than insert, because some tests refer to the first entries by position.
5. **Update the expected preset count** in the Rust test in `crates/genavfx-core/src/lib.rs` and in `tests/browser.mjs`. The catalog capture in `tests/browser.mjs` also has a fixed sheet size, which may need another row.
6. **Regenerate and check:** run `bun run wasm`, `cargo test --workspace`, `bun run test`, `bun run build` and `bun run smoke`. Together they check that the preset passes both validators, stays inside the culling bounds and has a distinct, visible thumbnail.

## Add a particle preset

Particle presets need no Rust. Add `presets/<folder>/<id>.particles.json`, starting from [Landing Dust](presets/impact/landing-dust.particles.json), and register it in `packages/core/src/particle-catalog.ts`. The file name must match the `id`. `cargo test` and `bun run test` pick it up, and `bun run test-examples` checks that it is visible. List it in the [guide](docs/guides/particles.md).

## Verify your change

Run these from the repository root. Browser tests of the apps and examples need `bun run build` first.

For every change:

```sh
bun run lint
bun run format
bun run test
bun run build
```

`bun run format` only reports problems.

For changes under `crates/`:

```sh
cargo fmt --all --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
cargo doc --workspace --no-deps
node tools/wasm-stamp.mjs --check
```

CI treats `cargo doc` warnings as errors. Every public item in `genavfx-core` and `genavfx-wasm` needs a documentation comment.

For the area you touched:

| Area | Command |
|---|---|
| Studio | `bun run smoke` |
| Combat | `bun run test-combat` |
| Character | `bun run test-character` |
| Gameplay particles | `bun run build-examples`, then `node tests/particles.mjs`. Contact sheets of the festival presets: `node tests/visual/particle-sheets.mjs` |
| Strokes, paths and swarms | `bun run build-examples`, then `node tests/drawing.mjs` |
| Effects on moving parts | `bun run build-examples`, then `node tests/attached.mjs`. For timings `bun tools/benchmark/attached.ts` |
| Mechanical effects | `bun run build-examples`, then `node tests/mechanical.mjs`. Timings: `bun tools/benchmark/mechanical.ts` and `node tests/mechanical.mjs --benchmark` |
| Temporal effects | `node tests/temporal.mjs`. Timings: `bun tools/benchmark/temporal.ts` and `node tests/temporal.mjs --benchmark` |
| Skill effects | `node tests/skills.mjs`. Timings: `node tests/skills.mjs --benchmark`. Contact sheets: `node tests/visual/skills-sheets.mjs` |
| Parcel effects | `node tests/parcel.mjs`. Timings: `node tests/parcel.mjs --benchmark` |
| Weather and projectile wakes | `bun run build-examples`, then `node tests/weather.mjs` |
| Kick effects | `node tests/kicks.mjs`. It also writes contact sheets |
| Event effects | `node tests/events.mjs`. It also writes pictures of a round |
| Water, plants and air | `bun run build-examples`, then `node tests/planet.mjs` |
| Minimal examples | `bun run build-examples`, then `bun run test-examples` |
| Lab | `bun run test-lab` |
| Scenes and links between workspaces | `bun run test-workspaces` |
| Lab performance | `bun run benchmark-lab` |
| Runtime performance | `bun tools/benchmark/runtime.ts` |
| Browser performance | `bun run benchmark` |
| Three.js and PixiJS output | `bun run compare --web-only` |
| All renderers including native wgpu (needs Rust and a wgpu adapter) | `bun run compare` |
| Sprite-sheet export | `bun run test-sheets` |
| SDK packages (exports, manifests, public types) | `bun run build-packages`, then `bun run test-packages` |

Captures and measurements are written to `test-results/`. The [CI workflow](.github/workflows/verify.yml) defines what runs on pushes to `main` and on pull requests. It passed on GitHub-hosted runners on 2026-12-22. `bun run smoke` is the only browser test it runs, so run the others above on your machine. The other workflows are started by hand only, and nothing is published automatically. If you could not run a relevant check, say so in the pull request.

## Publish the website

Maintainers publish the site by hand. It is the Studio build with all six workspaces, served by Cloudflare as static files. [wrangler.jsonc](wrangler.jsonc) names the domain. The commands need Rust for the notices and [Wrangler](https://developers.cloudflare.com/workers/wrangler/) with a login to the Cloudflare account that owns the domain.

```sh
bun run build
node tools/site.mjs
wrangler deploy
```

The folder has a page for each workspace and one for unknown addresses. Browsers keep the files under `assets/`, whose names change with their content. `wrangler dev` serves `dist/site` on your machine first, with the same rules. Stop it before you collect the site again. `wrangler rollback` returns to the previous version.

## Commits and pull requests

- Use [Conventional Commits](https://www.conventionalcommits.org/), as the history does: `feat: add ...`, `fix: remove ...`.
- Describe the change and its reason. Do not mention AI tools in commit messages.
- Never commit secrets, tokens or personal data.
- Fill in the pull request template.

## Licensing

- **Source code**, including shaders, is [Apache-2.0](LICENSE). Contributions are accepted under the same license, as set out in its section 5.
- **Original preset content** under `presets/` is CC BY 4.0. See the [asset terms](ASSETS-LICENSE.md).

## Report a problem

- **Bugs and ideas:** open an issue with the matching form.
- **Security:** follow [SECURITY.md](SECURITY.md).
- **Conduct:** follow the enforcement section of the [Code of Conduct](CODE_OF_CONDUCT.md#enforcement).
