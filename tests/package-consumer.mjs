// Prove that the packages built under dist/npm work in an unrelated project.
//
// Installs them into a throwaway folder outside the workspace, type-checks and
// bundles the two minimal examples, two usage examples of the particle
// playground and those of the attached effects, the mechanical bench and the
// temporal track there,
// checks that the pages draw and that the packages hold no path of the machine
// they were built on. Run `bun run build-packages` first.
// THREE_VERSION=0.187.0 checks another version of the peer range.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
	copyFile,
	mkdir,
	mkdtemp,
	readdir,
	readFile,
	realpath,
	rm,
	writeFile,
} from "node:fs/promises";
import { createRequire } from "node:module";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { PNG } from "pngjs";
import { preview } from "vite";
import {
	attachedUsage,
	usageDemos,
} from "../examples/three-attached/src/usage-example.ts";
import {
	usageExample as mechanicalExample,
	usageNames,
} from "../examples/three-mechanical/src/usage-example.ts";
import { usageExample } from "../examples/three-particles/src/usage-example.ts";
import {
	usage as skillExample,
	usageNames as skillNames,
} from "../examples/three-skills/src/usage-example.ts";
import {
	usageExample as temporalExample,
	usageNames as temporalNames,
} from "../examples/three-temporal/src/usage-example.ts";
import { patient } from "./ci-timeout.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const built = join(root, "dist/npm");
const captures = join(root, "test-results/package-consumer");
const names = ["core", "three", "pixi", "recorder", "combat"];
const pages = [
	{ page: "index", example: "three-minimal" },
	{ page: "pixi", example: "pixi-minimal" },
];
// The particle playground writes a program for the settings it shows. Run one
// with a preset and one with a document of its own, where every option is set.
const usage = {
	strength: 2,
	scale: 1.6,
	loop: true,
	budget: [1, 10000],
	timeScale: 1,
	background: "#101828",
};
const particlePages = [
	{ page: "particles-preset" },
	{ page: "particles-document", own: true },
];
// Every program of the mechanical bench is type-checked, and the one that needs both packages most is run.
const mechanicalPages = [{ page: "mechanical-sequence" }];
const mechanicalValues = {
	impact: { material: "metal", impulse: 5, tilt: 20 },
	spring: { radius: 0.5, color: "#ffd45c" },
	bell: { intensity: 0.8, turn: 35, color: "#ffe08a" },
	goal: { budget: 60, scale: 0.7 },
	pulse: {
		run: true,
		duration: 1.6,
		reverse: false,
		width: 0.16,
		color: "#ffd45c",
	},
	split: { duration: 0.9, color: "#8ff0c8" },
	airflow: { on: true, length: 3, width: 0.9, angle: 8, speed: 3, strength: 1 },
	magnet: {
		on: true,
		sway: true,
		ax: -1.5,
		ay: 1.1,
		bx: 1.2,
		by: 1.3,
		color: "#8fd0ff",
	},
	beam: { on: false, width: 0.05, color: "#ff6b5c" },
	splash: { speed: 5, immersion: 1, scale: 1 },
	wake: { speed: 3, immersion: 0.5, scale: 1 },
	trail: {
		minSpeed: 2.5,
		lifetime: 0.35,
		width: 0.3,
		speed: 6,
		color: "#fff1b8",
	},
	sequence: {},
};
// The programs of the temporal track have no camera or loop of their own. This page draws several effects at once.
const temporalPages = [{ page: "temporal-portal" }];
const temporalPage = `import { CameraImpulse, createParticleStage, FootImpacts, ShiftableStage, TemporalEventBridge } from "@genavfx/core";
import { ParticleView } from "@genavfx/three/particles";
import { ClockFragments, LayeredPortal, TemporalGroup } from "@genavfx/three/temporal";
import { PerspectiveCamera, Scene, WebGLRenderer } from "three";

const renderer = new WebGLRenderer({ canvas: document.querySelector("canvas") as HTMLCanvasElement });
renderer.setSize(innerWidth, innerHeight);
const scene = new Scene();
const camera = new PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 50);
const effects = new TemporalGroup({ quality: "medium" });
const portal = effects.add(new LayeredPortal());
const clock = effects.add(new ClockFragments());
const impulse = new CameraImpulse();
const inner = await createParticleStage();
const stage = new ShiftableStage(inner);
const feet = new FootImpacts(stage);
const view = new ParticleView();
const bridge = new TemporalEventBridge<string>({
	clear() {
		impulse.clear();
		stage.clear();
	},
	advance(seconds) {
		stage.update(seconds);
	},
	play(_event, { time, seed }) {
		impulse.add({ time, seed });
		feet.contact({ position: [0, -1, 0], surface: "stone", seed });
	},
});
scene.add(effects.object, view.object);
portal.place([0, 0, 0]);
clock.place([0, 0, 1]);
bridge.start("run");
bridge.emit({ tick: 5, id: "open", event: "open" });
let tick = 0;
renderer.setAnimationLoop(() => {
	bridge.advanceTo(++tick);
	portal.update(tick / 60, 0.55);
	clock.update(tick / 60, 1);
	view.update(stage);
	const { position } = impulse.sample(tick / 60);
	camera.position.set(position[0], position[1], 6 + position[2]);
	renderer.render(scene, camera);
});
addEventListener("pagehide", () => {
	renderer.setAnimationLoop(null);
	effects.dispose();
	view.dispose();
	inner.dispose();
	renderer.dispose();
});
`;
// The attached effects playground writes a program per demo. Each one runs as a
// page, and the other sources of the emitter velocity are type-checked only.
const attached = {
	direction: 30,
	speed: 1,
	inherit: 0.5,
	intensity: 1.5,
	seed: 3,
	velocity: "body",
	timeScale: 1,
	budget: [1, 10000],
	background: "#101828",
};
const attachedPages = usageDemos.map((demo) => ({
	page: `attached-${demo}`,
	demo,
}));
const attachedVariants = [
	{ demo: "nozzle", velocity: "derived", timeScale: 0.5, budget: [0.4, 1500] },
	{ demo: "nozzle", velocity: "none", direction: -90, intensity: 0 },
	{ demo: "sockets", velocity: "derived" },
	{ demo: "sockets", velocity: "none" },
];
// What the attached emitters add to the published packages.
const published = {
	core: [
		"types/attached-emitter.d.ts",
		"types/attached-emitter-set.d.ts",
		"types/link-emitter.d.ts",
	],
	three: ["mount.js", "types/mount.d.ts"],
};
const allPages = [
	...pages,
	...particlePages,
	...attachedPages,
	...mechanicalPages,
	...temporalPages,
];
const url = "http://127.0.0.1:4290";
const wasmName = "genavfx_wasm_bg.wasm";

