# Security policy

## Supported versions

GenaVFX is pre-release software. Only the latest state of `main`, currently 0.1.0-alpha, is supported. Older commits and snapshots do not receive fixes.

## Report a vulnerability

Report privately through GitHub: open the **Security** tab of this repository and choose **Report a vulnerability**.

Please do not post details in public issues, pull requests or discussions.

Include:

- what an attacker could do, and which part of the project is affected;
- a minimal reproducer, such as the smallest effect document or model file that triggers the problem;
- the version or commit, and the browser, operating system and GPU if they matter.

Remove personal data and secrets from anything you attach.

## Scope

GenaVFX runs locally. It requires no service or account and has no telemetry. These boundaries apply to files you import:

- **Effect documents are untrusted data.** They are parsed and validated, never executed. Unknown fields and out-of-range values are rejected by the [Rust parser](crates/genavfx-core/src/lib.rs) and described by the [JSON Schema](packages/schema/effect.schema.json).
- **glTF and GLB files are untrusted data** and are never executed. The Combat and Character examples reject models that reference external URLs. See `loadModel` in [arena.ts](examples/three-combat/src/arena.ts) and `parse` in [load-character.ts](examples/three-character/src/load-character.ts).

Please report any way around these boundaries.

Conduct reports use the same private route. See the [Code of Conduct](CODE_OF_CONDUCT.md#enforcement).
