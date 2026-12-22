import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { access, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { noticeTargets, thirdPartyNotices } from "./third-party-notices.mjs";

const json = async (path) => JSON.parse(await readFile(path, "utf8"));
for (const file of [
	"README.md",
	"README.vi.md",
	"README.zh.md",
	"ROADMAP.md",
	"docs/IMPLEMENTATION_STATUS.md",
	"docs/guides/cross-engine.md",
	"docs/performance/quality.md",
	"docs/architecture/overview.md",
]) {
	const body = await readFile(file, "utf8");
	for (const [, path] of body.matchAll(/\]\((?!https?:)([^)]+)\)/g)) {
		await access(resolve(dirname(file), path));
	}
}
const peers = { three: "three", pixi: "pixi.js", recorder: "three" };
for (const name of ["three", "core", "pixi", "recorder", "combat"]) {
	const dir = `packages/${name}`;
	const pkg = await json(`${dir}/package.json`);
	assert.equal(pkg.name, `@genavfx/${name}`);
	assert(pkg.description, `${name} needs a description`);
	assert.equal(pkg.license, "Apache-2.0", `${name} license`);
	assert.equal(pkg.repository?.directory, dir, `${name} repository`);
	assert(pkg.repository.url, `${name} repository needs a URL`);
	if (peers[name])
		assert(
			pkg.peerDependencies?.[peers[name]],
			`${name} needs ${peers[name]} as a peer dependency`,
		);
	const entries =
		typeof pkg.exports === "string"
			? [pkg.exports]
			: Object.values(pkg.exports);
	for (const entry of entries) await access(resolve(dir, entry));
	await access(`dist/${dir}/src/index.d.ts`);
}
// Every package in a standalone HTML file needs an allowed licence and its text.
for (const target of Object.keys(noticeTargets)) {
	const { packages, problems } = thirdPartyNotices(target);
	assert.deepEqual(problems, [], `${target} notices are incomplete`);
	console.log(`${target} notices cover ${packages.length} packages`);
}
// The committed Wasm travels with the notices of the crates linked into it.
assert.equal(
	(
		await readFile(
			"packages/core/src/generated/THIRD-PARTY-NOTICES.txt",
			"utf8",
		)
	).replaceAll("\r\n", "\n"),
	thirdPartyNotices("wasm").text,
	"The Wasm notices are out of date. Run `bun run wasm`.",
);
// These adapters are not part of any standalone HTML file.
for (const [path, modules] of [
	["packages/pixi", ["pixi.js"]],
	["packages/recorder", ["fflate"]],
]) {
	for (const name of modules) {
		const pkg = await json(`${path}/node_modules/${name}/package.json`);
		assert(
			["MIT", "ISC"].includes(pkg.license),
			`${name} license needs review`,
		);
	}
}
const metadata = JSON.parse(
	execFileSync("cargo", ["metadata", "--format-version", "1", "--locked"], {
		encoding: "utf8",
		maxBuffer: 16 * 1024 * 1024,
	}),
);
for (const pkg of metadata.packages) {
	assert(pkg.license, `${pkg.name} missing license`);
	console.log(pkg.name, pkg.license);
}
