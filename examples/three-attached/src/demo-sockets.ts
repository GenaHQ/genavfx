// A sliding body with four sockets. Modules are swapped, a part comes off and returns, the body teleports.
import {
	AttachedEmitterSet,
	type BodyMotion,
	type ParticlePresetName,
} from "@genavfx/core";
import { objectMount } from "@genavfx/three/mount";
import { Group, type Object3D } from "three";
import type { Demo } from "./demo";
import { Fixtures } from "./fixtures";

/** Effects that a socket can carry, in the order "Swap module" goes through them. */
const modules: ParticlePresetName[] = [
	"thruster-plume",
	"skid-dust",
	"wing-ribbons",
	"bubble-wake",
	"sparkle",
];
const first: Record<string, ParticlePresetName> = {
	rear: "thruster-plume",
	"front wheel": "skid-dust",
	"rear wheel": "skid-dust",
	wing: "wing-ribbons",
};

export const sockets: Demo = {
	id: "sockets",
	name: "Swappable sockets",
	about:
		"One set keeps an effect per socket of a sliding body. Every few seconds the module of a socket is swapped with a poof. Detach takes the rear part out of the scene: its effect pauses and returns with sparks. Teleport jumps without a streak. Intensity follows the speed.",
	camera: { from: [0, 2.4, 7.4], at: [0, 0.8, 0] },
	start(stage, scene, settings) {
		const kit = new Fixtures(scene);
		const body = new Group();
		body.position.y = 0.75;
		kit.group.add(body);
		kit.box([1.8, 0.5, 0.9], "#f4f7fb", body);
		// A wing on a strut, so that what its tip leaves is seen against the sky.
		kit.box([0.12, 0.4, 0.12], "#8fa3b8", body).position.set(-0.2, 0.45, 0);
		kit.box([0.5, 0.06, 1.9], "#8fd3ff", body).position.set(-0.2, 0.68, 0);
		const wheels = [0.6, -0.6].map((x) => {
			const wheel = kit.cylinder(0.22, 0.2, "#56657a", body);
			wheel.position.set(x, -0.31, 0.5);
			wheel.rotation.x = Math.PI / 2;
			return wheel;
		});
		// +Y of every socket points out of the body: backward, down to the ground, up.
		const nodes: Record<string, Object3D> = {
			rear: kit.socket(body, [-0.9, 0, 0], [0, 0, Math.PI / 2]),
			"front wheel": kit.socket(body, [0.6, -0.53, 0.5]),
			"rear wheel": kit.socket(body, [-0.6, -0.53, 0.5]),
			wing: kit.socket(body, [-0.2, 0.71, 0.95]),
		};
		kit.cylinder(0.16, 0.24, "#ff9f43", nodes.rear).position.y = 0.1;
		const keys = Object.keys(nodes);
		const set = new AttachedEmitterSet<string>(stage);
		const chosen = { ...first };
		for (const [index, key] of keys.entries())
			set.attach(key, chosen[key], objectMount(nodes[key], { root: scene }), {
				seed: settings.seed + index,
				trail:
					key === "wing"
						? { width: 0.12, lifetime: 0.6, opacity: 0.85 }
						: undefined,
			});

		let time = 0;
		let shift = 0;
		let turn = 0;
		const swap = () => {
			const key = keys[turn++ % keys.length];
			const next = modules[(modules.indexOf(chosen[key]) + 1) % modules.length];
			chosen[key] = next;
			set.swap(key, next, { burst: "swap-poof", seed: settings.seed + turn });
		};
		return {
			update(seconds) {
				const before = Math.floor(time / 2.5);
				time += seconds * settings.speed;
				if (Math.floor(time / 2.5) > before) swap();
				const x = Math.sin(time * 0.9) * 2.4;
				const speed = Math.cos(time * 0.9) * 2.4 * 0.9 * settings.speed;
				body.position.x = x + shift;
				for (const wheel of wheels)
					wheel.rotation.y -= (speed * seconds) / 0.22;
				// Throttle and slip follow the speed. Standing still shows nothing.
				const drive = settings.intensity * Math.min(1, Math.abs(speed) / 1.5);
				for (const key of keys) set.get(key)?.setStrength(drive);
				const motion: BodyMotion = {
					linear: [speed, 0, 0],
					angular: [0, 0, 0],
					center: [x + shift, 0.75, 0],
				};
				for (const key of keys) {
					const emitter = set.get(key);
					if (emitter) emitter.options.inherit = settings.inherit;
				}
				// "Direction" tilts what the rear socket emits, in the frame of the socket.
				const tilt = (settings.direction * Math.PI) / 180;
				const rear = set.get("rear");
				if (rear) rear.options.direction = [Math.sin(tilt), Math.cos(tilt), 0];
				set.update(
					{ body: motion, derived: undefined, none: [0, 0, 0] as const }[
						settings.velocity
					],
				);
			},
			reset() {
				time = 0;
				shift = 0;
				set.reset();
			},
			dispose() {
				set.dispose();
				kit.dispose();
			},
			emitters: () => set.size,
			actions: [
				{ label: "Swap module", run: swap },
				{
					label: "Detach / attach part",
					run() {
						if (nodes.rear.parent) nodes.rear.removeFromParent();
						else {
							body.add(nodes.rear);
							set.get("rear")?.burst("snap-sparks", { strength: 1.5 });
						}
					},
				},
				{
					label: "Teleport",
					run() {
						shift = shift ? 0 : 1.5;
						body.position.x += shift ? 1.5 : -1.5;
						set.reset();
					},
				},
			],
		};
	},
};
