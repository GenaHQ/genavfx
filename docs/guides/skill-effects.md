# Skill effects

Effects for fights that are seen from above or over the shoulder: slashes, rings, lightning, impacts, wind, fire, frost, beams, projectiles, ground fields, shields, warnings and auras. They are drawn as chunky shapes with a dark outline, two or three tone steps and a bright rim, and every element has a shape of its own. They only show what the game decides. The game passes time, places and events, and the effects never call back into its rules.

`bun run skills` opens a moss floor at http://localhost:4298 with a button for every effect and a crowded fight.

## Integration

```ts
import { SkillEffects } from "@genavfx/three/skills"

const effects = new SkillEffects({ quality: "high" })
scene.add(effects.object)
await renderer.compileAsync(scene, camera) // before the first fight

// Something happens in the simulation:
effects.slash({ at: [x, 0.75, z], dir: yaw, radius: 2.2, arc: 1.7, color: "#ff7a1f" })

// Something lasts:
const flame = effects.cone({ kind: "fire", length: 3.5, arc: 0.95 })

// Every frame, before rendering:
flame.set({ at: nozzle, dir: yaw })
effects.update(clock, camera)

// When it is over. It fades out by itself.
flame.end()
```

| When | Call |
|---|---|
| The scene is ready | `scene.add(effects.object)`, `renderer.compileAsync(scene, camera)` |
| The simulation reports an event | `slash`, `ring`, `chain`, `burst` or `gust` |
| Something begins that lasts | `cone`, `beam`, `bolt`, `field`, `guard`, `telegraph` or `aura`, and keep the handle |
| Every frame | `set` for every handle, then `update(time)` |
| It is over | `end()` |
| The clock jumps backward, or a new round begins | `clear()` |
| The page or the game closes | `dispose()` |

Points are `[x, y, z]` in meters with Y up. A direction `dir` is a yaw in radians: 0 looks to +Z and grows toward +X, so it is `Math.atan2(dx, dz)`. An `arc` is always the whole opening. Add `object` to the scene itself, without a transform on it or its parents.

### Time

The picture is a function of the time that `update` gets. Pass the clock of the game in seconds, so that a pause, slow motion or a frozen frame needs nothing else. The same seed, times and calls give the same picture.

`start` lets an effect begin at another time than the last update. A network message that arrives 80 ms late passes the time of the event, and the effect joins in at the right moment. A start in the future waits.

### Strength

`strength` from 0 to 1 fades an effect as a whole. Use it to keep the player's own skills in front: 1 for the player and about 0.55 for everybody else. A telegraph has no strength, because nobody may miss it.

### Handles

