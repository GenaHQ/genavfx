import { SkillEffects, type SkillQuality } from "@genavfx/three/skills";
import { type Caster, casts, type Follow } from "./casts";
import { Crowd } from "./crowd";
import { $, input, make, select } from "./dom";
import { createScene, type Pipeline } from "./scene";
import { usage } from "./usage-example";

// 1. The scene and the effects. `?effect=chain&time=0.14` opens a frozen moment, `clean` hides the panels.
const parameters = new URLSearchParams(location.search);
const bench = createScene(
	document.querySelector("canvas") as HTMLCanvasElement,
);
const { renderer, scene, camera, creatures } = bench;
const crowdName = "crowd";
const names = [...casts.map(({ id }) => id), crowdName];
for (const id of ["quality", "pipeline"]) {
	const value = parameters.get(id);
	if ([...select(id).options].some((option) => option.value === value))
		select(id).value = value as string;
}
input("flash").checked = parameters.get("flash") === "reduced";
document.body.classList.toggle("clean", parameters.has("clean"));

const effects = new SkillEffects({
	quality: select("quality").value as SkillQuality,
	reducedFlash: input("flash").checked,
	seed: Number(parameters.get("seed") ?? 7),
});
scene.add(effects.object);
await renderer.compileAsync(scene, camera);

// 2. One effect at a time, or the crowd. The clock starts at 0 with every choice.
const crowd = new Crowd();
const solo: Caster = { x: 0, z: 0, dir: 0, tx: 0, tz: 0, strength: 1 };
const step = 1 / 60;
let shown = names.includes(parameters.get("effect") ?? "")
	? (parameters.get("effect") as string)
	: crowdName;
let playing = !parameters.has("time");
let clock = 0;
let follow: Follow | null = null;
let facing = parameters.has("dir") ? Number(parameters.get("dir")) : 1.15;

const cast = () => casts.find(({ id }) => id === shown);
const length = () => cast()?.length ?? 12;
/** What stands in the middle of the picture. */
function frame() {
	const now = cast();
	const { away = 16, ahead = 0 } = now?.view ?? {};
	const near = now ? away : 18;
	if (now && !ahead && solo.tx !== solo.x)
		bench.aim((solo.x + solo.tx) / 2, (solo.z + solo.tz) / 2, near);
	else
		bench.aim(
			solo.x + Math.sin(facing) * ahead,
			solo.z + Math.cos(facing) * ahead,
			near,
		);
}
/** Whether a skill lands on another creature. */
const lands = (id: string) =>
	/^(burst|chain|beam|field|telegraph-circle|slash-claw)/.test(id);

function begin() {
	effects.clear();
	effects.update(0);
	clock = 0;
	const strength = input("strength").valueAsNumber;
	const now = cast();
	follow = null;
	const far = shown.startsWith("beam") || shown === "chain" ? 4.2 : 2.1;
	solo.x = solo.z = 0;
	solo.dir = facing;
	solo.tx = lands(shown) ? Math.sin(facing) * far : 0;
	solo.tz = lands(shown) ? Math.cos(facing) * far : 0;
	solo.strength = strength;
	if (now) follow = now.begin(effects, solo);
	else crowd.reset(strength);
	const alone = input("creatures").checked;
	for (const [i, creature] of creatures.entries())
		creature.visible = alone && (!now || i === 0 || (i === 3 && lands(shown)));
	frame();
}
/** Let the time run to a moment in small steps, as a game would. */
function advance(to: number) {
	while (clock < to) {
		clock = Math.min(to, clock + step);
		if (follow) follow(clock);
		else crowd.update(effects, clock);
		effects.update(clock, camera);
	}
}
function pose() {
	if (cast()) {
		creatures[0].position.set(solo.x, 0, solo.z);
		creatures[0].rotation.y = solo.dir;
		creatures[3].position.set(solo.tx, 0, solo.tz);
		creatures[3].rotation.y = solo.dir + Math.PI;
		return;
	}
	for (const [i, { x, z, dir }] of crowd.casters.entries()) {
		creatures[i].position.set(x, 0, z);
		creatures[i].rotation.y = dir;
	}
}
function draw() {
	pose();
	bench.render(select("pipeline").value as Pipeline);
}
function seek(to: number) {
	if (to < clock) begin();
	advance(to);
}
function choose(id: string) {
	shown = id;
	for (const button of $("effects").querySelectorAll("button"))
		button.setAttribute("aria-pressed", String(button.textContent === id));
	input("seek").max = String(length());
	$<HTMLTextAreaElement>("example").value = usage(id);
	begin();
}

