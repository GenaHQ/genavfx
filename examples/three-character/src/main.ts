// Swap in a rigged character and let any catalog effect follow one of its bones.
// The base and the shared frame load first, and the skin loads last so that
// its colours win.
import "../../../apps/studio/src/plain-workspace-base.css";
import "../../../apps/studio/src/workspace-frame.css";
import { createRuntime, presets } from "@genavfx/core";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { AttachedEffect } from "./attached-effect";
import "./character.css";
import { linkWorkspaces } from "../../../apps/studio/src/workspace-links";
import "../../../apps/studio/src/ink-and-flame-skin.css";
import { stage } from "./character-stage";
import type { Anchor } from "./humanoid-anchors";
import {
	type Character,
	parse,
	prepare,
	release,
	type Source,
} from "./load-character";
import { sampleCharacter } from "./sample-character";
import { SwingTrigger } from "./swing-trigger";
import { WeaponPanel } from "./weapon-panel";

const el = <E extends HTMLElement = HTMLInputElement>(id: string) =>
	document.getElementById(id) as E;
linkWorkspaces("Character");
const canvas = document.querySelector("canvas") as HTMLCanvasElement;
const slider = el("time");
const play = el<HTMLButtonElement>("play");
const anchorList = el<HTMLSelectElement>("anchor");
const clipList = el<HTMLSelectElement>("clip");
const effectList = el<HTMLSelectElement>("effect");
/** Offered under "Attach to" while a weapon is held. */
const weaponTip = "Weapon tip";

function options(select: HTMLSelectElement, values: string[], keep = "") {
	select.replaceChildren(...values.map((value) => new Option(value)));
	select.disabled = !values.length;
	if (values.includes(keep)) select.value = keep;
}

