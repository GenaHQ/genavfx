import { BufferAttribute, BufferGeometry, Matrix4, Vector3 } from "three";
import type { Course } from "./course";
import { dragonSwim } from "./dragon-swim";
import { figure, sculpted } from "./figure";
import { bones, dragonShape } from "./imperial-dragon-body";
import { sacredHand } from "./sacred-hand";
import { Sculpt } from "./sculpt";
import type { Cast, SummonStage } from "./stage";

/** Colours of one body of energy. */
export interface Hue {
	dye: number;
	tint: number;
	rim: number;
}
export const hues = {
	gold: { dye: 0xffb53a, tint: 0xff9416, rim: 0xffe6a0 },
	water: { dye: 0x54bfff, tint: 0x1c8dff, rim: 0xc4f0ff },
	abyss: { dye: 0x3f6dff, tint: 0x1a3cff, rim: 0xa8c4ff },
	ice: { dye: 0xc4e8ff, tint: 0x62bcff, rim: 0xffffff },
	dark: { dye: 0x5b3fc4, tint: 0x7d32ff, rim: 0xdcb8ff },
	ember: { dye: 0xff6a30, tint: 0xff3a0c, rim: 0xffc890 },
	cloud: { dye: 0xc3d0f4, tint: 0x6f8ee0, rim: 0xffffff },
	field: { dye: 0x74e068, tint: 0x2fc04a, rim: 0xe6ffc0 },
	wheat: { dye: 0xf2c94c, tint: 0xd8a414, rim: 0xfff2b4 },
	thunder: { dye: 0xffc42e, tint: 0xff9e00, rim: 0xffffd0 },
	dawn: { dye: 0xff9c84, tint: 0xff6248, rim: 0xffece0 },
	flare: { dye: 0xff72cc, tint: 0xff2cae, rim: 0xffdcf6 },
	jade: { dye: 0x4fe6cf, tint: 0x12bfa8, rim: 0xd6fff4 },
	noon: { dye: 0xffcc60, tint: 0xffa21e, rim: 0xfff4d0 },
} as const satisfies Record<string, Hue>;

/**
 * The same sculpture in shades of grey, so that a dye can give it any colour. It keeps its own
 * attributes: two geometries that share one would free it for each other.
 */
function pale(painted: BufferGeometry) {
	const geometry = new BufferGeometry();
	for (const [name, { array, itemSize }] of Object.entries(painted.attributes))
		geometry.setAttribute(name, new BufferAttribute(array, itemSize));
	geometry.setIndex(painted.index);
	const { array } = painted.attributes.paint;
	const grey = new Float32Array(array.length);
	for (let i = 0; i < array.length; i += 3) {
		const light = 0.3 * array[i] + 0.59 * array[i + 1] + 0.11 * array[i + 2];
		grey.fill(0.04 + 1.05 * light ** 0.8, i, i + 3);
	}
	geometry.setAttribute("paint", new BufferAttribute(grey, 3));
	return geometry;
}

function handShape() {
	const s = new Sculpt();
	sacredHand(s, {
		curl: [0.1, 0.02, 0, 0.03, 0.08],
		spread: 0.42,
		fine: 0.8,
		skin: 0xd8d8d8,
		gloss: 0.75,
		glow: 0.12,
	});
	return s.build();
}

/** The open hand turns this far out of the way of the attack, so that it is seen from the side. */
const turned = 0.85;

/** What a dragon does in one frame. */
export interface Flown {
	path: Course;
	head: number;
	size: number;
	hue: Hue;
	/** Share of the body that is there. */
	form: number;
	gape: number;
	strike: number;
	from?: number;
	until?: number;
	bend?: (u: number, p: Vector3) => void;
	/** 0 shows the scales, 1 pure light. */
	spirit?: number;
	heat?: number;
	flash?: number;
}

/** Figures that all the dragon palms share: a brood of dragons and the hand that lets them go. */
function palmKit(stage: SummonStage) {
	const dragons: ReturnType<typeof hatch>[] = [];
	function hatch() {
		const body = figure(
			stage.layer,
			sculpted("energy dragon", () =>
				pale(sculpted("imperial dragon", dragonShape)),
			),
			bones.count,
			{ ...hues.gold, relief: 0.5 },
		);
		return { body, swim: dragonSwim(body) };
	}
	const hand = figure(stage.layer, sculpted("energy hand", handShape), 1, {
		...hues.gold,
		relief: 0.5,
	});
	const place = new Matrix4();
	return {
		/** Make sure that a number of dragons exists before the first frame. */
		breed(count: number) {
			while (dragons.length < count) dragons.push(hatch());
		},
		fly(i: number, { t, clock, opacity }: Cast, flown: Flown) {
			const { body, swim } = dragons[i];
			swim.pose({ ...flown, t: t + i * 0.13 });
			body.show({
				clock: clock + i,
				form: flown.form,
				opacity: opacity * 0.96,
				spirit: flown.spirit ?? 0.3,
				heat: flown.heat ?? 0,
				flash: flown.flash ?? 0,
				...flown.hue,
			});
			return swim;
		},
		/** An open hand of light with its palm towards the enemy. */
		push(cast: Cast, at: Vector3, size: number, power: number, hue: Hue) {
			const { dir, clock, opacity } = cast;
			place
				.makeRotationY(dir * -turned)
				.multiply(
					new Matrix4().makeBasis(
						new Vector3(0.12 * dir, 1, 0),
						new Vector3(-dir, 0.12, 0),
						new Vector3(0, 0, dir),
					),
				)
				.scale(new Vector3(size, size, size))
				.setPosition(at)
				.multiply(new Matrix4().makeTranslation(-0.42, 0, 0));
			hand.set(0, place);
			hand.show({
				clock,
				form: power,
				opacity: opacity * (0.45 + 0.5 * power),
				spirit: 0.42,
				heat: 0.2,
				...hue,
			});
		},
	};
}
export type PalmKit = ReturnType<typeof palmKit>;

const kits = new WeakMap<SummonStage, PalmKit>();
/** One kit serves every dragon palm of a stage. */
export function kitOf(stage: SummonStage): PalmKit {
	let kit = kits.get(stage);
	if (!kit) {
		kit = palmKit(stage);
		kits.set(stage, kit);
	}
	return kit;
}
