# Temporal effects

Effects for worlds that move, stop, run backward and shift their origin: an endless runner, a race with a replay, a puzzle with a rewind. They are presentation only. The host passes time, places, seeds and events. The effects never call back into its rules and use no random numbers of the host.

`bun run temporal` opens a track at http://localhost:4296. A ride passes portals while you play, pause, reverse, seek and shift the origin.

## Two kinds of effects

| | Functions of time | Particles |
|---|---|---|
| Which | Everything in `@genavfx/three/temporal`, and `CameraImpulse` | `FootImpacts`, `AmbientEmitter` and every [particle preset](particles.md) |
| Reverse | Pass a smaller time or distance | Cannot run backward. The bridge clears them and plays a bounded window again |
| Origin shift | `effect.rebase(offset)`, or `group.rebase(offset)` for all | `ShiftableStage.rebase(offset)` |
| Teleport | `effect.reset()` | `emitter.reset()`, `trail.cut()` |

## Integration

A host with a fixed tick and a rewind needs a bridge, a stage, a view and a group.

```ts
import { createParticleStage, FootImpacts, ShiftableStage, TemporalEventBridge } from "@genavfx/core"
import { ParticleView } from "@genavfx/three/particles"
import { DashBurst, TemporalGroup, TravelRibbon } from "@genavfx/three/temporal"

type Cue = { type: "step"; x: number; distance: number } | { type: "shield" }

const inner = await createParticleStage()
const stage = new ShiftableStage(inner)
const view = new ParticleView()
const group = new TemporalGroup({ quality: "high" })
const ribbon = group.add(new TravelRibbon({ length: 5, memory: 60 }))
const dash = group.add(new DashBurst())
const feet = new FootImpacts(stage)
scene.add(view.object, group.object)

const bridge = new TemporalEventBridge<Cue>({
  clear: () => stage.clear(),
  advance: (seconds) => { stage.update(seconds) },
  play(cue, { seed, replay }) {
    if (cue.type === "step") feet.contact({ position: [cue.x, 0, origin - cue.distance], seed })
    if (!replay) playSound(cue)
  },
  beginLoop: () => startShield(),
  endLoop: () => stopShield(),
}, { tickRate: 60 })
```

| When | Call |
|---|---|
| A run starts | `bridge.start(runId)`, `group.reset()` |
| The simulation reports something | `bridge.emit({ tick, id, event })`, `beginLoop`, `endLoop` |
| Every tick | `ribbon.moveTo(point)`, `echo.record(time, matrices)` |
| Every frame while time runs forward | `bridge.advanceTo(tick)` |
| Every frame while the player rewinds | `bridge.scrub(tick)`, and the smaller time to the effects of the group |
| The player lets go at a tick | `bridge.resume(newBranch, tick)` |
| A replay jumps | `bridge.seek(tick)`, `group.reset()` |
| The origin of the world moves | `stage.rebase(offset)`, `group.rebase(offset)` |
| Every frame, before rendering | `view.update(stage)` |
| The page or the game closes | `group.dispose()`, `view.dispose()`, `inner.dispose()` |

Keep places in events as distances, or other values that do not depend on the origin, and turn them into world positions in `play`. An event can play again after the origin has moved.

`offset` is what is added to every world position. When the world moves back by 1,000 meters along −Z, pass `[0, 0, 1000]` to everything that has `rebase`, in the same frame as your own objects.

`clear` empties the stage, so handles of looping effects are dead afterwards. Start them in `beginLoop`: the bridge calls it again for every loop that runs at the shown tick.

### The event bridge

An event is known by its run, branch, tick and id.

- The same event twice does nothing. `emit` returns false, and `getStatistics().duplicates` counts it.
- `seek` clears the picture and plays the events of the last `window` seconds again. `replay` is true for them.
- `resume(branch, tick)` forgets everything after the tick. The new branch may use the same ticks and ids again, and those events are not replays. Events that still arrive for the abandoned future are refused and counted as `stale`.
- A loop that runs at the shown tick is active, whenever it began. After `resume` a loop is open again when its end belonged to the abandoned future.
- `setEnabled(false)` clears the picture but still records, so that `setEnabled(true)` can show the present state.
- An exception in the host is counted and passed to `error`. It does not reach the simulation.