const readJson = async (path) => JSON.parse(await readFile(path, "utf8"));
const writeJson = (path, value) =>
	writeFile(path, `${JSON.stringify(value, null, 2)}\n`);
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const inside = (path, dir) => path.startsWith(resolve(dir) + sep);

// List a package's own files, without dependencies installed inside it.
async function filesIn(dir) {
	const files = [];
	for (const entry of await readdir(dir, { withFileTypes: true })) {
		const path = join(dir, entry.name);
		if (!entry.isDirectory()) files.push(path);
		else if (entry.name !== "node_modules")
			files.push(...(await filesIn(path)));
	}
	return files.sort();
}

// The versions this repository pins, so the consumer installs from Bun's cache.
async function pinnedVersions() {
	const { devDependencies } = await readJson(join(root, "package.json"));
	const three = await readJson(join(root, "packages/three/package.json"));
	const pixi = await readJson(join(root, "packages/pixi/package.json"));
	const types = await readJson(
		createRequire(import.meta.url).resolve("@types/three/package.json"),
	);
	return {
		dependencies: {
			three: process.env.THREE_VERSION ?? three.devDependencies.three,
			"pixi.js": pixi.devDependencies["pixi.js"],
		},
		devDependencies: {
			vite: devDependencies.vite,
			"@types/three": types.version,
		},
	};
}

/** Built files must not name a folder of this machine or a source map that leads there. */
async function verifyContents() {
	const folders = [root, homedir()].flatMap((path) => {
		const plain = path.replace(/[\\/]+$/, "");
		return [plain, plain.replaceAll("\\", "/"), plain.replaceAll("\\", "\\\\")];
	});
	let count = 0;
	for (const name of names)
		for (const file of await filesIn(join(built, name))) {
			count++;
			const where = relative(built, file);
			assert(
				/\.(js|ts|json|wasm|txt|html|md)$|^(LICENSE|NOTICE)$/.test(
					basename(file),
				),
				`${where} is not a file of a package`,
			);
			// The generated Wasm embeds paths of the machine that built it, see docs/KNOWN_ISSUES.md.
			if (file.endsWith(".wasm")) continue;
			const text = (await readFile(file, "utf8")).toLowerCase();
			for (const folder of folders)
				assert(
					!text.includes(folder.toLowerCase()),
					`${where} names ${folder}`,
				);
			assert(!text.includes("sourcemappingurl"), `${where} has a source map`);
		}
	const manifest = await readJson(join(built, "three/package.json"));
	for (const name of [
		"./atlas-sprites",
		"./kicks",
		"./mechanical",
		"./parcel",
		"./projectile-wake",
		"./shockwave",
		"./skills",
		"./temporal",
		"./weather",
	]) {
		const entry = manifest.exports[name];
		for (const path of [entry.types, entry.default])
			assert((await readFile(join(built, "three", path), "utf8")).length > 0);
	}
	console.log(`${count} built files name no folder of this machine`);
}