- An effect with a handle shows nothing before its first `set`. The values are copied, so one object can be used again for every call.
- `end()` lets it fade by itself, and `alive` turns false when it is gone. Calls after that do nothing.
- A field ends by itself when `left` reaches 0.
- `alive` can turn false early when the pool is full, see [cost and limits](#cost-and-limits).

## Options of `SkillEffects`

| Option | Meaning | Default |
|---|---|---|
| `quality` | `"off"`, `"low"`, `"medium"` or `"high"`, later with `setQuality` | `"high"` |
| `reducedFlash` | Softer starts, and no light above the color itself. Later with `setReducedFlash` | false |
| `seed` | Shapes of everything that has no seed of its own | 1 |
| `floor` | Height of the floor in meters, where standing effects fade. Later with `setFloor` | 0 |

A change of quality compiles nothing. A lower one leaves out decoration, such as splinters, sparks and second strokes. Telegraphs are complete from `low` on. `off` draws nothing, telegraphs included, while handles go on.

## Effects that end by themselves

All of them take `at`, `color`, and optionally `time` in seconds, `strength` and `start`.

| Call | What it shows | Further options | `time` |
|---|---|---|---|
| `slash` | A crescent that sweeps along an arc, with a bright cutting edge | `dir`, `radius`, `arc`, `width`, `edge`, `tilt`, `reverse` | 0.3 |
| `ring` | A wave on the floor, see below | `kind`, `radius` | 0.6–1.1 |
| `chain` | Jagged lightning with branches through 2 to 6 points, and a flash at each | `points` instead of `at`, `width`, `seed` | 0.42 |
| `burst` | An impact made of pieces, see below | `kind`, `size`, `dir` | 0.45–0.8 |
| `gust` | Curling strokes of wind that run outward | `dir`, `length`, `arc` | 0.7 |

`width` of a slash is its widest place, 0.36 of the radius by default. `tilt` turns the stroke around its direction, 0 lies flat. `reverse` runs it toward a falling yaw. `size` of a burst is about the radius of the picture, and without `dir` its pieces fly to all sides.

| `ring` | Shape | | `burst` | Shape |
|---|---|---|---|---|
| `dust` | Puffs that roll outward | | `goo` | Splash crown with drops |
| `shock` | Hard band with spikes behind it | | `ice` | Splinters |
| `energy` | Zigzag line, and dashes that turn the other way | | `spark` | Star flash with streaks |
| `frost` | Crystals that grow out of the floor | | `shell` | Shards of a plate |
| | | | `star` | Toy stars |

## Effects with a handle

| Call | Options | `set` |
|---|---|---|
| `cone` | `kind`: `fire` or `frost`, `length`, `arc` | `at`, `dir`, `power` |
| `beam` | `kind`: `frost` (icy ray with glints that spiral) or `leech` (string with drops that travel back to `from`), `color`, `width` (0.3) | `from`, `to`, `power` |
| `bolt` | `kind`: `blade`, `saw`, `spit` or `shard`, `size`, `color` | `at`, `dir`, `spin` |
| `field` | `kind`: `fire`, `stink`, `web`, `dust` or `goo`, `radius`, `life`, `seed`, `color` | `at`, `left` |
| `guard` | `color`, `radius`, `arc`, `height` (1.3 of the radius) | `at`, `dir`, `whole`, `hit` |
| `telegraph` | `shape`: `circle`, `lane` or `cone`, `radius`, `length`, `arc`, `danger` | `at`, `dir`, `progress`, `fixed` |
| `aura` | `kind`: `overload`, `frozen`, `stun` or `charge`, `radius`, `color` | `at`, `power` |

All except `telegraph` also take `strength`.

- `power` from 0 to 1 is the pressure of a cone or a beam and the strength of an aura. `charge` gathers toward 1.
- `at` of a bolt is the middle of its body. A `blade` stands on the floor below it. `spin` turns a saw or a shard, by default the time does.
- `whole` of a guard falls from 1 to 0, and cracks grow with it. `hit` is 1 at a hit and falls to 0, which lights the plate up.
- Every kind of field has a color of its own, and `color` replaces it.

### Telegraphs

```ts
const warning = effects.telegraph({ shape: "circle", radius: 2.2, danger: true })
warning.set({ at: [x, 0, z], dir: 0, progress: 1 - left / total, fixed: true }) // every frame
```

`radius` is the radius of a circle, the reach of a cone or half the width of a lane. `at` is the middle of a circle, the tip of a cone or the start of a lane.

A warning can be read without its color. The outline is light and dark at once, so it stands out on any floor. The inside fills with `progress` and has hatching or chevrons that point along the blow, and a pulse announces the end. The outline is dashed until `fixed` says that the place is final. `danger` is for blows that threaten the player: red, with a double line and denser marks. Telegraphs are drawn over every other effect, and one in use is never given up.

## With particles

The effects need no particle stage. These [particle presets](particles.md) go with them: `leech-drops`, `frost-flakes`, `web-threads`, `stink-bubbles`, `goo-bubbles`, `merge-flare` and `part-pop`.

## Tone mapping and bloom

The effects draw straight to the canvas with the tone mapping and color space of the renderer, or into a linear target with half floats. Only light parts, such as the core of a lightning, exceed 1.0 there, so a bloom pass with a threshold of 1 picks them out. With `reducedFlash` nothing exceeds 1.0.

Everything uses premultiplied blending and writes no depth, so the effects need no sorting. The scene hides them where it is in front, and standing effects fade where they meet the floor.

## Cost and limits

Every class is one draw call, whatever the number of its instances, and a class without instances costs none. All twelve together are twelve. The pools are allocated once, and neither `set` nor `update` allocates.

| Class | Most at once | | Class | Most at once |
|---|---|---|---|---|
| `slash` | 40 | | `bolt` | 60 |
| `ring` | 24 | | `field` | 40 |
| `chain` | 24 | | `guard` | 40 |
| `burst` | 40 | | `aura` | 24 |
| `gust` | 16 | | `telegraph` | 64 |
| `cone`, `beam` | 24 each | | | |

A full pool gives up its oldest and faintest instance. The pool of telegraphs refuses the new one instead, unless one is already fading, and the handle is then not `alive`.

- Three.js with WebGL2 only.
- Time cannot run backward without `clear()`, because effects that ended are forgotten.
- The floor is flat. Rings, fields and telegraphs lie at the height of `at`, and the fade uses one height for all.
- The effects cast no light and no shadow on the scene, and shadows do not fall on them.
- They were made for a camera that looks down. Rings, fields and telegraphs are flat, so they are thin from the side.
- A value that cannot be drawn, such as a point with `NaN` or a radius of 0, is left out for effects without a handle.
- They were checked in Chrome on one Windows machine.

See the [measurements](../performance/skills.md).
