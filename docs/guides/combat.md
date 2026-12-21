# Combat showcase

Build from the [workspace](../../README.md) and open `examples/three-combat/dist/GenaVFX-Combat.html` in Chrome. For development, run `bun run combat` on port 4287.

Select **Side** above the attack list to switch to **Cinema**. Each attack has a windup, a moving shot and a contact view that follows shield timing. Select **Cinema** to return to Side. Both views retain manual camera adjustments.

Drag to orbit the scene through 360°, right-drag to pan and scroll to zoom. On a touch screen, drag with one finger or pinch and pan with two. The camera stays interactive while paused.

- Scrub Crescent Cleave, Piercing Thrust or Meteor Hammer through release and travel. The trail joins hand and weapon tip samples taken every 10 ms from the posed rig.
- Change Origin and local X, Y and Z offsets to move the charge and projectile launch. Weapon overrides change the displayed rig. Melee contact timing stays authored.
- Compare Frost Needle or Static Fang with Shield off and on. The projectile path ends on the shield plane at x = 1.32 before reaching the dummy.
- Select three targets and Solar Furnace. The arcing attack lands on the ground and produces three contacts. Enabling Shield intercepts it and suppresses the ground burst.
- Change playback speed to inspect the seven phases. Hit stop pauses for 75 ms at contact. Markers and recoil visualize the result. There is no health simulation.
- Import a self-contained glTF or GLB to replace the primary dummy. The model is centered and scaled to the target height. Contact points remain those of the training rig. External dependencies and character animation retargeting are unsupported.

## Workspace API

The [combat package](../../packages/combat/src/index.ts) samples world-space points independently of the renderer. Bind a name to a function returning a column-major 4×4 transform. Rebind to change the offset or bone.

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

Sample the launch pose at 1.25 s. Call `projectile(t)` for a point in flight or null outside it. Call `events(from, to)` once per forward interval within the four-second clip. It includes the end and excludes the start. Split intervals at loop boundaries. The showcase dispatches bubbling `impact` events on the canvas with time, point, target index and blocked flag in `detail`. Scrubbing redraws without emitting events. The `trail` helper accepts oldest-first base and tip pairs, RGB and opacity.

Run `bun run test-combat` after building. Inspect the PNG captures under `test-results/combat`. The separate Studio smoke test writes `test-results/catalog.png` for all 30 authored compositions.
