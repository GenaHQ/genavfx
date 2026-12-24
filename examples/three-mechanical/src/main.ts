import {
	createParticleStage,
	type ParticleDocument,
	particlePresets,
} from "@genavfx/core";
import {
	MechanicalEffects,
	type MechanicalQuality,
} from "@genavfx/three/mechanical";
import { ParticleView } from "@genavfx/three/particles";
import { Group } from "three";
import {
	type BenchContext,
	type BenchEffect,
	type BenchRun,
	benchEffects,
} from "./bench-effects";
import { createBenchScene } from "./bench-scene";
import { createDocumentPanel, report } from "./document-panel";
import { $, input, make, select } from "./dom";
import { createPerformanceMeter } from "./performance-meter";
import { freeProps } from "./props";
import { createSequence, sequenceLength } from "./sequence";
import { showSettings, type Values } from "./settings";
import { usageExample } from "./usage-example";

// 1. The stage simulates particles, the view draws them, and the mechanical effects use the same stage.
const bench = createBenchScene(
	document.querySelector("canvas") as HTMLCanvasElement,
);
const { renderer, scene, camera } = bench;
const stage = await createParticleStage();
const view = new ParticleView({ castShadow: true });
let effects = new MechanicalEffects(stage);
scene.add(view.object, effects.object);

const sequenceEntry = {
	id: "sequence",
	name: "Timed sequence",
	category: "timeline",
	about:
		"A scripted contraption. Seek to any time: the last two seconds of effects are rebuilt from the recorded events and seeds.",
};
const entries = [sequenceEntry, ...benchEffects];
const budgets = {
	low: [0.4, 1500],
	medium: [0.7, 4000],
	high: [1, 10000],
} as const;
const quality = () => select("quality").value as MechanicalQuality;
const seed = () => input("seed").valueAsNumber >>> 0 || 0;

// 2. State of the page.
const values = new Map<string, Values>(
	benchEffects.map((entry) => [
		entry.id,
		Object.fromEntries(entry.settings.map((s) => [s.key, s.value])),
	]),
);
const documents = new Map<string, ParticleDocument>(
	Object.entries(particlePresets),
);
let selected = "sequence";
let paused = false;
let speed = 1;
let time = 0;
let next = 0;
let shots = 0;
let group: Group | null = null;
let run: BenchRun | null = null;
let sequence: ReturnType<typeof createSequence> | null = null;

const current = (): BenchEffect | undefined =>
	benchEffects.find(({ id }) => id === selected);
const documentId = () => current()?.document?.(values.get(selected) ?? {});

