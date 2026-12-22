import "./regalia.mjs";
import { writeFileSync } from "node:fs";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { batch, library } from "./sculpt.mjs";
import "./cuirass.mjs";
import "./crowns.mjs";

// The exporter normally reads the final binary via the browser's FileReader.
globalThis.FileReader = class {
	async readAsArrayBuffer(blob) {
		this.result = await blob.arrayBuffer();
		this.onloadend();
	}
};
batch();
const data = await new GLTFExporter().parseAsync(library, { binary: true });
writeFileSync("apps/studio/src/astral-guard.glb", new Uint8Array(data));
console.log(
	library.children.length,
	"articulated parts,",
	data.byteLength,
	"bytes",
);