/** One copy of Three.js, whichever package asks for it. */
async function verifySingleThree(dir) {
	const from = (path) =>
		realpath(createRequire(join(dir, path)).resolve("three"));
	const own = await from("package.json");
	for (const name of ["three", "recorder"])
		assert.equal(
			await from(`node_modules/@genavfx/${name}/package.json`),
			own,
			`@genavfx/${name} brings a Three.js of its own`,
		);
	console.log("Every package uses the same Three.js");
}

async function createProject(dir) {
	const local = {};
	for (const name of names) {
		const path = join(built, name);
		await readJson(join(path, "package.json")).catch((cause) => {
			throw Error("Run `bun run build-packages` first", { cause });
		});
		local[`@genavfx/${name}`] = `file:${path.replaceAll("\\", "/")}`;
	}
	const pinned = await pinnedVersions();
	await writeJson(join(dir, "package.json"), {
		name: "genavfx-package-consumer",
		private: true,
		type: "module",
		dependencies: { ...local, ...pinned.dependencies },
		devDependencies: pinned.devDependencies,
		// The recorder names its siblings by version. Use the build, not the registry.
		overrides: local,
	});
	const compilerOptions = {
		strict: true,
		target: "ES2022",
		module: "ESNext",
		moduleResolution: "Bundler",
		noEmit: true,
		skipLibCheck: true,
		types: [],
	};
	await writeJson(join(dir, "tsconfig.json"), {
		compilerOptions,
		include: ["src"],
	});
	// Node resolution rejects extensionless imports that bundlers accept.
	await writeJson(join(dir, "tsconfig.node.json"), {
		compilerOptions: {
			...compilerOptions,
			module: "NodeNext",
			moduleResolution: "NodeNext",
		},
		include: ["src/entries.ts"],
	});
	await writeFile(
		join(dir, "vite.config.js"),
		`export default { build: { rolldownOptions: { input: ${JSON.stringify(allPages.map(({ page }) => `${page}.html`))} } } };\n`,
	);
	await mkdir(join(dir, "src"));
	for (const { page, example } of pages) {
		const source = join(root, "examples", example);
		await copyFile(join(source, "src/main.ts"), join(dir, `src/${page}.ts`));
		const html = await readFile(join(source, "index.html"), "utf8");
		assert(html.includes("/src/main.ts"), `${example} entry moved`);
		await writeFile(
			join(dir, `${page}.html`),
			html.replace("/src/main.ts", `/src/${page}.ts`),
		);
	}
	const [preset, own] = await Promise.all(
		["magic/portal-open", "energy/energy-charge"].map((path) =>
			readJson(join(root, `presets/${path}.particles.json`)),
		),
	);
	const template = await readFile(
		join(root, "examples/three-minimal/index.html"),
		"utf8",
	);
	for (const { page, own: custom } of particlePages) {
		const extra = custom && {
			document: own,
			tint: "#ffffff",
			seed: 7,
			timeScale: 0.5,
			budget: [0.9, 500],
		};
		await writeFile(
			join(dir, `src/${page}.ts`),
			usageExample({
				...usage,
				document: preset,
				bundled: !custom,
				position: [0, 1, 0],
				...extra,
			}),
		);
		await writeFile(
			join(dir, `${page}.html`),
			template.replace("/src/main.ts", `/src/${page}.ts`),
		);
	}
	assert.deepEqual(
		Object.keys(mechanicalValues).sort(),
		[...usageNames].sort(),
	);
	for (const name of usageNames)
		await writeFile(
			join(dir, `src/mechanical-${name}.ts`),
			mechanicalExample(name, mechanicalValues[name], {
				quality: name === "airflow" ? "low" : "high",
				budget: name === "airflow" ? [0.4, 1500] : [1, 10000],
				speed: name === "split" ? 0.5 : 1,
				seed: 1,
			}),
		);
	for (const { page } of mechanicalPages)
		await writeFile(
			join(dir, `${page}.html`),
			template.replace("/src/main.ts", `/src/${page}.ts`),
		);
	for (const quality of ["high", "off"])
		for (const name of temporalNames)
			await writeFile(
				join(dir, `src/temporal-${name}-${quality}.ts`),
				temporalExample(name, { quality, reducedMotion: false, seed: 7 }),
			);
	for (const { page } of temporalPages) {
		await writeFile(join(dir, `src/${page}.ts`), temporalPage);
		await writeFile(
			join(dir, `${page}.html`),
			template.replace("/src/main.ts", `/src/${page}.ts`),
		);
	}
	for (const { page, demo } of attachedPages) {
		await writeFile(
			join(dir, `src/${page}.ts`),
			attachedUsage({ ...attached, demo }),
		);
		await writeFile(
			join(dir, `${page}.html`),
			template.replace("/src/main.ts", `/src/${page}.ts`),
		);
	}
	for (const [index, variant] of attachedVariants.entries())
		await writeFile(
			join(dir, `src/attached-variant-${index}.ts`),
			attachedUsage({ ...attached, ...variant }),
		);
	// A host that only computes a velocity and a mount must not get the stage.
	await writeFile(
		join(dir, "src/shaken.ts"),
		`import { pointVelocity } from "@genavfx/core";
import { objectMount } from "@genavfx/three/mount";

export { objectMount, pointVelocity };
`,
	);
	// Another small function of the core, to compare the size with.
	await writeFile(
		join(dir, "src/baseline.ts"),
		`export { makeLayer } from "@genavfx/core";\n`,
	);
	for (const name of ["baseline", "shaken"])
		await writeFile(
			join(dir, `vite.${name}.config.js`),
			`export default { build: { outDir: "${name}", lib: { entry: "src/${name}.ts", formats: ["es"], fileName: "${name}" }, rolldownOptions: { external: ["three"] } } };\n`,
		);
	// The programs of the skill effects take the scene and the places from the game around them.
	for (const name of skillNames)
		await writeFile(
			join(dir, `src/skills-${name}.ts`),
			`import type { SkillPoint } from "@genavfx/three/skills";
import type { Camera, Scene, WebGLRenderer } from "three";
declare const scene: Scene, camera: Camera, renderer: WebGLRenderer;
declare const clock: number, x: number, z: number, yaw: number, seconds: number;
declare const health: number, full: number, sinceHit: number, left: number, total: number;
declare const horn: SkillPoint, first: SkillPoint, second: SkillPoint, third: SkillPoint;
declare const nozzle: SkillPoint, eye: SkillPoint, prey: SkillPoint;
${skillExample(name)}`,
		);
	// Broken declarations resolve to any, which would accept these mistakes.
	await writeFile(
		join(dir, "src/entries.ts"),
		`import { Combat, Combo } from "@genavfx/combat";
import { AttachedEmitter, AttachedEmitterSet, type AttachedEmitterOptions, type BodyMotion, LinkEmitter, type MountPose, type MountSource, pointVelocity } from "@genavfx/core";
import { AmbientEmitter, CameraImpulse, Composition, createParticleStage, createRuntime, EffectBudget, EffectSequence, floorContacts, FootImpacts, impactResponse, IntensityCurve, makeLayer, mobileEffects, SequencePlayer, PresentationTimeline, ShiftableStage, TemporalEventBridge, type ParticleDocument, type PlayOptions, type TrailOptions } from "@genavfx/core";
import { createPreview, PixiAdapter } from "@genavfx/pixi";
import { exportSpriteSheet } from "@genavfx/recorder";
import { AtlasCache, Preview, ThreeAdapter } from "@genavfx/three";
import { AtlasSprites, paintAtlas } from "@genavfx/three/atlas-sprites";
import { AtmosphereGlow } from "@genavfx/three/atmosphere";
import { SurfaceFlow } from "@genavfx/three/flow";
import { Foliage } from "@genavfx/three/foliage";
import { KickEffects, type KickMoment, type KickName, kickNames } from "@genavfx/three/kicks";
import { LabRenderer } from "@genavfx/three/lab";
import { MechanicalEffects, type MotionTrail, type PathPulse } from "@genavfx/three/mechanical";
import { matrixMount, objectMount } from "@genavfx/three/mount";
import { type ParcelPoint, PanelBurst, StackRipple, XrayReveal } from "@genavfx/three/parcel";
import { GlowPulse, ParticleView } from "@genavfx/three/particles";
import { ProjectileWake, type ProjectileWakeOptions } from "@genavfx/three/projectile-wake";
import { createDuelStage, cue } from "@genavfx/three/scenes";
import { type ShockwaveOptions, Shockwaves } from "@genavfx/three/shockwave";
import { SkillEffects, type SkillHandle } from "@genavfx/three/skills";
import { surfacePresets } from "@genavfx/three/surface-presets";
import { ClockFragments, DashBurst, FractureFront, LayeredPortal, MaterialSweep, SkinnedEcho, SpeedStreaks, TemporalEcho, TemporalGroup, TravelRibbon } from "@genavfx/three/temporal";
import { OceanMaterial } from "@genavfx/three/water";
import { SkyBolt, WEATHER_LOOKS, type WeatherLook, WeatherVolume } from "@genavfx/three/weather";

type IsAny<T> = 0 extends 1 & T ? true : false;
type Typed<T> = IsAny<T> extends true ? never : T;
const typed = <T>(value: Typed<T>) => value;

export const entries = [
	typed<typeof Combat>(Combat),
	typed<typeof Combo>(Combo),
	typed<typeof Composition>(Composition),
	typed<typeof createRuntime>(createRuntime),
	typed<typeof createParticleStage>(createParticleStage),
	typed<typeof GlowPulse>(GlowPulse),
	typed<typeof KickEffects>(KickEffects),
	typed<typeof AtlasSprites>(AtlasSprites),
	typed<typeof paintAtlas>(paintAtlas),
	typed<typeof Shockwaves>(Shockwaves),
	typed<typeof SkinnedEcho>(SkinnedEcho),
	typed<typeof EffectBudget>(EffectBudget),
	typed<typeof EffectSequence>(EffectSequence),
	typed<typeof SequencePlayer>(SequencePlayer),
	typed<typeof IntensityCurve>(IntensityCurve),
	typed<typeof mobileEffects>(mobileEffects),
	typed<typeof matrixMount>(matrixMount),
	typed<typeof ParticleView>(ParticleView),
	typed<typeof MechanicalEffects>(MechanicalEffects),
	typed<typeof impactResponse>(impactResponse),
	typed<typeof PresentationTimeline>(PresentationTimeline),
	typed<typeof AmbientEmitter>(AmbientEmitter),
	typed<typeof CameraImpulse>(CameraImpulse),
	typed<typeof FootImpacts>(FootImpacts),
	typed<typeof ShiftableStage>(ShiftableStage),
	typed<typeof TemporalEventBridge>(TemporalEventBridge),
	typed<typeof PanelBurst>(PanelBurst),
	typed<typeof StackRipple>(StackRipple),
	typed<typeof XrayReveal>(XrayReveal),
	typed<typeof ClockFragments>(ClockFragments),
	typed<typeof DashBurst>(DashBurst),
	typed<typeof FractureFront>(FractureFront),
	typed<typeof LayeredPortal>(LayeredPortal),
	typed<typeof MaterialSweep>(MaterialSweep),
	typed<typeof SpeedStreaks>(SpeedStreaks),
	typed<typeof TemporalEcho>(TemporalEcho),
	typed<typeof TemporalGroup>(TemporalGroup),
	typed<typeof TravelRibbon>(TravelRibbon),
	typed<typeof SkillEffects>(SkillEffects),
	typed<typeof SurfaceFlow>(SurfaceFlow),
	typed<typeof Foliage>(Foliage),
	typed<typeof OceanMaterial>(OceanMaterial),
	typed<typeof WeatherVolume>(WeatherVolume),
	typed<typeof WEATHER_LOOKS>(WEATHER_LOOKS),
	typed<typeof SkyBolt>(SkyBolt),
	typed<typeof ProjectileWake>(ProjectileWake),
	typed<typeof AtmosphereGlow>(AtmosphereGlow),
	typed<typeof surfacePresets>(surfacePresets),
	typed<typeof floorContacts>(floorContacts),
	typed<typeof makeLayer>(makeLayer),
	typed<typeof createPreview>(createPreview),
	typed<typeof PixiAdapter>(PixiAdapter),
	typed<typeof exportSpriteSheet>(exportSpriteSheet),
	typed<typeof AtlasCache>(AtlasCache),
	typed<typeof Preview>(Preview),
	typed<typeof ThreeAdapter>(ThreeAdapter),
	typed<typeof LabRenderer>(LabRenderer),
	typed<typeof createDuelStage>(createDuelStage),
	typed<typeof cue>(cue),
	typed<typeof AttachedEmitter>(AttachedEmitter),
	typed<typeof AttachedEmitterSet>(AttachedEmitterSet),
	typed<typeof LinkEmitter>(LinkEmitter),
	typed<typeof pointVelocity>(pointVelocity),
	typed<typeof objectMount>(objectMount),
];

export async function mistakes(canvas: HTMLCanvasElement) {
	const runtime = await createRuntime();
	// @ts-expect-error A document is not a handle.
	runtime.spawnEffect({});
	// @ts-expect-error The normal needs three numbers.
	(await createParticleStage()).play("sparkle", { normal: [0, 1] });
	const stage = await createParticleStage();
	// Every option has a default, and an effect can come from an id or a document.
	const options: PlayOptions = {};
	const style: TrailOptions = {};
	stage.play("sparkle", options).stop();
	stage.play("my-own-id");
	stage.trail(style).extend([0, 0, 0]);
	const ended: Uint32Array = stage.update(0.016);
	new ParticleView().update(stage);
	const effects = new MechanicalEffects(stage, { quality: "low" });
	const pulse: PathPulse = effects.pulse({ points: [[0, 0, 0], [1, 0, 0]] });
	const trail: MotionTrail = effects.trail();
	pulse.setProgress(0.5);
	trail.moveTo(null);
	effects.impact({ point: [0, 0, 0], response: impactResponse("wood", 3) });
	// @ts-expect-error There is no such material.
	impactResponse("jelly", 3);
	// @ts-expect-error A pulse needs points.
	effects.pulse({ duration: 1 });
	// @ts-expect-error An endpoint is a point, an object or null.
	effects.magnet({ from: "magnet" });
	const point: ParcelPoint = { x: 0, y: 1, z: 0 };
	const xray = new XrayReveal({ printOpacity: 0.16 });
	xray.open(point, 3);
	const progress: number = xray.progress;
	const ripple = new StackRipple({ waves: 2 });
	ripple.hit([0, progress, 0], { direction: point });
	const burst = new PanelBurst({ size: [1, 1, 2] });
	burst.play({ position: point, mode: "fold" });
	for (const one of [xray, ripple, burst]) one.setReducedMotion(true);
	// @ts-expect-error A reveal needs a radius.
	xray.open(point);
	// @ts-expect-error A box needs a position.
	burst.play({ seed: 1 });
	// @ts-expect-error A direction needs three numbers.
	ripple.hit(point, { direction: [0, 1] });
	// @ts-expect-error An echo needs parts.
	new TemporalEcho({ count: 3 });
	const drizzle: WeatherLook = { ...WEATHER_LOOKS.rain, opacity: 0.2 };
	new WeatherVolume({ look: drizzle, count: 100 }).setShelters([]);
	const wakeOptions: ProjectileWakeOptions = { threads: 3 };
	new ProjectileWake(wakeOptions).update(0.016);
	new SkyBolt({ duration: 0.4 }).update(0.016);
	// @ts-expect-error Weather needs a look.
	new WeatherVolume({ count: 100 });
	// @ts-expect-error There is no such shape.
	new WeatherVolume({ look: { ...WEATHER_LOOKS.snow, shape: "hail" } });
	// @ts-expect-error There is no such quality.
	new LayeredPortal({ quality: "best" });
	const aura: SkillHandle<{ at: readonly [number, number, number] }> = new SkillEffects({ quality: "low" }).aura({ kind: "stun", radius: 1, color: "#ffd23f" });
	aura.set({ at: [0, 0, 0] });
	// @ts-expect-error There is no such ring.
	new SkillEffects().ring({ kind: "water", at: [0, 0, 0], radius: 1, color: "#ffffff" });
	// @ts-expect-error A telegraph needs to know whether it is fixed.
	new SkillEffects().telegraph({ shape: "lane", radius: 1 }).set({ at: [0, 0, 0], dir: 0, progress: 0 });
	const kicks = new KickEffects({ detail: 0.4 });
	const form: KickName = kickNames[0];
	kicks.prepare(form);
	kicks.begin(0);
	const act: KickMoment["act"] = "work";
	// @ts-expect-error There is no such form.
	kicks.prepare("golden-goose");
	// @ts-expect-error A moment needs a place.
	kicks.draw(form, { act, t: 0.5, clock: 0 });
	// @ts-expect-error A host needs clear, advance and play.
	new TemporalEventBridge({ play() {} });
	// @ts-expect-error There is no such air.
	new AmbientEmitter(new ShiftableStage(stage), "lava");
	// @ts-expect-error A document needs emitters.
	const incomplete: ParticleDocument = { schemaVersion: "1.0", id: "a", name: "A", category: "a" };
	stage.play(incomplete);
	// @ts-expect-error The streams come from a stage.
	new ParticleView().update(ended);
	// @ts-expect-error A trail has no such option.
	stage.trail({ color: "#ffffff", length: 3 });
	// @ts-expect-error Packets are a Float32Array.
	new ThreeAdapter().update("packets");
	// @ts-expect-error The canvas is required.
	new LabRenderer();
	// @ts-expect-error The scene index is a number.
	createDuelStage(canvas, "hall");
	// @ts-expect-error The viewport size is required.
	new PixiAdapter().update(new Float32Array());
	// An emitter follows a mount, which is a function that gives a pose or nothing.
	const pose: MountPose = { position: [0, 1, 0], rotation: [0, 0, 0, 1] };
	const mount: MountSource = () => pose;
	const follow: AttachedEmitterOptions = { offset: [0, 0.1, 0], direction: [0, 0, 1], inherit: 0.5 };
	const motion: BodyMotion = { linear: [1, 0, 0], angular: [0, 2, 0], center: [0, 0, 0] };
	const emitter = new AttachedEmitter(stage, "thruster-plume", mount, follow);
	emitter.update(motion);
	emitter.update(pointVelocity(motion.linear, motion.angular, [0.5, 0, 0]));
	emitter.attach(objectMount(new ParticleView().object));
	emitter.burst("snap-sparks", { strength: 2 })?.stop();
	const sockets = new AttachedEmitterSet<"left" | "right">(stage);
	sockets.attach("left", "skid-dust", mount).setStrength(0);
	sockets.swap("left", "wing-ribbons", { burst: "swap-poof" })?.reset();
	sockets.update((key) => (key === "left" ? motion : undefined));
	new LinkEmitter(stage, "magnet-arcs", { strands: 2 }).update(0.016, [0, 0, 0], null);
	stage.play("sparkle").setVelocity(null);
	// @ts-expect-error A mount is a function, not a pose.
	emitter.attach(pose);
	// @ts-expect-error The offset needs three numbers.
	new AttachedEmitter(stage, "sparkle", null, { offset: [0, 1] });
	// @ts-expect-error The angular velocity needs three numbers.
	pointVelocity([0, 0, 0], [0, 1], [0, 0, 0]);
	// @ts-expect-error The set has no such key.
	sockets.attach("middle", "sparkle", null);
	// @ts-expect-error A link has no such option.
	new LinkEmitter(stage, "magnet-arcs", { beads: 3 });
	// @ts-expect-error A mount comes from an object of the scene.
	objectMount("socket");
	// @ts-expect-error The strength is a number.
	stage.play("sparkle").setStrength("full");
}
`,
	);
}

