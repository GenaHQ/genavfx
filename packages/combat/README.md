# @genavfx/combat

Seekable combat clips and combos with impact timing, attachment sampling and weapon trail packets for [GenaVFX](https://github.com/GenaHQ/genavfx). It has no dependencies and does not draw. Trails use the same packet format as [@genavfx/three](https://www.npmjs.com/package/@genavfx/three) and [@genavfx/pixi](https://www.npmjs.com/package/@genavfx/pixi).

This is alpha software. See the [live demo](https://genahq.github.io/genavfx/) and the [known limitations](https://github.com/GenaHQ/genavfx/blob/main/docs/KNOWN_ISSUES.md).

## Install

```sh
npm install @genavfx/combat@alpha
```

## Use

`Combo` compiles a sequence of attacks. Sample it at any time, and read the impacts in an interval that is open on the left and closed on the right:

```ts
import { Combo } from "@genavfx/combat"

const combo = new Combo("Crescent Cleave", 3)
const beat = combo.at(1.5)
const impacts = combo.events(0, combo.duration)
```

`Attachments` binds a name to a function that returns a column-major 4×4 transform, and `Combat` samples a single four-second clip from that point. With a Three.js object:

```ts
import { Attachments, Combat } from "@genavfx/combat"
import type { Object3D } from "three"

export function launch(tip: Object3D, shield: boolean) {
  const anchors = new Attachments()
  anchors.bind("tip", () => {
    tip.updateWorldMatrix(true, false)
    return tip.matrixWorld.elements
  })
  return new Combat("Frost Needle", anchors.resolve("tip"), shield, 1)
}
```

Call `techniques()` for the names that both classes accept. See the [Combat guide](https://github.com/GenaHQ/genavfx/blob/main/docs/guides/combat.md#workspace-api) for mixed plans, projectiles and trails.

## License

[Apache-2.0](https://github.com/GenaHQ/genavfx/blob/main/LICENSE)
