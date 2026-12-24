// Build an installable folder per SDK package under dist/npm/<name>.
//
// The workspace manifests export TypeScript sources, which only this workspace
// can resolve. This script bundles each entry to ESM, copies the declarations
// tsc emitted and writes a manifest that points at the built files.
//
//   tsc && bun tools/build-packages.mjs
//
// Nothing is written until every package has been built and checked.
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { basename, dirname, posix } from "node:path";
import { fileURLToPath } from "node:url";

const names = ["core", "three", "pixi", "recorder", "combat"];
const output = "dist/npm";
const wasm = "genavfx_wasm_bg.wasm";
// Files a package needs besides its own modules. Paths are from the repo root.
const extras = {
	core: {
		// The glue resolves the binary next to its own module, so it stays beside index.js.
		assets: [`packages/core/src/generated/${wasm}`],
		// Written by wasm-bindgen, so tsc reads them without emitting a copy.
		declarations: [
			"generated/genavfx_wasm.d.ts",
			"generated/genavfx_wasm_bg.wasm.d.ts",
		],
		// The bundled presets and the code compiled into the Wasm have their own terms.
		documents: [
			"ASSETS-LICENSE.md",
			"packages/core/src/generated/THIRD-PARTY-NOTICES.txt",
			"packages/core/src/generated/RUST-STANDARD-LIBRARY-COPYRIGHT.html",
		],
	},
};

// Module comments in the bundles are relative to the working directory.
process.chdir(fileURLToPath(new URL("..", import.meta.url)));

const readJson = async (path) => JSON.parse(await readFile(path, "utf8"));
const manifests = new Map();
for (const name of names)
	manifests.set(name, await readJson(`packages/${name}/package.json`));
const versions = new Map(
	[...manifests.values()].map((pkg) => [pkg.name, pkg.version]),
);

async function required(path, hint) {
	try {
		return await readFile(path);
	} catch (cause) {
		throw Error(`Missing ${path}. ${hint}`, { cause });
	}
}

// "three/addons/x.js" belongs to "three", "@genavfx/core" to itself.
const packageOf = (specifier) =>
	specifier
		.split("/")
		.slice(0, specifier.startsWith("@") ? 2 : 1)
		.join("/");

function assertDeclared(pkg, specifier, where) {
	const name = packageOf(specifier);
	if (!pkg.dependencies?.[name] && !pkg.peerDependencies?.[name])
		throw Error(`${pkg.name} ${where} imports undeclared ${specifier}`);
}

// Map export subpaths to their source and the file name used for the output.
function entriesOf(pkg) {
	const exports =
		typeof pkg.exports === "string" ? { ".": pkg.exports } : pkg.exports;
	return Object.entries(exports).map(([subpath, source]) => {
		const stem = source.match(/^\.\/src\/([\w-]+)\.ts$/)?.[1];
		if (!stem)
			throw Error(
				`${pkg.name} has an unsupported export ${subpath}: ${source}`,
			);
		return { subpath, stem };
	});
}

async function bundle(name, pkg, entries) {
	const result = await Bun.build({
		entrypoints: entries.map(({ stem }) => `packages/${name}/src/${stem}.ts`),
		// Shared chunks land next to the entries only when the root is fixed.
		root: `packages/${name}/src`,
		target: "browser",
		format: "esm",
		packages: "external",
		// Entries share modules, which must not be duplicated between them.
		splitting: entries.length > 1,
	});
	const files = new Map();
	for (const artifact of result.outputs)
		files.set(basename(artifact.path), await artifact.text());
	for (const { stem } of entries)
		if (!files.has(`${stem}.js`)) throw Error(`${pkg.name} lost ${stem}.js`);
	const transpiler = new Bun.Transpiler({ loader: "js" });
	for (const [file, code] of files) {
		if (!file.endsWith(".js"))
			throw Error(`${pkg.name} emitted unexpected ${file}`);
		for (const { path } of transpiler.scanImports(code)) {
			if (!path.startsWith(".")) assertDeclared(pkg, path, file);
			else if (!files.has(posix.normalize(path)))
				throw Error(`${pkg.name} ${file} imports missing ${path}`);
		}
	}
	return files;
}

