# Strokes and paths

`Stroke` in `@genavfx/three/stroke` draws a line, ribbon or cord along a path that can grow point by point. Use it for hand drawing, routes, runes, beams, signatures and prediction paths. `Path` and `PathEmitter` in `@genavfx/core` place particle effects along the same path.

Try everything with `bun run drawing` at http://localhost:4293.

## Use

```ts
import { Stroke } from "@genavfx/three/stroke"

const line = new Stroke({ color: "#10254d", width: 0.26, relief: 0.9 })
scene.add(line.object)

line.push({ x: 0, y: 0 })   // while the pointer moves
line.moveEnd({ x: 1, y: 0 }) // or drag the end
line.set(points, { closed: true }) // or replace the path

line.reveal(1.2)
line.update(deltaSeconds)   // every frame while effects or moving dashes run
line.dispose()
```

The path lies in the local XY plane of `object` and faces +Z. Points may have a `z`, but the strip does not turn toward it. Rotate the object to use another plane.

| Option | Meaning |
|---|---|
| `cap` | `round`, `butt` or `square` ends |
| `join`, `miterLimit` | `round`, `bevel` or `miter` corners. A miter beyond the limit becomes a bevel |
| `width`, `widthUnits` | World units, or CSS pixels with `screen` |
| `relief` | 0 is flat paint, 1 is lit like a round tube. The outline stays the same |
| `color`, `endColor`, `texture`, `textureLength` | Gradient along the path and a repeating texture |
| `dash` | `mark`, `gap`, `speed` and round or straight ends |
| `glow`, `roughness`, `opacity` | Unlit share, gloss and transparency |

`push` and `set` take a width factor per point for strokes that swell and taper. `setLook` changes everything except the shape. Nothing is uploaded for a change of the look.

| Effect | Call |
|---|---|
| Draw along the path | `reveal(seconds)` |
| Take away from one end | `erase(seconds, reverse)` |
| Fall apart into grains | `dissolve(seconds, edgeColor)` |
| Fresh ink that dries | `setWet(1)`, then `dry(seconds)` |
| Passing band of light | `shine(seconds, color)` |
| Tint the whole stroke | `setHighlight(amount, color)` |
| A knock at one place | `hit(distance, strength)` |
| Show a part | `showPart(from, to)` with shares from 0 to 1 |

`reset` ends all of them. `hit` swells and flashes only. It does not suggest that a stroke breaks, and the geometry stays as it is.

## What belongs to the host

The stroke is a picture. Input, ink limits, smoothing, forbidden places and collision shapes are rules of a game. Give the stroke and the colliders the same points and they agree: the outline of a round stroke is exactly the set of points within half a width of the path.

## Effects along a path

```ts
import { Path, PathEmitter } from "@genavfx/core"

const route = Path.curve([[0, 0, 0], [2, 1, 0], [4, 0, 0]])
const sparks = new PathEmitter(stage, "ink-drop", { spacing: 0.2, spread: 0.05, along: "normal" })
sparks.sweep(route, 0, 0.25)  // the first quarter, then 0.25 to 0.5, and so on
sparks.moveTo([x, y, z])      // or follow a moving end
```

One effect starts per `spacing` of distance, whatever the frame rate. A sweep with falling shares runs backwards. For one looping effect that follows an object, the `perMeter` field of an emitter is cheaper: move the effect with `place`.

Presets made for drawing: `ink-drop`, `ink-splash`, `ink-trail` (loop, needs movement) and `ink-dust`.

## Cost and limits

- One draw call per stroke. Adding a point writes the last piece and cap again and uploads only those. Buffers double when they are full and are reused after `clear`.
- `pop` keeps the bounds of the removed point until the next `set`.
- Overlapping parts of one transparent stroke do not show twice, because the stroke writes depth. For the same reason other transparent objects behind it are hidden when they are drawn later.
- Curves with turns below 40° per point are shaded without breaks. Send points closely enough.
- At most six hits show at once.
- Only a Three.js version exists.
