// Plays the selected effect on the platform with the settings of the page.
import {
	type ParticleDocument,
	type ParticleEffect,
	type ParticleStage,
	particlePresets,
} from "@genavfx/core";
import { type Group, Quaternion, Vector3 } from "three";
import { input, select } from "./dom";
import type { UsageSettings } from "./usage-example";

/** Categories that stand on the surface. The others float. */
const grounded = new Set(["impact", "movement", "celebration"]);
/** Share of the authored particles and the most alive. */
export const budgets = {
	low: [0.4, 1500],
	medium: [0.7, 4000],
	high: [1, 10000],
} as const;
export const budget = () =>
	budgets[select("quality").value as keyof typeof budgets];
export const value = (id: string) => input(id).valueAsNumber;

const presets: Record<string, ParticleDocument> = particlePresets;

export function createPresetPlayer(stage: ParticleStage, pivot: Group) {
	const documents = new Map(Object.entries(presets));
	const position = new Vector3();
	const rotation = new Quaternion();
	const scale = new Vector3();
	let selected = "landing-dust";
	let effect: ParticleEffect | undefined;
	let quarter = 0;
	let time = 0;
	let sinceEnd = 0;
	let lastEdit = Number.NEGATIVE_INFINITY;
	let edited = false;

	const current = () => documents.get(selected) as ParticleDocument;
	const height = () => (grounded.has(current().category) ? 0.03 : 1);
	function pose() {
		// Local particles and new emissions follow the platform.
		pivot.updateWorldMatrix(true, false);
		pivot.matrixWorld.decompose(position, rotation, scale);
		position.set(0, height(), 0).applyQuaternion(rotation);
		return {
			position: position.toArray(),
			rotation: rotation.toArray() as [number, number, number, number],
		};
	}
	const tint = () =>
		input("tinted").checked ? input("tint").value : undefined;
	/** A random seed stays in the box, so that a good looking run can be fixed. */
	function seed() {
		if (!input("fixed-seed").checked)
			input("seed").value = String(Math.floor(Math.random() * 2 ** 32));
		const chosen = value("seed");
		return Number.isFinite(chosen) ? chosen >>> 0 : 0;
	}
	function start(chosen = seed()) {
		sinceEnd = 0;
		edited = false;
		const color = tint();
		effect = stage.play(selected, {
			...pose(),
			strength: value("strength"),
			scale: value("scale"),
			colors: color ? [color] : undefined,
			seed: chosen,
		});
	}

	return {
		documents,
		get selected() {
			return selected;
		},
		/** Whether the current document differs from the bundled one with its id. */
		get changed() {
			return current() !== presets[selected];
		},
		get resettable() {
			return selected in presets;
		},
		/** Store a valid document and throw for an invalid one, which leaves everything as it was. */
		store(document: ParticleDocument) {
			stage.define(document);
			documents.set(document.id, document);
		},
		restore() {
			this.store(presets[selected]);
		},
		select(id: string) {
			selected = id;
			stage.clear();
			start();
		},
		play() {
			effect?.stop();
			start();
		},
		/** Start over with the seed that is showing. */
		restart() {
			stage.clear();
			start(value("seed") >>> 0 || 0);
		},
		stop() {
			effect?.stop();
			edited = false;
		},
		clear() {
			stage.clear();
			edited = false;
		},
		/** Show changed settings soon, without restarting for every step of a slider. */
		touch() {
			edited = true;
		},
		turn() {
			quarter++;
		},
		update(dt: number, now: number) {
			time += dt;
			const goal = (-quarter * Math.PI) / 2;
			pivot.rotation.z += (goal - pivot.rotation.z) * (1 - Math.exp(-dt * 9));
			if (edited && now - lastEdit > 250) {
				lastEdit = now;
				effect?.kill();
				start();
			}
			const at = pose();
			// Effects that only leave particles while they move need some movement to show.
			if (current().emitters.some((e) => e.perMeter))
				at.position[1] = 1.2 + Math.sin(time * 5) * 1.2;
			effect?.place(at.position, at.rotation);
			stage.update(dt);
			if (effect && !effect.playing && input("loop").checked) {
				sinceEnd += dt;
				if (sinceEnd > 0.35) start();
			}
		},
		usage(background: string): UsageSettings {
			return {
				document: current(),
				bundled: !this.changed,
				position: [0, height(), 0],
				strength: value("strength"),
				scale: value("scale"),
				timeScale: value("speed"),
				tint: tint(),
				seed: input("fixed-seed").checked ? value("seed") >>> 0 : undefined,
				loop: input("loop").checked,
				budget: budget(),
				background,
			};
		},
	};
}
