# Effects on moving parts

`AttachedEmitter` in `@genavfx/core` keeps a particle effect on a mount: a socket on a part that moves, turns fast, gets swapped or comes off. `AttachedEmitterSet` holds one emitter per socket, and `LinkEmitter` draws arcs between two moving points. They sit on top of the [particle stage](particles.md) and add no simulation of their own: TypeScript computes one world pose and one velocity per frame, and Rust does the rest.

The host keeps its physics, its triggers and its rules. GenaVFX gets a pose, an optional velocity and a strength. It does not depend on a physics engine.

Try it with `bun run attached` at http://localhost:4297. See [Playground](#playground).

## Quick start

```ts
import { AttachedEmitter, createParticleStage } from "@genavfx/core"
import { objectMount } from "@genavfx/three/mount"
import { ParticleView } from "@genavfx/three/particles"

const stage = await createParticleStage()
const view = new ParticleView()
scene.add(view.object)

// `socket` is an empty Object3D on the part, with +Y pointing out of the nozzle.
const plume = new AttachedEmitter(stage, "thruster-plume", objectMount(socket))

// Every frame, after the host moved its parts:
plume.setStrength(throttle) // 0 emits nothing
plume.update()
stage.update(deltaSeconds)
view.update(stage)

// When the part is gone for good:
plume.dispose()
```

## Mounts

A mount is a function that returns the world pose of a socket, or `null` while the socket does not exist:

```ts
type MountSource = () => { position: Triple; rotation: Quadruple; scale?: Triple } | null | undefined
```

- `position` is in world meters, `rotation` is an XYZW quaternion, `scale` defaults to 1.
- The pose is read at once, so the function may return the same object every time.
- While the result is `null`, or holds a number that is not finite, the emitter emits nothing and throws nothing. Its living particles finish. When the mount returns, the effect continues there without a streak and without a backlog.

`objectMount(object, options)` in `@genavfx/three/mount` makes a mount from an `Object3D`. It decomposes the world matrix once per call into objects that it reuses, so it allocates nothing per frame.

| Option of `objectMount` | Meaning |
|---|---|
| `root` | The mount exists only while the object is below this object, usually the scene. Without it the object needs a parent |
| `refresh` | Update the world matrix of the object and its parents on every call. Defaults to true. Pass false when the host has updated the matrices of the frame already |

A bone of a skinned mesh is an `Object3D` too: `objectMount(mesh.skeleton.getBoneByName("hand"))`. For a pose without an object, `matrixMount(matrix, { offset })` takes a function that yields a world matrix, or `null` while there is none, and allocates nothing either.

Any other host writes the function itself, for example from the transform of a rigid body times the local transform of the socket.

## Coordinates

Everything is in world space, in meters, right-handed, with +Y up. The conversion happens once:

| Step | Who | What |
|---|---|---|
| 1 | Host | World pose of the mount, from its scene graph or its physics |
| 2 | `AttachedEmitter.update` | Mount pose, then `offset`, then `direction`, to one world position and one rotation whose +Y is the direction |
| 3 | Stage | Simulates in world space. `local` emitters of the document keep their particles relative to that pose, `world` emitters leave them behind |
| 4 | `ParticleView` | Draws world positions. Add `view.object` to the scene itself with an identity transform, never under a moving part |

- `offset` and `direction` are in the mount frame. A mount scale applies to both, so a negative scale mirrors them: an emitter on the mirrored half of a body emits the mirrored direction.
- The mount scale does not resize the effect. Use the `scale` option for that.
- The effect itself is turned, never mirrored: `swirl` keeps its sense on a mirrored mount, and so does the roll about the direction.
- A `direction` of zero length, or one that is not finite, gives the +Y axis of the mount.

## Options

`new AttachedEmitter(stage, effect, mount, options)` takes the id of a preset or a defined effect, or a document. `mount` may be `null` to attach later.

