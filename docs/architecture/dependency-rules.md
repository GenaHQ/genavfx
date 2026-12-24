# Dependencies

Rust core depends on Serde and JSON only. Wasm binds the core. The SDK imports generated glue and standalone documents. Three.js consumes numeric packets without importing the SDK. The particle view reads its streams through a structural interface for the same reason. Studio imports both packages and the combat package, and holds every workspace, including Combat and Character, as a page of one React app. Keep editor, browser and engine dependencies out of Rust simulation.

Three.js is a peer of @genavfx/three and @genavfx/recorder. PixiJS is a peer of @genavfx/pixi. It receives numeric packets without loading Three.js. The recorder depends on the SDK, Three.js adapter and fflate. Native wgpu links the core directly. Neither capture tooling nor the native renderer enters the Studio bundle.
