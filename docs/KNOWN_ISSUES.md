# Known limitations

- Only Three.js WebGL2 is supported. Without Wasm or WebGL2, live preview cannot run. Use previously exported PNGs for static review. No JS simulation fallback.
- One procedural shape per document. The timeline supports playback and scrubbing. Arbitrary authored layers, tracks, curves, material graphs, event editing and migrations from other versions remain planned.
- Quality varies emission only. The front-facing preview has no orbit controls. Desktop English editor, mobile preview with reduced controls. Panel resizing and Vietnamese editor localization remain planned.
- The SDK uses workspace source exports and generated Wasm. No package distribution or full dependency license audit yet. Vite reports a large JS chunk and Lucide client directive warnings. Offline packaging expects one script, stylesheet and Wasm asset.
- Browser tests check brightness and interaction. No hardware GPU, long-running memory, cross-browser or golden-image comparison certification. CI configuration has not run on hosted runners.
