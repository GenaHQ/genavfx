// Prove that the packages built under dist/npm work in an unrelated project.
//
// Installs them into a throwaway folder outside the workspace, type-checks and
// bundles the two minimal examples there and checks that both pages draw.
// Run `bun run build-packages` first.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
	copyFile,
	mkdir,
	mkdtemp,
	readdir,
	readFile,
	realpath,
	rm,
	writeFile,
} from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { PNG } from "pngjs";
import { preview } from "vite";
import { patient } from "./ci-timeout.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const built = join(root, "dist/npm");
const captures = join(root, "test-results/package-consumer");
const names = ["core", "three", "pixi", "recorder", "combat"];
const pages = [
	{ page: "index", example: "three-minimal" },
	{ page: "pixi", example: "pixi-minimal" },
];
const url = "http://127.0.0.1:4290";
const wasmName = "genavfx_wasm_bg.wasm";

const readJson = async (path) => JSON.parse(await readFile(path, "utf8"));
const writeJson = (path, value) =>
	writeFile(path, `${JSON.stringify(value, null, 2)}\n`);
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const inside = (path, dir) => path.startsWith(resolve(dir) + sep);

// List a package's own files, without dependencies installed inside it.
async function filesIn(dir) {
	const files = [];
	for (const entry of await readdir(dir, { withFileTypes: true })) {
		const path = join(dir, entry.name);
		if (!entry.isDirectory()) files.push(path);
		else if (entry.name !== "node_modules")
			files.push(...(await filesIn(path)));
	}
	return files.sort();
}

// The versions this repository pins, so the consumer installs from Bun's cache.
async function pinnedVersions() {
	const { devDependencies } = await readJson(join(root, "package.json"));
	const three = await readJson(join(root, "packages/three/package.json"));
	const pixi = await readJson(join(root, "packages/pixi/package.json"));
	const types = await readJson(
		createRequire(import.meta.url).resolve("@types/three/package.json"),
	);
	return {
		dependencies: {
			three: three.devDependencies.three,
			"pixi.js": pixi.devDependencies["pixi.js"],
		},
		devDependencies: {
			vite: devDependencies.vite,
			"@types/three": types.version,
		},
	};
}

