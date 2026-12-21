import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { access, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const json = async (path) => JSON.parse(await readFile(path, "utf8"));
for (const file of [
	"README.md",
	"README.vi.md",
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
for (const name of ["three", "core", "pixi", "recorder", "combat"]) {
	const dir = `packages/${name}`;
	const pkg = await json(`${dir}/package.json`);
	assert.equal(pkg.name, `@genavfx/${name}`);
	await access(resolve(dir, pkg.exports));
	await access(`dist/${dir}/src/index.d.ts`);
}
for (const [path, modules] of [
	["apps/studio", ["react", "react-dom", "lucide-react"]],
	["packages/three", ["three"]],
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
