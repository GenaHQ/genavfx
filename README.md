# GenaVFX

**Create Once. Render Anywhere.** · 0.1.0-alpha.1 · [Tiếng Việt](README.vi.md)

A local procedural VFX runtime and Studio. Studio uses Three.js WebGL2. The workspace also includes a live PixiJS adapter, an offscreen native wgpu prototype and a transparent sprite sheet exporter. Thirty original presets run through a shared Rust simulation compiled to WebAssembly. No service, account or telemetry is required.

## Try it

After building, open `apps/studio/dist/GenaVFX.html` directly in Chrome. It contains the scripts, shaders, presets and Wasm. Use **Effects** to browse the catalog by name, tag or category. Select Ember Arc, Frost Needle or Golden Ascension. Open **Tune** for color, intensity and performance controls. Drag the preview to orbit 360°, right-drag to pan and scroll to zoom. Pause and scrub, change color, intensity, emission and seed, or add a second instance. Select Auto to adapt quality to frame time. Scroll the Tune panel to Performance for live frame percentiles, simulation and rendering costs, instance counts and memory. Export JSON before switching machines or clearing browser storage. Autosave is a single browser-local draft and file URL storage varies by browser.

Open `examples/three-combat/dist/GenaVFX-Combat.html` for the [combat showcase and attachment API](docs/guides/combat.md). Try Frost Needle with Shield enabled, then Solar Furnace against three unshielded targets.

Open `apps/studio/dist/GenaVFX-Lab.html` or visit [the development lab](http://localhost:4285/lab) while Studio is running. The [laboratory guide](docs/guides/laboratory.md) covers 20 primitives, five multi-layer showcases, JSON editing and performance checks.

Open `apps/studio/dist/GenaVFX-Scenes.html` or [/scenes](http://localhost:4285/scenes) to browse two original mage duels. Choose Play or start at an act. Switch from Cinematic to Side view to orbit freely. The arrows step through shots. Export saves the current frame as a PNG. Stars are stored locally when browser storage is available.

Select the GenaVFX logo in VFX, Scenes or Lab for the workspace chooser. The top tabs link Lab, VFX, Combat and Scenes. Save your Lab composition before leaving. Each offline HTML file runs independently. Keep the repository directory structure for links between files. For linked development sessions run `bun run dev` and `bun run combat` in separate terminals.

The Lab grid is a camera-aware ground guide. The VFX grid is a viewport backdrop and is omitted from transparent PNG captures. See the [showcase comparisons and timings](docs/performance/visual-quality.md).

## Build from source

Use stable Rust via rustup with a native linker, Bun 1.4.4, Node 24 and Chrome. The toolchain file requests the Wasm target. Install matching wasm-bindgen CLI once, or use its official 0.2.130 binary.

```sh
cargo install wasm-bindgen-cli --version 0.2.130 --locked
bun install --frozen-lockfile
bun run wasm
bun run build
bun run dev
```

Visit http://localhost:4285 and stop with Ctrl+C. Rebuild Wasm after Rust changes. In the original Windows workspace, the local toolchain under .local is excluded from Git. Run `. ./tools/local-rust.ps1` in PowerShell to use those binaries in the current shell instead of installing the CLI.

## Verify

```sh
cargo fmt --all --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
bun run lint
bun run test
bun run build
bun run smoke
bun run test-combat
bun run test-lab
bun run test-workspaces
bun run benchmark-lab
bun tools/benchmark/runtime.ts
bun run benchmark
```

Smoke tests start and close a preview server on 127.0.0.1 port 4286. Captures go to test-results. Local smoke uses Chrome and CI uses Playwright Chromium. The separate benchmark records the actual GPU and writes JSON and Markdown under test-results/performance. See [quality policies and memory checks](docs/performance/quality.md) and [measured results](docs/performance/browser-report.md).

## Cross-engine rendering

See the [capability matrix and usage guide](docs/guides/cross-engine.md) for PixiJS integration, native rendering and export options. Use the setup above before running these commands. The full comparison needs a wgpu adapter. The browser-only command is available without one.

```sh
bun run compare
bun run compare --web-only
bun run test-sheets
bun run export-sheet presets/fire/ember-arc.genavfx.json examples/directional.json output/ember
```

## Workspace SDK

The packages resolve as TypeScript sources in this workspace. Run from a Vite module in Studio with an explicitly sized canvas.

```ts
import { createRuntime, presets } from "@genavfx/core"
import { Preview } from "@genavfx/three"

export async function previewFrame(canvas: HTMLCanvasElement) {
  const runtime = await createRuntime()
  const view = new Preview(canvas)
  const def = runtime.compileEffect(presets[0])
  const id = runtime.spawnEffect(def, [0, 0, 0], 2026)
  runtime.releaseEffect(def)
  runtime.seek(1.2)
  view.render(runtime.getRenderPackets())
  return () => {
    runtime.destroyEffect(id)
    runtime.disposeRuntime()
    view.dispose()
  }
}
```

For animation call updateRuntime with elapsed seconds before rendering each frame. For existing Three.js scenes attach ThreeAdapter.object and pass packets to update. [Buffer lifetime](docs/architecture/render-packets.md) · [Schema](packages/schema/effect.schema.json) · [Status](docs/IMPLEMENTATION_STATUS.md) · [Limits](docs/KNOWN_ISSUES.md) · [Roadmap](ROADMAP.md).

Source under [Apache-2.0](LICENSE). See [asset terms](ASSETS-LICENSE.md) and [third-party notices](THIRD_PARTY.md). Package names are proposed. Nothing has been published.