async function createProject(dir) {
	const local = {};
	for (const name of names) {
		const path = join(built, name);
		await readJson(join(path, "package.json")).catch((cause) => {
			throw Error("Run `bun run build-packages` first", { cause });
		});
		local[`@genavfx/${name}`] = `file:${path.replaceAll("\\", "/")}`;
	}
	const pinned = await pinnedVersions();
	await writeJson(join(dir, "package.json"), {
		name: "genavfx-package-consumer",
		private: true,
		type: "module",
		dependencies: { ...local, ...pinned.dependencies },
		devDependencies: pinned.devDependencies,
		// The recorder names its siblings by version. Use the build, not the registry.
		overrides: local,
	});
	const compilerOptions = {
		strict: true,
		target: "ES2022",
		module: "ESNext",
		moduleResolution: "Bundler",
		noEmit: true,
		skipLibCheck: true,
		types: [],
	};
	await writeJson(join(dir, "tsconfig.json"), {
		compilerOptions,
		include: ["src"],
	});
	// Node resolution rejects extensionless imports that bundlers accept.
	await writeJson(join(dir, "tsconfig.node.json"), {
		compilerOptions: {
			...compilerOptions,
			module: "NodeNext",
			moduleResolution: "NodeNext",
		},
		include: ["src/entries.ts"],
	});
	await writeFile(
		join(dir, "vite.config.js"),
		`export default { build: { rolldownOptions: { input: ${JSON.stringify(pages.map(({ page }) => `${page}.html`))} } } };\n`,
	);
	await mkdir(join(dir, "src"));
	for (const { page, example } of pages) {
		const source = join(root, "examples", example);
		await copyFile(join(source, "src/main.ts"), join(dir, `src/${page}.ts`));
		const html = await readFile(join(source, "index.html"), "utf8");
		assert(html.includes("/src/main.ts"), `${example} entry moved`);
		await writeFile(
			join(dir, `${page}.html`),
			html.replace("/src/main.ts", `/src/${page}.ts`),
		);
	}
	// Broken declarations resolve to any, which would accept these mistakes.
	await writeFile(
		join(dir, "src/entries.ts"),
		`import { Combat, Combo } from "@genavfx/combat";
import { Composition, createRuntime, floorContacts, makeLayer } from "@genavfx/core";
import { createPreview, PixiAdapter } from "@genavfx/pixi";
import { exportSpriteSheet } from "@genavfx/recorder";
import { AtlasCache, Preview, ThreeAdapter } from "@genavfx/three";
import { LabRenderer } from "@genavfx/three/lab";
import { createDuelStage, cue } from "@genavfx/three/scenes";

type IsAny<T> = 0 extends 1 & T ? true : false;
type Typed<T> = IsAny<T> extends true ? never : T;
const typed = <T>(value: Typed<T>) => value;

export const entries = [
	typed<typeof Combat>(Combat),
	typed<typeof Combo>(Combo),
	typed<typeof Composition>(Composition),
	typed<typeof createRuntime>(createRuntime),
	typed<typeof floorContacts>(floorContacts),
	typed<typeof makeLayer>(makeLayer),
	typed<typeof createPreview>(createPreview),
	typed<typeof PixiAdapter>(PixiAdapter),
	typed<typeof exportSpriteSheet>(exportSpriteSheet),
	typed<typeof AtlasCache>(AtlasCache),
	typed<typeof Preview>(Preview),
	typed<typeof ThreeAdapter>(ThreeAdapter),
	typed<typeof LabRenderer>(LabRenderer),
	typed<typeof createDuelStage>(createDuelStage),
	typed<typeof cue>(cue),
];

export async function mistakes(canvas: HTMLCanvasElement) {
	const runtime = await createRuntime();
	// @ts-expect-error A document is not a handle.
	runtime.spawnEffect({});
	// @ts-expect-error Packets are a Float32Array.
	new ThreeAdapter().update("packets");
	// @ts-expect-error The canvas is required.
	new LabRenderer();
	// @ts-expect-error The scene index is a number.
	createDuelStage(canvas, "hall");
	// @ts-expect-error The viewport size is required.
	new PixiAdapter().update(new Float32Array());
}
`,
	);
}

function install(dir) {
	const bun = (...options) =>
		execFileSync("bun", ["install", "--ignore-scripts", ...options], {
			cwd: dir,
			stdio: "inherit",
		});
	try {
		bun("--offline");
	} catch {
		console.log("Offline install failed, retrying with the registry");
		bun();
	}
}

// Every installed file must be a copy of the built output, never a path back
// into the workspace sources.
async function verifyInstalled(dir, parent = dir) {
	const scope = join(parent, "node_modules/@genavfx");
	// Bun nests a second copy of the recorder's siblings below the recorder.
	const present = parent === dir ? names : await readdir(scope).catch(() => []);
	for (const name of present) {
		const installed = await realpath(join(scope, name));
		assert(
			inside(installed, dir),
			`@genavfx/${name} resolves outside the consumer: ${installed}`,
		);
		const files = await filesIn(installed);
		for (const file of files) {
			const actual = await realpath(file);
			assert(inside(actual, dir), `${file} resolves to ${actual}`);
			assert(
				!file.endsWith(".ts") || file.endsWith(".d.ts"),
				`${file} is a source file`,
			);
			assert.equal(
				sha256(await readFile(file)),
				sha256(await readFile(join(built, name, relative(installed, file)))),
				`${file} differs from the build`,
			);
		}
		assert.deepEqual(
			files.map((file) => relative(installed, file)),
			(await filesIn(join(built, name))).map((file) =>
				relative(join(built, name), file),
			),
			`@genavfx/${name} is incomplete`,
		);
		console.log(
			`${relative(dir, installed)} has ${files.length} files, all from the build`,
		);
		await verifyInstalled(dir, installed);
	}
}

const node = (dir, script, ...args) =>
	execFileSync(process.execPath, [script, ...args], {
		cwd: dir,
		stdio: "inherit",
	});

