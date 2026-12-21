Authoring JSON → validated Rust definitions → seeded instances → typed render packets → Three.js WebGL2. React owns editing and playback. Engine objects never enter simulation.

The same packet layout feeds PixiJS WebGL via Wasm and native wgpu directly from Rust. The recorder projects packet copies for each direction and uses the Three.js preview to produce PNG frames. See the [capability matrix](../guides/cross-engine.md).

The [laboratory](../guides/laboratory.md) adds a separate composition stream for Three.js. It keeps transform sampling and seeded motion in Rust, uses owned snapshots and requires a depth-aware second pass.
