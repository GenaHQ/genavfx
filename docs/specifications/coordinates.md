# Coordinates

Right-handed world, Y up, meters, seconds, radians. Three.js uses these axes directly. Preview looks down negative Z from positive Z. Input hex colors are sRGB. Rust converts to linear RGB. The adapter blends emissive geometry additively with separate opacity. Camera-facing strip widths are designed for front view.

PixiJS maps XY into a centered logical screen using min(width / 6, height / 5) and inverts Y. Native wgpu maps XY to normalized device coordinates with half-extents 3.75 and 3.125 and a 384 × 320 target. Both adapters ignore depth for additive compositing. Atlas yaw rotates around positive Y before projection. Directional capture uses 20° elevation.
