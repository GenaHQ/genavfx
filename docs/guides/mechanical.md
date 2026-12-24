# Mechanical effects

Generic feedback for machines, contraptions and physics puzzles: impacts by material, signals along a path, springs, bells, airflow, magnets, light beams, water and trails. The simulation of the game stays the only authority. It sends facts such as a point, a normal and an impulse, and nothing here reports back.

`bun run mechanical` opens the bench at http://localhost:4294. It plays every effect, shows its program and has a sequence with a time slider.

## Quick start

```ts
import { createParticleStage, impactResponse } from "@genavfx/core"
import { MechanicalEffects } from "@genavfx/three/mechanical"
import { ParticleView } from "@genavfx/three/particles"

const stage = await createParticleStage()
const view = new ParticleView()
const effects = new MechanicalEffects(stage)
scene.add(view.object, effects.object)

effects.impact({
  point: [0, 1, 0],
  normal: [0, 1, 0],
  response: impactResponse("wood", 4.2), // null for a light touch, which plays nothing
  seed: 7,
})
const wire = effects.pulse({ points: [[0, 0, 0], [2, 0, 0], [2, 1, 0]], duration: 0.8 })

// Every frame, in this order and with the same seconds. Scale them for slow motion or fast forward.
effects.update(seconds)
stage.update(seconds)
view.update(stage)
```

`@genavfx/three` does not depend on core, so the stage and the response are passed in. `effects.object` belongs in the scene itself, without a transform on it or its parents.

## Effects

One-shot methods return the playing effect, or `null` when there is nothing to play or no room.

| Method | Input |
|---|---|
| `impact({ point, normal, response, seed })` | `response` from `impactResponse("wood" \| "metal" \| "rubber" \| material, impulse)` |
| `bell({ point, axis, intensity, scale, colors, seed })` | Confirmed strength of the strike, 0–1 |
| `splash({ point, normal, speed, immersion, scale, colors, seed })` | Speed into the surface in m/s |
| `goal({ point, normal, budget, scale, colors, seed })` | At most `budget` particles, 10–89 |

Lasting effects return a handle with `start`, `stop`, `dispose`, `active`, `running` and `attached`.

| Method | Handle |
|---|---|
| `pulse({ points, duration, reverse, color, width, length })` | `setProgress(0–1)`, `setPoints`, `progress`, `position`. With `duration` it runs and ends by itself. Without it, the host moves it |
| `spring({ position, normal, radius, stroke, color })` | `setTravel(travel)`, `release(travel, seed)`, `compression`. `stroke` is the full travel in the unit of `setTravel`: 1 for shares, or meters |
| `airflow({ origin, direction, length, width, angle, speed, strength })` | `set(fields)`. No ribbon passes `length` |
| `magnet({ from, to, arcs, bulge, strength, speed })` | `setEndpoints(from, to)`, `setStrength`, `setSpeed`. 0 holds the arcs still, for reduced motion. An end is a point, an `Object3D` or `null` |
| `beam({ points, width, color, hit, core, flow, hitScale, hitOffset })` | `setPoints`, `hit`. It draws the given segments and calculates no reflection. `core: 0` leaves the bright line out and keeps the soft light, which only adds: for a host that draws the ray itself. `flow` is the speed in m/s of light that runs along the ray. `hitScale` is the size of the sparkle at the end, 20 widths if left out. `hitOffset` moves the sparkle from the end of the ray, for example toward the camera when the ray ends inside the outline of what it lands on |
| `wake({ normal, fullSpeed, scale })` | `set(point, immersion, speed)`. Nothing shows for a body that is fully in or out |
| `trail({ minSpeed, width, lifetime, spacing })` | `moveTo(point, speed)`. Without a speed it is measured from the distance. Lower `spacing` (0.08 m) for small bodies |

A path may contain repeated points. Fewer than two different points, a missing endpoint or a value that is not finite show nothing and do not throw.

A signal that splits is two pulses that start when the first one arrives. The host decides when that is.

### Materials

`impactMaterials` holds `wood`, `metal` and `rubber`. An entry is plain data, so a game can have its own:

```ts
const ice = {
  effect: "snap-sparks",
  colors: ["#ffffff", "#bfe8ff"],
  impulse: [0.4, 8],
  strength: [0.4, 1.4],
  scale: [0.6, 1.1],
} as const
effects.impact({ point, normal, response: impactResponse(ice, impulse) })
```

Below the first impulse nothing plays. The answer grows with the square root of the impulse and stops at the second one.

### Small worlds

`scale` multiplies sizes and starting speeds, but gravity, wind, turbulence and particles per meter belong to the world. For a machine measured in centimeters, fit the presets once:

```ts
for (const id of ["confetti", "water-splash", "surface-wake"] as const)
  stage.define(fitScale(particlePresets[id], 0.1)) // then play them with a scale near 0.1
```

### Moving and removed objects

Every handle except the magnet takes a `parent`. Its points are then local to that object and follow it. While the object is not in the scene, the handle hides, stops emitting and counts as `detached`. It returns with the object. Removing an object does not dispose its handles, so the host calls `dispose`. For a magnet, pass objects as endpoints.

## Events, replay and seek

`PresentationTimeline` in core plays the events of a simulation once each and rebuilds the picture when the time jumps.

```ts
const timeline = new PresentationTimeline<Contact>(
  {
    clear() {
      stage.clear() // the stage first
      effects.clear()
    },
    advance(seconds) {
      effects.update(seconds)
      stage.update(seconds)
    },
  },
  (hit, { seed, replay }) => {
    effects.impact({ ...hit, response: impactResponse(hit.material, hit.impulse), seed })
    if (!replay) playSound(hit)
  },
)

timeline.begin(runId)
timeline.submit(`${runId}:${eventId}`, hit, { time: tick / tickRate })
timeline.advance(seconds) // every frame instead of the two updates
view.update(stage)
timeline.seek(3.2)
```

