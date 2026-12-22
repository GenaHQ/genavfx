// Ties the committed Wasm glue to the Rust sources it was built from.
//
// packages/core/src/generated is checked in so a fresh clone runs without a
// Rust toolchain. This script fingerprints everything that decides the glue's
// contents and stores the result beside it:
//
//   node tools/wasm-stamp.mjs          write the fingerprint (run by `bun run wasm`)
//   node tools/wasm-stamp.mjs --check  fail when the glue is older than its sources
//
// The Wasm binary itself is not compared byte for byte: it embeds host paths,
// so two correct builds on different machines differ.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const generated = "packages/core/src/generated";
const stamp = `${generated}/source-hash.txt`;
const glue = [
	"genavfx_wasm.js",
	"genavfx_wasm.d.ts",
	"genavfx_wasm_bg.wasm",
	"genavfx_wasm_bg.wasm.d.ts",
	"THIRD-PARTY-NOTICES.txt",
	"RUST-STANDARD-LIBRARY-COPYRIGHT.html",
];
// The crate compiled to Wasm and the simulation crate it wraps.
const crates = ["crates/genavfx-core", "crates/genavfx-wasm"];

// Checkouts may use either line ending, so hash the normalized text.
const text = (path) =>
	readFileSync(join(root, path), "utf8").replaceAll("\r\n", "\n");

function files(dir) {
	return readdirSync(join(root, dir), { withFileTypes: true })
		.flatMap((entry) =>
			entry.isDirectory()
				? files(`${dir}/${entry.name}`)
				: [`${dir}/${entry.name}`],
		)
		.sort();
}

// Locked versions of every crate genavfx-wasm can link, read from Cargo.lock.
// The lockfile does not separate targets, so this is a superset of the Wasm
// build's real dependencies. It still leaves out the native renderer's crates.
function lockedDependencies() {
	const packages = text("Cargo.lock")
		.split("[[package]]")
		.slice(1)
		.map((block) => ({
			name: block.match(/^name = "(.+)"$/m)?.[1],
			version: block.match(/^version = "(.+)"$/m)?.[1],
			checksum: block.match(/^checksum = "(.+)"$/m)?.[1] ?? "path",
			dependencies: [
				...(block
					.match(/^dependencies = \[([^\]]*)\]/m)?.[1]
					.matchAll(/"([^"]+)"/g) ?? []),
			].map((match) => match[1].split(" ")),
		}));
	const seen = new Map();
	const visit = (name, version) => {
		const found = packages.find(
			(entry) => entry.name === name && (!version || entry.version === version),
		);
		if (!found) throw Error(`Cargo.lock has no package ${name}`);
		const key = `${found.name} ${found.version} ${found.checksum}`;
		if (seen.has(key)) return;
		seen.set(key, true);
		for (const [next, wanted] of found.dependencies) visit(next, wanted);
	};
	visit("genavfx-wasm");
	return [...seen.keys()].sort();
}

function fingerprint() {
	const hash = createHash("sha256");
	for (const path of ["Cargo.toml", ...crates.flatMap(files)])
		hash.update(`${path}\0${text(path)}\0`);
	hash.update(lockedDependencies().join("\n"));
	return hash.digest("hex");
}

const missing = glue.filter((name) => !existsSync(join(root, generated, name)));
if (missing.length)
	throw Error(
		`Missing ${generated}/${missing.join(", ")}. Run \`bun run wasm\`.`,
	);

const current = fingerprint();
if (process.argv.includes("--check")) {
	const recorded = existsSync(join(root, stamp)) ? text(stamp).trim() : "none";
	if (recorded !== current) {
		console.error(
			`Wasm glue is stale (recorded ${recorded.slice(0, 12)}, sources ${current.slice(0, 12)}).\nRun \`bun run wasm\` and commit ${generated}.`,
		);
		process.exit(1);
	}
	console.log(`Wasm glue matches its Rust sources (${current.slice(0, 12)}).`);
} else {
	writeFileSync(join(root, stamp), `${current}\n`);
	console.log(`Recorded Wasm source fingerprint ${current.slice(0, 12)}.`);
}
