// Contact sheets of particle presets on the graphics card: each at several moments, by day and by night.
// `node tests/visual/particle-sheets.mjs [filter] [folder] [day|night]`
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { inBrowser } from "../../tools/capture/browser.mjs";

const day = "#8fd0ee";
const night = "#1b2142";
/** Everything that differs from an effect of about one meter that floats at 1 m in daylight. */
const shots = {
	"firework-shell": {
		times: [0.15, 0.6, 1.05, 1.5, 2.1],
		tall: 19,
		middle: 8.6,
		above: 0,
		backdrop: night,
	},
	"firework-burst": {
		times: [0.05, 0.2, 0.5, 0.9, 1.3],
		tall: 11,
		middle: 5,
		above: 5.2,
		backdrop: night,
	},
	"firework-fountain": {
		times: [0.3, 0.8, 2],
		tall: 3.8,
		middle: 1.5,
		above: 0,
		backdrop: night,
	},
	"sky-lantern-rise": {
		times: [2, 5, 11],
		tall: 16,
		middle: 6,
		above: 0.5,
		backdrop: night,
	},
	"envelope-open": { times: [0.05, 0.2, 0.45, 0.85], tall: 3, middle: 1.2 },
	"coin-pop": { times: [0.05, 0.12, 0.2, 0.3], tall: 2 },
	"dizzy-halo": { times: [0.6, 2.6, 2.8, 3], tall: 1.8, down: 0.35 },
	"shield-shimmer": { times: [0.6, 1.2, 1.8], tall: 3 },
	"petal-wind": {
		times: [1, 3, 5],
		tall: 9,
		middle: 2.6,
		above: 3,
		wind: [3, 0, 0],
	},
	"cloud-puff-trail": {
		times: [0.4, 1, 1.8],
		tall: 5,
		middle: 1.6,
		above: 1.6,
		speed: 5,
	},
	"ready-glint": { times: [0.05, 0.14, 0.24, 0.36], tall: 2.4 },
	"sound-wave": {
		times: [0.08, 0.2, 0.35, 0.5],
		tall: 24,
		middle: 0,
		above: 0.05,
		down: 0.75,
	},
	"geyser-jet": {
		times: [0.1, 0.25, 0.42, 0.6, 0.75],
		tall: 7.4,
		middle: 3,
		above: 0,
	},
	"finish-burst": {
		times: [0.1, 0.4, 0.9, 1.6],
		tall: 11,
		middle: 4.4,
		above: 0,
	},
	"jump-ring": { times: [0.04, 0.1, 0.18, 0.28], tall: 2.6, down: 0.3 },
};
const [filter = "", folder = "test-results/particle-sheets", light] =
	process.argv.slice(2);
await mkdir(folder, { recursive: true });

const documents = new Map();
for (const entry of await readdir("presets", { recursive: true }))
	if (entry.endsWith(".particles.json")) {
		const document = JSON.parse(await readFile(`presets/${entry}`, "utf8"));
		documents.set(document.id, document);
	}
const chosen = [...documents.keys()].filter(
	(id) => id in shots && new RegExp(filter).test(id),
);
await inBrowser(
	"packages/three/test/particle-sheets.ts",
	async (page) => {
		for (const id of chosen) {
			const { url, most, card } = await page.evaluate(
				(list) => window.capture.sheet(list),
				[
					{
						times: [0.1, 0.3, 0.6],
						tall: 3,
						middle: 1,
						above: 1,
						down: 0.12,
						wind: [0, 0, 0],
						speed: 0,
						backdrop: day,
						...shots[id],
						...(light ? { backdrop: { day, night }[light] } : {}),
						document: documents.get(id),
					},
				],
			);
			await writeFile(
				`${folder}/${id}${light ? `-${light}` : ""}.jpg`,
				Buffer.from(url.slice(url.indexOf(",") + 1), "base64"),
			);
			console.log(id, `at most ${most[0]} particles`, card);
		}
	},
	{ software: false },
);
