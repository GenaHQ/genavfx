import { KickEffects, type KickName, kickNames } from "@genavfx/three/kicks";
import { Vector3 } from "three";
import { createField } from "./field";
import { type Act, acts, moment, plays } from "./plays";

const byId = <E extends HTMLElement>(id: string) =>
	document.getElementById(id) as E;
const canvas = document.querySelector("canvas") as HTMLCanvasElement;
const field = createField(canvas),
	{ renderer, scene, camera, player, ball } = field;
const kicks = new KickEffects();
scene.add(kicks.object);

const asked = new URLSearchParams(location.search);
const state = {
	name: (asked.get("kick") ?? kickNames[0]) as KickName,
	time: Number(asked.get("time") ?? 0),
	playing: !asked.has("time"),
};
if (asked.has("clean")) document.body.classList.add("clean");
if (!kickNames.includes(state.name)) state.name = kickNames[0];

type Lens = "auto" | "side" | "face" | "back";
const target = new Vector3();
/** The film shots of a match: the face, over the shoulder, and from the side line. */
function look(name: KickName, act: Act, t: number, lens: Lens, aspect: number) {
	const play = plays[name],
		{ from } = play;
	const shot =
		lens !== "auto"
			? lens
			: act !== "gather"
				? "side"
				: t < 0.46
					? "face"
					: "back";
	if (shot === "face") {
		camera.position.set(from.x + 4.1, 0.75, from.z + 1.9);
		target.set(from.x, 1.75, from.z);
		camera.fov = 46;
	} else if (shot === "back") {
		camera.position.set(from.x - 4.9, 1.5, from.z + 2.2);
		target.set(from.x + 5, 1.9, from.z);
		camera.fov = 46;
	} else {
		const at = play.place(act === "burst" ? 1 : t),
			far = play.far ?? 1;
		camera.position.set(at.x * 0.96, 10 * far, at.z * 0.45 + 17.6 * far);
		target.set(at.x, 0.4 + Math.min(3, at.y * 0.4), at.z * 0.45 - 0.6);
		camera.fov = 34;
	}
	camera.aspect = aspect;
	camera.updateProjectionMatrix();
	camera.lookAt(target);
}
function pose(name: KickName, act: Act, t: number) {
	const play = plays[name],
		now = moment(play, act, t),
		along = act !== "gather";
	kicks.begin(now.clock);
	kicks.draw(name, now);
	player.position.copy(play.rides && along ? now.at : play.from);
	player.position.y += 0.82;
	ball.position.copy(
		along && !play.rides && play.place(0).x < play.place(1).x
			? now.at
			: play.from,
	);
	if (play.rides || !along) ball.position.add(new Vector3(0.5, 0, 0));
	ball.position.y = Math.max(0.185, ball.position.y);
}
function size() {
	renderer.setPixelRatio(Math.min(2, devicePixelRatio));
	renderer.setSize(innerWidth, innerHeight, false);
}
addEventListener("resize", size);
size();

/** Which act a time of the whole play falls into. */
function split(name: KickName, time: number): [Act, number] {
	let left = time;
	for (const [i, act] of acts.entries()) {
		const long = plays[name].times[i];
		if (left < long || i === 2) return [act, Math.min(1, left / long)];
		left -= long;
	}
	return ["burst", 1];
}
const total = (name: KickName) => plays[name].times.reduce((a, b) => a + b);
/** The time of the whole play at a share of one of its acts. */
function timeOf(name: KickName, act: Act, share: number) {
	const { times } = plays[name],
		i = acts.indexOf(act);
	return times.slice(0, i).reduce((a, b) => a + b, 0) + share * times[i];
}

function draw(lens: Lens = "auto") {
	const [act, t] = split(state.name, state.time);
	pose(state.name, act, t);
	look(state.name, act, t, lens, innerWidth / innerHeight);
	renderer.render(scene, camera);
}

/** Several moments of a form side by side, `[act, t, lens]` each. */
function sheet(
	name: KickName,
	cells: readonly (readonly [Act, number, Lens?])[],
	columns = 3,
) {
	state.playing = false;
	const rows = Math.ceil(cells.length / columns),
		w = Math.floor(innerWidth / columns),
		h = Math.floor(innerHeight / rows);
	renderer.setScissorTest(true);
	for (const [i, [act, t, lens = "auto"]] of cells.entries()) {
		const x = (i % columns) * w,
			y = innerHeight - (Math.floor(i / columns) + 1) * h;
		renderer.setViewport(x, y, w, h);
		renderer.setScissor(x, y, w - 2, h - 2);
		pose(name, act, t);
		look(name, act, t, lens, w / h);
		renderer.render(scene, camera);
	}
	renderer.setScissorTest(false);
	renderer.setViewport(0, 0, innerWidth, innerHeight);
}

const list = byId("kicks"),
	seek = byId<HTMLInputElement>("seek"),
	play = byId<HTMLButtonElement>("play");
for (const name of kickNames) {
	const button = document.createElement("button");
	button.textContent = name;
	button.onclick = () => {
		state.name = name;
		state.time = 0;
		state.playing = true;
	};
	list.append(button);
}
seek.oninput = () => {
	state.playing = false;
	state.time = Number(seek.value) * total(state.name);
	draw();
};
play.onclick = () => {
	state.playing = !state.playing;
};
byId<HTMLInputElement>("night").onchange = (e) => {
	field.backdrop((e.target as HTMLInputElement).checked);
	draw();
};

let last = performance.now();
renderer.setAnimationLoop((now) => {
	const seconds = Math.min(0.1, (now - last) / 1000);
	last = now;
	if (!state.playing) return;
	state.time = (state.time + seconds) % (total(state.name) + 0.5);
	seek.value = String(state.time / total(state.name));
	play.textContent = "Pause";
	for (const button of list.children)
		button.setAttribute(
			"aria-pressed",
			String(button.textContent === state.name),
		);
	draw();
});
draw();
Object.assign(window, {
	kicksPage: {
		state,
		kicks,
		field,
		draw,
		sheet,
		names: kickNames,
		total,
		timeOf,
	},
});