// 3. Start and stop the selected entry.
function end() {
	sequence?.dispose();
	sequence = null;
	run = null;
	if (group) freeProps(group);
	group = null;
}
function start() {
	end();
	stage.clear();
	// A fresh object ends every handle of the last entry.
	effects.dispose();
	effects = new MechanicalEffects(stage, { quality: quality() });
	scene.add(effects.object);
	time = next = shots = 0;
	const entry = current();
	if (!entry) {
		sequence = createSequence(stage, effects, seed);
		scene.add(sequence.group);
		return;
	}
	group = new Group();
	scene.add(group);
	const own = values.get(entry.id) as Values;
	const context: BenchContext = {
		effects,
		group,
		values: own,
		number: (key) => Number(own[key]),
	};
	run = entry.start(context);
	next = (entry.period ?? 0) * 0.35;
}
function fire() {
	run?.fire?.((seed() + shots++ * 101) >>> 0);
	next = time + (current()?.period ?? Number.POSITIVE_INFINITY);
}
// 4. The panels.
const panel = createDocumentPanel(
	(document) => {
		stage.define(document);
		documents.set(document.id, document);
		panel.show(document);
		start();
	},
	() => {
		const id = documentId();
		if (!id) return;
		stage.define(particlePresets[id]);
		documents.set(id, particlePresets[id]);
		panel.show(particlePresets[id]);
		start();
	},
);
function refreshUsage() {
	panel.showUsage(
		usageExample(selected, values.get(selected) ?? {}, {
			quality: quality(),
			budget: budgets[quality()],
			speed,
			seed: seed(),
		}),
	);
}
function showList() {
	const query = input("search").value.trim().toLowerCase();
	$("list").replaceChildren(
		...entries
			.filter(({ name, category, about }) =>
				`${name} ${category} ${about}`.toLowerCase().includes(query),
			)
			.map(({ id, name, category }) => {
				const button = make(
					"button",
					{ onclick: () => choose(id) },
					name,
					make("small", { textContent: category }),
				);
				button.dataset.effect = id;
				button.setAttribute("aria-pressed", String(id === selected));
				return make("li", {}, button);
			}),
	);
}
function showDocument() {
	const id = documentId();
	panel.show(id && documents.get(id));
}
function choose(id: string) {
	selected = id;
	const entry = current();
	$("about").textContent = (entry ?? sequenceEntry).about;
	for (const button of document.querySelectorAll<HTMLElement>("[data-effect]"))
		button.setAttribute("aria-pressed", String(button.dataset.effect === id));
	$("seek-row").hidden = Boolean(entry);
	$<HTMLButtonElement>("trigger").disabled = !entry?.period;
	bench.focus(entry ? 1.15 : 1.4, entry ? 5.4 : 8);
	showSettings(entry?.settings ?? [], values.get(id) ?? {}, (setting) => {
		if (!setting.live) {
			start();
			showDocument();
		}
		refreshUsage();
	});
	if (!entry)
		$("settings").textContent = "Use the time slider below the picture.";
	report();
	showDocument();
	refreshUsage();
	start();
}
function pause(value: boolean) {
	paused = value;
	$("pause").textContent = paused ? "Resume" : "Pause";
}
input("search").oninput = showList;
$("trigger").onclick = () => {
	pause(false);
	fire();
};
$("restart").onclick = () => {
	pause(false);
	start();
};
$("pause").onclick = () => pause(!paused);
for (const button of document.querySelectorAll<HTMLElement>("[data-speed]"))
	button.onclick = () => {
		speed = Number(button.dataset.speed);
		for (const other of document.querySelectorAll<HTMLElement>("[data-speed]"))
			other.setAttribute("aria-pressed", String(other === button));
		refreshUsage();
	};
select("quality").onchange = () => {
	effects.setQuality(quality());
	const [density, limit] = budgets[quality()];
	stage.setBudget(density, limit);
	refreshUsage();
};
input("seed").oninput = () => {
	start();
	refreshUsage();
};
input("seek").max = String(sequenceLength);
input("seek").oninput = () => {
	pause(true);
	sequence?.timeline.seek(input("seek").valueAsNumber);
};
showList();
choose(selected);

// 5. Every frame: advance, copy the streams, render.
function advance(seconds: number) {
	if (sequence) {
		const { timeline } = sequence;
		if (seconds > 0) timeline.advance(seconds);
		if (timeline.time >= sequenceLength) sequence.restart();
		input("seek").value = String(timeline.time);
		$<HTMLOutputElement>("clock").value = `${timeline.time.toFixed(2)} s`;
		return;
	}
	time += seconds;
	run?.update?.(seconds, time);
	if (seconds > 0 && time >= next) fire();
	effects.update(seconds);
	stage.update(seconds);
}
const measure = createPerformanceMeter($("stats"));
let previous = performance.now();
renderer.setAnimationLoop((now) => {
	const seconds = Math.min(0.1, Math.max(0, now - previous) / 1000);
	previous = now;
	const from = performance.now();
	advance(paused ? 0 : seconds * speed);
	view.update(stage);
	bench.orbit.update();
	renderer.render(scene, camera);
	measure(performance.now() - from, effects, renderer);
});

// 6. Stop the loop first, then free Wasm and GPU resources.
addEventListener("pagehide", () => {
	renderer.setAnimationLoop(null);
	end();
	effects.dispose();
	view.dispose();
	stage.dispose();
	bench.dispose();
});
