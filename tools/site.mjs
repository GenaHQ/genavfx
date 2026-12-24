// Collect the built Studio and its licences into the folder that wrangler.jsonc
// serves. The standalone HTML files stay out: the site has a path for each
// workspace instead.
import {
	cpSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { basename } from "node:path";
import { thirdPartyNotices } from "./third-party-notices.mjs";

const { problems } = thirdPartyNotices("studio");
if (problems.length)
	throw Error(`Incomplete notices, do not publish:\n${problems.join("\n")}`);
const built = "apps/studio/dist";
const site = "dist/site";
rmSync(site, { recursive: true, force: true });
mkdirSync(site, { recursive: true });
for (const path of [
	`${built}/index.html`,
	`${built}/assets`,
	`${built}/THIRD-PARTY-NOTICES.txt`,
	"LICENSE",
	"NOTICE",
	"ASSETS-LICENSE.md",
	"THIRD_PARTY.md",
	"packages/core/src/generated/RUST-STANDARD-LIBRARY-COPYRIGHT.html",
])
	cpSync(path, `${site}/${basename(path)}`, { recursive: true });
// Every workspace is the same page, which picks its workspace from the path. An
// unknown address gets it too, as a 404, so a missing file is never mistaken for
// one that exists.
const titles = JSON.parse(
	readFileSync("apps/studio/src/workspaces.json", "utf8"),
);
const page = readFileSync(`${built}/index.html`, "utf8");
for (const [name, title] of Object.entries(titles))
	if (name !== "VFX")
		writeFileSync(
			`${site}/${name.toLowerCase()}.html`,
			page.replace(/<title>[^<]*/, () => `<title>${title}`),
		);
writeFileSync(`${site}/404.html`, page);
// Built files have a hash of their content in their name, so a browser may keep
// them. The page itself is checked on every visit and names the current ones.
// Each file has its own rule, because one for the folder would also make browsers
// keep the answer for a file that is missing.
const kept = "  Cache-Control: public, max-age=31536000, immutable";
writeFileSync(
	`${site}/_headers`,
	readdirSync(`${site}/assets`)
		.map((file) => `/assets/${file}\n${kept}\n`)
		.join(""),
);
console.log(`Collected ${site}`);
