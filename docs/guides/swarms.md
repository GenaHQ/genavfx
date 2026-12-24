# Swarms

`Swarm` in `@genavfx/core` moves up to 512 members that keep apart, fly together, stay near goals and wander. `SwarmView` in `@genavfx/three/swarm` draws them with one instanced mesh per part, looking along their flight and with flapping parts.

```ts
import { createSwarm, swarmStyles } from "@genavfx/core"
import { SwarmView } from "@genavfx/three/swarm"

const swarm = await createSwarm({ ...swarmStyles.butterflies, count: 6, center: [0, 3, 0] })
const view = new SwarmView([
  { geometry: body, material },
  { geometry: leftWing, material, flap: { angle: 0.9, rate: 5 } },
  { geometry: rightWing, material, flap: { angle: -0.9, rate: 5 } },
], { count: 6, scale: 0.4 })
scene.add(view.object)

swarm.update(deltaSeconds) // every frame
view.update(swarm, deltaSeconds)
```

Geometry looks along +Z with +Y up. Wings turn about the Z axis through the origin of the member. The host owns geometries and materials.

`setGoals` takes up to 16 places and each member stays near the closest one. `scatter` throws members away from a point, and they glide back. `setStyle` changes the movement at any time.

`swarmStyles` has `butterflies`, `fireflies`, `insects`, `fish`, `energy` and `leaves`. See `SwarmStyle` for every weight.

## Limits

- The swarm is ambience. It knows no obstacles and its members cannot be hit. A game simulates enemies itself, so that graphics settings never change them.
- Neighbours are compared pairwise. The cost grows with the square of the count.
- Steps are at most 1/30 s. Different frame rates give slightly different flights. The same calls and seed repeat.