function install(dir) {
	const bun = (...options) =>
		execFileSync("bun", ["install", "--ignore-scripts", ...options], {
			cwd: dir,
			stdio: "inherit",
		});
	try {
		bun("--offline");
	} catch {
		console.log("Offline install failed, retrying with the registry");
		bun();
	}
}

// Every installed file must be a copy of the built output, never a path back
// into the workspace sources.
async function verifyInstalled(dir, parent = dir) {
	const scope = join(parent, "node_modules/@genavfx");
	// Bun nests a second copy of the recorder's siblings below the recorder.
	const present = parent === dir ? names : await readdir(scope).catch(() => []);
	for (const name of present) {
		const installed = await realpath(join(scope, name));
		assert(
			inside(installed, dir),
			`@genavfx/${name} resolves outside the consumer: ${installed}`,
		);
		const files = await filesIn(installed);
		for (const file of files) {
			const actual = await realpath(file);
			assert(inside(actual, dir), `${file} resolves to ${actual}`);
			assert(
				!file.endsWith(".ts") || file.endsWith(".d.ts"),
				`${file} is a source file`,
			);
			assert.equal(
				sha256(await readFile(file)),
				sha256(await readFile(join(built, name, relative(installed, file)))),
				`${file} differs from the build`,
			);
		}
		assert.deepEqual(
			files.map((file) => relative(installed, file)),
			(await filesIn(join(built, name))).map((file) =>
				relative(join(built, name), file),
			),
			`@genavfx/${name} is incomplete`,
		);
		console.log(
			`${relative(dir, installed)} has ${files.length} files, all from the build`,
		);
		await verifyInstalled(dir, installed);
	}
}

