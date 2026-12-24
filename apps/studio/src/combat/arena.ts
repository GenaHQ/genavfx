import { baseAttack, type Technique, ultimateId } from "@genavfx/combat";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { equip, poseBowString, type Weapon } from "./armory";
import { motion } from "./knight-motion";
import { dummy, knight } from "./mannequins";
import { group, stage } from "./stage";

export { weapons } from "./armory";

import { armament, techniqueMotion } from "./technique-motion";
export function release(root: T.Object3D) {
	const materials = new Set<T.Material>();
	const textures = new Set<T.Texture>();
	root.traverse((node) => {
		if (node instanceof T.InstancedMesh) node.dispose();
		if (node instanceof T.SkinnedMesh) node.skeleton.dispose();
		if (
			node instanceof T.Mesh ||
			node instanceof T.Line ||
			node instanceof T.Points
		) {
			node.geometry.dispose();
			for (const m of [node.material].flat()) materials.add(m);
		}
	});
	for (const mat of materials) {
		for (const value of Object.values(mat))
			if (value instanceof T.Texture) textures.add(value);
		mat.dispose();
	}
	for (const tex of textures) {
		tex.dispose();
		if (tex.image instanceof ImageBitmap) tex.image.close();
	}
	root.removeFromParent();
}
const smooth = T.MathUtils.smoothstep;

export class Arena {
	private root = new T.Group();
	private key = stage(this.root);
	private actor = group(this.root);
	private pose: ReturnType<typeof knight>["pose"];
	private targets = [
		dummy(this.root, 0),
		dummy(this.root, 1.6),
		dummy(this.root, -1.6),
	];
	readonly feet = [this.actor.position];
	readonly targetPositions = this.targets.map((t) => t.base.position);
	readonly hand = group(this.actor);
	readonly tip = group(this.hand);
	weapon: Weapon = "Auto";
	private equipped: Weapon = "Auto";
	private prop = group(this.hand);
	private strings: T.Object3D[] = [];
	private imported?: T.Group;
	private revision = 0;
	private background: T.Scene["background"];
	private fog: T.Scene["fog"];

	constructor(
		private scene: T.Scene,
		hero: number,
	) {
		this.pose = knight(this.actor, hero).pose;
		this.background = scene.background;
		this.fog = scene.fog;
		scene.background = new T.Color(0x0a101c);
		scene.fog = new T.FogExp2(0x0a101c, 0.055);
		scene.add(this.root);
	}

	update(time: number, technique: Technique, count: number, blocked: boolean) {
		const attack = baseAttack(technique);
		const choice = this.weapon === "Auto" ? armament[attack] : this.weapon;
		if (this.equipped !== choice) {
			release(this.prop);
			this.prop = group(this.hand);
			this.tip.position.x = equip(this.prop, choice);

			this.strings = [];
			if (choice === "Bow") {
				// Split the straight string into two lengths meeting the drawing glove.
				const string = this.prop.children.at(-1);
				if (string) {
					this.strings = [string, string.clone()];
					this.prop.add(this.strings[1]);
				}
			}
			this.equipped = choice;
		}
		const m = motion(time, attack, choice, blocked, this.tip, this.hand);
		const ranged =
			attack === "Frost Needle" ||
			attack === "Static Fang" ||
			attack === "Solar Furnace";
		const end = ranged ? 1.25 : 2;
		const at = ranged ? 0.42 : 0.68;
		const p =
			time < end
				? (at * time) / end
				: at + ((1 - at) * (time - end)) / (4 - end);
		const turn =
			technique === attack
				? 0
				: techniqueMotion(
						technique,
						choice,
						m,
						this.hand,
						p,
						blocked,
						blocked ? 1.2 : 0.54,
					);
		const lift =
			technique === "Vault Breaker"
				? 0.76 * Math.sin(Math.PI * smooth(p, 0.18, 0.67))
				: 0;
		// Turn about the moving pelvis, preserving world-space foot placements.
		this.actor.position.set(m.x, lift, 0);
		this.actor.rotation.y = turn;
		m.start -= m.x;
		m.goal -= m.x;
		m.x = 0;
		this.hand.position.copy(m.wrist);
		this.pose(m, time);
		poseBowString(this.strings, m.draw);
		const age = time - 2;

		const force =
			technique === "Black Hole"
				? -0.43
				: ultimateId(technique) >= 0
					? 0.52
					: attack === "Meteor Hammer"
						? 0.49
						: attack === "Solar Furnace"
							? 0.43
							: attack === "Frost Needle"
								? 0.19
								: 0.32;
		const recoil = blocked
			? 0
			: smooth(age, 0, 0.075) *
				Math.exp(-Math.max(0, age - 0.075) * 4.1) *
				Math.cos((age - 0.075) * 12) *
				(1 - smooth(age, 0.75, 1.15));
		this.targets.forEach(({ base, pivot }, i) => {
			base.visible = i < count;
			const hit = i === 0 || attack === "Solar Furnace" ? recoil : 0;
			pivot.rotation.set(
				(i === 1 ? 0.31 : i === 2 ? -0.31 : 0) * hit,
				attack === "Crescent Cleave" ? 0.46 * hit : 0,
				-force * hit,
			);
		});
	}

	async loadModel(file: File) {
		const ticket = ++this.revision;
		const manager = new T.LoadingManager();
		let blocked = false;
		manager.setURLModifier((url) => {
			if (!/^(data:|blob:)/i.test(url)) {
				blocked = true;
				throw Error(
					"Use a self-contained GLB or glTF with embedded resources.",
				);
			}
			return url;
		});
		const model = (
			await new GLTFLoader(manager).parseAsync(await file.arrayBuffer(), "")
		).scene;
		// Some texture errors are recoverable to the loader. Reject incomplete replacements.
		if (blocked) {
			release(model);
			throw Error("Use a self-contained GLB or glTF with embedded resources.");
		}
		const bounds = new T.Box3().setFromObject(model);
		const height = bounds.max.y - bounds.min.y;
		if (ticket !== this.revision || !(height > 0 && Number.isFinite(height))) {
			release(model);
			if (ticket === this.revision)
				throw Error("The model has no measurable height.");
			return;
		}
		this.clearModel();
		const { body, pivot } = this.targets[0];
		body.visible = false;
		this.imported = group(pivot, 0, -0.17);
		this.imported.scale.setScalar(2.2 / height);
		const center = bounds.getCenter(new T.Vector3());
		model.position.sub(center.setY(bounds.min.y));
		model.traverse((node) => {
			if (node instanceof T.Mesh) node.castShadow = node.receiveShadow = true;
		});
		this.imported.add(model);
	}
	clearModel() {
		this.revision++;
		if (this.imported) release(this.imported);
		this.imported = undefined;
		this.targets[0].body.visible = true;
	}
	dispose() {
		this.clearModel();
		this.key.shadow.dispose();
		release(this.root);
		this.scene.background = this.background;
		this.scene.fog = this.fog;
	}
}
