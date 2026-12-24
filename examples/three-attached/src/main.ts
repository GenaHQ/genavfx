// Playground for effects on moving parts: pick a demo, change how its fixtures move and watch the counts.
import { createParticleStage } from "@genavfx/core";
import { ParticleView } from "@genavfx/three/particles";
import {
	AmbientLight,
	CircleGeometry,
	Color,
	DirectionalLight,
	Mesh,
	MeshStandardMaterial,
	PerspectiveCamera,
	Scene,
	WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { Running, Settings } from "./demo";
import { demos } from "./demos";
import { attachedUsage } from "./usage-example";

const $ = <T extends HTMLElement>(id: string) =>
	document.getElementById(id) as T;
const field = (id: string) => $<HTMLInputElement | HTMLSelectElement>(id);
const make = <K extends keyof HTMLElementTagNameMap>(
	tag: K,
	properties: Partial<HTMLElementTagNameMap[K]> = {},
) => Object.assign(document.createElement(tag), properties);

// 1. A host scene: ground, light and a camera that orbits.
const canvas = document.querySelector("canvas") as HTMLCanvasElement;
const renderer = new WebGLRenderer({ canvas, antialias: true });
const scene = new Scene();
scene.background = new Color("#7fc3ec");
const camera = new PerspectiveCamera(38, 1, 0.1, 100);
const orbit = new OrbitControls(camera, canvas);
const sun = new DirectionalLight("#fff3e0", 2.6);
sun.position.set(-3, 6, 5);
const ground = new Mesh(
	new CircleGeometry(9, 48),
	new MeshStandardMaterial({ color: "#a5cf8e", roughness: 0.9 }),
);
ground.rotation.x = -Math.PI / 2;
scene.add(new AmbientLight("#dcecff", 1.4), sun, ground);

// 2. One stage and one view serve every emitter of the page.
const stage = await createParticleStage();
const view = new ParticleView();
scene.add(view.object);
/** Share of the authored particles and the most alive, per quality. */
const budgets = {
	low: [0.4, 1500],
	medium: [0.7, 4000],
	high: [1, 10000],
} as const;
type Quality = keyof typeof budgets;

// 3. The controls. Demos read `settings` every frame.
const settings: Settings = {
	direction: 0,
	speed: 1,
	inherit: 1,
	intensity: 1,
	seed: 1,
	velocity: "body",
};
const sliders = ["direction", "speed", "inherit", "intensity"] as const;
function readControls() {
	for (const key of sliders) settings[key] = Number(field(key).value);
	settings.velocity = field("velocity").value as Settings["velocity"];
	stage.timeScale = paused ? 0 : Number(field("time").value);
	const [density, most] = budgets[field("quality").value as Quality];
	stage.setBudget(density, most);
	for (const id of [...sliders, "time"]) {
		const output = field(id).parentElement?.querySelector("output");
		if (output) output.textContent = field(id).value;
	}
	writeUsage();
}
function writeUsage() {
	$<HTMLTextAreaElement>("example").value = attachedUsage({
		...settings,
		demo: demo.id,
		timeScale: Number(field("time").value),
		budget: budgets[field("quality").value as Quality],
		background: "#101828",
	});
}

// 4. One demo runs at a time. Disposing it must leave nothing on the stage.
let demo = demos[0];
let running: Running | null = null;
let paused = false;
function start() {
	running?.dispose();
	running = demo.start(stage, scene, settings);
	$("dispose").setAttribute("aria-pressed", "false");
	$("dispose").textContent = "Dispose";
	$("actions").replaceChildren(
		...(running.actions ?? []).map(({ label, run }) =>
			make("button", { type: "button", textContent: label, onclick: run }),
		),
	);
}
function choose(next: (typeof demos)[number]) {
	demo = next;
	for (const button of $("list").children)
		button.setAttribute(
			"aria-pressed",
			String((button as HTMLElement).dataset.demo === demo.id),
		);
	$("about").textContent = demo.about;
	camera.position.set(...demo.camera.from);
	orbit.target.set(...demo.camera.at);
	orbit.update();
	start();
	writeUsage();
}
for (const entry of demos) {
	const button = make("button", { type: "button", textContent: entry.name });
	button.dataset.demo = entry.id;
	button.onclick = () => choose(entry);
	$("list").append(button);
}
for (const id of [...sliders, "time", "velocity", "quality"])
	field(id).addEventListener("input", readControls);
// A new seed gives new emitters, so that the same seed replays the same particles.
field("seed").addEventListener("change", () => {
	settings.seed = Math.max(0, Math.floor(Number(field("seed").value) || 0));
	stage.clear();
	start();
	writeUsage();
});
$("reset").onclick = () => running?.reset();
$("pause").onclick = () => {
	paused = !paused;
	$("pause").setAttribute("aria-pressed", String(paused));
	readControls();
};
$("dispose").onclick = () => {
	if (running) {
		running.dispose();
		running = null;
		$("dispose").setAttribute("aria-pressed", "true");
		$("dispose").textContent = "Recreate";
		$("actions").replaceChildren();
	} else start();
};
$("copy").onclick = async () => {
	await navigator.clipboard.writeText($<HTMLTextAreaElement>("example").value);
	$("copied").textContent = "Copied";
	setTimeout(() => {
		$("copied").textContent = "";
	}, 1500);
};

// 5. Counts, refreshed four times a second.
const counts = ["fps", "emitters", "effects", "particles", "trails", "dropped"];
const values = counts.map((name) => {
	const value = make("dd", { textContent: "–" });
	value.dataset.stat = name;
	const row = make("div");
	row.append(make("dt", { textContent: name }), value);
	$("stats").append(row);
	return value;
});
let frames = 0;
let since = performance.now();
function count(now: number) {
	frames++;
	if (now - since < 250) return;
	const { effects, particles, trails, dropped } = stage.getStatistics();
	const fps = Math.round((frames * 1000) / (now - since));
	for (const [i, text] of [
		fps,
		running?.emitters() ?? 0,
		effects,
		particles,
		trails,
		dropped,
	].entries())
		values[i].textContent = String(text);
	frames = 0;
	since = now;
}

function resize() {
	const { clientWidth: width, clientHeight: height } = canvas;
	if (!width || !height) return;
	renderer.setPixelRatio(Math.min(2, devicePixelRatio));
	renderer.setSize(width, height, false);
	camera.aspect = width / height;
	// The panel covers the left edge of a wide page. Center the scene in what it leaves.
	const panel = width > 700 ? 314 : 0;
	camera.setViewOffset(width, height, -panel / 2, 0, width, height);
}
new ResizeObserver(resize).observe(canvas);
resize();
choose(demo);
readControls();

// 6. Per frame: the host moves its parts, the emitters follow, then the stage and the view.
let previous = performance.now();
renderer.setAnimationLoop((now) => {
	const seconds = Math.min(0.1, Math.max(0, now - previous) / 1000);
	previous = now;
	running?.update(seconds * stage.timeScale);
	stage.update(seconds);
	view.update(stage);
	orbit.update();
	renderer.render(scene, camera);
	count(now);
});

addEventListener("pagehide", () => {
	renderer.setAnimationLoop(null);
	running?.dispose();
	stage.dispose();
	view.dispose();
	orbit.dispose();
	ground.geometry.dispose();
	ground.material.dispose();
	renderer.dispose();
});
