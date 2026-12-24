# Water, plants and air

Lit surface effects for Three.js scenes, made with small round worlds in mind and usable on any shape. They complement the [particle stage](particles.md). Try all of them with `bun run planet` at http://localhost:4292.

| Import | Provides |
|---|---|
| `@genavfx/three/water` | `OceanMaterial`, `oceanShader`, `Waterfall` |
| `@genavfx/three/flow` | `SurfaceFlow`, see [its guide](surface-flow.md) |
| `@genavfx/three/foliage` | `Foliage`, `WindField`, `growth` |
| `@genavfx/three/atmosphere` | `createCloudGeometry`, `CloudMaterial`, `AtmosphereGlow`, `LightBeam` |
| `@genavfx/three/surface-presets` | `surfacePresets`, tuned options for all of these |

None of these classes simulates anything. The host passes elapsed time and decides how full, grown or bright something is.

## Ocean

```ts
import { OceanMaterial } from "@genavfx/three/water"

const water = new OceanMaterial({ shallow: "#72e3da", deep: "#36bbdd", quality: "high" })
sea.material = water
water.update(deltaSeconds)
```

Colors, foam and ripples depend on the distance to the coast. Store it per vertex in a float attribute `shore`, positive over water. Without it the whole surface is deep water. The pattern samples object space, so spheres have no seam and no poles.

Waves tilt the light and do not move vertices. Boats and strips can therefore lie on the surface without sinking into it.

| `quality` | Draws |
|---|---|
| `high` | waves, ripples, moving foam |
| `medium` | ripples, moving foam |
| `low` | colors and a still line of foam, for weak phones |

When land and sea are one mesh, put `oceanShader` into your own fragment shader with the uniforms of `createOceanUniforms`. It offers `oceanColor` and `oceanBump`.

## Waterfall

```ts
import { Waterfall } from "@genavfx/three/water"

const fall = new Waterfall({ width: 0.6, height: 1.4, reach: 0.4 })
cliff.add(fall.object)
fall.fill(1)
fall.update(deltaSeconds)

const foot = fall.object.localToWorld(fall.foot.clone()).toArray()
stage.play("water-mist", { position: foot })
stage.play("water-foam", { position: foot })
```

## Plants

```ts
import { Foliage, growth, WindField } from "@genavfx/three/foliage"
import { surfacePresets } from "@genavfx/three/surface-presets"

const wind = new WindField(1)
const trees = new Foliage(geometry, material, 200, wind, surfacePresets["tree-sway"].options)
scene.add(trees.object)
trees.setMatrix(i, matrix) // turn it to plant it on a slope or a sphere

// Every frame:
wind.update(deltaSeconds)
trees.setGrowth(i, growth(age - delay))
```

- The model stands on y = 0 and grows along +Y. Its root never moves.
- Every plant has its own phase, and gusts travel over the field. The wind has one world direction, and each plant bends along the ground it stands on.
- `stiffness` 0 bends like grass and 1 stands still. `crown` is the share of the height above which leaves begin. They appear after the stem.
- `young` is the color of a sprout and needs a material with vertex colors.
- Shadows sway and grow as well.
- `growth` overshoots by about a tenth and ends at exactly 1. Subtract a delay per plant for a staggered field.

Particle presets that go with it: `tree-growth`, `flower-bloom`, `falling-leaves` and `floating-pollen`.

## Air

- `createCloudGeometry(seed)` with `CloudMaterial` gives soft two-tone clouds without lights. `distance` fades them into the haze. Both work with `InstancedMesh`.
- `AtmosphereGlow` is a halo around a ball. It adds light, so it shows more on a dark sky.
- `LightBeam` is a cone of light along +Z. It lights nothing. Lower `additive` in front of a bright sky.

## Limits

- These classes extend the shader chunks of Three.js and need `WebGLRenderer`. A test applies every patch to the shaders of the installed release.
- `Foliage` never culls by itself, because its plants may surround the camera. Call `setVisible(i, false)` for plants that cannot be seen, such as those on the far side of a planet. They and plants with growth 0 cost nothing.
- `surfacePresets` are plain options without a schema.
