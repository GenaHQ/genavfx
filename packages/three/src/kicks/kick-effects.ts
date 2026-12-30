import { Group, type Mesh, type ShaderMaterial, Vector3 } from "three";
import { type FormStage, formStage } from "../summon/stage";
import { blackSun } from "./black-sun";
import { blazingOx } from "./blazing-ox";
import { dancingLion } from "./dancing-lion";
import { kiteStoop } from "./kite-stoop";
import { krakenGrip } from "./kraken-grip";
import { leapingCarp } from "./leaping-carp";
import { lotusGate } from "./lotus-gate";
import { noodleCyclone } from "./noodle-cyclone";
import { scorpionSting } from "./scorpion-sting";
import { stoneRam } from "./stone-ram";
import { swallowFlight } from "./swallow-flight";
import { tileWall } from "./tile-wall";
import { twinCobras } from "./twin-cobras";
import { umbrellaBloom } from "./umbrella-bloom";
import { widowsWeb } from "./widows-web";
import type { KickForm, KickMoment, KickName, MakeForm } from "./kick-form";

const makers: Record<KickName, MakeForm> = {
	"blazing-ox": blazingOx,
	"leaping-carp": leapingCarp,
	"kite-stoop": kiteStoop,
	"noodle-cyclone": noodleCyclone,
	"scorpion-sting": scorpionSting,
	"black-sun": blackSun,
	"swallow-flight": swallowFlight,
	"dancing-lion": dancingLion,
	"twin-cobras": twinCobras,
	"stone-ram": stoneRam,
	"tile-wall": tileWall,
	"widows-web": widowsWeb,
	"lotus-gate": lotusGate,
	"umbrella-bloom": umbrellaBloom,
	"kraken-grip": krakenGrip,
};
export const kickNames = Object.keys(makers) as KickName[];

/**
 * Creatures and other forms that carry a ball, a runner, a wall or a goal. The caller owns the clock: every frame
 * calls `begin` and then `draw` for each form that is there. A form that is not drawn is not seen.
 */
export class KickEffects {
	/** Add this to the scene. It must not be moved, turned or scaled. */
	readonly object = new Group();
	private readonly stage: FormStage;
	private readonly forms = new Map<string, KickForm>();

	/** `detail` is the share of the triangles that sculptures keep, from 0 to 1. */
	constructor({ detail = 1 }: { detail?: number } = {}) {
		this.stage = formStage(this.object, detail);
	}

	/** Sculpt forms before they are needed. The first time costs up to some tenths of a second for each. */
	prepare(name: KickName, key = 0): KickForm {
		const id = `${name} ${key}`;
		let form = this.forms.get(id);
		if (!form) {
			form = makers[name](this.stage);
			this.forms.set(id, form);
		}
		return form;
	}
	/** Start a frame. `clock` is in seconds. */
	begin(clock: number) {
		this.stage.begin({ clock, opacity: 1 });
	}
	/** Draw one moment. Give two forms of the same name in one frame different keys. */
	draw(name: KickName, moment: KickMoment, key = 0) {
		this.prepare(name, key)(moment);
	}
	/** Draw every prepared form once, out of sight, so that the first use does not wait for shaders. */
	warmUp(render: () => void) {
		const at = new Vector3(0, -40, 0),
			way = new Vector3(1, 0, 0);
		this.begin(0);
		for (const form of this.forms.values())
			form({
				act: "work",
				t: 0.5,
				clock: 0,
				at,
				way,
				path: (s) => new Vector3(s * 20, -40, 0),
			});
		render();
		this.begin(0);
	}
	/** Free the materials and the copies on the graphics card. */
	dispose() {
		this.object.traverse((child) => {
			const { geometry, material } = child as Mesh;
			geometry?.dispose();
			(material as ShaderMaterial | undefined)?.dispose();
		});
		this.object.removeFromParent();
		this.forms.clear();
	}
}
