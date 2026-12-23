# @genavfx/core

Runtime API for [GenaVFX](https://github.com/GenaHQ/genavfx) effects: a Rust simulation compiled to WebAssembly, 30 bundled presets and layered compositions, without a renderer. The simulation outputs plain numeric packets. Draw them with [@genavfx/three](https://www.npmjs.com/package/@genavfx/three) or [@genavfx/pixi](https://www.npmjs.com/package/@genavfx/pixi).

This is alpha software. See the [live demo](https://genahq.github.io/genavfx/) and the [known limitations](https://github.com/GenaHQ/genavfx/blob/main/docs/KNOWN_ISSUES.md).

## Install

```sh
npm install @genavfx/core@alpha
```

Use a bundler that handles Wasm assets. The project's own examples use Vite.

## Use

```ts
import { createRuntime, presets } from "@genavfx/core"

const runtime = await createRuntime()

const preset = presets.find(({ name }) => name === "Ember Arc")
if (!preset) throw Error("Ember Arc preset missing")
const definition = runtime.compileEffect(preset)
runtime.spawnEffect(definition, [0, 0, 0])
runtime.releaseEffect(definition)

// Advance by seconds. Use seek instead to sample an exact time.
runtime.updateRuntime(1 / 60)
// A view into Wasm memory. Use it before calling the runtime again.
const packets = runtime.getRenderPackets()

runtime.disposeRuntime()
```

- [Render packets and buffer lifetime](https://github.com/GenaHQ/genavfx/blob/main/docs/architecture/render-packets.md)
- [Quality policies](https://github.com/GenaHQ/genavfx/blob/main/docs/performance/quality.md)
- [Lab compositions](https://github.com/GenaHQ/genavfx/blob/main/docs/guides/laboratory.md)
- [Effect schema](https://github.com/GenaHQ/genavfx/blob/main/packages/schema/effect.schema.json)

## License

Code is [Apache-2.0](https://github.com/GenaHQ/genavfx/blob/main/LICENSE). The bundled presets are offered under CC BY 4.0, see `ASSETS-LICENSE.md` in this package. `THIRD-PARTY-NOTICES.txt` and `RUST-STANDARD-LIBRARY-COPYRIGHT.html` cover the code compiled into the Wasm module.
