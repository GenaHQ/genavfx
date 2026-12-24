import type { ParticleEffect, ParticleStage } from "@genavfx/core";
import { PanelBurst, StackRipple, XrayReveal } from "@genavfx/three/parcel";
import { ParticleView } from "@genavfx/three/particles";
import { MeshDepthMaterial, Vector3 } from "three";
import type { Pile } from "./pile";

const point = new Vector3();
const outward = new Vector3();
/** Meters around the middle that cover the whole pile, corners included. */
export const pileRadius = 2.8;

/** All parcel effects on one pile. */
export function createEffects(
	pile: Pile,
	stage: ParticleStage,
	reducedMotion: boolean,
) {
	const xray = new XrayReveal({ reducedMotion });
	const ripple = new StackRipple({ reducedMotion });
	const burst = new PanelBurst({ reducedMotion });
	const view = new ParticleView();
	// The shadow of the pile shakes with it.
	const shadow = new MeshDepthMaterial();
	xray.patch(pile.material);
	ripple.patch(pile.material);
	ripple.patch(shadow);
	pile.boxes.customDepthMaterial = shadow;
	burst.object.castShadow = true;
	pile.scene.add(burst.object, view.object);
	let steps: ParticleEffect | null = null;
	let walked = 0;

	const side = (index: number) => {
		pile.placeOf(index, point);
		outward.copy(point).normalize();
		const { x, y, z } = outward;
		// From the middle of the parcel to its surface.
		const reach = 0.52 / Math.max(Math.abs(x), Math.abs(y), Math.abs(z));
		return {
			position: point.addScaledVector(outward, reach).toArray(),
			normal: outward.toArray(),
		};
	};
	return {
		xray,
		ripple,
		burst,
		view,
		setReducedMotion(reduced: boolean) {
			for (const one of [xray, ripple, burst]) one.setReducedMotion(reduced);
		},
		/** Shake the pile from a parcel, away from the finger. */
		shake(index: number, strength = 0.08) {
			const { position, normal } = side(index);
			ripple.hit(position, {
				direction: [-normal[0], -normal[1], -normal[2]],
				strength,
			});
		},
		/** A parcel comes loose. */
		loosen(index: number, seed?: number) {
			const at = side(index);
			stage.play("cardboard-scraps", { ...at, seed });
			stage.play("tape-snap", { ...at, seed });
			this.shake(index, 0.06);
		},
		play(name: string, index: number, seed?: number) {
			stage.play(name, { ...side(index), seed });
		},
		/** Hearts above the pile, where they rise. */
		love(seed?: number) {
			stage.play("heart-puff", { position: [0, 1.65, 0.4], scale: 1.6, seed });
		},
		open(mode: "tumble" | "fold", seed?: number) {
			burst.play({ position: [0, 0, 0], direction: [0, 1, 0], mode, seed });
		},
		/** Walk around the pile. */
		get walking() {
			return steps !== null;
		},
		walk(on: boolean) {
			steps?.stop();
			steps = null;
			if (!on) return;
			walked = 0;
			steps = stage.play("paw-steps", {
				position: [0, -1.75, 2.9],
				scale: 1.3,
			});
		},
		update(seconds: number) {
			xray.update(seconds);
			ripple.update(seconds);
			burst.update(seconds);
			if (steps) {
				walked += seconds * 1.7;
				const angle = walked / 2.9;
				// The toes point along +Z of the effect, like the face of a glTF model.
				const turn = (angle + Math.PI / 2) / 2;
				steps.place(
					[Math.sin(angle) * 2.9, -1.745, Math.cos(angle) * 2.9],
					[0, Math.sin(turn), 0, Math.cos(turn)],
				);
			}
			stage.update(seconds);
			view.update(stage);
		},
		dispose() {
			steps = null;
			stage.clear();
			xray.dispose();
			ripple.dispose();
			burst.dispose();
			view.dispose();
			pile.boxes.customDepthMaterial = undefined;
			shadow.dispose();
		},
	};
}
/** The effects of `createEffects`. */
export type Effects = ReturnType<typeof createEffects>;