| Option | Meaning |
|---|---|
| `offset` | Emitter point in the mount frame, in meters. Defaults to the mount origin |
| `direction` | Direction in the mount frame that the effect stands on, like `normal` of `play`. Defaults to +Y |
| `scale`, `colors`, `seed` | As for `play`. They apply when the effect next starts |
| `strength` | Energy at the start, 0–8. Change it with `setStrength` |
| `inherit` | Share of a velocity given to `update` that particles can inherit, 0–1. Defaults to 1 |
| `autoStart` | Emit from the first update. With `false` the emitter waits for `start`. Defaults to true |
| `trail` | Also draw a ribbon behind the emitter point, with the options of `stage.trail`. It takes one of the 64 trails |

`offset`, `direction` and `inherit` are read on every update from `emitter.options`, so they can change while the emitter runs.

## Velocity

Emitters with `inheritVelocity` give new particles a share of the velocity of the emitter point. There are two sources for it. Use one per mount, never their sum.

| `update(...)` | Velocity of the emitter point |
|---|---|
| nothing | Derived by the stage: the distance between two updates, divided by the time. It contains the turning of the mount already |
| `[x, y, z]` | Given by the host in m/s and used as it is |
| `{ linear, angular, center }` | Given as the motion of the rigid body: `linear + angular × (point − center)`, computed for the emitter point |

```ts
import { pointVelocity } from "@genavfx/core"

// The same as update({ linear, angular, center }) does:
const arm = [point[0] - center[0], point[1] - center[1], point[2] - center[2]]
plume.update(pointVelocity(linear, angular, arm))
```

A given velocity is used as it is, so the turning of a mount is counted once. It replaces the derived velocity only for `inheritVelocity`. Where particles are born along the path of a fast emitter, and what `perMeter` emits, still follow the distance that the effect really travelled.

Give the velocity when the host knows it better than two positions do: with long or uneven frames, after a jump, or to take only a share of it with `inherit`. `update()` without an argument returns to the derived velocity.

## Signals

`setStrength` changes the energy of a running effect, with the range and the meaning of `strength` of `play`: counts scale with it, speeds with its square root, and 0 emits nothing. Feed it real signals every frame.

| Effect | Signal |
|---|---|
| `thruster-plume`, `nozzle-glow` | Throttle |
| `skid-dust` | Slip of the wheel, 0 while it rolls freely |
| `wing-ribbons` | Air speed |
| `bubble-wake` | Speed × immersion |
| `foot-puff`, `spring-ring` | Impulse of the contact, compression of the spring, as the strength of the one-shot |

## Life of an emitter

