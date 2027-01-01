# Particle effects for gameplay

`ParticleStage` in `@genavfx/core` plays pooled particle effects and trails. Use it for things that happen in a game: a landing, a pickup, a gust of wind. `ParticleView` in `@genavfx/three/particles` draws them in a Three.js scene.

It is separate from the layered effects of the Studio. Those sample a closed-form shape and can jump to any time. The stage steps its particles, so an emitter can move, turn, stop early and react to gravity that changes while particles fly. See [decision 0002](../decisions/0002-stateful-particles.md).

For effects along a line see [strokes and paths](strokes.md), and for effects that follow a moving part see [effects on moving parts](attached-effects.md). All presets are in the Effects library of the Studio, which plays, scrubs, imports and exports them. To change their emitters use `bun run particles` at http://localhost:4291. See [Playground](#playground).

## Install

The packages on npm do not have these effects yet. Inside this workspace, depend on `"@genavfx/core": "workspace:*"` and `"@genavfx/three": "workspace:*"`. For another project, pack tarballs and commit them there:

```sh
bun run build-packages
node tools/pack-local.mjs ../my-game/vendor core three
```

Depend by relative path on the files that it prints, such as `"@genavfx/core": "file:vendor/genavfx-core-1a2b3c4d.tgz"`, and install `three` 0.187 or 0.188 with its types. The bundler must handle Wasm assets. With Vite, keep core out of dependency optimization, which would separate the module from its Wasm file on the development server:

```ts
export default { optimizeDeps: { exclude: ["@genavfx/core"] } }
```

## Quick start

```ts
import { createParticleStage } from "@genavfx/core"
import { ParticleView } from "@genavfx/three/particles"

const stage = await createParticleStage()
const view = new ParticleView()
scene.add(view.object)

// One-shot effects free themselves.
stage.play("landing-dust", { position: [0, 0, 0], normal: [0, 1, 0], strength: 0.8 })

// Keep the result of a looping effect to move or stop it.
const sparkle = stage.play("sparkle", { position: [2, 1, 0] })
sparkle.place([2, 1.2, 0])
sparkle.stop()

// Every frame, before rendering:
stage.update(deltaSeconds)
view.update(stage)

// When finished:
view.dispose()
stage.dispose()
```

| Option of `play` | Meaning |
|---|---|
| `position` | World position |
| `normal` or `rotation` | Surface the effect stands on. The emitter's +Y axis points along it |
| `scale` | Size, including distances and speeds |
| `strength` | Energy, 0–8. Counts scale with it, speeds with its square root |
| `colors` | Palette that replaces the authored one in all emitters |
| `seed` | Fixed seed. By default every call looks different |

Every option has a default, so `stage.play("confetti")` is a complete call.

`setGravity` and `setWind` act on living particles at once. On a small planet use `setGravityCenter([x, y, z], acceleration)` instead of `setGravity`: every particle then falls toward that point, with the same pull at any distance. `timeScale` slows down or pauses the stage. `clear` removes everything between levels. `update` returns the handles of effects that ended.

The result of `play` stays safe to use after the effect ended: `playing` is false and the other calls do nothing, also when a later effect uses the same slot. Only a disposed stage throws.

| To end | Use |
|---|---|
| Emission, and let living particles finish | `effect.stop()`, `trail.release()` |
| Emission for a while, and keep the effect | `effect.pause()`, then `effect.resume()` |
| One effect at once | `effect.kill()` |
| Everything in the stage, but keep the definitions | `stage.clear()` |
| The stage and its Wasm memory | `stage.dispose()` |
| Geometries, materials and instance buffers | `view.dispose()` |

### Trails

```ts
const trail = stage.trail({ width: 0.4, lifetime: 0.3, color: "#fff8e6" })
trail.extend([x, y, z]) // once per frame, before stage.update
trail.cut()             // after a teleport
trail.release()         // fades out and frees itself
```

### Three.js integration

