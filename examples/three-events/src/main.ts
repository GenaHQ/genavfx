import type { EffectLevel } from "@genavfx/core";
import { createEffects } from "./effects";
import { createRunner, createScene } from "./scene";

// `?time=2.2` opens a frozen moment, `clean` hides the panel.
const parameters = new URLSearchParams(location.search);
document.body.classList.toggle("clean", parameters.has("clean"));
const $ = <T extends HTMLElement>(id: string) =>
	document.getElementById(id) as T;
const field = createScene(
	document.querySelector("canvas") as HTMLCanvasElement,
);
const runner = createRunner();
field.scene.add(runner.mesh);
const effects = await createEffects(runner);
field.scene.add(effects.object);

/** Every round: a fuse for two seconds, a dash to the next corner, and the burst where it began. */
const round = 2.8;
const dash = 0.32;
const corners = [
	[-3.4, 1.6],
	[3.4, 1.9],
	[2.6, -2.6],
	[-3, -2.2],
];
const step = 1 / 60;
let time = 0;
let playing = !parameters.has("time");

function advance() {
	const before = time;
	time += step;
	const turn = Math.floor(time / round);
	const since = time - turn * round;
	const last = before - turn * round;
	const passes = (at: number) => last < at && since >= at;
	const [x, z] = corners[turn % corners.length];
	const [toX, toZ] = corners[(turn + 1) % corners.length];
	const k = Math.min(1, Math.max(0, (since - 2) / dash));
	const way = k * k * (3 - 2 * k);
	runner.pose(
		x + (toX - x) * way,
		z + (toZ - z) * way,
		Math.atan2(toX - x, toZ - z),
		Math.sin(k * Math.PI) * 0.9,
	);
	runner.mesh.updateMatrixWorld(true);
	for (const at of [0.5, 1, 1.4, 1.7]) if (passes(at)) effects.ring([x, 0, z]);
	if (passes(1.3)) effects.warn([x + 0.5, 2.1, z]);
	if (k > 0 && k < 1) effects.echo.record(effects.clock);
	if (passes(2.12)) effects.burst([x, 0.7, z]);
	effects.update(step, since);
}
const draw = () => field.renderer.render(field.scene, field.camera);
const seek = (to: number) => {
	while (time < to - 1e-6) advance();
	draw();
};

const showStatistics = () => {
	$("stats").innerHTML = Object.entries({
		...effects.statistics(),
		"draw calls": field.renderer.info.render.calls,
	})
		.map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`)
		.join("");
};
const change = () => {
	effects.setLevel(
		$<HTMLSelectElement>("level").value as EffectLevel,
		$<HTMLSelectElement>("device").value === "mobile",
	);
	effects.setCalm($<HTMLInputElement>("calm").checked);
};
for (const id of ["level", "device", "calm"]) $(id).onchange = change;
$("play").onclick = () => {
	playing = !playing;
	$("play").textContent = playing ? "Pause" : "Play";
};

let previous = 0;
let owed = 0;
field.renderer.setAnimationLoop((now) => {
	const milliseconds = Math.min(100, now - previous);
	previous = now;
	if (!playing) return;
	effects.record(milliseconds);
	owed += (milliseconds / 1000) * $<HTMLInputElement>("speed").valueAsNumber;
	for (; owed >= step; owed -= step) advance();
	draw();
	showStatistics();
});
if (!playing) seek(Number(parameters.get("time")));

declare global {
	interface Window {
		eventsPage?: {
			field: typeof field;
			effects: typeof effects;
			runner: typeof runner;
			seek: typeof seek;
			draw: typeof draw;
		};
	}
}
window.eventsPage = { field, effects, runner, seek, draw };