async function binary(manifest, name) {
	const { bin } = await readJson(manifest);
	return join(dirname(manifest), typeof bin === "string" ? bin : bin[name]);
}

async function typecheck(dir) {
	const manifest = createRequire(import.meta.url).resolve(
		"typescript/package.json",
	);
	const tsc = await binary(manifest, "tsc");
	for (const project of ["tsconfig.json", "tsconfig.node.json"]) {
		node(dir, tsc, "-p", project);
		console.log(`${project} type-checks`);
	}
}

async function bundle(dir) {
	node(
		dir,
		await binary(join(dir, "node_modules/vite/package.json"), "vite"),
		"build",
	);
	const wasm = (await filesIn(join(dir, "dist"))).filter((file) =>
		file.endsWith(".wasm"),
	);
	assert.equal(wasm.length, 1, "Vite must emit the Wasm file once");
	assert.equal(
		sha256(await readFile(wasm[0])),
		sha256(await readFile(join(built, "core", wasmName))),
		"The emitted Wasm differs from the package",
	);
	return `/${relative(join(dir, "dist"), wasm[0]).replaceAll("\\", "/")}`;
}

function litPixels(png) {
	const { data } = PNG.sync.read(png);
	let lit = 0;
	for (let i = 0; i < data.length; i += 4)
		if (Math.max(data[i], data[i + 1], data[i + 2]) > 130) lit++;
	return lit;
}

async function verifyPage(browser, name, wasmPath) {
	const page = await browser.newPage({ viewport: { width: 960, height: 640 } });
	try {
		page.setDefaultTimeout(patient(12000));
		const errors = [];
		const wasm = [];
		page.on("pageerror", (e) => errors.push(String(e)));
		page.on("console", (m) => {
			if (m.type() === "error") errors.push(m.text());
		});
		page.on("response", (response) => {
			const { pathname } = new URL(response.url());
			if (pathname.endsWith(".wasm")) wasm.push([pathname, response.status()]);
		});
		await page.goto(`${url}/${name}.html`);
		const canvas = page.locator("canvas");
		// The effect fades in, so sample until it is bright or time runs out.
		const deadline = Date.now() + 12000;
		let png;
		let lit = 0;
		do {
			await page.waitForTimeout(350);
			png = await canvas.screenshot();
			lit = litPixels(png);
		} while (lit <= 3000 && !errors.length && Date.now() < deadline);
		await writeFile(join(captures, `${name}.png`), png);
		console.log(`${name}.html drew ${lit} lit pixels, loaded ${wasm}`);
		assert.deepEqual(errors, [], name);
		assert(lit > 3000, `${name} drew only ${lit} lit pixels`);
		assert.deepEqual(wasm, [[wasmPath, 200]], `${name} Wasm request`);
		// Run the page's cleanup while errors are still observable.
		await page.evaluate(() => dispatchEvent(new Event("pagehide")));
		await page.waitForTimeout(350);
		assert.deepEqual(errors, [], `${name} cleanup`);
	} finally {
		await page.close();
	}
}

async function verifyPages(dir, wasmPath) {
	await mkdir(captures, { recursive: true });
	const server = await preview({
		root: dir,
		configFile: false,
		preview: { host: "127.0.0.1", port: 4290, strictPort: true },
	});
	try {
		const browser = await chromium.launch({
			channel: process.env.CI ? undefined : "chrome",
			args: ["--enable-unsafe-swiftshader"],
		});
		try {
			for (const { page } of pages) await verifyPage(browser, page, wasmPath);
		} finally {
			await browser.close();
		}
	} finally {
		await server.close();
	}
}

const dir = await realpath(await mkdtemp(join(tmpdir(), "genavfx-consumer-")));
try {
	assert(!inside(dir, root), `${dir} is inside the workspace`);
	await createProject(dir);
	install(dir);
	await verifyInstalled(dir);
	await typecheck(dir);
	await verifyPages(dir, await bundle(dir));
	console.log("The built packages work outside the workspace");
} finally {
	await rm(dir, { recursive: true, force: true, maxRetries: 5 });
}
