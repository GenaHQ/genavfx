import {
	Attachments,
	attacks,
	baseAttack,
	Combat,
	type Point,
	phaseAt,
	type Technique,
	techniques,
	ultimateId,
	ultimateSkills,
} from "@genavfx/combat";
import { createRuntime } from "@genavfx/core";
import {
	PCFShadowMap,
	PerspectiveCamera,
	PMREMGenerator,
	Scene,
	Vector3,
	WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import armorModel from "../../../apps/studio/src/astral-guard.glb?inline&url";
import { loadArmor } from "../../../apps/studio/src/survival-hero-armor";
import { ultimateEffects } from "../../../packages/three/src/ultimate-effects";
import { Arena, release, weapons } from "./arena";
import { attackCamera } from "./attack-camera";
import { playbackRate } from "./cinema-director";
import { comboPlayer } from "./combo-player";
import { Effects, type Sample, techniquePreset } from "./effects";
import { elementPairs, type Pair } from "./element-pairs";
import { elementPlayback, trainingHits } from "./element-playback";
import { elementLabel } from "./element-types";
import { defaultHeroes } from "./fight-plans";
import "./combat.css";
import "../../../apps/studio/src/workspace-metal.css";
import "./combat-metal.css";

function el<T extends HTMLElement = HTMLInputElement>(id: string) {
	return document.getElementById(id) as T;
}
if (location.protocol !== "file:" && !location.pathname.endsWith(".html")) {
	for (const a of document.querySelectorAll<HTMLAnchorElement>(
		"a[data-workspace]",
	)) {
		const studio = new URL("/", location.href);
		if (location.port === "4287") studio.port = "4285";
		a.href =
			studio.href +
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
	await loadArmor(armorModel);
	const room = new RoomEnvironment();
	const pmrem = new PMREMGenerator(renderer);
	const env = pmrem.fromScene(room, 0.04, 0.1, 100, { size: 64 });
	room.dispose();
	pmrem.dispose();
	scene.environment = env.texture;
	scene.environmentIntensity = 0.58;
	const arena = new Arena(scene, defaultHeroes[0]);
	const layer = new Scene();
	scene.add(layer);
	const ultimate = ultimateEffects(layer);
	const source = new Vector3(),
		target = new Vector3();
	const effects = new Effects(scene, [
		await createRuntime(),
		await createRuntime(),
		await createRuntime(),
	]);
	const elemental = elementPlayback(scene);
	const pairControl = el<HTMLSelectElement>("elements");
	const choosePair = elementPairs(pairControl);
	let pair: Pair | undefined;
	let duration = 4;
	let targets = arena.targetPositions;
	pairControl.onchange = restart;
	const anchors = new Attachments();
	const markers = Array.from({ length: 3 }, () =>
		el("markers").appendChild(document.createElement("span")),
	);
	const moves = techniques();
	let attack: Technique = moves[0],
		count = 1,
		clip: Combat,
		poses: Sample[] = [];
	let t = reduced ? 1.8 : 0,
		playing = !reduced,
		hold = 0;
	const combo = comboPlayer(
		camera,
		controls,
		renderer,
		env.texture,
		markers,
		restart,
		(time) => {
			t = time;
			hold = 0;
			playing = false;
			draw();
		},
	);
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
	const buttons = moves.map((name, index) => {
		if (index === attacks.length)
			el("attacks").appendChild(document.createElement("h3")).textContent =
				"Variants";
		if (name === ultimateSkills[0])
			el("attacks").appendChild(document.createElement("h2")).textContent =
				"Ultimate Skills";
		const b = el("attacks").appendChild(document.createElement("button"));
		b.textContent = name;
		b.style.setProperty("--color", techniquePreset(name).color);
		b.onclick = () => {
			attack = name;
			restart();
		};
		return b;
	});
	function configure() {
		hold = 0;
		for (const [i, b] of buttons.entries())
			b.setAttribute("aria-pressed", String(moves[i] === attack));
		pair = choosePair(attack);
		combo.prepare(attack, pair);

		if (combo.plan) {
			draw();
			return;
		}
		duration = pair ? 8 : 4;
		slider.max = String(duration);
		count = Number(el("count").value);
		targets = arena.targetPositions.slice(0, count);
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
		elemental.prepare(pair ? trainingHits(clip.impacts, pair) : []);
		poses = [];
		if (attacks.indexOf(baseAttack(attack)) < 3) {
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
		if (pair) {
			el("phases").replaceChildren(
				...pair.map((element) => {
					const div = document.createElement("div");
					div.style.flex = "1";
					div.textContent = element ? elementLabel(element) : "Hammer";
					return div;
				}),
			);
			draw();
			return;
		}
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

	function drawSingle(time: number) {
		const round = time >= 4 && pair ? 1 : 0;
		const t = time - round * 4;
		const hit = clip.impacts[0],
			age = t - hit.time;
		arena.update(t, attack, count, hit.blocked);
		effects.draw(
			attack,
			clip,
			t,
			anchors.resolve("origin"),
			poses,
			pair?.[round],
		);
		const progress =
			t <= 1.25
				? (0.42 * t) / 1.25
				: age < 0
					? 0.42 + (0.26 * (t - 1.25)) / (hit.time - 1.25)
					: 0.68 + (0.32 * age) / (4 - hit.time);
		ultimate(
			ultimateId(attack),
			progress,
			source.set(
				...((t >= 1.25 ? clip.projectile(1.25) : null) ??
					anchors.resolve("origin")),
			),
			target.set(...hit.point),
			arena.feet[0],
		);
		elemental.draw(time, targets, arena.feet);
		const view = shot(
			attack,
			clip,
			t,
			mode.getAttribute("aria-pressed") === "true",
			el("shake").checked,
			arena.feet[0],
			progress,
		);
		renderer.render(scene, view);
		markers.forEach((mark, i) => {
			const contact = clip.impacts[i];
			mark.hidden = !contact || age < 0 || age > 0.84;
			if (mark.hidden) return;
			const v = new Vector3(...contact.point);
			v.y = Math.max(v.y, 1.3) + 0.9 + 0.7 * age;
			v.project(view);
			mark.textContent = contact.blocked
				? "◇ BLOCK"
				: (elemental.label(contact.time + 4 * round, i) ?? "✕ HIT");
			mark.style.color = contact.blocked ? "#75eeff" : "#ffbc77";
			mark.style.left = `${50 + 50 * v.x}%`;
			mark.style.top = `${50 - 50 * v.y}%`;
			mark.style.opacity = String(Math.min(1, (0.84 - age) * 4));
		});
		const phase = phaseAt(t, hit.time);
		el("phase").textContent = phase;
		for (const [i, node] of Array.from(el("phases").children).entries())
			node.classList.toggle(
				"active",
				pair ? i === round : node.textContent === phase,
			);
	}
	function draw() {
		if (combo.plan)
			combo.draw(
				t,
				mode.getAttribute("aria-pressed") === "true",
				el("shake").checked,
			);
		else drawSingle(t);
		el("clock").textContent =
			`${t.toFixed(2)} / ${(combo.plan?.duration ?? duration).toFixed(2)} s`;
		play.textContent = playing ? "Pause" : "Play";
		slider.value = String(t);
	}
	const panel = el<HTMLElement>("combat-tools");
	const tools = el<HTMLButtonElement>("tools-toggle");
	function frameArena() {
		const w = canvas.clientWidth,
			h = canvas.clientHeight;
		if (!w || !h) return;
		renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
		renderer.setSize(w, h, false);
		camera.clearViewOffset();
		camera.aspect = w / h;
		const overlay = getComputedStyle(el("stage")).position === "absolute";
		const reserved = overlay && !panel.hidden ? w - panel.offsetLeft : 0;
		if (overlay) camera.setViewOffset(w, h, reserved / 2, 46, w, h);
		const available = (w - reserved) / h;
		camera.fov =
			(2 * Math.atan(Math.max(0.255, 0.415 / available)) * 180) / Math.PI;
		camera.updateProjectionMatrix();
		draw();
	}
	const resize = new ResizeObserver(frameArena);
	function showTools(open: boolean) {
		panel.hidden = !open;
		tools.setAttribute("aria-expanded", String(open));
		frameArena();
	}
	tools.onclick = () => showTools(!!panel.hidden);
	el("plans").addEventListener("click", () => {
		showTools(true);
		panel.scrollTop = 0;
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
				const current = combo.plan?.at(t);
				const rate = current
					? playbackRate(
							current.beat,
							current.p,
							mode.getAttribute("aria-pressed") === "true",
						)
					: attack === "Time Fracture" &&
							t % 4 > 1.12 &&
							t % 4 < clip.impacts[0].time
						? 0.48
						: 1;
				const next = t + dt * Number(el("speed").value) * rate;
				const crossed = (combo.plan ?? clip).events(t, next);
				if (!combo.plan && pair && next >= 4)
					for (const impact of clip.events(t - 4, next - 4))
						crossed.push({ ...impact, time: impact.time + 4 });
				if (crossed.length && el("stop").checked) {
					t = crossed[0].time;
					hold = 0.075;
				} else t = next % (combo.plan?.duration ?? duration);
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
		elemental.dispose();
		release(layer);
		effects.dispose();
		combo.dispose();
		arena.dispose();
		env.dispose();
		renderer.dispose();
	});
}
function report(error: unknown) {
	el("notice").hidden = false;
	el("notice").textContent = String(error);
}
start().catch(report);
