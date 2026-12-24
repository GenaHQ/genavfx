// What every demo of the playground provides.
import type { ParticleStage } from "@genavfx/core";
import type { Object3D } from "three";

/** Values of the controls. Demos read them every frame. */
export interface Settings {
	/** Degrees that the emitter direction is turned by. */
	direction: number;
	/** Multiplier of how fast the fixtures move. */
	speed: number;
	/** Share of a velocity given by the host that particles inherit, 0–1. */
	inherit: number;
	/** Strength of the looping effects, 0–3. */
	intensity: number;
	/** Seed of the first emitter. The others count on from it. */
	seed: number;
	/** Where the velocity of an emitter point comes from. */
	velocity: "body" | "derived" | "none";
}

/** A started demo. */
export interface Running {
	/** Move the fixtures by scaled seconds and update the emitters. Called before `ParticleStage.update`. */
	update(seconds: number): void;
	/** Put the fixtures back to the start without a streak. */
	reset(): void;
	/** Free the emitters and the fixtures. */
	dispose(): void;
	/** Number of attached emitters, counting each arc of a link. */
	emitters(): number;
	/** Buttons of this demo. */
	actions?: { label: string; run(): void }[];
}

export interface Demo {
	id: string;
	name: string;
	about: string;
	/** Where the camera stands and what it looks at. */
	camera: { from: [number, number, number]; at: [number, number, number] };
	start(stage: ParticleStage, scene: Object3D, settings: Settings): Running;
}
