import {
	BoxGeometry,
	Color,
	type ColorRepresentation,
	FrontSide,
	Group,
	type IUniform,
	NoBlending,
} from "three";
import { Facing, faceBack } from "./facing";
import {
	flatFragment,
	flatVertex,
	solidFragment,
	solidVertex,
} from "./fracture-shaders";
import { InstanceLayer } from "./instance-layer";
import {
	above,
	detailOf,
	type TemporalEffect,
	type TemporalEffectOptions,
	type TemporalPoint,
	type TemporalQuality,
	type TemporalStatistics,
} from "./temporal-effect";

/** Options of `FractureFront`. */
export interface FractureFrontOptions extends TemporalEffectOptions {
	/** Width of the ground in meters. Defaults to 6. */
	width?: number;
	/** Meters ahead of the front in which cracks open. Defaults to 7. */
	ahead?: number;
	/** Meters behind the front in which fragments fall out of sight. Defaults to 9. */
	behind?: number;
	/** Meters that a fragment has fallen at the end. Defaults to 7. */
	depth?: number;
	/** Largest side of a fragment in meters. Defaults to 0.8. */
	fragmentSize?: number;
	/** Color of the ground, for the fragments. */
	groundColor?: ColorRepresentation;
	/** Color of the edge and of the light in the cracks. */
	glowColor?: ColorRepresentation;
	dustColor?: ColorRepresentation;
}
/** Position of the front. */
export interface FractureState {
	/** Presentation time in seconds. Only the flicker of the glow uses it. */
	time: number;
	/** Distance of the front along the way in meters. It may shrink again. The pattern belongs to it. */
	distance: number;
	/** World position of the middle of the front on the ground. `null` hides the effect. */
	position: TemporalPoint | null;
	/** Direction in which the front advances. Defaults to −Z. */
	direction?: TemporalPoint;
	/** Presence of the effect, 0–1. Defaults to 1. */
	intensity?: number;
}

/**
 * Ground that breaks along a front: cracks open ahead of it, the edge glows, and fragments fall with dust behind it.
 * Everything is a function of the distance of the front. When the distance shrinks, the same fragments rise and close
 * the same cracks. Two draw calls from fixed pools, at any length of the way.
 */
export class FractureFront implements TemporalEffect {
	readonly object = new Group();
	private readonly facing = new Facing();
	private readonly flat: InstanceLayer;
	private readonly solid: InstanceLayer;
	private readonly uniforms: Record<string, IUniform>;
	private readonly span: number;
	private quality: TemporalQuality;
	private reduced: boolean;

	constructor(options: FractureFrontOptions = {}) {
		const ahead = above(options.ahead ?? 7, "ahead");
		const behind = above(options.behind ?? 9, "behind");
		this.span = ahead + behind;
		const { facing } = this;
		// Both layers read the same values.
		this.uniforms = {
			uCenter: { value: facing.center },
			uRight: { value: facing.right },
			uUp: { value: facing.up },
			uNormal: { value: facing.normal },
			uPhase: { value: 0 },
			uCell: { value: 0 },
			uSpan: { value: this.span },
			uBehind: { value: behind },
			uWidth: { value: above(options.width ?? 6, "width") },
			uTime: { value: 0 },
			uIntensity: { value: 1 },
			uDepth: { value: above(options.depth ?? 7, "depth") },
			uSize: { value: above(options.fragmentSize ?? 0.8, "fragmentSize") },
			uGround: { value: new Color(options.groundColor ?? "#8a7f73") },
			uGlow: { value: new Color(options.glowColor ?? "#7fd8ff") },
			uDust: { value: new Color(options.dustColor ?? "#cbbfae") },
		};
		const seed = options.seed ?? 1;
		this.flat = new InstanceLayer(
			{
				kinds: [{ count: 36 }, { count: 1, always: true }, { count: 26 }],
				uniforms: this.uniforms,
				vertex: flatVertex,
				fragment: flatFragment,
			},
			seed,
		);
		this.solid = new InstanceLayer(
			{
				kinds: [{ count: 44 }],
				uniforms: this.uniforms,
				solid: new BoxGeometry(1, 1, 1),
				material: {
					transparent: false,
					depthWrite: true,
					blending: NoBlending,
					side: FrontSide,
				},
				vertex: solidVertex,
				fragment: solidFragment,
			},
			(seed ^ 0x5bd1e995) >>> 0,
		);
		this.solid.mesh.renderOrder = 0;
		this.quality = options.quality ?? "high";
		this.reduced = options.reducedMotion ?? false;
		this.object.add(this.solid.mesh, this.flat.mesh);
		this.show(false);
		this.setQuality(this.quality);
	}
	/** Show the front at a distance. The distance may grow, shrink or jump. */
	update(state: FractureState): void {
		const { time, distance, position, intensity = 1 } = state;
		const level = Math.min(1, Math.max(0, intensity || 0));
		const { uniforms, facing, span } = this;
		const usable =
			position !== null &&
			Number.isFinite(distance) &&
			facing.place(position, state.direction ?? faceBack);
		this.show(usable && level > 0);
		if (!usable) return;
		// Large distances are split here, where numbers have 53 bits.
		const cell = Math.floor(distance / span);
		uniforms.uCell.value = ((cell % 64) + 64) % 64;
		uniforms.uPhase.value = distance - cell * span;
		uniforms.uTime.value = this.reduced ? 0 : time % 1000;
		uniforms.uIntensity.value = level;
	}
	setQuality(quality: TemporalQuality): void {
		const detail = detailOf(quality) * (this.reduced ? 0.5 : 1);
		this.quality = quality;
		this.flat.setDetail(detail);
		this.solid.setDetail(detail);
	}
	/** Half the parts and no flicker. */
	setReducedMotion(reduced: boolean): void {
		this.reduced = reduced;
		this.setQuality(this.quality);
	}
	rebase(offset: TemporalPoint): void {
		this.facing.rebase(offset);
	}
	reset(): void {
		this.show(false);
	}
	getStatistics(): TemporalStatistics {
		const sum = { instances: 0, drawCalls: 0, triangles: 0 };
		return this.flat.count(this.solid.count(sum));
	}
	dispose(): void {
		this.object.removeFromParent();
		this.flat.dispose();
		this.solid.dispose();
	}
	private show(visible: boolean) {
		this.flat.show(visible);
		this.solid.show(visible);
	}
}
