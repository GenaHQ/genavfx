import { readdir, readFile, writeFile } from "node:fs/promises";

const combat = process.argv[2] === "combat";
const dir = combat ? "examples/three-combat/dist" : "apps/studio/dist";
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
await writeFile(
	dir + (combat ? "/GenaVFX-Combat.html" : "/GenaVFX.html"),
	html,
);

if (!combat) await writeFile(`${dir}/GenaVFX-Lab.html`, html);
if (!combat) await writeFile(`${dir}/GenaVFX-Scenes.html`, html);
