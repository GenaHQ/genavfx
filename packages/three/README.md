# @genavfx/three

Three.js WebGL2 adapter for [GenaVFX](https://github.com/GenaHQ/genavfx) render packets, with a standalone preview, a composition renderer and a showcase duel stage. The effects come from [@genavfx/core](https://www.npmjs.com/package/@genavfx/core).

This is alpha software. See the [live demo](https://genahq.github.io/genavfx/) and the [known limitations](https://github.com/GenaHQ/genavfx/blob/main/docs/KNOWN_ISSUES.md).

## Install

```sh
npm install @genavfx/core@alpha @genavfx/three@alpha three@^0.188.0
npm install --save-dev @types/three
```

Use a bundler that handles Wasm assets. The project's own examples use Vite.

## Use

This example is written for a scene, camera and renderer that you already have:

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

Without a scene of your own, `Preview` draws the same packets to an explicitly sized canvas.

| Import | Provides |
|---|---|
| `@genavfx/three` | `ThreeAdapter`, `Preview`, `AtlasCache` |
| `@genavfx/three/lab` | `LabRenderer` for [Lab compositions](https://github.com/GenaHQ/genavfx/blob/main/docs/guides/laboratory.md) |
| `@genavfx/three/scenes` | `cue`, `duels` and `createDuelStage` for the animated scenes |

## License

[Apache-2.0](https://github.com/GenaHQ/genavfx/blob/main/LICENSE)