async function start() {
	const scene = new T.Scene();
	const disposeStage = stage(scene);
	const camera = new T.PerspectiveCamera(30, 1, 0.1, 60);
	camera.position.set(1.6, 1.7, 6.4);
	const controls = new OrbitControls(camera, canvas);
	controls.target.set(0, 0.95, 0);
	controls.maxPolarAngle = Math.PI / 2;
	controls.update();
	const renderer = new T.WebGLRenderer({ canvas, antialias: true });
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = T.PCFShadowMap;
	// Presets span a few units. A third suits a 1.8-unit character.
	const effect = new AttachedEffect(await createRuntime(), scene, 0.34);

	for (const category of new Set(presets.map((preset) => preset.category))) {
		const group = document.createElement("optgroup");
		group.label = category;
		for (const preset of presets)
			if (preset.category === category) group.append(new Option(preset.name));
		effectList.append(group);
	}
	effectList.value = "Ember Arc";

	let character: Character | undefined;
	let action: T.AnimationAction | undefined;
	let revision = 0;
	let playing = !matchMedia("(prefers-reduced-motion: reduce)").matches;
	// The pose loops over the clip. The effect keeps its own clock across loops.
	let time = 0,
		effectTime = 0,
		length = 1;
	/** Seconds in one pass of the selected effect. */
	let pass = 1;

	function pose(seconds: number) {
		// A looping action wraps at its exact end. Hold the final pose there instead.
		character?.mixer.setTime(Math.min(seconds, length - 1e-4));
		weapons.update();
	}
	function draw() {
		if (!character) return;
		// Scanning for swings poses the whole clip, so it comes before this frame's pose.
		const seconds = trigger.active
			? trigger.phase(time, length, pass, (at) => {
					pose(at);
					return effect.point();
				})
			: effectTime;
		pose(time);
		effect.draw(seconds);
		renderer.render(scene, camera);
		slider.value = String(time);
		slider.style.setProperty("--played", String(time / length));
		el("clock").textContent = `${time.toFixed(2)} / ${length.toFixed(2)} s`;
		// The button shows a mark and keeps its name in the span beside it.
		play.dataset.playing = String(playing);
		(play.lastElementChild as HTMLElement).textContent = playing
			? "Pause"
			: "Play";
	}

	function configure() {
		if (!character) return;
		const preset = presets.find(({ name }) => name === effectList.value);
		const bone =
			anchorList.value === weaponTip
				? weapons.tip
				: character.bones.get(anchorList.value as Anchor);
		if (!preset || !bone) return;
		effect.play(preset);
		effect.follow(bone);
		el("bone").textContent = bone.name;
		action?.stop();
		const clip = character.clips.find(({ name }) => name === clipList.value);
		action = clip && character.mixer.clipAction(clip).play();
		// Without a clip the timeline covers one pass of the effect.
		length = clip?.duration || preset.duration;
		pass = preset.duration;
		slider.max = String(length);
		time = effectTime = 0;
		trigger.reset();
		draw();
	}

	function listAnchors(keep: string) {
		if (!character) return;
		const points: string[] = [...character.bones.keys()];
		if (weapons.tip) points.push(weaponTip);
		options(anchorList, points, keep);
	}
	const trigger = new SwingTrigger(draw);
	const weapons = new WeaponPanel(
		scene,
		(change) => {
			// A new grip moves the tip along another path.
			trigger.reset();
			if (change === "moved") return draw();
			el("notice").hidden = true;
			listAnchors(change === "equipped" ? weaponTip : anchorList.value);
			if (change === "equipped") trigger.enable();
			configure();
		},
		report,
	);

	function show(source: Source, imported: boolean) {
		let next: Character;
		try {
			next = prepare(source);
		} catch (error) {
			release(source.scene);
			throw error;
		}
		if (character) {
			character.mixer.stopAllAction();
			release(character.root);
		}
		character = next;
		action = undefined;
		scene.add(next.root);
		weapons.setHands(
			new Map([...next.bones].filter(([name]) => name.endsWith("hand"))),
		);
		listAnchors(anchorList.value);
		options(
			clipList,
			next.clips.map(({ name }) => name),
		);
		el("reset").hidden = !imported;
		el("notice").hidden = true;
		configure();
	}

	/** Show a character once it is parsed, unless a later choice overtook it. */
	async function load(reading: Promise<Source>, imported: boolean) {
		const ticket = ++revision;
		try {
			const source = await reading;
			if (ticket === revision) show(source, imported);
			else release(source.scene);
		} catch (error) {
			if (ticket === revision) report(error);
		}
	}

	el("model").onchange = () => {
		const input = el("model");
		const file = input.files?.[0];
		input.value = "";
		if (file) load(file.arrayBuffer().then(parse), true);
	};
	el("reset").onclick = () => load(sampleCharacter(), false);
	for (const list of [anchorList, clipList, effectList])
		list.onchange = configure;
	slider.oninput = () => {
		time = effectTime = slider.valueAsNumber;
		playing = false;
		draw();
	};
	play.onclick = () => {
		playing = !playing;
		draw();
	};
	controls.addEventListener("change", draw);
	const resize = new ResizeObserver(() => {
		const w = canvas.clientWidth,
			h = canvas.clientHeight;
		if (!w || !h) return;
		renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
		renderer.setSize(w, h, false);
		camera.aspect = w / h;
		camera.updateProjectionMatrix();
		draw();
	});
	resize.observe(canvas);

	load(sampleCharacter(), false);
	let last = performance.now();
	let raf = requestAnimationFrame(function frame(now) {
		const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
		last = now;
		if (playing) {
			time = (time + dt) % length;
			effectTime += dt;
			draw();
		}
		raf = requestAnimationFrame(frame);
	});
	window.addEventListener("pagehide", (event) => {
		if (event.persisted) return;
		revision++;
		cancelAnimationFrame(raf);
		resize.disconnect();
		controls.dispose();
		effect.dispose();
		weapons.dispose();
		if (character) release(character.root);
		disposeStage();
		renderer.dispose();
	});
}
function report(error: unknown) {
	el("notice").hidden = false;
	el("notice").textContent = String(error);
}
start().catch(report);
