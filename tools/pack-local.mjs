// Pack the built SDK packages into tarballs for a project that is not on this machine's workspace.
//
//   bun run build-packages && node tools/pack-local.mjs <output folder> [core three ...]
//
// A consumer commits the tarballs and depends on them by relative path, so a clean install needs
// neither a registry nor this repository. The file names carry a content hash, because package
// managers cache tarballs by path and would otherwise keep an older build with the same version.
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
	mkdirSync,
	readdirSync,
	readFileSync,
	renameSync,
	rmSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const [folder, ...chosen] = process.argv.slice(2);
if (!folder)
	throw Error("Usage: node tools/pack-local.mjs <folder> [package...]");
const output = resolve(folder);
const built = fileURLToPath(new URL("../dist/npm/", import.meta.url));
mkdirSync(output, { recursive: true });
for (const name of chosen.length ? chosen : readdirSync(built)) {
	const [{ filename }] = JSON.parse(
		execSync(`npm pack --json --pack-destination "${output}"`, {
			cwd: join(built, name),
			encoding: "utf8",
			stdio: ["ignore", "pipe", "ignore"],
		}),
	);
	const packed = join(output, filename);
	const hash = createHash("sha256")
		.update(readFileSync(packed))
		.digest("hex")
		.slice(0, 8);
	for (const old of readdirSync(output))
		if (old.startsWith(`genavfx-${name}-`) && old !== filename)
			rmSync(join(output, old));
	const target = `genavfx-${name}-${hash}.tgz`;
	renameSync(packed, join(output, target));
	console.log(target);
}