- Add `view.object` to the scene itself. The streams are in world space, so the object and its parents need an identity transform.
- One view draws a whole stage. Create both once and keep them between levels.
- Call `stage.update` once per frame, then `view.update`, then render. The streams are borrowed from Wasm memory, so do not keep them.
- `ParticleView` takes `castShadow` for solid chunks and `chunkMaterial` for a material of your own, which it does not dispose. `nearFade: [0.8, 2.5]` lets sprites and trails fade right in front of a camera that flies through them.
- `view.warmUp(() => renderer.render(scene, camera))` compiles the shaders before the first effect.
- Free the stage and the view when the page or the game closes, after the last frame.

### Highlight a mesh

`GlowPulse` pulses the emissive color of the lit meshes under an object. Each mesh gets its own material copy meanwhile, so objects that share the material stay dark. The originals return after `duration` or on `dispose`.

```ts
const glow = new GlowPulse(door, { color: "#fff1b8", frequency: 1.5, duration: 1.4 })
glow.update(deltaSeconds) // every frame
```

## Coordinate spaces

Each emitter chooses where its particles live.

- `world` particles are on their own after birth. Dust from a landing stays behind when the platform moves on.
- `local` particles move and turn with the emitter. Pass the new pose with `place` every frame. Gravity still points down in the world.

There is no third space for a parent object. Give the emitter the world pose of the parent, or of an empty object under it, and `local` particles keep their place relative to it:

```ts
socket.updateWorldMatrix(true, false)
socket.matrixWorld.decompose(position, rotation, scale)
effect.place(position.toArray(), rotation.toArray())
```

`place` counts as travel: the stage derives the velocity of the emitter from it, and `perMeter` emits along the way. After a teleport use `warp(position, rotation)`, which moves without travel. `setVelocity([x, y, z])` gives the velocity that `inheritVelocity` uses instead of the derived one, and `setVelocity(null)` returns to it. `setStrength` changes the strength of a playing effect. [`AttachedEmitter`](attached-effects.md) does all of this for a socket on a moving part.

`place` sets both position and rotation. Leaving out the rotation turns the emitter back to +Y up. `position`, `normal`, gravity and wind are always in world space, in meters with +Y up.

Turning the emitter turns the direction of new `world` particles and all `local` ones. A scene that rotates needs nothing else: compute the world position and normal of the contact and play the effect there.

## Round surfaces

```ts
stage.setGravityCenter([0, 0, 0], 9.81) // fall toward the middle
stage.setGround([0, 0, 0], 5)           // land on a ball of radius 5
```

| Field of an emitter | Meaning |
|---|---|
| `align: "volume"` | Particles are born with the direction of the volume as their normal, for example straight out of a sphere. `lift` and `facing: "surface"` follow it |
| `cling: true` | Particles keep their height above the gravity center and glide over the surface. Without a center they keep their distance from the emitter origin |
| `contact` | On reaching the ground, `rest` there or `end`. By default they pass |

`sphere` and `hemisphere` volumes emit evenly over their surface. Their `radius` is the surface offset. `speed` moves along the radius, `swirl` along the tangent around the axis, and `orbit` turns particles about it at a fixed angular speed. The axis is the +Y of the emitter, so `rotation` or `normal` chooses it.

## Presets

