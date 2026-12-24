// The weapon in a character's hand: which hand holds it and how it is gripped.
import type { Object3D, Scene } from "three";
import { type Grip, HeldWeapon } from "./held-weapon";
import { release, type Source } from "./load-character";

/** What the Weapon section shows while a weapon is held. */
export interface WeaponState {
	hands: string[];
	hand: string;
	grip: Grip;
}

export class WeaponHolder {
	private weapon?: HeldWeapon;
	private grip?: Grip;
	private hands = new Map<string, Object3D>();
	/** Kept after the weapon is gone, so the next one goes to the same hand. */
	private hand = "";

	constructor(private readonly scene: Scene) {}

	get state(): WeaponState | undefined {
		return (
			this.grip && {
				hands: [...this.hands.keys()],
				hand: this.hand,
				grip: this.grip,
			}
		);
	}

	/** The node at the weapon's far end, while a weapon is held. */
	get tip(): Object3D | undefined {
		return this.weapon?.tip;
	}

	/** Hold a parsed model instead of the current weapon. A model that cannot be
	 * held is released, and the current weapon stays. */
	take(source: Source, name: string): void {
		let next: HeldWeapon;
		try {
			if (!this.hands.size)
				throw Error("The character has no hand bone to hold a weapon.");
			next = new HeldWeapon(source, name);
		} catch (error) {
			release(source.scene);
			throw error;
		}
		this.drop();
		this.weapon = next;
		this.grip = next.rest;
		this.scene.add(next.root);
		this.hold(this.hand);
	}

	drop(): void {
		if (this.weapon) release(this.weapon.root);
		this.weapon = this.grip = undefined;
	}

	/** Move the weapon to this hand, or to the first one if there is no such hand. */
	hold(name: string): void {
		if (!this.weapon) return;
		this.hand = this.hands.has(name) ? name : [...this.hands.keys()][0];
		const bone = this.hands.get(this.hand);
		if (bone) this.weapon.hold(bone);
	}

	fit(grip: Grip): void {
		if (!this.weapon) return;
		this.grip = grip;
		this.weapon.set(grip);
	}

	/** Give the weapon to a new character. Without a hand bone it is removed. */
	setHands(hands: Map<string, Object3D>): void {
		this.hands = hands;
		if (hands.size) this.hold(this.hand);
		else this.drop();
	}

	/** Call after the skeleton is posed and before the effect is drawn. */
	update(): void {
		this.weapon?.update();
	}
}