`moment.time` is when the event was, in seconds, and `moment.elapsed` how long ago that is.

| Option | Meaning | Default |
|---|---|---|
| `tickRate` | Ticks per second | 60 |
| `window` | Seconds of events that a seek plays again | 2 |
| `step` | Longest step of the stage while it plays them, in seconds | 1/30 |
| `maxLatency` | An event older than this is recorded but not shown, in seconds | 0.25 |
| `maxEvents` | Events that are kept. The oldest go first | 2000 |

### Quality and reduced motion

Every effect in both packages takes `quality` and `reducedMotion` and can change them with `setQuality` and `setReducedMotion`. Exceptions: `CameraImpulse` has no quality, and `MaterialSweep` has only reduced motion, which dims its edge. Qualities are `"off"`, `"low"`, `"medium"` and `"high"`. `TemporalGroup` sets both for all its effects.

A lower quality draws fewer instances of the same picture and compiles nothing. `"off"` draws nothing, while the ribbon and the echo keep recording.

## Effects

Each effect of `@genavfx/three/temporal` is one draw call, `FractureFront` two. `MaterialSweep` adds none.

### Speed streaks

```ts
const streaks = new SpeedStreaks({ clear: 0.6 })
streaks.update({ time, speed: metersPerSecond / 25, travel: distance })
```

Lines at the edge of the screen for a speed of 0–1. The share `clear` of the way to the edge stays free, around `streaks.focus`. `travel` keeps the motion smooth when the speed changes, and turns it around in a rewind. Reduced motion shows fewer and slower lines.

### Foot impacts

```ts
const feet = new FootImpacts(stage)
feet.contact({ position, normal: [0, 1, 0], velocity: [0, 0, -12], surface: "sand", seed })
```

Call it for contacts that the simulation reports. Surfaces are `soil`, `sand`, `grass`, `stone` and `metal`, or `{ colors, strength, scale }`. The dust inherits a part of the velocity. The result is `null` for an unusable position, for quality `off` and when the stage is full. `dropped` counts the last case.

### Travel ribbon

```ts
const ribbon = new TravelRibbon({ length: 5, memory: 60 })
ribbon.moveTo([x, y, z])      // null while there is no body
travelAt[tick] = ribbon.travel
ribbon.rewind(travelAt[tick]) // while time runs backward
ribbon.update()               // before rendering
```

It samples every `spacing` meters, so it looks the same at every frame rate. `memory` is how many meters beyond its length a rewind can go back. A step longer than `maxStep` counts as a teleport and starts a new ribbon.

### Dash burst

```ts
const dash = new DashBurst({ reducedFlash: true })
dash.trigger({ time, position, direction: [0, 0, -1], duration: 0.5, seed })
dash.moveTo(position) // the exhaust follows the body
dash.update(time)
```

A ring, sparks and an exhaust that tapers. `maxBrightness` bounds the light of the effect, and `reducedFlash` lowers the bound and softens the start. `peakBrightness` tells the present bound. Reduced motion turns `reducedFlash` on.

### Temporal echo

```ts
const echo = new TemporalEcho({ parts: [torso.geometry, head.geometry], count: 6, lifetime: 0.5, memory: 3 })
echo.record(time, matricesOf([torso, head]))
echo.update(time)
```

Silhouettes of past poses. The host passes one world matrix per rigid part, and all poses are one draw call. A single mesh is an echo with one part. A missing part is left out. `lifetime`, `memory` and `sampleRate` together may need at most 256 poses.

### Rewind

```ts
echo.setColor("#4da3ff")
echo.update(time, true) // the poses that lie ahead of a time that runs backward
clock.place(position, [0, 0, 1])
clock.update(time, amount)
```

`ClockFragments` turns with the time that you pass, so its hands run backward while you scrub. `amount` fades it. After a resume the echo forgets the abandoned poses with the next `record`, or at once with `echo.truncate(time)`.

### Layered portal

