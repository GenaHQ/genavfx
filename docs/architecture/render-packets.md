# Render stream

One borrowed Float32Array per world. Read after updateRuntime or seek and consume immediately before any further Wasm calls. Memory growth can detach a previous view. Copy with slice for storage.

| Float offset | Meaning |
|---|---|
|0–2|World XYZ|
|3|Particle diameter in meters|
|4–6|Linear RGB with intensity|
|7|Opacity|
|8|0 billboard, 1 ribbon, 2 ring|
|9|Normalized strip coordinate|

Stride is 40 bytes. Each strip starts with two vertices at u = 0. Successive pairs form quads. Particle records are independent. The host supplies the camera and owns the scene. No texture, lighting or depth resources cross this ABI yet.
