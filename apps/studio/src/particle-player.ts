// Plays particle effects in the Studio preview, beside the layered effects.
import type {
	ParticleDocument,
	ParticleEffect,
	ParticleStage,
	Quadruple,
	Triple,
} from "@genavfx/core";
import { ParticleView } from "@genavfx/three/particles";
import {
	AmbientLight,
	DirectionalLight,
	Group,
	Quaternion,
	Vector3,
} from "three";
import type { ParticleItem } from "./library-effects";

/** Share of the authored particles and the most alive. */
const budgets: Record<string, [density: number, particles: number]> = {
	Low: [0.4, 1500],
	Medium: [0.7, 4000],
};
/** Values per particle in the stream. Position and size come first, the opacity is the twelfth. */
const stride = 16;

// The preview looks straight ahead, so the ground leans toward it. Otherwise effects that lie flat are a line.
const lean = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.4);
const upright = lean.toArray() as unknown as Quadruple;
// These blow along +Y of their emitter, which a scene turns into its wind. Here the wind comes from the left.
const winds = new Set(["blowing-sand", "wind-stream", "wind-streak"]);
const sideways = lean
	.clone()
	.multiply(
		new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -Math.PI / 2),
	)
	.toArray() as unknown as Quadruple;
const leaning = (x: number, y: number, z: number) =>
	new Vector3(x, y, z).applyQuaternion(lean).toArray() as Triple;

/** The point to look at and how much larger to draw, so that small and large effects both fill the view. */
interface Framing {
	x: number;
	y: number;
	zoom: number;
	/** The moment with the most to see, for a still picture. */
	still: number;
	/** Whether the effect fills a room and only a part of it shows. */
	room: boolean;
}
const actualSize: Framing = { x: 0, y: 0, zoom: 1, still: 0, room: false };
const framings = new WeakMap<ParticleDocument, Framing>();

/** The range that holds nine of ten values. */
function middle(values: number[]) {
	values.sort((a, b) => a - b);
	return [0.05, 0.95].map((q) => values[Math.floor(q * (values.length - 1))]);
}

export class ParticlePlayer {
	/** Add it to the scene of the preview. */
	readonly object = new Group();
	private readonly view = new ParticleView();
	private readonly sun = new DirectionalLight("#fff3e0", 2.6);
	private effects: { effect: ParticleEffect; offset: number }[] = [];
	private item?: ParticleItem;
	private rotation = upright;
	private framing = actualSize;
	private offsets = [0];
	private time = 0;
	private framed = new Float32Array(0);

	constructor(private readonly stage: ParticleStage) {
		this.sun.position.set(-3, 6, 5);
		this.object.add(
			new AmbientLight("#dcecff", 1.4),
			this.sun,
			this.view.object,
		);
		stage.setGravity(leaning(0, -9.81, 0));
	}
	setQuality(profile: string) {
		this.stage.setBudget(...(budgets[profile] ?? [1, 10000]));
	}
	/** Choose what `seek` and `advance` play, or nothing. */
	select(item?: ParticleItem, double = false) {
		this.clear();
		this.item = item;
		if (!item) return;
		this.stage.define(item.particles);
		this.rotation = winds.has(item.id) ? sideways : upright;
		this.framing = framings.get(item.particles) ?? this.measure(item);
		framings.set(item.particles, this.framing);
		this.offsets = double ? [-1.35, 1.35] : [0];
	}
	/** Go to the moment that shows the selected effect best. A small still of a room needs more particles. */
	seekStill() {
		this.seek(this.framing.still, this.framing.room ? 4 : 1);
	}
	clear() {
		this.stage.clear();
		this.effects = [];
	}
	/** Start again and simulate up to a time. The same seed gives the same picture. */
	seek(time: number, strength = 1) {
		const { item } = this;
		if (!item) return;
		this.clear();
		this.time = 0;
		this.effects = this.offsets.map((offset, i) => ({
			offset,
			effect: this.stage.play(item.id, {
				position: this.place(item, offset),
				rotation: this.rotation,
				strength,
				seed: (item.seed + i) >>> 0,
			}),
		}));
		for (let left = time; left > 1e-6; left -= 1 / 60)
			this.advance(Math.min(1 / 60, left));
	}
	advance(seconds: number) {
		if (!this.item) return;
		this.time += seconds;
		for (const { effect, offset } of this.effects)
			effect.place(this.place(this.item, offset), this.rotation);
		this.stage.update(seconds);
	}
	private place({ particles }: ParticleItem, offset: number): Triple {
		// Effects that leave particles while they move need some movement to show.
		const moving = particles.emitters.some((e) => e.perMeter);
		const x = moving ? Math.sin(this.time * 5) * 1.2 : 0;
		return [x + offset / this.framing.zoom, 0, 0];
	}
	/** Watch the effect once to find the room that most of its particles take. */
	private measure(item: ParticleItem): Framing {
		this.framing = actualSize;
		this.offsets = [0];
		this.seek(0);
		const xs: number[] = [];
		const ys: number[] = [];
		const sizes: number[] = [];
		let still = 0;
		let most = 0;
		for (let time = 0; time < item.duration; time += 1 / 30) {
			this.advance(1 / 30);
			const data = this.stage.packets();
			let area = 0;
			for (let i = 0; i < data.length; i += stride) {
				area += data[i + 3] ** 2 * data[i + 11];
				if (data[i + 11] < 0.1) continue;
				const radius = data[i + 3] / 2;
				sizes.push(data[i + 3]);
				xs.push(data[i] - radius, data[i] + radius);
				ys.push(data[i + 1] - radius, data[i + 1] + radius);
			}
			// Debris starts as one lump, so the first quarter does not count.
			if (time >= item.duration / 4 && area > most) {
				most = area;
				still = time + 1 / 30;
			}
		}
		this.clear();
		if (!xs.length) return actualSize;
		// A few far particles may leave the picture. Otherwise they would make all others tiny.
		const [left, right] = middle(xs);
		const [bottom, top] = middle(ys);
		// The preview shows at least 6 by 5 units.
		const whole = Math.min(4.4 / (right - left), 3.4 / (top - bottom), 8);
		// An effect that fills a room looks the same in a part of it, where its particles can be seen.
		const room = item.particles.emitters.every((e) => e.volume.kind === "box");
		sizes.sort((a, b) => a - b);
		const close = 0.3 / sizes[sizes.length >> 1];
		return {
			x: (left + right) / 2,
			y: (bottom + top) / 2,
			zoom: room ? Math.max(whole, Math.min(close, 4 * whole)) : whole,
			still,
			room,
		};
	}
	/** Copy the current particles into the scene. */
	draw() {
		const packets = this.stage.packets();
		if (this.framed.length < packets.length)
			this.framed = new Float32Array(2 * packets.length);
		this.framed.set(packets);
		const data = this.framed.subarray(0, packets.length);
		const { x, y, zoom } = this.framing;
		for (let i = 0; i < data.length; i += stride) {
			data[i] = (data[i] - x) * zoom;
			data[i + 1] = (data[i + 1] - y) * zoom;
			data[i + 2] *= zoom;
			data[i + 3] *= zoom;
		}
		this.view.update({
			packets: () => data,
			strips: () => this.stage.strips(),
			ribbons: () => this.stage.ribbons(),
		});
	}
	getStatistics() {
		return this.stage.getStatistics();
	}
	/** Free what this player made. The stage stays with its owner. */
	dispose() {
		this.clear();
		this.view.dispose();
		this.sun.dispose();
		this.object.removeFromParent();
	}
}