const node = (dir, script, ...args) =>
	execFileSync(process.execPath, [script, ...args], {
		cwd: dir,
		stdio: "inherit",
	});

async function binary(manifest, name) {
	const { bin } = await readJson(manifest);
	return join(dirname(manifest), typeof bin === "string" ? bin : bin[name]);
}

async function typecheck(dir) {
	const manifest = createRequire(import.meta.url).resolve(
		"typescript/package.json",
	);
	const tsc = await binary(manifest, "tsc");
	for (const project of ["tsconfig.json", "tsconfig.node.json"]) {
		node(dir, tsc, "-p", project);
		console.log(`${project} type-checks`);
	}
}

async function bundle(dir) {
	node(
		dir,
		await binary(join(dir, "node_modules/vite/package.json"), "vite"),
		"build",
	);
	const wasm = (await filesIn(join(dir, "dist"))).filter((file) =>
		file.endsWith(".wasm"),
	);
	assert.equal(wasm.length, 1, "Vite must emit the Wasm file once");
	assert.equal(
		sha256(await readFile(wasm[0])),
		sha256(await readFile(join(built, "core", wasmName))),
		"The emitted Wasm differs from the package",
	);
	return `/${relative(join(dir, "dist"), wasm[0]).replaceAll("\\", "/")}`;
}

