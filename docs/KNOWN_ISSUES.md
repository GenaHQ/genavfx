# Known limitations

- Studio uses Three.js WebGL2. PixiJS is a separate WebGL adapter. Native wgpu is a headless prototype. Without Wasm or WebGL2, live preview cannot run. Use previously exported PNGs for static review. No JS simulation fallback.
- One procedural shape per document. The timeline supports playback and scrubbing. Arbitrary authored layers, tracks, curves, material graphs, event editing and migrations from other versions remain planned.
- Quality varies emission only. The front-facing preview has no orbit controls. Desktop English editor, mobile preview with reduced controls. Panel resizing and Vietnamese editor localization remain planned.
- The SDK uses workspace source exports and generated Wasm. No package distribution or full dependency license audit yet. Vite reports a large JS chunk and Lucide client directive warnings. Offline packaging expects one script, stylesheet and Wasm asset.
- Comparison tests use Three.js as a live reference, so changes shared across all paths require separate review. Native hardware checks cover one Vulkan device. No long-running memory, cross-browser or golden-image certification. CI configuration has not run on hosted runners.
