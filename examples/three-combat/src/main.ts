import {
	Attachments,
	type Attack,
	attacks,
	Combat,
	type Point,
	phaseAt,
} from "@genavfx/combat";
import { createRuntime } from "@genavfx/core";
import {
	PCFShadowMap,
	PerspectiveCamera,
	Scene,
	Vector3,
	WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { Arena, weapons } from "./arena";
import { attackCamera } from "./attack-camera";
import { comboPlayer } from "./combo-player";
import { Effects, preset, type Sample } from "./effects";
import "./combat.css";

function el<T extends HTMLElement = HTMLInputElement>(id: string) {
	return document.getElementById(id) as T;
}
if (location.protocol !== "file:" && !location.pathname.endsWith(".html")) {
	for (const a of document.querySelectorAll<HTMLAnchorElement>(
		"a[data-workspace]",
	)) {
		a.href =
			location.protocol +
			"//" +
			location.hostname +
			":4285/" +
			(a.dataset.workspace === "VFX" ? "" : a.dataset.workspace?.toLowerCase());
	}
}
const canvas = document.querySelector("canvas") as HTMLCanvasElement;
const play = el<HTMLButtonElement>("play");
const slider = el("time");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
if (reduced) el("shake").checked = false;

async function start() {
	const scene = new Scene();
	const camera = new PerspectiveCamera(30, 1, 0.1, 80);
	camera.position.set(-2.8, 3.45, 9);
	const controls = new OrbitControls(camera, canvas);
	controls.target.set(0, 1.12, 0);
	controls.maxPolarAngle = Math.PI / 2;
	controls.update();
	const shot = attackCamera(camera, controls.target);
	const mode = el<HTMLButtonElement>("cinema");

	const renderer = new WebGLRenderer({ canvas, antialias: true });
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = PCFShadowMap;
	const arena = new Arena(scene);
	const effects = new Effects(scene, [
		await createRuntime(),
		await createRuntime(),
		await createRuntime(),
	]);
	const anchors = new Attachments();
	const markers = Array.from({ length: 3 }, () =>
		el("markers").appendChild(document.createElement("span")),
	);
	let attack: Attack = attacks[0],
		count = 1,
		clip: Combat,
		poses: Sample[] = [];
	let t = reduced ? 1.8 : 0,
		playing = !reduced,
		hold = 0;
	const combo = comboPlayer(camera, controls, renderer, markers, restart);
	function restart() {
		t = hold = 0;
		playing = true;
		configure();
	}
	const offsets = ["X", "Y", "Z"].map((axis) => {
		const label = el("offsets").appendChild(document.createElement("label"));
		label.textContent = axis;
		const field = label.appendChild(document.createElement("input"));
		Object.assign(field, {
			type: "number",
			step: ".05",
			value: "0",
			min: "-1",
			max: "1",
		});
		field.onchange = () => {
			if (!field.validity.valid || !field.value) field.value = "0";
			configure();
		};
		return field;
	});
	const selector = el<HTMLSelectElement>("weapon");
	for (const name of weapons) selector.add(new Option(name, name));
	const buttons = attacks.map((name) => {
		const b = el("attacks").appendChild(document.createElement("button"));
		b.textContent = name;
		b.style.setProperty("--color", preset(name).color);
		b.onclick = () => {
			attack = name;
			restart();
		};
		return b;
	});
	function configure() {
		hold = 0;
		for (const [i, b] of buttons.entries())
			b.setAttribute("aria-pressed", String(attacks[i] === attack));
		combo.prepare(attack);
		slider.max = String(combo.plan?.duration ?? 4);
		if (combo.plan) {
			draw();
			return;
		}
		count = Number(el("count").value);
		arena.weapon = weapons[selector.selectedIndex];
		const blocked = el("shield").checked;
		const anchor = el("origin").value === "hand" ? arena.hand : arena.tip;
		anchors.bind(
			"origin",
			() => {
				anchor.updateWorldMatrix(true, false);
				return anchor.matrixWorld.elements;
			},
			offsets.map((input) => Number(input.value)) as Point,
		);
		anchors.bind("tip", () => {
			arena.tip.updateWorldMatrix(true, false);
			return arena.tip.matrixWorld.elements;
		});
		anchors.bind("hand", () => {
			arena.hand.updateWorldMatrix(true, false);
			return arena.hand.matrixWorld.elements;
		});
		arena.update(1.25, attack, count, blocked);
		clip = new Combat(attack, anchors.resolve("origin"), blocked, count);
		poses = [];
		if (attacks.indexOf(attack) < 3) {
			// Sample the same rig used for display. Scrubbing and playback share a fixed ribbon history.
			for (let i = 0; i <= 95; i++) {
				arena.update(1.05 + i / 100, attack, count, blocked);
				poses.push({
					base: anchors.resolve("hand"),
					tip: anchors.resolve("tip"),
				});
			}
		}
		el("name").textContent = attack;

		const hit = clip.impacts[0].time;
		el("phases").replaceChildren(
			...[0, 0.45, 1.05, 1.25, hit, hit + 0.15, 3].map((a, i, starts) => {
				const div = document.createElement("div");
				div.textContent = phaseAt(a, hit);
				div.style.flex = String((starts[i + 1] ?? 4) - a);
				div.title = div.textContent;
				return div;
			}),
		);
		draw();
	}

	function drawSingle() {
		const hit = clip.impacts[0],
			age = t - hit.time;
		arena.update(t, attack, count, hit.blocked);
		effects.draw(attack, clip, t, anchors.resolve("origin"), poses);
		const view = shot(
			attack,
			clip,
			t,
			mode.getAttribute("aria-pressed") === "true",
			el("shake").checked,
		);
		renderer.render(scene, view);
		markers.forEach((mark, i) => {
			const contact = clip.impacts[i];
			mark.hidden = !contact || age < 0 || age > 0.84;
			if (mark.hidden) return;
			const v = new Vector3(...contact.point);
			v.y = Math.max(v.y, 1.3) + 0.9 + 0.7 * age;
			v.project(view);
			mark.textContent = contact.blocked ? "◇ BLOCK" : "✕ HIT";
			mark.style.color = contact.blocked ? "#75eeff" : "#ffbc77";
			mark.style.left = `${50 + 50 * v.x}%`;
			mark.style.top = `${50 - 50 * v.y}%`;
			mark.style.opacity = String(Math.min(1, (0.84 - age) * 4));
		});
		const phase = phaseAt(t, hit.time);
		el("phase").textContent = phase;
		for (const node of el("phases").children)
			node.classList.toggle("active", node.textContent === phase);
	}
	function draw() {
		if (combo.plan)
			combo.draw(
				t,
				mode.getAttribute("aria-pressed") === "true",
				el("shake").checked,
			);
		else drawSingle();
		el("clock").textContent =
			`${t.toFixed(2)} / ${(combo.plan?.duration ?? 4).toFixed(2)} s`;
		play.textContent = playing ? "Pause" : "Play";
		slider.value = String(t);
	}
	const resize = new ResizeObserver(() => {
		const w = canvas.clientWidth,
			h = canvas.clientHeight;
		if (!w || !h) return;
		renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
		renderer.setSize(w, h, false);
		camera.clearViewOffset();
		camera.aspect = w / h;
		const overlay = window.innerWidth > 860 && window.innerHeight > 360;
		if (overlay) camera.setViewOffset(w, h, 158, 46, w, h);
		const available = (overlay ? w - 332 : w) / h;
		camera.fov =
			(2 * Math.atan(Math.max(0.255, 0.415 / available)) * 180) / Math.PI;
		camera.updateProjectionMatrix();
		draw();
	});
	configure();
	mode.onclick = () => {
		const cinema = mode.getAttribute("aria-pressed") !== "true";
		mode.setAttribute("aria-pressed", String(cinema));
		mode.textContent = cinema ? "Cinema" : "Side";
		draw();
	};
	controls.addEventListener("change", draw);
	resize.observe(canvas);
	for (const name of ["shield", "count", "weapon", "origin"])
		el(name).onchange = configure;
	slider.oninput = () => {
		t = slider.valueAsNumber;
		playing = false;
		hold = 0;
		draw();
	};
	play.onclick = () => {
		playing = !playing;
		draw();
	};
	el("restart").onclick = () => {
		t = hold = 0;
		playing = true;
		draw();
	};
	el("shake").onchange = draw;
	let revision = 0;
	el("model").onchange = async () => {
		const file = el("model").files?.[0];
		if (!file) return;
		const request = ++revision;
		el("model").value = "";
		el("notice").hidden = true;
		try {
			await arena.loadModel(file);
			if (request !== revision) return;
			el("reset").hidden = false;
			draw();
		} catch (error) {
			if (request === revision) report(error);
		}
	};
	el("reset").onclick = () => {
		revision++;
		arena.clearModel();
		el("reset").hidden = true;
		el("notice").hidden = true;
		draw();
	};
	let last = performance.now(),
		raf = 0;
	function frame(now: number) {
		const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
		last = now;
		if (playing) {
			if (hold > 0) hold -= dt;
			else {
				const next = t + dt * Number(el("speed").value);
				const crossed = (combo.plan ?? clip).events(t, next);
				if (crossed.length && el("stop").checked) {
					t = crossed[0].time;
					hold = 0.075;
				} else t = next % (combo.plan?.duration ?? 4);
				for (const event of crossed)
					canvas.dispatchEvent(
						new CustomEvent("impact", { detail: event, bubbles: true }),
					);
				draw();
			}
		}
		raf = requestAnimationFrame(frame);
	}
	raf = requestAnimationFrame(frame);
	window.addEventListener("pagehide", (event) => {
		if (event.persisted) return;
		revision++;
		cancelAnimationFrame(raf);
		resize.disconnect();
		controls.dispose();
		effects.dispose();
		combo.dispose();
		arena.dispose();
		renderer.dispose();
	});
}
function report(error: unknown) {
	el("notice").hidden = false;
	el("notice").textContent = String(error);
}
start().catch(report);