// The attached emitters ship their declarations and the mount entry, the packages
// still promise no side effects, and the consumer has Three.js once.
async function verifyPublished(dir) {
	for (const [name, wanted] of Object.entries(published)) {
		const files = (await filesIn(join(built, name))).map((file) =>
			relative(join(built, name), file).replaceAll("\\", "/"),
		);
		for (const file of wanted)
			assert(files.includes(file), `@genavfx/${name} lacks ${file}`);
		const manifest = await readJson(join(built, name, "package.json"));
		assert.equal(manifest.sideEffects, false, `@genavfx/${name} sideEffects`);
	}
	const three = await readJson(join(built, "three/package.json"));
	assert.deepEqual(three.exports["./mount"], {
		types: "./types/mount.d.ts",
		default: "./mount.js",
	});
	// Every folder named three right below a node_modules folder is a copy of it.
	const copies = [];
	const search = async (modules) => {
		for (const entry of await readdir(modules).catch(() => [])) {
			const path = join(modules, entry);
			if (entry === "three") copies.push(path);
			const packages = entry.startsWith("@")
				? (await readdir(path)).map((name) => join(path, name))
				: [path];
			for (const one of packages) await search(join(one, "node_modules"));
		}
	};
	await search(join(dir, "node_modules"));
	assert.equal(copies.length, 1, `Three.js is installed at ${copies}`);
	console.log("The attached emitter files are published, Three.js once");
}

