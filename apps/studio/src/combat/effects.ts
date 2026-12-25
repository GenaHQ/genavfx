import type { Element } from "@genavfx/combat";
import {
	type Attack,
	baseAttack,
	type Combat,
	type Point,
	type Technique,
	trail,
	ultimateId,
} from "@genavfx/combat";
import { presets, type Runtime } from "@genavfx/core";
import { ThreeAdapter } from "@genavfx/three";
import { Color, PointLight, type Scene } from "three";
import { combatDetails } from "./combat-details";
import { elementColors } from "./element-types";

const techniqueColors: Partial<Record<Technique, string>> = {
	"Solar Nova": "Cinder Burst",
	"Tidal Serpent": "Tidal Ring",
	"Gravity Lance": "Void Rift",
	"Jade Cyclone": "Cyclone Lift",
	Starfall: "Obsidian Pulse",
	"Aurora Prism": "Prism Barrier",
	"Imperial Dragon": "Golden Ascension",
	"Vermilion Phoenix": "Ember Arc",
	"White Tiger": "Gale Cutter",
	"Black Tortoise": "Tidal Ring",
	"Dharma Colossus": "Golden Ascension",
	"Myriad Swords": "Prism Barrier",
	"Buddha Palm": "Golden Ascension",
	"Kun Peng": "Tidal Ring",
	"Thunder Suanni": "Storm Conductor",
	"Six Realms Wheel": "Void Rift",
	"Bell of Ages": "Golden Ascension",
	"Nine-Leaf Sword": "Gale Cutter",
	"Mirrored Selves": "Prism Barrier",
	"Divine Willow": "Gale Cutter",
	"Heavenly Tribulation": "Storm Conductor",
	"Repentant Dragon Palm": "Golden Ascension",
	"Soaring Dragon Palm": "Golden Ascension",
	"Field Dragon Palm": "Guardian Dome",
	"Wild Goose Palm": "Ember Arc",
	"Hidden Dragon Palm": "Cinder Burst",
	"River Dragon Palm": "Tidal Ring",
	"Coiling Dragon Palm": "Gale Cutter",
	"Abyss Dragon Palm": "Tidal Ring",
	"Twin Dragon Palm": "Tidal Ring",
	"Tail Sweep Palm": "Ember Arc",
	"Sudden Dragon Palm": "Mana Convergence",
	"Six Dragon Palm": "Golden Ascension",
	"Cloud Dragon Palm": "Prism Barrier",
	"Waning Dragon Palm": "Golden Ascension",
	"Warring Dragon Palm": "Obsidian Pulse",
	"Frost Dragon Palm": "Glacial Crown",
	"Ram Horn Palm": "Cinder Burst",
	"Quaking Dragon Palm": "Golden Ascension",
	"Heaven's Judgment": "Golden Ascension",
	"Black Hole": "Void Rift",
	"Thunder Dragon": "Storm Conductor",
	"Time Fracture": "Prism Barrier",
	"Crimson Moon": "Cinder Burst",
	"Ice Prison": "Glacial Crown",
	"Dimensional Rift": "Obsidian Pulse",
	"Phoenix Rebirth": "Ember Arc",
	"Ember Volley": "Ember Arc",
	"Storm Lance": "Storm Conductor",
	"Rising Slash": "Golden Ascension",
	Whirlwind: "Cyclone Lift",
	"Low Sweep": "Gale Cutter",
	"Vault Breaker": "Cinder Burst",
};
export function techniquePreset(move: Technique) {
	return preset(techniqueColors[move] ?? move);
}
export function preset(name: string) {
	const result = presets.find((p) => p.name === name);
	if (!result) throw Error(`Missing effect ${name}`);
	return result;
}

// Independent clocks for the weapon, defensive surface and synchronized hit group.
class Layer {
	private name = "";
	private handle?: number;
	private views: ThreeAdapter[] = [];
	constructor(
		private runtime: Runtime,
		scene: Scene,
		count = 1,
	) {
		for (let i = 0; i < count; i++) {
			const v = new ThreeAdapter();
			scene.add(v.object);
			this.views.push(v);
		}
	}
	hide() {
		for (const v of this.views) v.object.visible = false;
	}
	show(
		name: string,
		time: number,
		points: Point[],
		scale: number,
		opacity: number,
		rotation = 0,
		yaw = 0,
	) {
		if (name !== this.name) {
			if (this.handle !== undefined) this.runtime.destroyEffect(this.handle);
			const def = this.runtime.compileEffect(preset(name));
			this.handle = this.runtime.spawnEffect(def);
			this.runtime.releaseEffect(def);
			this.name = name;
		}
		this.runtime.seek(time);
		const data = this.runtime.getRenderPackets();
		for (let i = 7; i < data.length; i += 10) data[i] *= opacity;
		for (const [i, p] of points.entries()) {
			const v = this.views[i];
			v.update(data);
			v.object.visible = true;
			v.object.position.set(...p);
			v.object.scale.setScalar(scale);
			v.object.rotation.set(0, yaw, rotation);
		}
	}
	dispose() {
		for (const v of this.views) v.dispose();
		this.runtime.disposeRuntime();
	}
}

