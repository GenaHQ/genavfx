# Engine audit before the laboratory

Baseline d7c06fa. Read the [architecture](../architecture/overview.md), [dependency rules](../architecture/dependency-rules.md) and [implementation evidence](../IMPLEMENTATION_STATUS.md). The existing Studio and combat builds are working. No critical defect found in the reviewed playback path. Two compatibility risks must be addressed before adding advanced geometry.

| Area | Evidence and decision |
|---|---|
| Rust core and schema | `crates/genavfx-core/src/lib.rs` and `packages/schema/effect.schema.json` validate a single shape. A layer list would break strict readers. Use an independently validated composition format. |
| Particle and geometry generation | `simulation.rs` samples stable seeds, however strip widths use XY projected normals. Shapes can become edge-on during orbit. Use actual 3D instances for the new primitives. Keep the original ten-float stream for PixiJS, wgpu and baking. |
| Wasm and SDK | World owns pooled instances and one borrowed buffer. A second Wasm call can invalidate borrowed memory. Keep composition packet ownership explicit. Live handle lookup is linear, bounded at 256. No measured case here warrants replacing it. |
| Three.js and shaders | `adapter.ts` batches quads and indexed ribbons. `material.ts` has additive shading without depth sampling. Layering volumetric sprites increases fill cost. Use geometry batches, cached materials and scene depth for the lab. |
| Timeline | Studio Player synchronizes one definition and up to two instances. Combat samples authored clips independently. Move layer delay, easing and lifetimes into a seekable Rust sampler. Avoid reproducing motion in React. |
| Resources | Preview explicitly disposes timers, controls, geometry and materials. Repeat this lifecycle for composition replacement and lab teardown. Measure retained heap separately from allocated buffer capacity. |
| Duplication and dependencies | Existing catalogs repeat shape names across schema, Rust and TypeScript. Test parity across all new names. Reuse Three.js, React, Ajv, Playwright and PNG tooling. No new third-party runtime dependency needed. |

This is a source audit of the listed paths. It does not certify every dependency or every GPU. See the [laboratory guide](../guides/laboratory.md) for measured results and limitations.