// 3. The page.
const groups = new Map<string, HTMLElement>();
for (const id of names) {
	const group = id.split("-")[0];
	let row = groups.get(group);
	if (!row) {
		row = make("div", { className: "group" });
		groups.set(group, row);
		$("effects").append(row);
	}
	row.append(make("button", { textContent: id, onclick: () => choose(id) }));
}
$("play").onclick = () => {
	playing = !playing;
	$("play").textContent = playing ? "Pause" : "Play";
};
input("seek").oninput = () => {
	if (playing) $("play").click();
	seek(input("seek").valueAsNumber);
};
select("quality").onchange = () =>
	effects.setQuality(select("quality").value as SkillQuality);
input("flash").onchange = () => effects.setReducedFlash(input("flash").checked);
input("creatures").onchange = begin;
input("strength").onchange = begin;
for (const output of document.querySelectorAll<HTMLOutputElement>(
	"output[for]",
)) {
	const field = input(output.htmlFor.value);
	const show = () => {
		output.value = field.value;
	};
	field.addEventListener("input", show);
	show();
}
$("copy").onclick = async () => {
	const area = $<HTMLTextAreaElement>("example");
	try {
		await navigator.clipboard.writeText(area.value);
		$("copied").textContent = "Copied";
	} catch {
		area.select();
		$("copied").textContent = "Press Ctrl+C to copy";
	}
};
const cells = [
	"frame ms",
	"instances",
	"effect calls",
	"triangles",
	"draw calls",
].map((name) => {
	const cell = make("dd", { textContent: "0" });
	cell.dataset.stat = name;
	$("stats").append(make("div", {}, make("dt", { textContent: name }), cell));
	return cell;
});
let busy = 0;
let frames = 0;
let since = performance.now();
function measure(milliseconds: number, now: number) {
	busy += milliseconds;
	frames++;
	if (now - since < 200) return;
	const own = effects.getStatistics();
	const values = [
		(busy / frames).toFixed(2),
		own.instances,
		own.drawCalls,
		own.triangles,
		renderer.info.render.calls,
	];
	for (const [i, value] of values.entries())
		cells[i].textContent = String(value);
	busy = frames = 0;
	since = now;
}

// 4. Every frame: move the skills, update the effects, draw.
choose(shown);
if (!playing) {
	$("play").textContent = "Play";
	seek(Number(parameters.get("time")));
}
let previous = performance.now();
renderer.setAnimationLoop((now) => {
	const wall = Math.min(0.1, Math.max(0, now - previous) / 1000);
	previous = now;
	const start = performance.now();
	if (playing) {
		advance(clock + wall * input("speed").valueAsNumber);
		if (clock > length() + 0.3) begin();
	}
	draw();
	input("seek").value = String(clock);
	$<HTMLOutputElement>("clock").value = `${clock.toFixed(2)} s`;
	measure(performance.now() - start, now);
});

// 5. Captures and tests drive the same page.
declare global {
	interface Window {
		skillsPage?: {
			names: readonly string[];
			moments(id: string): readonly number[];
			/** Freeze a moment and draw it at once. */
			show(id: string, time: number, dir?: number): void;
			size(width: number, height: number): void;
			effects: SkillEffects;
			renderer: typeof renderer;
			draw(): void;
			/** Update without drawing, for measurements. */
			advance(to: number): void;
		};
	}
}
window.skillsPage = {
	names,
	moments: (id) =>
		casts.find((entry) => entry.id === id)?.moments ?? [1.2, 3.1, 5.4],
	show(id, time, dir = facing) {
		playing = false;
		facing = dir;
		choose(id);
		seek(time);
		draw();
	},
	size: (width, height) => bench.size(width, height, 1),
	effects,
	renderer,
	draw,
	advance,
};

// 6. Stop the loop first, then free the resources of the GPU.
addEventListener(
	"pagehide",
	() => {
		renderer.setAnimationLoop(null);
		effects.dispose();
		bench.dispose();
	},
	{ once: true },
);