const strikes: Record<Attack, string> = {
	"Crescent Cleave": "Cinder Burst",
	"Piercing Thrust": "Thunder Collapse",
	"Meteor Hammer": "Meteor Hammer",
	"Frost Needle": "Winter Shatter",
	"Static Fang": "Storm Conductor",
	"Solar Furnace": "Solar Furnace",
};
export type Sample = { base: Point; tip: Point };

export class Effects {
	private details: ReturnType<typeof combatDetails>;
	private energy: Layer;
	private barrier: Layer;
	private impact: Layer;
	private ribbon = new ThreeAdapter();
	private light = new PointLight(0xffffff, 0, 4);
	constructor(scene: Scene, runtimes: Runtime[]) {
		this.details = combatDetails(scene);
		this.energy = new Layer(runtimes[0], scene);
		this.barrier = new Layer(runtimes[1], scene);
		this.impact = new Layer(runtimes[2], scene, 3);
		scene.add(this.ribbon.object, this.light);
	}
	draw(
		move: Technique,
		clip: Combat,
		t: number,
		tip: Point,
		poses: Sample[],
		element?: Element,
	) {
		const hit = clip.impacts[0],
			age = t - hit.time;
		const attack = baseAttack(move);
		const effect = techniquePreset(move);
		const tint = new Color(element ? elementColors[element] : effect.color);
		this.details.draw(move, clip, t, tip, tint);
		const projectile = clip.projectile(t);
		const melee = poses.length > 0;
		this.energy.hide();
		this.barrier.hide();
		this.impact.hide();
		this.ribbon.object.visible = false;
		this.light.intensity = 0;
		this.light.color.copy(tint);
		if (hit.blocked) {
			this.barrier.show(
				"Prism Barrier",
				t,
				[[1.32, 1.25, 0]],
				0.61,
				age >= 0 && age < 0.22 ? 1 : 0.52,
				0,
				-1.08,
			);
		}
		if (
			(melee || ultimateId(move) < 0) &&
			t >= 0.45 &&
			age < 0 &&
			(melee || t < 1.25 || projectile)
		) {
			const p = projectile ?? tip;
			const power = Math.min(1, (t - 0.45) / 0.75);
			this.light.position.set(...p);
			this.light.intensity = power * 3;
			const size = projectile
				? attack === "Solar Furnace"
					? 0.23
					: 0.29
				: 0.06 + 0.1 * power;
			this.energy.show(
				effect.name,
				t,
				[p],
				size,
				power,
				attack === "Frost Needle" ? -0.31 : 0,
			);
		}

		if ((melee || ultimateId(move) < 0) && t > 1.05 && age < 0.36) {
			const samples: Sample[] = [];
			const end = Math.min(t, hit.time);
			if (melee) {
				const last = Math.floor((end - 1.05) * 100);
				for (let i = Math.max(0, last - 32); i <= last; i++)
					samples.push(poses[i]);
			} else {
				for (let i = 0; i <= 32; i++) {
					const point = clip.projectile(end - (32 - i) * 0.012);
					if (!point) continue;
					const [x, y, z] = point;
					const r = 0.012 + (0.085 * i) / 32;
					samples.push({ base: [x, y - r, z], tip: [x, y + r, z] });
				}
			}
			if (samples.length > 1) {
				const color: Point = [tint.r, tint.g, tint.b];
				const opacity = 1 - Math.max(0, age) / 0.36;
				// Narrow hot edge along the tip of the moving blade.
				const edge = samples.map(
					({ base, tip }): Sample => ({
						tip,
						base: tip.map((v, j) => v + (base[j] - v) * 0.12) as Point,
					}),
				);
				const packets = new Float32Array(samples.length * 40);
				this.details.path(samples, opacity * 0.86);
				packets.set(trail(samples, color, opacity * 0.62));
				packets.set(trail(edge, [1, 0.91, 0.72], opacity), samples.length * 20);
				this.ribbon.update(packets);
				this.ribbon.object.visible = true;
			}
		}

		if (age >= 0 && age < 0.92) {
			const fade = (1 - age / 0.92) ** 2;
			const points = clip.impacts.map((event) => event.point);
			const name = hit.blocked
				? "Tidal Ring"
				: move === "Ember Volley"
					? "Cinder Burst"
					: (techniqueColors[move] ?? strikes[attack]);
			this.impact.show(
				name,
				0.15 + age * 2,
				points,
				0.09 + 0.55 * (1 - Math.exp(-age * 12)),
				fade,
				0,
				hit.blocked ? -1 : 0,
			);
			this.light.position.set(...hit.point);
			this.light.position.z += 0.38;
			if (hit.blocked) this.light.color.set("#4adbff");
			this.light.intensity = 7 * fade;
		}
	}
	dispose() {
		this.details.dispose();
		this.energy.dispose();
		this.barrier.dispose();
		this.impact.dispose();
		this.ribbon.dispose();
		this.light.removeFromParent();
		this.light.dispose();
	}
}