```ts
const portal = new LayeredPortal({ radius: 3 })
portal.place([0, 2, -70], [0, 0, 1])
portal.update(time, (30 - distanceToPortal) / 26)
```

At progress 0 there is nothing, at 0.5 the veils cover everything behind it, and at 1 only the ring with its fragments and particles remains. Swap the world behind it at 0.5. Progress may go back and forth any number of times. Parts closer to the camera than about `nearFade` meters fade, so that a crossing does not fill the screen.

### Material sweep

```ts
const hide = new MaterialSweep(oldOutfit, { mode: "hide", axis: [0, 1, 0] })
const show = new MaterialSweep(newOutfit, { mode: "reveal", axis: [0, 1, 0] })
hide.setProgress(p)
show.setProgress(p)
hide.finish(); show.finish() // or cancel()
```

Works on the built-in materials of any object, in the pattern `sweep` or `dissolve`. Each mesh shows a masked copy meanwhile. `finish`, `cancel` and `dispose` all return the original materials. After `finish` an object that was hidden has `visible = false`, and `cancel` restores its visibility from before. `skipped` counts materials that cannot be masked. A second sweep of the same mesh cancels the first.

### Fracture front

```ts
const front = new FractureFront({ width: 6, ahead: 5, behind: 9 })
front.update({ time, distance, position: [0, 0, origin - distance], direction: [0, 0, -1] })
```

Cracks up to `ahead` meters in front, a glowing edge, and fragments and dust behind it. Everything follows from `distance`. When it shrinks, the same fragments rise again and close the cracks. The host removes its own ground behind the front.

### Air around a moving anchor

```ts
const air = new AmbientEmitter(stage, "blowing-sand")
air.update({ position: [0, 0, z] }, [0, 0, -speed]) // null while there is no anchor
air.setIntensity(0.5)
```

| Name | Particle preset |
|---|---|
| `jungle-mist` | `water-mist` |
| `blowing-sand` | `blowing-sand` |
| `autumn-leaves` | `autumn-leaves` |
| `steam` | `steam-train` |
| `city-streaks` | `wind-streak` |
| `orbital-dust` | `floating-dust` |

`ambientPresets` holds them as plain data, and an entry of your own works as well.

### Camera impulse

```ts
const impulse = new CameraImpulse({ maxOffset: 0.15 })
impulse.add({ time, direction: [0, -1, 0], strength: 0.6, seed })
const { position, rotation } = impulse.sample(time)
```

Add the offset to the camera for drawing only, after the rules have used the camera. The sum of all impulses never exceeds `maxOffset` and `maxAngle`. Reduced motion holds the camera still unless `reducedShare` is set.

## What cannot run backward

- Particles of a stage. During `scrub` the stage is empty. `seek` and `resume` play the last `window` seconds again, so what began earlier is missing unless it is a loop.
- Foot dust and ambient air, because they are particles. Ambient air starts anew after a clear, without its past.
- Sounds and anything else that the host starts in `play`. Use `replay` to leave them out.
- A ribbon or an echo beyond its `memory`. `ribbon.rewind` then returns false and the ribbon is empty.
- Fragments of `FractureFront` follow the distance, not the time. They stop in the air when the front stops.

## Limits

- Three.js with WebGL2 only.
- `DashBurst` shows one dash, and a new one replaces it. To go back to an earlier dash, trigger that one again with its own time and seed.
- `TemporalEcho` draws rigid parts. For a skinned mesh pass simple shapes and the matrices of its bones, or use [`SkinnedEcho`](event-effects.md#silhouettes-of-a-skinned-mesh), which cannot run backward.
- `MaterialSweep` does not mask shadows, and a change to the original material during a sweep does not show.
- `FractureFront` breaks along a straight line on flat ground.
- `ShiftableStage` moves the frame around its particles, not the particles. Use the inner stage only through it. Very long offsets cost precision until the stage is empty, which `clear` and most pauses between effects are enough for.
- The bridge remembers the keys of a run until the next `start`.
- Objects need an identity transform. Add them to the scene itself.

See the [measurements](../performance/temporal.md).
