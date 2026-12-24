# @genavfx/pixi

PixiJS WebGL adapter that draws [GenaVFX](https://github.com/GenaHQ/genavfx) render packets as one additive mesh. The effects come from [@genavfx/core](https://www.npmjs.com/package/@genavfx/core).

This is alpha software. See the [live demo](https://genahq.github.io/genavfx/) and the [known limitations](https://github.com/GenaHQ/genavfx/blob/main/docs/KNOWN_ISSUES.md).

## Install

```sh
npm install @genavfx/core@alpha @genavfx/pixi@alpha pixi.js@^8.24.0
```

Use a bundler that handles Wasm assets. The project's own examples use Vite.

## Use

The adapter has a GLSL shader only, so pass `preference: "webgl"` to `app.init`.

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

There is no camera. `update(packets, width, height)` centers the world origin in the given size and fits a fixed view of 6 × 5 world units into it. To move or scale the effect, transform `adapter.object` like any other PixiJS object. For isolated captures use `createPreview(canvas)`.

See the [cross-engine guide](https://github.com/GenaHQ/genavfx/blob/main/docs/guides/cross-engine.md) for the capabilities and limits of each renderer.

## License

[Apache-2.0](https://github.com/GenaHQ/genavfx/blob/main/LICENSE)
