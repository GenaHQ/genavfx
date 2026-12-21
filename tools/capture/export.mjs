import { access, readFile } from "node:fs/promises";
import { bake, save, withExporter } from "./atlas.mjs";

const [source, optionsPath, prefix] = process.argv.slice(2);
if (!prefix)
	throw Error(
		"Usage: bun run export-sheet <effect.genavfx.json> <options.json> <output-prefix>",
	);
for (const ext of [".json", ".png"]) {
	try {
		await access(prefix + ext);
	} catch (e) {
		if (e.code === "ENOENT") continue;
		throw e;
	}
	throw Error(`Output exists: ${prefix}${ext}`);
}
const effect = JSON.parse(await readFile(source, "utf8"));
const options = JSON.parse(await readFile(optionsPath, "utf8"));
const atlas = await withExporter((page) => bake(page, effect, options));
await save(prefix, atlas, "wx");
