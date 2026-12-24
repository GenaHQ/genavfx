# VFX Laboratory

Follow the [build steps](../../README.md). With `bun run dev` running, open [the lab](http://localhost:4285/lab). The offline equivalent is `apps/studio/dist/GenaVFX-Lab.html`. Keep that filename when copying the file. Studio and the lab use different document formats.

## Compose

1. **New** starts an empty composition and opens the **Library** tab. The name field in the bar renames the composition and its file. New and Load ask before they drop unsaved changes. Leaving the page does not ask, and there is no autosave in this route.
2. Click an item in the Library to add it at the playhead, or drag it. Dropped on the stage, it also lands at the playhead, on the ground under the pointer. Dropped on the timeline, it starts at that time. The layers of an item keep the timing between them, and one undo removes the whole item. Items that would pass 64 layers cannot be added.
   - **Presets** are the five showcases with all their layers.
   - **Blocks** are the 20 primitives with their starting values.
   - **Parts** are the single layers of the showcases, with their colors and settings. The search also finds the name of the showcase.
   - **My FX** holds your own compositions. **Save to My FX** keeps the current one in this browser under its name, and saving the same name again replaces it. A deleted entry can be restored until the next save or deletion. Clearing the browser data removes them, so use Save for a file you want to keep.
3. The **Layers** tab lists the layers of the composition. Select one there and edit colors, opacity, transform, seed, quality and timing. Count drives particles and path segments. Single surfaces use shader detail instead. **Add layer** below the list adds a primitive at the start, and **Remove** deletes the selected layer. The maximum is 64 layers. A document needs at least one, so Save waits for the first.
4. Edit on the stage with the tools in its corner or the keys 1 to 4: **Select**, **Move**, **Rotate** and **Scale**. A click selects the layer that shows most at that point and outlines it for a moment. The other three tools put handles on the selected layer. Move follows the world axes, while Rotate and Scale follow the layer. Undo with Ctrl+Z and redo with Ctrl+Shift+Z, or use the buttons in the bar. One drag is one step.
5. Pause and scrub to inspect the overlap. Drag to orbit, right-drag to pan and scroll to zoom. Change background, wireframe or bounds independently of the saved document. Bounds conservatively enclose each geometry and primitive batch.
6. Save local JSON, then use Load to restore it. The [schema](../../packages/schema/composition.schema.json) lists field and value constraints. Rust enforces an additional 64 KiB input limit. Delay and duration are seconds, rotation uses XYZ radians. Motion reverses spatial progression while color runs from the first swatch to the second. The timeline ends at the latest layer end.

## Workspace API

```ts
import { Composition, createRuntime, makeLayer } from "@genavfx/core"
import { LabRenderer } from "@genavfx/three/lab"

export async function sample(canvas: HTMLCanvasElement) {
  const runtime = await createRuntime()
  const view = new LabRenderer(canvas)
  const effect = new Composition(JSON.stringify({
    version: 1, name: "CrystalShard", layers: [makeLayer("CrystalShard")]
  }))
  try {
    const t = 1.7
    const stats = view.render(effect.seek(t), t, {
      background: "#090b10", copies: 1, wireframe: false, bounds: false
    })
    return { json: effect.serialize(), stats }
  } finally {
    effect.free()
    view.dispose()
    runtime.disposeRuntime()
  }
}
```

Call seek and render again with the same clock for playback. For a grid of N independently sampled effects pass N frames as an array and set copies to N. Release each Wasm composition on replacement. Read shader link errors in the console or `view.diagnostics`.

To edit on the canvas, `view.showHandles(mode, layer)` draws the handles and `view.onPlace` receives the changed `position`, `rotation` or `scale`. The renderer never changes the document: apply the change, build the composition again and pass the new layer to `showHandles`. `view.pick(x, y, layers, time, options)` takes one snapshot per layer and returns the index of the layer that shows most at a client coordinate, or -1. It draws the effect once per layer, so call it on a click and not on every pointer move. `view.ground(x, y)` returns the X and Z of the ground under a client coordinate, or null where the view does not reach it.

## Architecture and limits

The [Rust sampler](../../crates/genavfx-core/src/composition/mod.rs) emits standalone Float32Array snapshots. The 17 floats per instance are geometry ID, primitive ID, XYZ position, XYZW quaternion, XYZ scale, linear RGB, opacity and quality tier. This is a separate contract from [legacy render packets](../architecture/render-packets.md). The lab targets Three.js WebGL2 only. It does not export directly to PixiJS, native wgpu or the existing sprite baker.

The renderer groups instances, grows buffers by powers of two and caches material variants. Solid surfaces write depth in a color and depth target. Soft particles fade at intersections. Refraction samples that target before sprites are composited. Smoke and fire use overlapping procedural billboards. Dissolve uses the built-in mesh. Colors interpolate between two stops and timing uses the four named curves. No arbitrary mesh input, fluid simulation or curve editor is implied.

## Verification

Run `bun run test-lab` after the build. The first browser test edits, saves and reloads layers and checks the offline page. The second one covers New, renaming, the stage tools, undo and the question about unsaved changes, and writes its captures to test-results/lab-editing. The third one covers the library: adding by click and by drag, the layer limit and My FX, with captures in test-results/lab-library. The visual harness produces test-results/lab/primitives.png and showcases.png. Rows are Solar Rupture, Glacial Judgment, Tempest Fang, Astral Singularity and Celestial Rebirth. Columns show 10%, 30%, 50%, 70% and 90%. Inspect them alongside the [authored layers](../../apps/studio/src/showcases.ts).

Use `bun run benchmark-lab` for the [measurements](../performance/laboratory.md). See the [audit](../audits/phase-02-audit.md) for the initial findings.

See the [showcase comparison](../performance/visual-quality.md) for paired camera views and the rendering cost of the revised effects.
