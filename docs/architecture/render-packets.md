# Render stream

One borrowed Float32Array per world. Read after updateRuntime or seek and consume immediately before any further Wasm calls. Memory growth can detach a previous view. Copy with slice for storage.

| Float offset | Meaning |
|---|---|
|0–2|World XYZ|
|3|Particle diameter for billboards, strip width at this pair for ribbons and closed strips, in meters|
|4–6|Linear RGB with intensity|
|7|Opacity|
|8|0 billboard, 1 open strip (ribbon), 2 closed strip|
|9|Normalized strip coordinate u, or particle age from 0 to 1 for billboards|

Stride is 40 bytes. Each strip starts with two vertices at u = 0. Successive pairs form quads. Particle records are independent. The host supplies the camera and owns the scene. No texture, lighting or depth resources cross this ABI yet.

A closed strip can follow any loop, such as the outline of a seal or gate, and is not limited to circles. Its ends do not fade, while renderers fade the ends of an open strip.

Strip width is already included in the vertex positions. The bundled renderers therefore do not read offset 3 for strips, and the `trail` helper in @genavfx/combat leaves it at 0. They draw each billboard as a quad that extends one diameter from its center on every side, which leaves room for the glow. They do not use particle age.
