import type { Attack } from "@genavfx/combat";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { equip, type Weapon } from "./armory";
import { dummy, knight } from "./mannequins";
import { group, stage } from "./stage";

export { weapons } from "./armory";

const defaults: Record<Attack, Weapon> = {
	"Crescent Cleave": "Sword",
	"Piercing Thrust": "Spear",
	"Meteor Hammer": "Hammer",
	"Frost Needle": "Bow",
	"Static Fang": "Staff",
	"Solar Furnace": "Orb",
};
function release(root: T.Object3D) {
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
const blend = T.MathUtils.lerp;

export class Arena {
	private root = new T.Group();
	private key = stage(this.root);
	private pose = knight(this.root);
	private targets = [
		dummy(this.root, 0),
		dummy(this.root, 1.6),
		dummy(this.root, -1.6),
	];
	readonly hand = group(this.root);
	readonly tip = group(this.hand);
	weapon: Weapon = "Auto";
	private equipped: Weapon = "Auto";
	private prop = group(this.hand);
	private wrist = new T.Vector3();
	private imported?: T.Group;
	private revision = 0;
	private background: T.Scene["background"];
	private fog: T.Scene["fog"];

	constructor(private scene: T.Scene) {
		this.background = scene.background;
		this.fog = scene.fog;
		scene.background = new T.Color(0x0a101c);
		scene.fog = new T.FogExp2(0x0a101c, 0.055);
		scene.add(this.root);
	}

	update(time: number, attack: Attack, count: number, blocked: boolean) {
		const choice = this.weapon === "Auto" ? defaults[attack] : this.weapon;
		if (this.equipped !== choice) {
			release(this.prop);
			this.prop = group(this.hand);
			this.tip.position.x = equip(this.prop, choice);
			this.equipped = choice;
		}
		const reach = this.tip.position.x;
		const ranged =
			attack === "Frost Needle" ||
			attack === "Static Fang" ||
			attack === "Solar Furnace";
		const end = ranged ? 1.25 : 2;
		const recovery = smooth(time, end + 0.19, ranged ? 2.4 : 3.55);
		const power = smooth(time, 1.05, end) * (1 - recovery);
		const swing =
			smooth(time, end - (ranged ? 0.21 : 0.41), end) * (1 - recovery);
		const wind = smooth(time, 0, 0.89) * (1 - swing) * (1 - recovery);
		const thrust = attack === "Piercing Thrust";
		const hammer = attack === "Meteor Hammer";
		const yaw = attack === "Crescent Cleave" ? 0.92 : 0;
		const raise = hammer ? 2.37 : thrust ? -0.08 : 1.35;
		this.hand.rotation.set(
			0,
			wind * yaw,
			(0.45 + wind * (raise - 0.45)) * (1 - swing),
		);
		// Place the grip from the authored contact, including alternate weapon lengths.
		const goal = ranged ? -1.1 : blocked ? 1.32 : 1.9;
		const extension = ranged ? 0.84 : 0.91;
		const x = blend(-2.2, goal - reach - extension, power);
		this.wrist.set(
			blend(0.56 - 0.57 * wind, extension, swing),
			blend(1.25 + (thrust ? -0.14 : 0.46) * wind, ranged ? 1.45 : 1.2, swing),
			0.36 * (1 - swing),
		);
		this.pose(x, power, wind, time, this.wrist);
		this.hand.position.copy(this.wrist);
		this.hand.position.x += x;
		const age = time - 2;
		const recoil = blocked
			? 0
			: smooth(age, 0, 0.09) * (1 - smooth(age, 0.09, 0.55)) -
				0.2 * smooth(age, 0.38, 0.57) * (1 - smooth(age, 0.57, 0.84));
		this.targets.forEach(({ base, pivot }, i) => {
			base.visible = i < count;
			pivot.rotation.z =
				i === 0 || attack === "Solar Furnace" ? -0.28 * recoil : 0;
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
