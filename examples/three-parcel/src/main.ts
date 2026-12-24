import { createParticleStage } from "@genavfx/core";
import {
	PerspectiveCamera,
	Raycaster,
	Vector2,
	Vector3,
	WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createEffects, type Effects, pileRadius } from "./effects";
import { createPile } from "./pile";

const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
	document.getElementById(id) as T;
const input = (id: string) => $<HTMLInputElement>(id);

// 1. The scene, the particles and the effects.
const canvas = document.querySelector("canvas") as HTMLCanvasElement;
const renderer = new WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
const camera = new PerspectiveCamera(38, 1, 0.1, 60);
camera.position.set(4.6, 3.6, 7.4);
const controls = new OrbitControls(camera, canvas);
controls.enablePan = false;
const pile = createPile();
const stage = await createParticleStage();
let effects: Effects | null = null;
/** Parcels on their way out. */
const flying = new Map<number, number>();

function load() {
	effects?.dispose();
	effects = null;
	if (!input("loaded").checked) return;
	effects = createEffects(pile, stage, input("reduced").checked);
	// Everything compiles now and not when a button is pressed. The shadow of the panels needs a box that is drawn,
	// so one opens far below for a single frame.
	renderer.compile(pile.scene, camera);
	effects.burst.play({ position: [0, -1000, 0] });
	renderer.render(pile.scene, camera);
	effects.burst.clear();
	if (pressed("xray")) effects.xray.open([0, 0, 0], pileRadius);
	effects.walk(pressed("paw-steps"));
}
const pressed = (id: string) => $(id).getAttribute("aria-pressed") === "true";
function toggle(id: string) {
	const on = !pressed(id);
	$(id).setAttribute("aria-pressed", String(on));
	return on;
}

// 2. The controls.
const front = 22;
function take(index: number) {
	if (flying.has(index) || !pile.present(index)) return;
	flying.set(index, 0);
	effects?.loosen(index);
}
$("xray").onclick = () => {
	if (toggle("xray")) effects?.xray.open([0, 0, 0], pileRadius);
	else effects?.xray.close();
};
$("ripple").onclick = () => effects?.shake(front);
$("take").onclick = () => {
	const left = Array.from({ length: 26 }, (_, i) => i).filter(
		(i) => pile.present(i) && !flying.has(i),
	);
	if (left.length) take(left[Math.floor(Math.random() * left.length)]);
};
$("burst").onclick = () => effects?.open("tumble");
$("fold").onclick = () => effects?.open("fold");
for (const name of ["cardboard-scraps", "tape-snap", "packing-peanuts"])
	$(name).onclick = () => effects?.play(name, front);
$("heart-puff").onclick = () => effects?.love();
$("paw-steps").onclick = () => effects?.walk(toggle("paw-steps"));
$("reset").onclick = () => {
	flying.clear();
	pile.reset();
	stage.clear();
	effects?.ripple.clear();
	effects?.burst.clear();
	effects?.walk(pressed("paw-steps"));
};
input("reduced").onchange = () =>
	effects?.setReducedMotion(input("reduced").checked);
input("loaded").onchange = load;

const ray = new Raycaster();
const pointer = new Vector2();
let down = [0, 0];
canvas.addEventListener("pointerdown", (event) => {
	down = [event.clientX, event.clientY];
});
canvas.addEventListener("pointerup", (event) => {
	const { clientX: x, clientY: y } = event;
	if (Math.hypot(x - down[0], y - down[1]) > 6) return;
	pointer.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2);
	ray.setFromCamera(pointer, camera);
	const [hit] = ray.intersectObject(pile.boxes);
	if (hit?.instanceId !== undefined) take(hit.instanceId);
});

// 3. The counts.
const names = ["frame ms", "draw calls", "particles", "geometries", "textures"];
const cells = [...names, "programs", "progress"].map((name) => {
	const row = document.createElement("div");
	const [term, cell] = ["dt", "dd"].map((tag) => document.createElement(tag));
	term.textContent = name;
	cell.dataset.stat = name;
	row.append(term, cell);
	$("stats").append(row);
	return cell;
});
let busy = 0;
let frames = 0;
let since = 0;
function measure(milliseconds: number, now: number) {
	busy += milliseconds;
	frames++;
	if (now - since < 200) return;
	const { render, memory, programs } = renderer.info;
	const values = [
		(busy / frames).toFixed(2),
		render.calls,
		stage.getStatistics().particles,
		memory.geometries,
		memory.textures,
		programs?.length ?? 0,
		(effects?.xray.progress ?? 0).toFixed(2),
	];
	for (const [i, value] of values.entries())
		cells[i].textContent = String(value);
	busy = frames = 0;
	since = now;
}

// 4. Every frame: move the parcels, advance the effects, draw.
function resize() {
	renderer.setPixelRatio(Math.min(2, devicePixelRatio));
	renderer.setSize(innerWidth, innerHeight, false);
	camera.aspect = innerWidth / innerHeight;
	// A narrow screen needs more distance for the whole pile.
	camera.fov = camera.aspect < 1 ? 62 : 38;
	camera.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();
load();
const offset = new Vector3();
let previous = performance.now();
renderer.setAnimationLoop((now) => {
	const wall = Math.min(0.1, Math.max(0, now - previous) / 1000);
	previous = now;
	const begin = performance.now();
	const seconds = wall * input("speed").valueAsNumber;
	for (const [index, age] of flying) {
		const next = age + seconds;
		if (next > 0.9) {
			flying.delete(index);
			pile.move(index, null);
			continue;
		}
		flying.set(index, next);
		pile
			.placeOf(index, offset)
			.normalize()
			.multiplyScalar(next * next * 9);
		pile.move(index, offset, next * 2.4);
	}
	effects?.update(seconds);
	controls.update();
	renderer.render(pile.scene, camera);
	measure(performance.now() - begin, now);
});

// 5. Stop the loop first, then free GPU and Wasm resources.
addEventListener(
	"pagehide",
	() => {
		renderer.setAnimationLoop(null);
		effects?.dispose();
		stage.dispose();
		pile.dispose();
		controls.dispose();
		renderer.dispose();
	},
	{ once: true },
);