const specifiers =
	/(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|<reference\s+(?:path|types)\s*=\s*)(["'])([^"']+)\2/g;

// Copy the declarations reachable from the entries, keeping the source layout.
// Relative imports gain an extension so Node's module resolution accepts them.
async function declarations(name, pkg, entries) {
	const written = new Set(extras[name]?.declarations);
	const queue = [
		...new Set([...entries.map(({ stem }) => `${stem}.d.ts`), ...written]),
	];
	const files = new Map();
	for (const file of queue) {
		const source = written.has(file)
			? `packages/${name}/src/${file}`
			: `dist/packages/${name}/src/${file}`;
		const text = (
			await required(
				source,
				written.has(file) ? "Run `bun run wasm`." : "Run `tsc` first.",
			)
		).toString();
		const body = text.replace(specifiers, (_match, lead, quote, specifier) => {
			if (!specifier.startsWith(".")) {
				assertDeclared(pkg, specifier, file);
				return `${lead}${quote}${specifier}${quote}`;
			}
			const module = specifier.replace(/\.(js|ts)$/, "");
			const path = posix.join(posix.dirname(file), module);
			if (path.startsWith(".."))
				throw Error(`${pkg.name} ${file} leaves the package: ${specifier}`);
			if (!queue.includes(`${path}.d.ts`)) queue.push(`${path}.d.ts`);
			return `${lead}${quote}${module}.js${quote}`;
		});
		files.set(`types/${file}`, body);
	}
	return files;
}

function resolveDependencies(pkg) {
	return Object.fromEntries(
		Object.entries(pkg.dependencies ?? {}).map(([name, range]) => {
			if (!range.startsWith("workspace:")) return [name, range];
			const version = versions.get(name);
			if (range !== "workspace:*" || !version)
				throw Error(`${pkg.name} has an unsupported range ${name}@${range}`);
			return [name, version];
		}),
	);
}

function manifest(pkg, entries, files) {
	for (const field of [
		"version",
		"license",
		"description",
		"repository",
		"keywords",
	])
		if (!pkg[field]) throw Error(`${pkg.name} has no ${field}`);
	const dependencies = resolveDependencies(pkg);
	// JSON drops undefined fields.
	return {
		name: pkg.name,
		version: pkg.version,
		type: "module",
		license: pkg.license,
		description: pkg.description,
		keywords: pkg.keywords,
		repository: pkg.repository,
		exports: Object.fromEntries(
			entries.map(({ subpath, stem }) => [
				subpath,
				{ types: `./types/${stem}.d.ts`, default: `./${stem}.js` },
			]),
		),
		files: [
			...new Set(files.map((file) => (file.includes("/") ? "types" : file))),
		].sort(),
		sideEffects: pkg.sideEffects,
		dependencies: Object.keys(dependencies).length ? dependencies : undefined,
		peerDependencies: pkg.peerDependencies,
	};
}

async function build(name) {
	const pkg = manifests.get(name);
	const entries = entriesOf(pkg);
	const scripts = await bundle(name, pkg, entries);
	const types = await declarations(name, pkg, entries);
	const files = new Map([...scripts, ...types]);
	for (const path of extras[name]?.assets ?? []) {
		const bytes = await required(path, "Run `bun run wasm`.");
		if (!WebAssembly.validate(bytes)) throw Error(`${path} is not valid Wasm`);
		// Consumer bundlers only recognize this exact form.
		const url = new RegExp(
			`new URL\\(["']${basename(path)}["'], import\\.meta\\.url\\)`,
		);
		if (![...scripts.values()].some((code) => url.test(code)))
			throw Error(`${pkg.name} no longer loads ${basename(path)} by URL`);
		files.set(basename(path), bytes);
	}
	const documents = [
		// The registry shows this file as the package's page.
		`packages/${name}/README.md`,
		"LICENSE",
		"NOTICE",
		...(extras[name]?.documents ?? []),
	];
	for (const path of documents)
		files.set(
			basename(path),
			await required(path, "It must ship with the package."),
		);
	files.set(
		"package.json",
		`${JSON.stringify(manifest(pkg, entries, [...files.keys()]), null, 2)}\n`,
	);
	return { name, pkg, entries, types, files };
}

const builds = [];
for (const name of names) builds.push(await build(name));

await rm(output, { recursive: true, force: true });
const kib = (bytes) => `${(bytes / 1024).toFixed(1)} KiB`;
for (const { name, pkg, entries, types, files } of builds) {
	let total = 0;
	for (const [file, content] of files) {
		const path = `${output}/${name}/${file}`;
		await mkdir(dirname(path), { recursive: true });
		await writeFile(path, content);
		total += Buffer.byteLength(content);
	}
	console.log(`${pkg.name} ${pkg.version} -> ${output}/${name}`);
	console.log(
		`  entries       ${entries.map(({ subpath, stem }) => `${subpath} (${stem}.js)`).join(", ")}`,
	);
	console.log(
		`  declarations  ${[...types.keys()].map((file) => file.slice(6)).join(", ")}`,
	);
	if (files.has(wasm))
		console.log(`  wasm          ${kib(files.get(wasm).length)}`);
	console.log(`  total         ${kib(total)} in ${files.size} files`);
}