| Category | Presets |
|---|---|
| impact | `landing-dust`, `settling-dust`, `impact-ring`, `debris-burst`, `impact-burst`, `cartoon-star`, `wood-debris`, `wood-dust`, `rubber-puff`, `snap-sparks` |
| collectible | `sparkle` (loop), `collect-burst`, `key-unlock`, `fruit-bits`, `coin-pop`, `ready-glint` (stays with its emitter) |
| celebration | `confetti`, `firework-shell`, `firework-burst`, `firework-fountain` (loop), `sky-lantern-rise` (loop), `envelope-open`, `finish-burst`, see [below](#fireworks-and-festivals) |
| movement | `foot-strike`, `rotation-wind`, `speed-lines` (loop, needs movement), `respawn-burst`, `spring-pop`, `motion-streaks` (loop, needs movement), `skid-dust` (loop), `foot-puff`, `spring-ring` (stays with its emitter), `wing-ribbons` (loop, needs movement), `paw-steps` (loop, needs movement, see [below](#paw-prints)), `cloud-puff-trail` (loop, needs movement), `jump-ring` |
| propulsion | `thruster-plume` (loop), `nozzle-glow` (loop, stays with its emitter) |
| magic | `portal` (loop), `portal-open` |
| environment | `floating-dust` (loop), `floating-pollen` (loop, fills a shell of about 6 meters around its origin), `fireflies` (loop), `wind-stream` (loop), `chimney-smoke` (loop), `steam-train` (loop, denser while it moves), `blowing-sand` (loop), `autumn-leaves` (loop), `wind-streak` (loop, blows along the emitter normal), `petal-wind` (loop, follows the wind of the stage) |
| water | `water-splash`, `water-ripple`, `water-mist` (loop), `water-foam` (loop), `surface-wake` (loop, needs movement), `bubble-wake` (loop, bubbles rise against gravity), `geyser-jet` |
| vegetation | `tree-growth`, `flower-bloom`, `falling-leaves`, `leaf-burst` |
| planetary | `orbital-particles` (loop), `spherical-emission` (loop), `radial-gravity` (loop, needs a gravity center and a ground) |
| energy | `energy-charge` (loop), `energy-burst`, `merge-flare`, `bell-resonance`, `beam-spark` (loop), `magnet-arcs` (loop, needs movement, made for a [`LinkEmitter`](attached-effects.md#links)), `sound-wave` |
| combat | `leech-drops` (loop, runs into its origin), `web-threads`, `part-pop`, `stink-bubbles` (loop), `goo-bubbles` (loop) |
| ice | `frost-flakes` (loop) |
| transition | `cloud-wipe` (covers about six meters for a moment, so swap the scene behind it), `pixel-dissolve`, `swap-poof` |
| defense | `shield-shimmer` (loop, stays with its emitter) |
| status | `dizzy-stars`, `dizzy-halo` (loop, stays with its emitter), `sweat-drop`, `surprise-lines` |
| ink | `ink-drop`, `ink-splash`, `ink-trail` (loop, needs movement), `ink-dust` |
| honey | `honey-splash`, `honey-drip` (loop) |
| packaging | `cardboard-scraps`, `tape-snap` (under 0.4 seconds), `packing-peanuts` |
| emotion | `heart-puff` |

A motion trail is not a preset but [`stage.trail`](#trails), and a glow pulse is [`GlowPulse`](#highlight-a-mesh), because they follow a path and a mesh. The presets for thrusters, wheels, feet, springs, wings, wakes, magnets and sockets are described with their signals under [effects on moving parts](attached-effects.md#presets).

For fights, [skill effects](skill-effects.md) draw slashes, beams, fields and warnings next to these presets. For runs with speed, portals or a rewind, see [temporal effects](temporal-effects.md). For machines, [mechanical effects](mechanical.md) choose among these presets and add lines such as pulses, beams and airflow. For piles of boxes, see [parcel effects](parcel.md).

The presets are sized for objects of about one meter. Use `scale` for others, and `colors` for surfaces: green for grass, white for snow.

### Paw prints

`paw-steps` leaves prints at equal distances, flat on the plane of the emitter. The toes point along its +Z, which is the front of a glTF model, so pass the rotation of the walking character:

```ts
const steps = stage.play("paw-steps", { position: cat.position.toArray() })
steps.place(cat.position.toArray(), cat.quaternion.toArray()) // every frame
```

Without a rotation all prints point the same way, because no field of a document turns flat particles along the movement. The prints wander a little to both sides at random and do not alternate between left and right.

### Fireworks and festivals

Fifteen presets for celebrations and cheerful games, most of them in gold, orange and red. Sizes and distances are those at `scale` 1 and `strength` 1, and the last column is the most particles that live at once.

| Preset | Length | What it shows | Particles |
|---|---|---|---|
| `firework-shell` | 2.4 s | A spark with a thin tail climbs 12 m in 0.9 s and opens into a round flower about 9 m wide | 90 |
| `firework-burst` | 1.5 s | Only the flower, around the emitter | 90 |
| `firework-fountain` | loop | Sparks from the ground, up to 2.5 m high | 62 |
| `sky-lantern-rise` | loop | Paper lanterns that rise for 9 s from an area of about 10 × 7 m | 33 |
| `envelope-open` | 1.3 s | Scraps of red paper, golden flecks and three coins | 32 |
| `finish-burst` | 2.6 s | Paper strips, stars and sparks from a line of about 10 m along X, up to 7 m high | 79 |
| `coin-pop` | 0.42 s | A ring and four sparkles for something that is picked up often | 5 |
| `ready-glint` | 0.54 s | A glint and a ring for something that can be used again | 6 |
| `dizzy-halo` | loop | Five stars that circle a head at 0.4 m | 8 |
| `shield-shimmer` | loop | A rim and glints on a sphere of radius 0.9 m | 16 |
| `petal-wind` | loop | Petals in an area of 14 × 14 m | 54 |
| `cloud-puff-trail` | loop | Round white puffs behind something that flies, at 5 m/s | 23 |
| `sound-wave` | 0.6 s | Three rings on the ground, one after the other, out to 13 m | 3 |
| `geyser-jet` | 0.86 s | A jet of water 5 m high with drops and mist | 56 |
| `jump-ring` | 0.4 s | A flat ring of air with puffs under a jump in the air | 10 |

- `firework-shell` climbs along the normal of the emitter. Its height grows with `scale` and with the square root of `strength`, and the flower opens where the spark ends. If the host draws the rise itself, play `firework-burst` at its end.
- `petal-wind` only sinks in still air. Give the stage a wind, for example `stage.setWind([3, 0, 0])`. It also moves the lanterns a little.
- `dizzy-stars` is the short version of `dizzy-halo`. It plays once and ends after about a second.
- `coin-pop` and `jump-ring` stay where they started. `ready-glint`, `dizzy-halo` and `shield-shimmer` follow their emitter.
- A single entry in `colors` paints all parts of an effect alike, also the flame and the paper of a lantern.

## Your own effects

A document holds 1–16 emitters that play together. Give them a `delay` for a sequence. Pass the document to `play`, or register it with `define` and play it by `id`.

```json
{
  "schemaVersion": "1.0",
  "id": "bubble-pop",
  "name": "Bubble Pop",
  "category": "impact",
  "emitters": [
    {
      "sprite": "disc",
      "facing": "camera",
      "space": "world",
      "volume": { "kind": "sphere", "radius": 0.3, "inner": 0.8 },
      "burst": 12,
      "lifetime": [0.3, 0.5],
      "speed": [0.5, 1.5],
      "drag": 3,
      "size": [0.05, 0.12],
      "colors": ["#bfe9ff", "#ffffff"],
      "opacityCurve": [[0, 1], [1, 0]]
    }
  ]
}
```

The [JSON Schema](../../packages/schema/particles.schema.json) lists every field with its range, and the TypeScript type `ParticleEmitter` explains them. Rust checks documents again and throws the first problem as a string.

- `additive` runs from 0, which covers the background like paint, to 1, which only adds light. Both kinds share one draw call.
- `cloud` is the crisp, shaded puff of a comic. `puff` is its soft relative. Give both a range of `angle`, so that no two look alike.
- `chunk` is a solid rounded box that the lights of the scene shade. All other sprites are flat and unlit.
- `offset` moves the middle of the volume away from the emitter, in its frame. It grows like the distance that a particle covers: with `scale`, and with the square root of `strength`. Use it with `delay` to let one emitter begin where the particles of another arrive.
- `facing: "surface"` lies on the emitter surface. `tumble` starts at a random angle and turns about a random axis.

## Playground

`bun run particles` starts it at http://localhost:4291. Its [source](../../examples/three-particles/src/main.ts) is also an example of a host.

- **Playback:** play, restart with the same seed, pause, stop, clear, loop, time scale, strength, scale, tint and a fixed or random seed. "Turn platform" turns the surface under a playing effect.
- **Scene:** background, camera views, and a quality that calls `setBudget`: Low `(0.4, 1500)`, Medium `(0.7, 4000)`, High `(1, 10000)`. The counters show frame rate, main-thread time per frame, effects, particles, draw calls and triangles.
- **Inspector:** the values of every emitter. A change plays at once. A value outside its range shows the message of the validator, and the last valid effect keeps running. Curves are edited as JSON.
- **JSON:** edit, import and export the document.
- **Usage:** a complete TypeScript program that plays the current effect with the current settings. `bun run test-packages` type-checks and runs two of them.
- **Showcase:** a room of generic shapes that turns by quarter turns, with captions. It shows ambient dust, sparkles, wind arcs, landing dust, a trail, debris under gravity that flips, one effect on four surfaces, a portal and confetti. The script in [showcase.ts](../../examples/three-particles/src/showcase.ts) lists what plays when.

## Case study: Gravity Room

Gravity Room is a puzzle game in another repository. The player turns a room by quarter turns, and everything loose in it falls to the new floor. One stage and one view serve all levels, from tarballs made as described under [Install](#install).

| Event | Effects |
|---|---|
| The room starts to turn | `rotation-wind`, with a normal along the view axis whose sign follows the direction |
| The turn ends | `settling-dust` |
| Something lands | `landing-dust` with the contact normal and a strength from the speed. Above a speed also `impact-ring` |
| The player falls fast | A trail, released when the fall ends |
| A pickup waits, then is taken | `sparkle` loop, then `collect-burst` |
| A switch is pressed or a gate opens | `impact-ring` with `GlowPulse` on the gate, `key-unlock` |
| A cracked block breaks, a spring fires | `debris-burst`, `spring-pop` |
| The exit opens, the player leaves | `portal` loop, then `portal-open` and `confetti` |
| Undo, restart, next level | `stage.clear()` |

Effects never feed back into the game. The simulation of the room does not import GenaVFX. It emits events, the view answers them with effects, and no rule reads a particle. So a graphics setting can lower the particle budget, and an undo can clear the stage, without changing how a level plays. The stage even has its own gravity, weaker than that of the game rules, to keep bits in the air for longer.

## Cost and limits

`setBudget(density, maxParticles)` emits only a share of the authored particles and caps how many live. A burst keeps at least one particle. `getStatistics().dropped` counts the ones the cap refused.

`play(effect, { density })` and `effect.setDensity(share)` thin a single effect, for example far away, without changing its speeds. `essential: true` lets one ignore the budget. [`EffectBudget`](event-effects.md#budgets) sets all of this from the frame time, the load, the distance and a priority.

A view needs up to three draw calls: flat sprites, solid chunks and trails. The simulation alone, without drawing, measured with `bun tools/benchmark/particles.ts` on 2026-12-22 on an Intel Core i5-9400F with Windows x64 and Bun 1.4.4:

| Scenario | Particles at end | Median per update | 95th percentile |
|---|---|---|---|
| No effects | 0 | 1 µs | 5 µs |
| One impact: dust, ring and debris | 42 | 3 µs | 4 µs |
| Ten such impacts at once | 396 | 26 µs | 29 µs |
| Twenty sparkle emitters | 88 | 5 µs | 13 µs |
| One hundred sparkle emitters | 465 | 24 µs | 53 µs |
| 1,000 particles | 1,000 | 172 µs | 291 µs |
| 5,000 particles | 5,000 | 910 µs | 2,942 µs |
| 10,000 particles | 10,000 | 1,835 µs | 3,213 µs |

| Repeated operation | Rounds | Median | 95th percentile |
|---|---|---|---|
| Play and kill an effect | 100,000 | 0.9 µs | 7.5 µs |
| Create, use and dispose a stage | 2,000 | 52 µs | 176 µs |
| Level transition: clear, start 40 effects and a trail, first update | 2,000 | 206 µs | 2,030 µs |

The Wasm memory had the same size before and after each repeated operation. The table is the last of three runs on a computer that was also doing other work. Between the runs the median for 10,000 particles ranged from 1,835 to 4,109 µs, and the 95th percentiles varied as well. GPU time and phones were not measured.

- Particles are drawn in emission order and not sorted by depth. Large covering sprites that overlap can show in the wrong order.
- `contact` knows one ball as ground and nothing else of the scene. There is no particle that emits others. Play a second effect where the game detects a hit.
- Results repeat for the same calls, seeds and time steps. Different time steps give slightly different paths.
- At most 512 effects, 64 trails and 256 definitions per stage.
- One emitter starts at most 2,000 particles per update from `rate` and `perMeter` together, however long the frame or far the move. What is above that is dropped.
- Only a Three.js view exists. The streams are documented in the Rust module `genavfx_core::particles`.
- Colors are not tone mapped.
