// Record the takes that the README clips and the demo video are cut from.
//
//   node tools/capture/showcase-takes.mjs                every take
//   node tools/capture/showcase-takes.mjs court altar    only these
//   node tools/capture/showcase-takes.mjs --seconds=2    a short try of each
//
// Writes test-results/showcase/takes/<name>.mp4. Then run showcase-media.mjs.
import {
	FPS,
	fitCanvas,
	freeze,
	record,
	startRecorder,
} from "./frame-stepped-recorder.mjs";

const SIZE = [1920, 1080];
const OUT = process.env.CAPTURE_OUT ?? "test-results/showcase/takes";
const STUDIO = "apps/studio";
/** Takes that show panels lay the page out at 1280 × 720, so that the text stays readable. */
const PANELS = 1.5;
/** Leaves only the picture of a workspace: no tools over it and no rounded frame. */
const BARE = `.frame-stage-tools{display:none!important}
.frame-stage,.frame-stage canvas{border:0!important;border-radius:0!important}`;
/** The panels of an example lie over its canvas. They stay clickable. */
const NO_PANELS =
	"body>header,body>aside,body>nav,body>section{opacity:0!important}";

const button = (page, name) => page.getByRole("button", { name, exact: true });
/** Run `act(value)` at each second of `cues`, which pairs a second with a value. */
const timed = (cues, act) => async (frame) => {
	for (const [second, value] of cues)
		if (frame === Math.round(second * FPS)) await act(value);
};

/** A whole scene in its authored cameras, from its first act. */
const scene = (title) => ({
	root: STUDIO,
	path: "/scenes",
	async prepare(page) {
		await page.getByLabel(`${title} acts`, { exact: true }).selectOption("0");
		const time = page.getByLabel("Scene time");
		await time.waitFor();
		await page.addStyleTag({ content: BARE });
		const clip = await fitCanvas(page, SIZE);
		await freeze(page);
		await time.fill("0");
		return { clip, seconds: Number(await time.getAttribute("max")) };
	},
});

/** A Fight Plan in Cinema. `bare` leaves out the editor around the picture. */
const fightPlan = (plan, bare) => ({
	root: STUDIO,
	path: "/combat",
	scale: bare ? 1 : PANELS,
	async prepare(page) {
		await page.locator("#attacks button").first().waitFor();
		await page.locator("#plans").click();
		await page.locator("#plan-library").selectOption(plan);
		await page.locator("#load-plan").click();
		await page.locator("#cinema").click();
		if (bare) await page.addStyleTag({ content: BARE });
		const clip = bare ? await fitCanvas(page, SIZE) : undefined;
		const time = page.locator("#time");
		await freeze(page);
		await time.fill("0");
		await page.locator('#play[title="Play"]').click();
		return { clip, seconds: Number(await time.getAttribute("max")) };
	},
});

/** Effects of the Studio library, one after the other. Each summon lasts 3 s. */
const library = (ids) => ({
	root: STUDIO,
	path: "/",
	scale: PANELS,
	async prepare(page) {
		await page.locator(`.library [data-effect="${ids[0]}"]`).waitFor();
		return {
			seconds: 3 * ids.length,
			each: timed(
				ids.map((id, i) => [3 * i, id]),
				(id) => page.locator(`.library [data-effect="${id}"]`).click(),
			),
		};
	},
});

/** A run of Survival that walks a square and casts the ultimate when it is ready. */
const survival = {
	root: STUDIO,
	path: "/survival",
	scale: PANELS,
	async prepare(page) {
		await button(page, "Begin run").waitFor();
		await page.getByRole("button", { name: "Storm Sage" }).click();
		await page
			.getByLabel("Ultimate · Q")
			.selectOption({ label: "Imperial Dragon" });
		await button(page, "Begin run").click();
		await page.locator(".sv-bar").waitFor();
		const keys = ["KeyD", "KeyS", "KeyA", "KeyW"];
		let held;
		return {
			seconds: 24,
			async each(frame) {
				if (frame % (2 * FPS) === 0) {
					if (held) await page.keyboard.up(held);
					held = keys[(frame / (2 * FPS)) % keys.length];
					await page.keyboard.down(held);
				}
				if (frame % (11 * FPS) === FPS) await page.keyboard.press("KeyQ");
				// A level-up waits for a choice. Leave it on screen for a moment.
				if (frame % FPS === 0 && (await page.locator(".sv-modal").count()))
					await page.keyboard.press("1");
			},
		};
	},
};

/** An example page without its panels. `cues` pairs a second with a button to click. */
const example = (name, seconds, cues = [], path = "/") => ({
	root: `examples/three-${name}`,
	path,
	async prepare(page) {
		await page.addStyleTag({ content: NO_PANELS });
		return {
			seconds,
			each: timed(cues, (label) => button(page, label).click()),
		};
	},
});

const takes = {
	court: scene("Celestial Court"),
	altar: scene("Astral Altar"),
	combat: fightPlan("Imperial Dragon", true),
	"combat-editor": fightPlan("Imperial Dragon", false),
	studio: library([
		"imperial-dragon",
		"vermilion-phoenix",
		"white-tiger",
		"myriad-swords",
		"kun-peng",
		"six-dragon-palm",
	]),
	survival,
	skills: example("skills", 12, [], "/?clean"),
	parcel: example("parcel", 12, [
		[0.3, "Ripple"],
		[2, "Open box"],
		[4.5, "Hearts"],
		[5.5, "Peanuts"],
		[6.5, "Scraps"],
		[8, "X-ray"],
	]),
	temporal: example("temporal", 10.4),
	mechanical: example("mechanical", 10, [[0, "Restart"]]),
	attached: example("attached", 16, [
		[0, "Spinning nozzle"],
		[4, "Underwater wake"],
		[8, "Magnet endpoints"],
		[12, "Contacts"],
	]),
	planet: example("planet", 15, [
		[0, "ocean"],
		[3, "waterfall"],
		[6, "stylized-clouds"],
		[9, "orbital-particles"],
		[12, "flower-bloom"],
	]),
	drawing: example("drawing", 17, [
		[0, "magic-rune"],
		[4, "laser"],
		[7, "butterflies"],
		[11, "fish"],
		[14, "burning-fuse"],
	]),
	particles: example("particles", 12, [[0, "Showcase"]]),
};

const flags = process.argv.slice(2).filter((word) => word.startsWith("--"));
const names = process.argv.slice(2).filter((word) => !word.startsWith("--"));
const limit = Number(
	flags.find((flag) => flag.startsWith("--seconds="))?.slice(10) ?? Infinity,
);
const unknown = names.filter((name) => !takes[name]);
if (unknown.length) throw Error(`Unknown take: ${unknown.join(", ")}`);
const recorder = await startRecorder();
try {
	for (const name of names.length ? names : Object.keys(takes)) {
		const take = takes[name];
		const page = await recorder.open(take.root, take.path, SIZE, take.scale);
		const options = await take.prepare(page);
		options.seconds = Math.min(options.seconds, limit);
		const started = Date.now();
		await record(page, `${OUT}/${name}.mp4`, options);
		await page.close();
		console.log(
			name,
			`${options.seconds} s recorded in ${Math.round((Date.now() - started) / 1000)} s`,
		);
	}
	if (recorder.errors.length) throw Error(recorder.errors.join("\n"));
} finally {
	await recorder.close();
}
