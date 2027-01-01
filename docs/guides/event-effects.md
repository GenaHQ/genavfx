# Event effects

Parts for games in which many things happen at once: something burns down, bursts, throws a wave over the floor, and a runner escapes with a trail of silhouettes. Each part works alone, and none of them knows about rules or players.

`bun run events` opens them together at http://localhost:4302. [Its effects](../../examples/three-events/src/effects.ts) fit in one file.

| Part | Import | What it does |
|---|---|---|
| `IntensityCurve` | `@genavfx/core` | A value over time from a few keys, once or in a loop |
| `EffectSequence`, `SequencePlayer` | `@genavfx/core` | One timeline for particles, meshes, lights and calls |
| `EffectBudget` | `@genavfx/core` | Decides how many particles an effect may have |
| `colorCurve` of an emitter | Particle documents | Several colors over the life of a particle, see the [particle guide](particles.md) |
| `matrixMount` | `@genavfx/three/mount` | Attaches an emitter to a function that yields a matrix, see the [guide for attached effects](attached-effects.md) |
| `Shockwaves` | `@genavfx/three/shockwave` | Waves as meshes in one draw call |
| `AtlasSprites`, `paintAtlas` | `@genavfx/three/atlas-sprites` | Animated sprites from one texture in one draw call |
| `SkinnedEcho` | `@genavfx/three/temporal` | Silhouettes of the earlier poses of a skinned mesh |

The host owns the clock everywhere. Slow motion and a pause reach every part, because each gets the seconds of the game.

## One timeline

```ts
import { EffectSequence, SequencePlayer } from "@genavfx/core"

const player = new SequencePlayer(stage)
const burst = new EffectSequence<{ x: number; z: number }>([
  { at: 0, effect: "flash" },
  { at: 0.08, run: ({ x, z }, late) => waves.play({ at: [x, 0, z], radius: 3, color: "#ffb52e", start: clock - late }) },
  { at: 0.15, effect: "smoke", with: { scale: 1.3 } },
  { at: 0.25, lasts: 0.6, during: (_, share) => { lamp.intensity = 1 - share } },
])

const run = player.play(burst, { position: [2, 0.6, 1], scale: 1.2, context: { x: 2, z: 1 } })
run.cancel() // nothing of it happens from now on

// Every frame, in this order
player.update(seconds)
stage.update(seconds)
```

Make a sequence once and play it as often as you like. Steps of a run that fall into one frame happen in order of their time. `late` tells how long ago the exact time was, so that a mesh effect can start there. `place` moves what is still to come, and `done` reports the end or the cancellation. An effect that plays already is not stopped by `cancel`.

Use `PresentationTimeline` for events of a recorded run that can be sought. A sequence only runs forward.

## A value over time

```ts
const urgency = new IntensityCurve([[0, 0.3], [2, 0.8, "in"], [3, 2, "hold"], [3.2, 0]])
const beat = new IntensityCurve([[0, 1, "out"], [0.5, 0]], { loop: true })

sparks.setStrength(urgency.at(time)) // more and faster sparks
light.intensity = 40 * beat.at(time)
```

The eases are `linear`, `smooth`, `in`, `out` and `hold`. Reading a curve allocates nothing.

## Budgets

```ts
const budget = new EffectBudget({ levels: isPhone ? mobileEffects : desktopEffects, level: "high", adaptive: true })

// Every frame
if (budget.record(milliseconds)) waves.setQuality(budget.level === "ultra" ? "high" : budget.level)
budget.apply(stage)

budget.play(stage, "smoke", "normal", { position }, distanceToCamera)
```

| Priority | When the stage fills up | Distance |
|---|---|---|
| `essential` | Never thinned and never refused, also not by the limit of the stage | Any |
| `important` | Thins out from 80 % of the limit | Twice the range of the level |
| `normal` | From 55 % | The range of the level |
| `ambient` | From 30 % | 0.6 of the range |

`play` returns `null` when an effect was left out. For loops, ask `shareOf(priority, distance)` and pass it to `effect.setDensity`. The density changes only the number of particles, while a strength also changes their speed.

With `adaptive` the level follows the measured frame times: down within about half a second, up again after some seconds, and never above the level that was chosen. Without it the level stays, and `record` only measures.

Keep essential effects few and short. Their particles come on top of `maxParticles`.

## Shockwaves

```ts
import { Shockwaves } from "@genavfx/three/shockwave"

const waves = new Shockwaves({ quality: "medium" })
scene.add(waves.object)
waves.play({ kind: "crest", at: [2, 0, 1], radius: 3.4, height: 0.7, lobes: 9, color: "#ffb52e", edge: "#fff3c4" })
waves.update(time)
```

| Kind | Form |
|---|---|
| `crest` | A solid wall with a round profile rolls outward and sinks. `lobes` gives it humps like those of a cloud |
| `dome` | A thin shell that grows in all directions |
| `pulse` | A flat ring on the floor, for a warning that beats |

They are shaded in flat tones without the lights of the scene and are not tone mapped. The handle from `play` moves a wave with `set` and lets it fade with `end`. `setReducedFlash(true)` takes away the light above the colors.

## Animated sprites

```ts
import { AtlasSprites, paintAtlas } from "@genavfx/three/atlas-sprites"

const texture = paintAtlas(4, 2, 128, [drawMark, drawDrop, drawSpiralA, drawSpiralB])
const sprites = new AtlasSprites({ texture, columns: 4, rows: 2 })
scene.add(sprites.object)

sprites.play({ at: head, cell: 1, size: 0.3, time: 0.6, velocity: [1, 2, 0], gravity: 9 })
const spiral = sprites.play({ at: head, cell: { first: 2, count: 2, fps: 8, loop: true }, size: 0.5 })
spiral.set(head) // every frame
spiral.end()
sprites.update(time)
```

Each painter gets a pen with its origin in the middle of the cell and half a cell as its unit. The flight under velocity, gravity, drag and sway is calculated in the shader. A frame writes only ages, so these sprites suit dozens of signs and drops. Use particles for hundreds.

## Silhouettes of a skinned mesh

```ts
import { SkinnedEcho } from "@genavfx/three/temporal"

const echo = new SkinnedEcho({ root: character, count: 4, lifetime: 0.35, color: "#8fd8ff" })
scene.add(echo.object)
if (dashing) echo.record(time) // takes a pose at most every lifetime / count seconds
echo.update(time)
```

A pose is the matrices of its bones. The geometry is shared with the model, so all silhouettes of one mesh cost one draw call and little memory. Pass `meshes` to copy only the body of a character that has many parts. `TemporalEcho` remains the choice for rigid parts and for time that runs backward.

## Limits

- Three.js with WebGL2 only. Objects need an identity transform. Add them to the scene itself.
- `SkinnedEcho` leaves morph targets out, and the geometry of the model has to live as long as the echo. Bring the world matrices of the model up to date before `record`.
- Shockwaves, sprites and silhouettes are not sorted by depth among each other. Their order is fixed: silhouettes, waves, sprites.
- `paintAtlas` needs a canvas, so it runs in a browser only.
- A sequence does not run backward.
- GPU time and phones were not measured.
