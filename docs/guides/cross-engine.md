# Cross-engine proof

Use the [workspace setup](../../README.md). All commands run from the repository root. The comparison uses Ember Arc, Frost Needle and Golden Ascension directly from presets/. Neither the adapters nor the recorder contain motion simulation.

| Rendering path | Level | Input and capabilities | Limits |
|---|---|---|---|
| Three.js WebGL2 | A | Live Rust/Wasm particles, ribbons and rings in a host scene | Front-facing strips |
| PixiJS 8 WebGL | B | Same live packets, indexed triangles and additive GLSL material | WebGL only, fixed orthographic XY view, no depth sorting |
| Native wgpu | A prototype | Rust simulation and WGSL, offscreen RGBA with 4× MSAA and PNG readback | Fixed camera and resolution, no window or interactive player |
| Sprite sheet | C | Transparent PNG with JSON frame rectangles and pivot offsets | Baked angles and times only |

## PixiJS

The adapter has a GLSL shader only, so the host must use the PixiJS WebGL renderer. Pass `preference: "webgl"` to `app.init`. The host drives the frame clock and owns its stage. The adapter uses the host context.

There is no camera. `update(packets, width, height)` centers the world origin in the given size and fits a fixed view of 6 × 5 world units into it. World Z is ignored. Width and height are stage pixels, excluding the renderer resolution multiplier. To move or scale the effect, transform `adapter.object` like any other PixiJS object. The [pixi-minimal example](../../examples/pixi-minimal/src/main.ts) shows a complete page.

```ts
import { createRuntime, presets } from "@genavfx/core"
import { PixiAdapter } from "@genavfx/pixi"
import type { Application } from "pixi.js"

export async function attach(app: Application) {
  const runtime = await createRuntime()
  const adapter = new PixiAdapter()
  const def = runtime.compileEffect(presets[0])
  runtime.spawnEffect(def)
  runtime.releaseEffect(def)
  app.stage.addChild(adapter.object)
  const tick = () => {
    runtime.updateRuntime(app.ticker.deltaMS / 1000)
    adapter.update(runtime.getRenderPackets(), app.screen.width, app.screen.height)
  }
  app.ticker.add(tick)
  return () => {
    app.ticker.remove(tick)
    adapter.dispose()
    runtime.disposeRuntime()
  }
}
```

For isolated captures use `await createPreview(canvas)` from @genavfx/pixi. Set canvas dimensions first. Render the current buffer with preview.render and call preview.dispose when finished. Use a fresh canvas for a new renderer.

## Native rendering

```sh
cargo run --locked -p genavfx-wgpu -- presets/fire/ember-arc.genavfx.json ember.png 1.5
```

Supply additional triples of input, output and seconds to share one device. Use new, distinct output paths. Existing files are refused. Requires a wgpu adapter supporting RGBA8 and 4× multisampling. Windows GNU builds also need dlltool and as available. The local Windows shell setup makes these available inside this workspace.

## Sprite sheets and directional atlases

```sh
bun run export-sheet presets/fire/ember-arc.genavfx.json examples/flipbook.json output/ember
bun run export-sheet presets/ice/frost-needle.genavfx.json examples/directional.json output/frost
```

These commands write a PNG and JSON under the specified prefix and refuse existing files. The CLI runs a local Chrome capture in memory with SwiftShader for reproducibility. From browser TypeScript use `await exportSpriteSheet(effect, options)` from @genavfx/recorder to get a PNG Blob and metadata. The Studio screenshot button remains a single-frame tool.

- Set frameCount per direction, fps, frameWidth, frameHeight, columns and directions (1, 4, 8 or 16). Frame width and height must each be 8–4096 pixels. Optional rows must accommodate all directions. Sample time is startTime plus index divided by fps, in seconds. Seed defaults to the document seed.
- One direction uses the front view. Multiple directions use a fixed 20° elevation and positive Y rotations starting at zero, with angle in degrees. Each direction contains every time sample. A bounds pass chooses a single scale for the entire sheet, reserving glow margins.
- Padding leaves a transparent gap beyond extrusion. Each cell adds twice the sum of these two values to each dimension. Packing always starts at the top left. Trim tightens the reported rectangle inside each cell. Extrusion duplicates edge pixels outside that rectangle.
- Origin is top-left by default or bottom-left. The normalized pivot defaults to the center of the full frame. The per-frame pivot in pixels is relative to the trimmed rectangle. Add offset to recover the full-frame pivot. Both use the selected origin.
- Default alpha is straight. Select premultiplied only for a consumer that reads raw RGBA and does not multiply by alpha again. For additive output, alpha covers the brightest channel to retain emitted light on black.
- The exporter limits each axis to 8192 pixels, total area to 16,777,216 pixels, frame count across all directions to 4096 and sample times to one hour. Blank sheets and edge contact fail. Individual transparent frames can represent inactive time.

## Reproduce the comparison

```sh
bun run compare
bun run test-sheets
```

The first command reads the same seed and 600-particle budget from each source document, seeks to 0, 0.75, 1.5 and 2.25 seconds and writes PNGs, metrics.json and contact.png under test-results/cross-engine. The camera spans 7.5 × 6.25 world units at 384 × 320 pixels. Browser comparison scales geometry and glow together by 0.8 within the standard 6 × 5 preview. The contact sheet shows 1.5 seconds. Use `bun run compare --web-only` for the browser subset in test-results/browser-parity.

The second command writes six sheets and metadata files under test-results/sheets. The two example configurations sample the same three seconds at different rates. Smaller 4- and 16-direction tests also exercise premultiplied output. The tests regenerate working captures, never golden references.
