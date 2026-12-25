// Plays the ultimates that are sculpted in code in the Studio preview, beside the layered effects.
import {
	AddEquation,
	AdditiveBlending,
	CustomBlending,
	Group,
	Mesh,
	MeshBasicMaterial,
	OneFactor,
	PlaneGeometry,
	Scene,
	SrcAlphaFactor,
	Vector3,
	ZeroFactor,
} from "three";
import { ultimateEffects } from "../../../packages/three/src/ultimate-effects";
import { release } from "./combat/release";
import type { SummonItem } from "./library-effects";

// Nobody stands in the preview. These are the places a caster and a target take in a duel.
const caster = new Vector3(-2.7, 0, 0);
const hand = new Vector3(-2.2, 1.45, 0);
const target = new Vector3(2.7, 1.18, 0);
/** How much smaller than in a duel each form is, so that it fills the view of at least 6 by 5 units. */
const sizes: Record<string, number> = {
	"white-tiger": 0.72,
	"black-tortoise": 0.68,
	"dharma-colossus": 0.54,
	"buddha-palm": 0.52,
	"kun-peng": 0.52,
	"divine-willow": 0.52,
	"heavenly-tribulation": 0.45,
	"ram-horn-palm": 0.56,
};

/** The canvas is transparent. Light must brighten what is behind it without making the canvas opaque. */
function keepTransparent(root: Group) {
	root.traverse((node) => {
		if (!(node instanceof Mesh)) return;
		for (const material of [node.material].flat()) {
			if (material.blending !== AdditiveBlending) continue;
			material.blending = CustomBlending;
			material.blendEquation = AddEquation;
			material.blendSrc = SrcAlphaFactor;
			material.blendDst = OneFactor;
			material.blendSrcAlpha = ZeroFactor;
			material.blendDstAlpha = OneFactor;
		}
	});
}

export class SummonPlayer {
	/** Add it to the scene of the preview. */
	readonly object = new Group();
	private readonly space = new Scene();
	private ultimate?: ReturnType<typeof ultimateEffects>;
	private item?: SummonItem;

	constructor() {
		// Forms rise out of the ground, so a floor that draws nothing hides what is still below it.
		const floor = new Mesh(
			new PlaneGeometry(60, 60),
			new MeshBasicMaterial({ colorWrite: false }),
		);
		floor.rotation.x = -Math.PI / 2;
		floor.renderOrder = -100;
		this.space.add(floor);
		this.object.add(this.space);
		this.object.visible = false;
		// The preview looks straight ahead, so the ground leans toward it, as it does for particles.
		this.object.rotation.x = 0.3;
		this.object.position.y = -1.75;
	}
	get playing() {
		return this.object.visible;
	}
	/**
	 * Choose what `draw` shows, or nothing.
	 * @returns Whether a form was built, so that its materials are new.
	 */
	select(item?: SummonItem): boolean {
		this.item = item;
		this.object.visible = item !== undefined;
		if (!item) return false;
		this.object.scale.setScalar(sizes[item.id] ?? 0.6);
		this.ultimate ??= ultimateEffects(this.space);
		const built = this.ultimate.prepare(item.ultimate);
		if (built) keepTransparent(this.object);
		return built;
	}
	/** Put a moment into the scene. It follows from the time alone. */
	draw(time: number, stopped: boolean) {
		const { item } = this;
		if (!item) return;
		this.object.visible = !stopped;
		this.ultimate?.(item.ultimate, time / item.duration, hand, target, caster);
	}
	dispose() {
		release(this.space);
		this.object.removeFromParent();
	}
}