- A key plays once in ordinary playback. `submit` returns `false` for a repeated one.
- `seek` clears the host and plays the last `window` seconds (2) again in steps of at most `step` (1/30 s). The seed follows from the key unless one is given, so the same seek gives the same particles.
- An event that is more than `maxLatency` (0.25 s) late is recorded but not played. After a tab was in the background, old bursts do not all fire at once.
- `begin` with a new id and `reset` forget everything. `maxEvents` (5000) bounds what a seek can replay.
- The timeline does not know lasting handles. After a seek the host sets them from its own state, as it does every frame. `advance(seconds, time)` tells the host the time after each step, so a host with a recording can also set them during the rebuild. A trail and a wake then come back as they were.
- Air, magnetic arcs and the light that runs along a beam loop, and by default they count the seconds they were given. A seek passes up to `window` seconds through them, so the same moment would show them in another phase each time. Pass the time on, `effects.update(seconds, time)`, and their phase follows from that time alone: two jumps to one moment draw the same lines, and scrubbing moves them back and forth with the recording.

## Lifecycle

| Call | Effect |
|---|---|
| `update(seconds, time?)` | The only source of time. 0 shows changed positions without advancing. With `time`, the time of the host after the step, looping lines take their phase from it |
| `pause`, `resume` | Hold the handles and their emission. Particles that fly follow the stage, so stop calling `stage.update` to freeze them too |
| `stop` | Fade out all handles. Each can `start` again |
| `clear` | Remove one-shot effects and timed pulses. Other handles stay |
| `setQuality("low" \| "medium" \| "high")` | Fewer lines and points. Durations and progress do not change. Set particles with `stage.setBudget` |
| `getStatistics()` | `handles`, `detached`, `oneShots`, `dropped`, `effects`, `particles`, `vertices`, `capacity`, `growths` |
| `dispose` | Safe to repeat, also after the stage was disposed |

### Who owns what

| Resource | Owner |
|---|---|
| `ParticleStage`, `ParticleView` | The host creates and disposes them |
| Mesh, buffer and material of all lines | `MechanicalEffects`. It is one draw call for any number of handles |
| A handle | Owns no GPU resource. Disposing it leaves the others untouched |
| Slots of the stage | The effect that uses them, until it ends, is cleared or disposed |

Dispose `effects` before the stage. The buffer grows when needed and is reused.

## How each effect is made

| Effect | Decision | Built from |
|---|---|---|
| Material impact | Configure and implement | `snap-sparks` for metal is reused. `wood-dust` and `rubber-puff` are new presets. `impactResponse` bounds the strength |
| Path pulse | Implement | Strip on a polyline by arc length, drawn with the existing trail shader |
| Mechanical spring | Configure and implement | `spring-pop` is reused for the release. The ring is new |
| Bell resonance | Implement | New preset `bell-resonance` in the existing stage |
| Airflow | Implement | New ribbons, because `wind-streak` cannot end at a given length |
| Magnetic field | Implement | New arcs. `LinkEmitter` moves particles between two points but draws no line |
| Optical beam | Implement | New strip and preset `beam-spark`. `LightBeam` is a cone of haze, not a ray with bounces |
| Splash | Configure | `water-splash` and `water-ripple`, scaled by speed and immersion |
| Wake | Implement | New looping preset `surface-wake` and a handle that drives it |
| Motion trail | Improve | `ParticleStage.trail` with a speed cutoff, pause, reset and return of its slot |
| Goal flourish | Configure | `confetti` and `collect-burst` within one budget |
| Events and seek | Implement | `PresentationTimeline` |

All particles are simulated by the Rust stage. The lines are calculated from the time and their inputs and hold no particles. `Path` in core samples the same arc length for the host. The adapter cannot import it, so it has a small copy, and a test compares the two.

## Compatibility

- The subpath `@genavfx/three/mechanical` is new. No existing export changed.
- `three` is a peer dependency of ^0.187.0 or ^0.188.0. The effects were checked with 0.188. They use the shader of `ParticleView` and patch no built-in material.
- The Rust sources and the generated Wasm did not change.

## Limits

- Three.js only. There is no PixiJS version.
- The stage holds 512 effects and 64 trails. What finds no room is left out and counted in `dropped`.
- A seek does not restore effects older than the window, and a trail starts again at the new place.
- Lines have no thickness toward the viewer, no shadow and no depth sorting among each other.
- Impulses of the bundled materials are tuned for bodies of about 1 kg. Use your own ranges for other masses.

See the [measurements](../performance/mechanical.md).

## Case study: a contraption puzzle

A player places planks, springs, magnets and mirrors, and a ball has to reach a bucket. The simulation runs at fixed ticks and writes immutable events. The same run can be watched again at a quarter of the speed or from any moment.

| Fact of the simulation | Picture |
|---|---|
| Contact with impulse and material | `impact` |
| Measured compression, then release | `spring.setTravel`, `spring.release` |
| A bell is struck and sends a signal | `bell`, then a `pulse` along the wire |
| The wire branches | Two pulses that start when the first arrives |
| The signal switches a fan on | `airflow.start`, with the length of the force field |
| The solver traced a ray over a mirror | `beam.setPoints` with its hit points |
| The ball enters the water | `splash`, then `wake.set` each frame |
| The ball reaches the bucket | `goal` |

Contacts go through the timeline. States such as the ray or the travel of the spring are set every frame from the tick that is shown. So a seek needs no special case: the timeline rebuilds the bursts, and the next frame sets the rest. The timed sequence of the bench is built this way from plain shapes.