// Importing two small functions must leave the stage, its Wasm and the presets
// out. The generated Wasm glue registers its classes when the module loads, so
// every bundle that uses the core keeps that part: compare with a bundle that
// imports another small function of the core.
async function shake(dir) {
	const vite = await binary(
		join(dir, "node_modules/vite/package.json"),
		"vite",
	);
	await mkdir(captures, { recursive: true });
	const sizes = {};
	for (const name of ["baseline", "shaken"]) {
		node(dir, vite, "build", "--config", `vite.${name}.config.js`);
		const files = await filesIn(join(dir, name));
		assert.deepEqual(
			files.map((file) => basename(file)),
			[`${name}.js`],
		);
		const code = await readFile(files[0], "utf8");
		await writeFile(join(captures, `${name}.js`), code);
		assert(
			!/\.wasm|WebAssembly|thruster|strength must be/.test(code),
			`${name}.js kept the stage`,
		);
		sizes[name] = code.length;
	}
	console.log(
		`shaken.js is ${sizes.shaken} bytes, the bundle to compare with ${sizes.baseline}`,
	);
	assert(
		sizes.shaken < sizes.baseline + 2000,
		`The attached helpers add ${sizes.shaken - sizes.baseline} bytes`,
	);
}

function litPixels(png) {
	const { data } = PNG.sync.read(png);
	let lit = 0;
	for (let i = 0; i < data.length; i += 4)
		if (Math.max(data[i], data[i + 1], data[i + 2]) > 130) lit++;
	return lit;
}

