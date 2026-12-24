# Strips that fill and flow

`SurfaceFlow` in `@genavfx/three/flow` draws strips along lines that you provide: a river in its bed, marks on a road, a charge in a wire. A strip fills from one end to the other and then keeps flowing. The scene's lights and shadows apply.

See it under `river-flow` with `bun run planet` at http://localhost:4292.

```ts
import { SurfaceFlow } from "@genavfx/three/flow"

const river = new SurfaceFlow(
  [{ points, normals, width: 0.6 }], // one entry per strip
  { pattern: "water", color: "#36bbdd", speed: 0.5 },
)
terrain.add(river.object)

// Every frame:
river.set(0, { amount: filled }) // 0 empty, 1 full
river.update(deltaSeconds)

river.dispose()
```

`points` and `normals` are in the local space of the object that you add the mesh to. Raise the points slightly above the ground, because the strip has no thickness. Only the filled part is drawn, so model a dry bed below it when an empty river should be visible.

All paths of one `SurfaceFlow` share a mesh and a draw call. Create one per look and per moving parent.

| Option | Meaning | Default |
|---|---|---|
| `pattern` | `water`: drifting streaks and pale banks. `dash`: separate marks. `pulse`: bright beads. `fall`: falling water, used by `Waterfall` | `water` |
| `color`, `highlight` | Strip, and its streaks, banks and front | turquoise, pale |
| `speed` | Distance per second. 0 stands still | 0.6 |
| `spacing` | Distance between repeats | 1 |
| `glow` | Share of the color that needs no light | 0 |
| `roughness` | Material roughness | 0.25 |

## Networks

- `reverse: true` in `set` fills and flows from the last point to the first, so one path serves both directions.
- `offset` continues the pattern of the strip before it. Add up `length(path)` along the way.
- `openEnd` on a path leaves out the banks near its last point. Use it where arms of a river meet, so that no bank crosses the water.

## Limits

- The strip knows nothing about time or neighbors. The host decides when each path fills.
- A strip is flat across its width. Use short distances between points on strongly curved ground.
- It extends `MeshStandardMaterial` through its shader chunks and works with `WebGLRenderer` only.
