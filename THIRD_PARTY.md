# Provenance

Cargo.lock and bun.lock identify exact dependencies from crates.io and npm. The Apache license text came from https://www.apache.org/licenses/LICENSE-2.0.txt. No reference assets imported.

## Notices in the standalone HTML files

`tools/offline.mjs` embeds third-party notices in every standalone HTML file, in a comment after the doctype, and writes the same text to `THIRD-PARTY-NOTICES.txt` beside it. Keep both when redistributing. `tools/third-party-notices.mjs` generates the text for one target (`studio`, `combat` or `character`) by copying the license files of the installed packages:

- npm: the runtime and peer dependencies of the app, followed through the workspace packages. Type declaration packages are skipped.
- Rust: the normal dependencies of `genavfx-wasm` for `wasm32-unknown-unknown`, from `cargo metadata`. This includes procedural macros that only run at compile time.

Where a package offers a choice, the notices use MIT. Generation fails when a license is outside the allow-list in the script. `tools/check-workspace.mjs` also fails when a license text is missing. A build without Cargo still works, but its notices are marked incomplete and must not be redistributed.

The [Pages workflow](.github/workflows/pages.yml) publishes each `THIRD-PARTY-NOTICES.txt` beside its pages. At the root of the site it publishes `LICENSE`, `NOTICE`, `ASSETS-LICENSE.md`, this file and `RUST-STANDARD-LIBRARY-COPYRIGHT.html`, the document described in the next section.

## Notices for the committed Wasm module

The Wasm module in `packages/core/src/generated` is distributed with this repository and with the built core package. Two files beside it carry its notices, and `bun run wasm` rewrites both through `tools/wasm-notices.mjs`:

- `THIRD-PARTY-NOTICES.txt` lists the Rust crates described above. `tools/check-workspace.mjs` fails when it is out of date.
- `RUST-STANDARD-LIBRARY-COPYRIGHT.html` is the copyright document that ships with the Rust toolchain. It covers the standard library and its dependencies, including dlmalloc.

## Not covered

- In the standalone HTML files themselves: the Rust standard library and the crates built into it, such as dlmalloc, which are compiled into the Wasm module. Their notices are a separate document beside the committed module. The Pages site carries that document. A standalone file passed on in any other way does not.
- Small helpers that Vite and Rolldown add to the script.
- Code embedded in a package whose own license file does not mention it, for example the port of mapbox/earcut in Three.js and the Modernizr excerpt in React DOM.
- Dependencies outside the standalone files. PixiJS and fflate (MIT) belong to workspace adapters. The native `genavfx-wgpu` renderer and its dependencies are built from source, and its binary is not distributed. `tools/check-workspace.mjs` checks only that these crates declare a license.

The listed notices are generated, not legally reviewed. On 2026-12-22 the project owner accepted publishing the Pages site with the bundler helpers and the embedded code above still not covered. Resolve the gaps above before distributing standalone HTML files in any other way. Local GNU build helpers under .local are excluded from distribution.