| Call | Effect |
|---|---|
| `update(motion?)` | Follow the mount. Once per frame before `stage.update`, also while the time is paused |
| `stop()`, `start()` | Pause and continue emission. The effect keeps its slot and follows the mount. Nothing is owed for the time in between |
| `setStrength(value)` | See [Signals](#signals) |
| `burst(effect, options)` | Play a one-shot at the mount, such as `snap-sparks`. It stays where it began. Returns `null` while the mount does not exist |
| `detach()` | Stop following. Emission pauses and the effect stays at its last pose, so particles in the world keep their places |
| `attach(mount)` | Follow another mount, or the same one again. The move to it is not travel |
| `reset()` | Call after the mount jumped: a teleport, a respawn, a rebuild, a replay seek. The next update moves the effect without velocity, without `perMeter` particles and without a ribbon across the jump |
| `release()` | End for good, and let living particles and the ribbon finish. For a part that is removed during play |
| `dispose()` | Remove the effect and its particles at once. Safe to call twice, and after the stage was cleared or disposed |

A looping effect is started again when it is gone, for example after `stage.clear()`. An effect without a looping emitter plays once per `start()` and follows the mount meanwhile, which suits `spring-ring`. Ids that are not bundled count as looping.

## Sets

`AttachedEmitterSet` holds at most one emitter per key, such as a socket id.

```ts
const effects = new AttachedEmitterSet<SocketId>(stage)
effects.attach("rear", "thruster-plume", mountOf("rear"), { offset: [0, -0.2, 0] })
effects.attach("wheel-left", "skid-dust", mountOf("wheel-left"))

effects.swap("rear", "bubble-wake", { burst: "swap-poof" }) // another module, same mount
effects.detach("wheel-left")                                // the part came off
effects.get("rear")?.setStrength(throttle)

effects.update(bodyMotion) // or update((key) => motionOf(key)) for several bodies
effects.reset()            // after a teleport or a rebuild
effects.dispose()          // everything at once; the set can be used again
```

`attach` on a key that has an emitter, `swap` and `detach` release the old emitter, so its particles finish. Each key uses one effect, plus those that still finish, however often it is swapped.

## Links

`LinkEmitter` draws arcs between two world points, such as a magnet and what it pulls. A few looping effects travel from the first point to the second, again and again. `magnet-arcs` leaves particles per meter, so the arcs are traced at any distance.

```ts
const link = new LinkEmitter(stage, "magnet-arcs", { strands: 3, trail: { width: 0.045, lifetime: 0.3 } })

// Every frame. `null` for either end means that there is no link.
link.setStrength(pull)
link.update(deltaSeconds * stage.timeScale, magnetPoint, inRange ? latchPoint : null)
```

| Option | Meaning |
|---|---|
| `strands` | Arcs, 1–16. Each one is an effect. Defaults to 3 |
| `bulge` | Height of an arc as a share of the distance, 0–2. 0 gives straight lines. Defaults to 0.3 |
| `speed` | Speed along the arc in m/s. Defaults to 5 |
| `twist` | Turns of the arcs about the line per second. Defaults to 0.15 |
| `trail` | A ribbon behind every effect. Each strand takes one of the 64 trails |
| `scale`, `strength`, `colors`, `seed` | As for `play` |

`start`, `stop`, `reset`, `release` and `dispose` work as for an emitter. Whether there is a link, and how strong, are decisions of the host.

## Presets

| Preset | Kind | +Y of the effect | Notes |
|---|---|---|---|
| `thruster-plume` | loop | Out of the nozzle | Flame, sparks and smoke that inherit the velocity of the nozzle |
| `nozzle-glow` | loop, local | Out of the nozzle | Stays on the socket |
| `skid-dust` | loop | Ground normal at the contact | Emits by time and by distance |
| `foot-puff` | one-shot | Contact normal | |
| `spring-ring` | one-shot, local | Axis of the spring | Stays with the spring |
| `wing-ribbons` | loop | Any | Emits by distance only, so it shows while moving. Add `trail` for a ribbon |
| `bubble-wake` | loop | Any | Bubbles rise against gravity |
| `magnet-arcs` | loop | Along the arc | For `LinkEmitter` |
| `snap-sparks` | one-shot | Out of the socket | A part clicks in |
| `swap-poof` | one-shot | Any | A module was swapped |

They are sized for parts of about one meter. For other events reuse what exists: `water-splash` where a body enters or leaves water, `impact-burst` and `debris-burst` for hits and breaks, `confetti` and `sparkle` for rewards.

## A host with rigid bodies

The host owns the bodies. After each physics step it reads their state and passes it on. Nothing flows back.

```ts
const effects = new AttachedEmitterSet<string>(stage)

// A part is mounted: the mount reads the body and the socket when asked.
function mounted(part: Part) {
  effects.attach(part.socket.id, part.effect, () => {
    if (!part.alive) return null
    const [position, rotation] = compose(part.body.transform, part.socket.localTransform)
    return { position, rotation, scale: part.mirrored ? [-1, 1, 1] : undefined }
  })
  effects.get(part.socket.id)?.burst("snap-sparks")
}

// Every frame, after the physics step.
function frame(seconds: number) {
  for (const part of parts) effects.get(part.socket.id)?.setStrength(part.signal())
  effects.update((id) => {
    const body = bodyOf(id)
    return { linear: body.linearVelocity, angular: body.angularVelocity, center: body.worldCenterOfMass }
  })
  stage.update(seconds)
  view.update(stage)
}

// Contacts are events of the host. They need no emitter.
function landed(contact: Contact) {
  stage.play("foot-puff", { position: contact.point, normal: contact.normal, strength: Math.min(4, contact.impulse / 5) })
}

function teleported() { effects.reset() }
function removed(part: Part) { effects.detach(part.socket.id) }
function levelEnded() { effects.dispose(); stage.clear() }
```

Call `update` once per rendered frame, not once per physics step. If physics pauses, keep calling it: a mount that stands still emits by time only, and a stage with `timeScale` 0 emits nothing.

## Migration from a loop of your own

A host that calls `effect.place` every frame works as before. The emitter replaces these parts of such a loop:

| In a hand-written loop | With an emitter |
|---|---|
| Decompose the socket matrix and call `place` | `objectMount(socket)` and `update()` |
| `kill` and `play` again to hide an effect for a while, or a strength hidden in `scale` | `stop()` and `start()`, `setStrength(0)` |
| `play` again after a teleport to avoid a streak | `reset()` |
| Keep a map from socket to effect, and stop the old one on a swap | `AttachedEmitterSet` |
| Guess a velocity from two positions | `update({ linear, angular, center })` |

Without the helper, the same controls are on `ParticleEffect`:

| Call | Meaning |
|---|---|
| `effect.warp(position, rotation?)` | Move without travel |
| `effect.setVelocity([x, y, z])`, `effect.setVelocity(null)` | Give the velocity for `inheritVelocity`, or return to the derived one |
| `effect.setStrength(value)` | Change the energy, 0–8 |
| `effect.pause()`, `effect.resume()` | Stop and continue emission. The effect keeps its slot, and its clock stands still meanwhile |

An effect that never gets these calls plays exactly as before.

## Ownership

- An emitter owns its effect and its ribbon. `dispose` or `release` it when the part is gone, or it keeps one of the 512 effects.
- A set owns its emitters. `dispose` ends all of them.
- Nobody owns the stage or the view but the host. Dispose the emitters first, or simply dispose the stage: `dispose` of an emitter is safe afterwards.
- `stage.clear()` removes the effects of all emitters. Looping ones return with the next `update`. Dispose emitters that should not.
- A mount function is held until `detach`, `release` or `dispose`.
- `ParticleView` grows its buffers by powers of two and reuses them, owns the materials it made, and never changes or disposes a `chunkMaterial` of the host.

## Time, long frames and bounds

- Paused time: with `timeScale` 0, or `stage.update(0)`, a mount may move and no particle comes from `rate` or `perMeter`, and nothing is owed later. A one-shot that is played meanwhile still starts its burst.
- Frame rate: `perMeter` gives about the same number of particles for a path at any frame rate.
- One emitter of a document starts at most 2,000 particles per `stage.update` from `rate` and `perMeter` together, however long the frame or far the move. What is above that is dropped, not owed. Bursts are not limited by it, and `setBudget` caps the living particles as before.
- A stage update is at most 10 seconds and is split into at most 16 steps.
- `reset` is for jumps. A fast move that is real travel needs none.

## Cost and limits

An emitter costs one mount call, some arithmetic and one or two calls into Wasm per frame, and one more with a `trail`. Measured without drawing by `bun tools/benchmark/attached.ts` on 2026-12-23 on an Intel Core i5-9400F with Windows x64 and Bun 1.4.4. A frame is the mounts, the emitters, `stage.update` and `stage.packets`. The mounts turn on arms at 3 rad/s.

| Scenario, 600 frames of 1/60 s | Particles at end | Frame median | Frame 95th | Emitters alone, median | Emitters alone, 95th |
|---|---|---|---|---|---|
| No emitters | 0 | 1 µs | 2 µs | 0.1 µs | 0.1 µs |
| 1 attached thruster plume, velocity given | 38 | 5 µs | 7 µs | 1.2 µs | 2.3 µs |
| 10 attached thruster plumes, velocity given | 357 | 39 µs | 76 µs | 10.6 µs | 17.9 µs |
| 50 attached thruster plumes, velocity given | 1,780 | 188 µs | 338 µs | 52.6 µs | 100.8 µs |
| 50 attached thruster plumes, velocity derived | 1,780 | 162 µs | 289 µs | 33.9 µs | 60.3 µs |
| 50 thruster plumes placed by hand with `place` | 1,780 | 158 µs | 320 µs | 24.9 µs | 50.9 µs |
| 1 attached emitter, five presets in turn | 38 | 5 µs | 6 µs | 1.1 µs | 1.7 µs |
| 10 attached emitters, five presets in turn | 422 | 62 µs | 88 µs | 10.2 µs | 16.5 µs |
| 50 attached emitters, five presets in turn | 2,120 | 295 µs | 618 µs | 51.5 µs | 110.2 µs |
| 10 links of three arcs | 1,170 | 116 µs | 190 µs | 24.2 µs | 39.4 µs |

| Repeated operation | Rounds | Median | 95th percentile | Wasm memory | JS heap after a collection |
|---|---|---|---|---|---|
| Swap the effect of one of 8 sockets, with a poof, and update | 20,000 | 97.1 µs | 175.1 µs | 2,490,368 → 2,490,368 bytes | 6,837 → 6,853 KiB |
| Create, update and dispose an attached emitter | 100,000 | 2.3 µs | 3.4 µs | 2,490,368 → 2,490,368 bytes | 7,519 → 7,535 KiB |
| Attach to and detach from a set | 100,000 | 1.2 µs | 2.8 µs | 2,490,368 → 2,490,368 bytes | 7,540 → 7,546 KiB |
| A mount that leaves and returns every 30 frames | 100,000 | 2.6 µs | 4.4 µs | 2,490,368 → 2,490,368 bytes | 7,551 → 7,562 KiB |

The memory is compared after a tenth of the rounds and at the end. At the end of the run the stage held no effect, particle or trail. With one swap per frame the stage held 89 effects: 8 that run, and the poofs and old effects that still finish. The tables are the second of two runs on a computer that was also doing other work, and the 95th percentiles varied between them. GPU time and phones were not measured.

- An emitter takes one of the 512 effects of a stage, a `trail` one of the 64 trails, and a link one effect per strand.
- `local` particles belong to the effect. When an emitter is attached to another mount, the ones that live jump with it. They are short-lived in the presets.
- A mount with shear is not supported: the effect takes the rotation and the scale that the mount reports.
- With frames longer than 1/60 s, `world` particles of a fast emitter are born along the last part of the path of the frame only. See [known issues](../KNOWN_ISSUES.md).
- Results repeat for the same calls, seeds and time steps.

## Playground

`bun run attached` starts it at http://localhost:4297. Its [source](../../examples/three-attached/src/main.ts) uses plain boxes, cylinders and balls as fixtures.

- **Spinning nozzle:** a plume and a glow on a turning arm. Choose where the velocity of the nozzle comes from, how much of it is inherited, and the direction of the nozzle.
- **Swappable sockets:** a set of four sockets on a sliding body. Swap modules, take a part off and put it back, teleport.
- **Contacts:** a puff where a ball lands and rings on a spring pad, with the strength of the impact.
- **Underwater wake:** bubbles by speed × immersion, and a splash at the surface.
- **Magnet endpoints:** a link between a magnet and a ball that leaves its range.
- **Controls:** direction, speed, inheritance, intensity, time scale, a quality that calls `setBudget`, the seed, reset, pause, dispose and recreate. The counters show emitters, effects, particles, trails and dropped particles.
- **Usage:** a complete TypeScript program for the current demo and settings. `bun run test-packages` type-checks nine of them against the built packages and runs five in Chrome.

`node tests/attached.mjs` drives the built playground in Chrome.
