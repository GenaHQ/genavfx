# Parcel effects

Effects for piles of boxes: a look inside, a shake that runs through the pile, and a box that opens. They were made for a puzzle about a cat in the middle of a pile of parcels, but nothing in them knows about cats. Five [particle presets](particles.md#presets) go with them.

`bun run parcel` opens a pile at http://localhost:4299 with a button for each effect. Its [source](../../examples/three-parcel/src/effects.ts) is also an example of a host.

## Quick start

```ts
import { PanelBurst, StackRipple, XrayReveal } from "@genavfx/three/parcel"

const cardboard = new MeshStandardMaterial({ map: printedPaper })
const parcels = new InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 2, 0.045), cardboard, 80)

const xray = new XrayReveal({ printOpacity: 0.16 })
const ripple = new StackRipple()
const box = new PanelBurst({ size: 1 })
xray.patch(cardboard)
ripple.patch(cardboard)
scene.add(parcels, box.object)
renderer.compile(scene, camera) // see "Warm up"

// When something happens in the game
xray.open([0, 0, 0], 4)
ripple.hit(hitPoint, { direction: [0, 0, -1], strength: 0.08 })
box.play({ position: [0, 0, 0], direction: [0, 1, 0], seed: 7 })

// Every frame, with the seconds of the game. Scale them for slow motion.
xray.update(seconds)
ripple.update(seconds)
box.update(seconds)
```

A point is `[x, y, z]` or a `Vector3`, in world space and meters. A place that is missing or not finite does nothing. Sizes, times and counts that are not above 0 throw a `RangeError`, and opacities are held between 0 and 1.

`setReducedMotion(reduced)` switches each effect at any time without a new shader. The x-ray and running waves change at once, and a box that is already open ends as it began.

## X-ray

Patched materials turn to glass with bright rims behind a soft ring that grows from a point.

| Option | Meaning | Default |
|---|---|---|
| `rimColor` | Color of the rims and the ring | `#a9e2ff` |
| `rimPower` | A higher power gives thinner rims | 2.6 |
| `bodyOpacity` | Opacity of the glass away from its rims | 0.1 |
| `printOpacity` | Most that dark print keeps | 0.5 |
| `edgeWidth` | Width of the soft ring in meters | 0.5 |
| `reducedMotion` | Fade everything at once instead of a ring that travels | false |

- `open(center, radius)` takes 0.8 seconds and `close()` 0.45. `progress` runs from 0 to 1. Another `open` moves the center at once and goes on from the present progress.
- **Print:** dark texels of the base color stay as a drawing, and light ones become glass. The print of all layers adds up. In a pile of 60 to 80 boxes use about 0.16, or it hides what is inside.
- **Radius:** choose one that covers the whole pile, corners included. If something patched reaches beyond it, the ring stays as the edge of a round window, and the glass shows its lines and no bodies.
- **Closed:** the material draws the same pixels as without the patch and stays opaque. `transparent`, `depthWrite` and `forceSinglePass` change only while it is open and get their own values back. Do not set them yourself meanwhile.
- **Shape:** rims come from the angle of view and from rounded edges. A `BoxGeometry` has no rounded edges, so its glass is faint. Use a `RoundedBoxGeometry`.

## Ripple

A wave runs outward from a hit. Every instance or mesh is pushed as one rigid piece, by its own origin. Nothing changes in the matrices, so picking and physics see the pile at rest.

| Option of `hit` | Meaning | Default |
|---|---|---|
| `direction` | Main way of the push | Away from the hit |
| `strength` | Largest shift in meters, at the hit | 0.08 |
| `speed` | Meters per second that the wave travels | 8 |
| `reach` | Meters after which it has faded | 4 |
| `duration` | Seconds that one object shakes | 0.7 |

`new StackRipple({ waves })` sets how many waves can run at the same time, 1–16. The default is 4, and the oldest one gives way. Reduced motion pushes a third as far.

A material cannot move its own shadow, because Three.js draws shadows with another one. Patch that as well:

```ts
const shadow = new MeshDepthMaterial()
ripple.patch(shadow)
parcels.customDepthMaterial = shadow // customDistanceMaterial for a point light
```

With the default strength the difference is hardly visible, so a scene without it is fine too.

## Panel burst

A cardboard box of four walls, four flaps and a bottom. At the start it looks like a closed box, so it can take the place of one in the scene. The side nearest to `direction` opens first and widest. Then the walls let go and tumble away, or fold down flat with `mode: "fold"`.

| Option | Meaning | Default |
|---|---|---|
| `size` | Edge length, or width, height and depth in meters | 1 |
| `color`, `insideColor`, `tapeColor` | Outer side, inner side with the cut edges, tape | Kraft paper |
| `duration` | Seconds until all panels are gone | 1.1 |
| `capacity` | Boxes at the same time. The oldest one gives way | 2 |
| `reducedMotion` | Always fold | false |

`play({ position, rotation, direction, seed, mode })` needs only a position, the middle of the box. The same seed gives the same flight at any frame rate. Without a seed every box differs. Panels fall along −Y of the world and end small, without touching anything.

`object` is one `InstancedMesh` with a lit `MeshStandardMaterial`, hidden while nothing plays. Set `castShadow` and `receiveShadow` on it as you like.

## Several patches on one material

The patches work on `MeshStandardMaterial`, `MeshPhysicalMaterial`, `MeshLambertMaterial`, `MeshToonMaterial` and `MeshBasicMaterial`, and on a `ShaderMaterial` with the chunks `common`, `project_vertex` and, for the x-ray, `opaque_fragment`. Other shaders throw a `TypeError`.

Patch in any order, and set an `onBeforeCompile` or `customProgramCacheKey` of your own before or after. Your hook runs first and must leave those chunks in place. Repeating a patch does nothing. A second effect of the same class takes the material over.

A clone of a patched material is not patched.

## Warm up

- Patch before the first frame. A patch on a material that was already drawn compiles it again.
- `renderer.compile(scene, camera)` also compiles hidden objects, so it prepares the patched materials and the panels.
- Opening the x-ray then compiles nothing, as long as only one kind of mesh uses the material. If plain and instanced meshes share it, or if the lights of the scene change while it is open, Three.js needs a second program. Prepare it while loading:

```ts
xray.open([0, 0, 0], 1)
xray.update(1)
renderer.compile(scene, camera)
xray.close()
xray.update(1)
```

- If the panels cast shadows, draw one frame with a box far away, because `compile` leaves shadows out: `box.play({ position: [0, -1000, 0] })`, render, `box.clear()`.

## Lifecycle

| To end | Use |
|---|---|
| The x-ray, with its animation | `xray.close()` |
| All waves, or all open boxes, at once | `ripple.clear()`, `box.clear()` |
| An effect for good | `dispose()` |

`dispose` of the x-ray and the ripple returns the materials to their own look at once. The added lines stay in the shader without an effect, so nothing compiles again, and go away with `material.dispose()`, which remains your job. `dispose` of the burst leaves the scene and frees its geometry, material and buffers.

## Particles

| Moment | Presets |
|---|---|
| A parcel is torn loose | `cardboard-scraps` and `tape-snap`, with the way out as `normal` |
| A parcel bursts | `packing-peanuts` |
| The cat is happy | `heart-puff` |
| The cat walks | `paw-steps`, see [paw prints](particles.md#paw-prints) |

Play them at the surface of the parcel. Flat particles that start inside a solid box are hidden by it.

## What was measured

On 2026-12-24 with `node tests/parcel.mjs --benchmark`, in Chrome 159 at 1280 × 720 on Windows 11 with an NVIDIA GeForce RTX 2060. The computer was also doing other work.

| One update | Time |
|---|---|
| `XrayReveal`, opening and closing | under 0.1 µs |
| `StackRipple`, four waves | under 0.1 µs |
| `PanelBurst`, two boxes tumble | 8.8 µs |
| `PanelBurst`, one box folds | 4.0 µs |

No update allocated more than 100 bytes. The x-ray and the ripple add no draw call, a burst adds one, and one more for its shadow.

| Whole frame with a wait for the GPU, median | 27 boxes | 64 boxes |
|---|---|---|
| Not patched | 0.28 ms | 0.32 ms |
| Patched, at rest | 0.31 ms | 0.31 ms |
| Four waves | 0.30 ms | 0.33 ms |
| X-ray, ring moves | 0.31 ms | 0.29 ms |
| X-ray, open | 0.27 ms | 0.32 ms |
| At rest, with one `PanelBurst` | 0.28 ms | 0.34 ms |

The differences are smaller than the noise of this computer. Phones were not measured. There the open x-ray costs most, because every box in a line of sight is shaded and blended, while a solid pile hides most of them.

## Limits

- Three.js with WebGL2 only.
- Glass is blended in the order of the instances and not from back to front. With low opacities this hardly shows.
- Shadows of glass boxes stay solid. Set `castShadow` of the pile to false while it is open if they darken the inside.
- A parcel that flies out of the radius becomes solid again on its way. Choose a larger radius if it should stay glass.
- The x-ray looks at the instances of a mesh once per `open`. For a `BatchedMesh` it uses the bounding sphere of the whole mesh.
- The ripple moves pictures only. Culling uses the place at rest, so an object at the edge of the screen can vanish up to one shift too early.
- Panels do not collide, neither with each other nor with the scene.
