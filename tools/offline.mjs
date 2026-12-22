import { readdir, readFile, writeFile } from "node:fs/promises";
import { htmlComment, thirdPartyNotices } from "./third-party-notices.mjs";

// Inline one build's script, stylesheet and Wasm into standalone HTML files.
const targets = {
	studio: [
		"apps/studio/dist",
		[
			"GenaVFX.html",
			"GenaVFX-Lab.html",
			"GenaVFX-Scenes.html",
			"GenaVFX-Survival.html",
		],
	],
	combat: ["examples/three-combat/dist", ["GenaVFX-Combat.html"]],
	character: ["examples/three-character/dist", ["GenaVFX-Character.html"]],
};
const key = process.argv[2] ?? "studio";
const target = targets[key];
if (!target) throw Error(`Unknown target ${key}`);
const [dir, names] = target;
const assets = await readdir(`${dir}/assets`);
const asset = (ext) => {
	const files = assets.filter((file) => file.endsWith(ext));
	if (files.length !== 1) throw Error(`Expected one ${ext} asset`);
	return `/assets/${files[0]}`;
};
const wasm = asset(".wasm");
const uri = `data:application/wasm;base64,${(await readFile(dir + wasm)).toString("base64")}`;
const js = (await readFile(dir + asset(".js"), "utf8")).replaceAll(wasm, uri);
if (!js.includes(uri)) throw Error("Unrecognized Wasm URL");
const css = await readFile(dir + asset(".css"), "utf8");
const html = (await readFile(`${dir}/index.html`, "utf8"))
	.replace(
		/<script [^>]+><\/script>/,
		() =>
			`<script type="module">${js.replace(/<\/script/gi, "<\\/script")}</script>`,
	)
	.replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`);

// TypeScript work must build without Rust, so incomplete notices only warn here.
// They say so in their own text, and check-workspace.mjs rejects them.
const { text, problems } = thirdPartyNotices(key);
for (const problem of problems)
	console.warn(`Incomplete notices, do not redistribute: ${problem}`);
const doctype = /^\uFEFF?<!doctype html>/i;
if (!doctype.test(html))
	throw Error("Expected the page to start with a doctype");
for (const name of names) {
	const notices = htmlComment(`Third-party notices for ${name}`, text);
	// The comment pushes <meta charset> past the 1024 bytes browsers must scan, so
	// a byte order mark declares UTF-8 instead.
	const page = html.replace(doctype, () => `\uFEFF<!doctype html>${notices}`);
	await writeFile(`${dir}/${name}`, page);
}
await writeFile(`${dir}/THIRD-PARTY-NOTICES.txt`, text);
