# Release checklist

- Confirm namespace ownership, version, changelog, provenance and license notices.
- Verify clean builds on supported systems, tests, package exports and install instructions.
- Run `node tools/wasm-stamp.mjs --check` to confirm that the committed Wasm glue matches the Rust sources.
- Build with Cargo installed and run `node tools/check-workspace.mjs`, which fails when third-party notices are incomplete. Confirm that `THIRD-PARTY-NOTICES.txt` ships with the standalone HTML files, and resolve the gaps listed in [third-party notices](../THIRD_PARTY.md).
- Enable private vulnerability reporting in the repository settings. The [security policy](../SECURITY.md) depends on it.
- Review captures, GPU timings, memory, accessibility, documentation links and known limitations.
- Publish SDK packages only from the folders that `bun run build-packages` writes to `dist/npm`, with `npm publish <folder> --access public --tag alpha` and recorder last. The folders under `packages/` hold TypeScript sources with `workspace:*` ranges and must not be published.
- Obtain explicit authorization before publishing any package, repository, domain or release.
