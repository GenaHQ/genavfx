// Write the licence texts that travel with the committed Wasm module.
//
// packages/core/src/generated is redistributed with the repository and with the
// core package, so both files sit beside the binary. `bun run wasm` runs this:
//
//   THIRD-PARTY-NOTICES.txt              the crates linked into the module
//   RUST-STANDARD-LIBRARY-COPYRIGHT.html the copyright document of the toolchain
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { thirdPartyNotices } from "./third-party-notices.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const generated = join(root, "packages/core/src/generated");

const { text, packages, problems } = thirdPartyNotices("wasm");
if (problems.length) throw Error(problems.join("\n"));

const sysroot = execFileSync("rustc", ["--print", "sysroot"], {
	cwd: root,
	encoding: "utf8",
}).trim();
const library = join(sysroot, "share/doc/rust/COPYRIGHT-library.html");
if (!existsSync(library))
	throw Error(
		`${library} is missing. Install the toolchain with rustup, which ships it.`,
	);

writeFileSync(join(generated, "THIRD-PARTY-NOTICES.txt"), text);
writeFileSync(
	join(generated, "RUST-STANDARD-LIBRARY-COPYRIGHT.html"),
	readFileSync(library, "utf8").replaceAll("\r\n", "\n"),
);
console.log(
	`Wrote notices for ${packages.length} crates and the Rust library.`,
);