async function verifyPage(browser, name, wasmPath) {
	const page = await browser.newPage({ viewport: { width: 960, height: 640 } });
	try {
		page.setDefaultTimeout(patient(12000));
		const errors = [];
		const wasm = [];
		page.on("pageerror", (e) => errors.push(String(e)));
		page.on("console", (m) => {
			if (m.type() === "error") errors.push(m.text());
		});
		page.on("response", (response) => {
			const { pathname } = new URL(response.url());
			if (pathname.endsWith(".wasm")) wasm.push([pathname, response.status()]);
		});
		await page.goto(`${url}/${name}.html`);
		const canvas = page.locator("canvas");
		// The effect fades in, so sample until it is bright or time runs out.
		const deadline = Date.now() + 12000;
		let png;
		let lit = 0;
		do {
			await page.waitForTimeout(350);
			png = await canvas.screenshot();
			lit = litPixels(png);
		} while (lit <= 3000 && !errors.length && Date.now() < deadline);
		await writeFile(join(captures, `${name}.png`), png);
		console.log(`${name}.html drew ${lit} lit pixels, loaded ${wasm}`);
		assert.deepEqual(errors, [], name);
		assert(lit > 3000, `${name} drew only ${lit} lit pixels`);
		assert.deepEqual(wasm, [[wasmPath, 200]], `${name} Wasm request`);
		// Run the page's cleanup while errors are still observable.
		await page.evaluate(() => dispatchEvent(new Event("pagehide")));
		await page.waitForTimeout(350);
		assert.deepEqual(errors, [], `${name} cleanup`);
	} finally {
		await page.close();
	}
}

async function verifyPages(dir, wasmPath) {
	await mkdir(captures, { recursive: true });
	const server = await preview({
		root: dir,
		configFile: false,
		preview: { host: "127.0.0.1", port: 4290, strictPort: true },
	});
	try {
		const browser = await chromium.launch({
			channel: process.env.CI ? undefined : "chrome",
			args: ["--enable-unsafe-swiftshader"],
		});
		try {
			for (const { page } of allPages)
				await verifyPage(browser, page, wasmPath);
		} finally {
			await browser.close();
		}
	} finally {
		await server.close();
	}
}

const dir = await realpath(await mkdtemp(join(tmpdir(), "genavfx-consumer-")));
try {
	assert(!inside(dir, root), `${dir} is inside the workspace`);
	await verifyContents();
	await createProject(dir);
	install(dir);
	await verifyInstalled(dir);
	await verifySingleThree(dir);
	await verifyPublished(dir);
	await typecheck(dir);
	await shake(dir);
	await verifyPages(dir, await bundle(dir));
	console.log("The built packages work outside the workspace");
} finally {
	await rm(dir, { recursive: true, force: true, maxRetries: 5 });
}
