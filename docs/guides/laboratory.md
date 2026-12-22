# VFX Laboratory

Follow the [build steps](../../README.md). With `bun run dev` running, open [the lab](http://localhost:4285/lab). The offline equivalent is `apps/studio/dist/GenaVFX-Lab.html`. Keep that filename when copying the file. Studio and the lab use different document formats.

## Compose

1. Choose a showcase to open its editable layers. **Test alone** starts a new document with one primitive. Save first to keep edits. There is no autosave in this route.
2. Choose a layer type below the list and use **Add layer**. Select its timeline bar and edit colors, opacity, transform, seed, quality and timing. Count drives particles and path segments. Single surfaces use shader detail instead. The maximum is 64 layers.
3. Pause and scrub to inspect the overlap. Drag to orbit, right-drag to pan and scroll to zoom. Change background, wireframe or bounds independently of the saved document. Bounds conservatively enclose each geometry and primitive batch.
4. Save local JSON, then use Load to restore it. The [schema](../../packages/schema/composition.schema.json) lists field and value constraints. Rust enforces an additional 64 KiB input limit. Delay and duration are seconds, rotation uses XYZ radians. Motion reverses spatial progression while color runs from the first swatch to the second. The timeline ends at the latest layer end.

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

## Architecture and limits

The [Rust sampler](../../crates/genavfx-core/src/composition/mod.rs) emits standalone Float32Array snapshots. The 17 floats per instance are geometry ID, primitive ID, XYZ position, XYZW quaternion, XYZ scale, linear RGB, opacity and quality tier. This is a separate contract from [legacy render packets](../architecture/render-packets.md). The lab targets Three.js WebGL2 only. It does not export directly to PixiJS, native wgpu or the existing sprite baker.

The renderer groups instances, grows buffers by powers of two and caches material variants. Solid surfaces write depth in a color and depth target. Soft particles fade at intersections. Refraction samples that target before sprites are composited. Smoke and fire use overlapping procedural billboards. Dissolve uses the built-in mesh. Colors interpolate between two stops and timing uses the four named curves. No arbitrary mesh input, fluid simulation or curve editor is implied.

## Verification

Run `bun run test-lab` after the build. The browser test edits, saves and reloads layers, checks the offline page and captures rotated views. The visual harness produces test-results/lab/primitives.png and showcases.png. Rows are Solar Rupture, Glacial Judgment, Tempest Fang, Astral Singularity and Celestial Rebirth. Columns show 10%, 30%, 50%, 70% and 90%. Inspect them alongside the [authored layers](../../apps/studio/src/showcases.ts).

Use `bun run benchmark-lab` for the [measurements](../performance/laboratory.md). See the [audit](../audits/phase-02-audit.md) for the initial findings.

See the [showcase comparison](../performance/visual-quality.md) for paired camera views and the rendering cost of the revised effects.
