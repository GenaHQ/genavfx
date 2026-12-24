// The Weapon section of the panel: import a prop, choose the hand that holds it
// and fit its size, held point and rotation.
import type { Object3D, Scene } from "three";
import { type Grip, HeldWeapon } from "./held-weapon";
import { parse, release } from "./load-character";
import type { Triple } from "./weapon-grip";

/** `moved` needs a redraw. The other two also change what an effect can follow. */
export type WeaponChange = "equipped" | "removed" | "moved";

const el = <E extends HTMLElement = HTMLInputElement>(id: string) =>
	document.getElementById(id) as E;
const axes = ["x", "y", "z"] as const;
const sliders = [
	"weapon-size",
	...axes.flatMap((axis) => [`grip-${axis}`, `turn-${axis}`]),
];

export class WeaponPanel {
	private weapon?: HeldWeapon;
	private hands = new Map<string, Object3D>();
	private revision = 0;
	private readonly handList = el<HTMLSelectElement>("hand");

	constructor(
		private readonly scene: Scene,
		private readonly changed: (change: WeaponChange) => void,
		report: (error: unknown) => void,
	) {
		el("weapon").onchange = async () => {
			const input = el("weapon");
			const file = input.files?.[0];
			input.value = "";
			if (!file) return;
			const ticket = ++this.revision;
			try {
				const source = await parse(await file.arrayBuffer());
				if (ticket !== this.revision) return release(source.scene);
				let next: HeldWeapon;
				try {
					if (!this.hands.size)
						throw Error("The character has no hand bone to hold a weapon.");
					next = new HeldWeapon(source, file.name);
				} catch (error) {
					release(source.scene);
					throw error;
				}
				this.drop();
				this.weapon = next;
				this.scene.add(next.root);
				this.write(next.rest);
				el("grip").hidden = false;
				this.hold();
				this.changed("equipped");
			} catch (error) {
				if (ticket === this.revision) report(error);
			}
		};
		el("unequip").onclick = () => {
			this.revision++;
			this.drop();
			this.changed("removed");
		};
		this.handList.onchange = () => {
			this.hold();
			this.changed("moved");
		};
		for (const id of sliders)
			el(id).oninput = () => {
				this.weapon?.set(this.read());
				this.changed("moved");
			};
	}

	/** The node at the weapon's far end, while a weapon is held. */
	get tip(): Object3D | undefined {
		return this.weapon?.tip;
	}

	/** Give the weapon to a new character. Without a hand bone it is removed. */
	setHands(hands: Map<string, Object3D>): void {
		this.hands = hands;
		if (hands.size) this.hold();
		else this.drop();
	}

	/** Call after the skeleton is posed and before the effect is drawn. */
	update(): void {
		this.weapon?.update();
	}

	dispose(): void {
		this.revision++;
		this.drop();
	}

	private hold() {
		if (!this.weapon) return;
		const keep = this.handList.value;
		this.handList.replaceChildren(
			...[...this.hands.keys()].map((name) => new Option(name)),
		);
		if (this.hands.has(keep)) this.handList.value = keep;
		const hand = this.hands.get(this.handList.value);
		if (hand) this.weapon.hold(hand);
	}

	private drop() {
		if (this.weapon) release(this.weapon.root);
		this.weapon = undefined;
		el("grip").hidden = true;
	}

	private read(): Grip {
		const triple = (prefix: string) =>
			axes.map((axis) => el(`${prefix}-${axis}`).valueAsNumber) as Triple;
		return {
			size: el("weapon-size").valueAsNumber,
			point: triple("grip"),
			turn: triple("turn"),
		};
	}

	private write({ size, point, turn }: Grip) {
		el("weapon-size").value = String(size);
		for (const [index, axis] of axes.entries()) {
			el(`grip-${axis}`).value = String(point[index]);
			el(`turn-${axis}`).value = String(turn[index]);
		}
	}
}
