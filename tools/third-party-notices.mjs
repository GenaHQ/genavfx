import { execFileSync } from "node:child_process";
import {
	existsSync,
	readdirSync,
	readFileSync,
	realpathSync,
	writeSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Collect the licence texts of third-party code redistributed in a standalone
// HTML file: the npm runtime closure of its app and the crates behind the Wasm.
const root = fileURLToPath(new URL("..", import.meta.url));
export const noticeTargets = {
	studio: "apps/studio",
	combat: "examples/three-combat",
	character: "examples/three-character",
	// The committed Wasm module on its own, without an app around it.
	wasm: null,
};

// Permissive licences accepted for redistribution, in order of preference, each
// with a phrase its text must contain. Anything else needs a human decision.
const bsd = "Redistribution and use in source and binary forms";
const allowed = new Map([
	["MIT", "Permission is hereby granted, free of charge"],
	["ISC", "Permission to use, copy, modify"],
	["0BSD", "Permission to use, copy, modify"],
	["BSD-2-Clause", bsd],
	["BSD-3-Clause", bsd],
	["Zlib", "This software is provided 'as-is'"],
	["Unicode-3.0", "UNICODE LICENSE V3"],
	["Apache-2.0", "Apache License"],
]);
const ids = [...allowed.keys()];

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const byName = (a, b) =>
	a.name < b.name ? -1 : a.name > b.name ? 1 : a.version < b.version ? -1 : 1;

// Pick the licences to comply with from an SPDX expression, or null when it is
// malformed or cannot be satisfied by allowed licences alone.
export function chooseLicenses(expression) {
	if (typeof expression !== "string") return null;
	// Older crates write "MIT/Apache-2.0" for an OR expression.
	const tokens =
		expression.replaceAll("/", " OR ").match(/[()]|[^\s()]+/g) ?? [];
	let at = 0;
	const atom = () => {
		const token = tokens[at++];
		if (token === "(") {
			const inner = either();
			return tokens[at++] === ")" ? inner : null;
		}
		return allowed.has(token) ? [token] : null;
	};
	const both = () => {
		let chosen = atom();
		while (tokens[at] === "AND") {
			at++;
			const next = atom();
			chosen = chosen && next && [...new Set([...chosen, ...next])];
		}
		return chosen;
	};
	const rank = (choice) => Math.max(...choice.map((id) => ids.indexOf(id)));
	const either = () => {
		const options = [both()];
		while (tokens[at] === "OR") {
			at++;
			options.push(both());
		}
		return options.filter(Boolean).sort((a, b) => rank(a) - rank(b))[0] ?? null;
	};
	const chosen = either();
	return at === tokens.length ? chosen : null;
}

// Read the licence files a package ships, without those of declined options.
function licenseFiles(dir, expression, chosen) {
	const word = (id) => id.split("-")[0].toLowerCase();
	const declined = (expression.match(/[A-Za-z0-9][\w.+-]*/g) ?? [])
		.filter((id) => !["AND", "OR", "WITH"].includes(id))
		.filter((id) => !chosen.includes(id))
		.map(word);
	return readdirSync(dir, { withFileTypes: true })
		.filter((entry) => entry.isFile())
		.map((entry) => entry.name)
		.filter((name) =>
			/^(un)?licen[cs]e|^copying|^copyright|^notice|third.?party/i.test(name),
		)
		.filter((name) => !/\.(json|[cm]?[jt]s|rs)$/i.test(name))
		.filter((name) => {
			const lower = name.toLowerCase();
			return (
				chosen.some((id) => lower.includes(word(id))) ||
				!declined.some((id) => lower.includes(id))
			);
		})
		.sort()
		.map((name) => ({
			name,
			text: readFileSync(join(dir, name), "utf8")
				.replace(/^\uFEFF/, "")
				.replace(/\r\n?/g, "\n")
				.replace(/^\n+|\s+$/g, ""),
		}));
}

// Without a licence file, fall back to the attribution the package does carry.
function attribution(dir, author) {
	const lines = author ? [`Author: ${author}`] : [];
	const readme = readdirSync(dir).find((name) => /^readme/i.test(name));
	const line =
		readme &&
		readFileSync(join(dir, readme), "utf8").match(
			/^.*(?:copyright|\(c\)|©).*$/im,
		);
	if (line) lines.push(line[0].trim());
	return lines;
}

function describe(ecosystem, { name, version, license, dir, author }) {
	const chosen = chooseLicenses(license);
	if (!chosen)
		throw Error(
			`${ecosystem} package ${name}@${version} has licence ${JSON.stringify(license)}, which is outside the allow-list (${ids.join(", ")}). Review it before redistributing.`,
		);
	const files = licenseFiles(dir, license, chosen);
	const words = files.map((file) => file.text.replace(/\s+/g, " ")).join(" ");
	return {
		ecosystem,
		name,
		version,
		license,
		chosen,
		files,
		missing: chosen.filter((id) => !words.includes(allowed.get(id))),
		attribution: files.length ? [] : attribution(dir, author),
	};
}

// Resolve like Node: the nearest node_modules above the importing package.
function resolvePackage(name, from) {
	for (let dir = from; ; dir = dirname(dir)) {
		const path = join(dir, "node_modules", name);
		if (existsSync(join(path, "package.json"))) return realpathSync(path);
		if (dirname(dir) === dir) return null;
	}
}

function npmPackages(appDir) {
	const found = [];
	const visited = new Set([realpathSync(join(root, appDir))]);
	for (const dir of visited) {
		const pkg = readJson(join(dir, "package.json"));
		if (!pkg.name.startsWith("@genavfx/"))
			found.push(
				describe("npm", {
					name: pkg.name,
					version: pkg.version,
					license: pkg.license,
					dir,
					author: typeof pkg.author === "object" ? pkg.author.name : pkg.author,
				}),
			);
		const needed = { ...pkg.peerDependencies, ...pkg.dependencies };
		for (const name of Object.keys({
			...pkg.optionalDependencies,
			...needed,
		})) {
			// Declaration packages contain types only, so nothing of them is bundled.
			if (name.startsWith("@types/")) continue;
			const path = resolvePackage(name, dir);
			if (path) visited.add(path);
			else if (
				name in needed &&
				!(name in (pkg.optionalDependencies ?? {})) &&
				!pkg.peerDependenciesMeta?.[name]?.optional
			)
				throw Error(`${pkg.name} needs ${name}, which is not installed`);
		}
	}
	return found.sort(byName);
}

// Returns null when Cargo is not installed. Any other Cargo failure throws.
function rustCrates() {
	let output;
	try {
		output = execFileSync(
			"cargo",
			[
				"metadata",
				"--format-version",
				"1",
				"--locked",
				"--filter-platform",
				"wasm32-unknown-unknown",
			],
			{
				cwd: root,
				encoding: "utf8",
				maxBuffer: 64 * 1024 * 1024,
				stdio: ["ignore", "pipe", "inherit"],
			},
		);
	} catch (error) {
		if (error.code === "ENOENT") return null;
		throw error;
	}
	const metadata = JSON.parse(output);
	const packages = new Map(metadata.packages.map((pkg) => [pkg.id, pkg]));
	const nodes = new Map(metadata.resolve.nodes.map((node) => [node.id, node]));
	const members = new Set(metadata.workspace_members);
	const entry = metadata.packages.find(
		(pkg) => pkg.name === "genavfx-wasm" && members.has(pkg.id),
	);
	if (!entry) throw Error("genavfx-wasm is missing from the Cargo workspace");
	const visited = new Set([entry.id]);
	// Cargo reports a null kind for normal dependencies.
	for (const id of visited)
		for (const dep of nodes.get(id).deps)
			if (dep.dep_kinds.some(({ kind }) => kind === null)) visited.add(dep.pkg);
	return [...visited]
		.filter((id) => !members.has(id))
		.map((id) => {
			const pkg = packages.get(id);
			return describe("crates.io", {
				name: pkg.name,
				version: pkg.version,
				license: pkg.license,
				dir: dirname(pkg.manifest_path),
				author: pkg.authors.join(", "),
			});
		})
		.sort(byName);
}

function formatEntry(entry) {
	const applied = entry.chosen.join(" AND ");
	const lines = [
		"=".repeat(78),
		`${entry.name} ${entry.version} (${entry.ecosystem})`,
		`Declared licence: ${entry.license}`,
	];
	if (applied !== entry.license)
		lines.push(
			`Used under: ${applied}, as the declared licence allows. Texts of declined options are omitted.`,
		);
	lines.push("=".repeat(78));
	if (!entry.files.length)
		lines.push("", "The package ships no licence file.", ...entry.attribution);
	for (const file of entry.files)
		lines.push("", `--- ${file.name} ---`, "", file.text);
	return lines.join("\n");
}

// Throws for a licence outside the allow-list. `problems` lists everything that
// makes the notices incomplete, so callers can decide whether that is fatal.
export function thirdPartyNotices(target) {
	if (!Object.hasOwn(noticeTargets, target))
		throw Error(`Unknown target ${target}`);
	const app = noticeTargets[target];
	const npm = app ? npmPackages(app) : [];
	const crates = rustCrates();
	const packages = [...(crates ?? []), ...npm];
	const problems = packages
		.filter((entry) => entry.missing.length)
		.map(
			(entry) =>
				`${entry.ecosystem} package ${entry.name}@${entry.version} ships no ${entry.missing.join(" or ")} licence text`,
		);
	if (!crates)
		problems.push("Cargo is not installed, so the Rust crates are not listed");
	const header = [
		`Third-party packages used by the GenaVFX ${target} build`,
		"",
		"Generated by tools/third-party-notices.mjs from the installed packages.",
		"Licence texts are copied from each package. Sections: Rust crates behind the",
		"WebAssembly module (including compile-time macros), then npm packages.",
		"Not listed: the Rust standard library, code the bundler injects, and code",
		"embedded in a package without its own licence file. See THIRD_PARTY.md.",
		...(problems.length
			? ["", "INCOMPLETE, DO NOT REDISTRIBUTE:", ...problems]
			: []),
	].join("\n");
	return {
		text: `${[header, ...packages.map(formatEntry)].join("\n\n")}\n`,
		packages,
		problems,
	};
}

// Wrap text in an HTML comment. Only "<!--", "-->" and "--!>" are unsafe inside
// one, and the surrounding newlines keep the edges of the text harmless.
export function htmlComment(title, text) {
	const safe = `${title}\n\n${text}`
		.replaceAll("<!--", "<! --")
		.replace(/--(?=!?>)/g, "- -");
	return `<!--\n${safe}\n-->`;
}

if (
	process.argv[1] &&
	resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
	const { text, problems } = thirdPartyNotices(process.argv[2]);
	writeSync(1, text);
	for (const problem of problems) console.error(problem);
	if (problems.length) process.exitCode = 1;
}
