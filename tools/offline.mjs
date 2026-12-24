import { mkdir, readFile, writeFile } from "node:fs/promises";
import { build } from "vite";
import { htmlComment, thirdPartyNotices } from "./third-party-notices.mjs";

// Build each workspace on its own and inline its script, stylesheet and Wasm
// into one HTML file that opens from disk.
const app = "apps/studio";
const dir = `${app}/dist`;
const titles = JSON.parse(await readFile(`${app}/src/workspaces.json`, "utf8"));

/** Leaves one workspace in the module that lists how to open them all. */
const onlyWorkspace = (name) => ({
	name: "only-workspace",
	enforce: "pre",
	transform: {
		filter: { id: /\/workspace-pages\.ts$/ },
		handler: () => ({
			code: `export const pages = { ${name}: () => import("./pages/${name.toLowerCase()}") };`,
			map: null,
		}),
	},
});

async function buildPage(name) {
	const { output } = await build({
		root: app,
		// The site build before this one already shows the same warnings.
		logLevel: "error",
		plugins: [onlyWorkspace(name)],
		build: {
			write: false,
			cssCodeSplit: false,
			// The file holds everything on purpose, so its size is no surprise.
			chunkSizeWarningLimit: Number.POSITIVE_INFINITY,
			rolldownOptions: { output: { codeSplitting: false } },
		},
	});
	const only = (ext) => {
		const files = output.filter(({ fileName }) => fileName.endsWith(ext));
		if (files.length !== 1) throw Error(`${name}: expected one ${ext} file`);
		return files[0];
	};
	const [script, style, wasm, page] = [".js", ".css", ".wasm", ".html"].map(
		only,
	);
	if (output.length !== 4)
		throw Error(
			`${name}: cannot inline ${output.map(({ fileName }) => fileName).join(", ")}`,
		);
	const uri = `data:application/wasm;base64,${Buffer.from(wasm.source).toString("base64")}`;
	const js = script.code.replaceAll(`/${wasm.fileName}`, uri);
	if (!js.includes(uri)) throw Error(`${name}: unrecognized Wasm URL`);
	return String(page.source)
		.replace(/<title>[^<]*/, () => `<title>${titles[name]}`)
		.replace(
			/<script [^>]+><\/script>/,
			() =>
				`<script type="module">${js.replace(/<\/script/gi, "<\\/script")}</script>`,
		)
		.replace(
			/<link rel="stylesheet"[^>]*>/,
			() => `<style>${style.source}</style>`,
		);
}

// TypeScript work must build without Rust, so incomplete notices only warn here.
// They say so in their own text, and check-workspace.mjs rejects them.
const { text, problems } = thirdPartyNotices("studio");
for (const problem of problems)
	console.warn(`Incomplete notices, do not redistribute: ${problem}`);
const doctype = /^\uFEFF?<!doctype html>/i;
await mkdir(dir, { recursive: true });
await Promise.all(
	Object.keys(titles).map(async (name) => {
		const file = name === "VFX" ? "GenaVFX.html" : `GenaVFX-${name}.html`;
		const html = await buildPage(name);
		if (!doctype.test(html))
			throw Error(`${name}: expected the page to start with a doctype`);
		const notices = htmlComment(`Third-party notices for ${file}`, text);
		// The comment pushes <meta charset> past the 1024 bytes browsers must scan,
		// so a byte order mark declares UTF-8 instead.
		const page = html.replace(doctype, () => `\uFEFF<!doctype html>${notices}`);
		await writeFile(`${dir}/${file}`, page);
		console.log(`${dir}/${file}  ${(page.length / 1e6).toFixed(2)} MB`);
	}),
);
await writeFile(`${dir}/THIRD-PARTY-NOTICES.txt`, text);
