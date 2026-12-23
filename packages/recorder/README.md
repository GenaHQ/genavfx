# @genavfx/recorder

Exports [GenaVFX](https://github.com/GenaHQ/genavfx) effects as transparent PNG sprite sheets with frame metadata, in the browser. Sheets support 1, 4, 8 or 16 directions.

This is alpha software. See the [live demo](https://genahq.github.io/genavfx/) and the [known limitations](https://github.com/GenaHQ/genavfx/blob/main/docs/KNOWN_ISSUES.md).

## Install

```sh
npm install @genavfx/core@alpha @genavfx/recorder@alpha three@^0.188.0
npm install --save-dev @types/three
```

Use a bundler that handles Wasm assets. The project's own examples use Vite.

## Use

```ts
import { presets } from "@genavfx/core"
import { exportSpriteSheet } from "@genavfx/recorder"

const { png, metadata } = await exportSpriteSheet(presets[0], {
  frameCount: 36,
  fps: 12,
  frameWidth: 256,
  frameHeight: 256,
  columns: 6,
  directions: 1,
  padding: 2,
  extrusion: 1,
})
```

`png` is a Blob. `metadata` holds the resolved options, the sheet size and the rectangle, pivot and time of every frame. The export needs WebGL2 and rejects blank frames and frames that touch an edge.

See the [cross-engine guide](https://github.com/GenaHQ/genavfx/blob/main/docs/guides/cross-engine.md) for directional sheets.

## License

[Apache-2.0](https://github.com/GenaHQ/genavfx/blob/main/LICENSE)
