# Dependencies

Rust core depends on Serde and JSON only. Wasm binds the core. The SDK imports generated glue and standalone documents. Three.js consumes numeric packets without importing the SDK. Studio imports both packages. Keep editor, browser and engine dependencies out of Rust simulation.
