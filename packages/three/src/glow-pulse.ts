import {
	Color,
	type ColorRepresentation,
	type Material,
	Mesh,
	type Object3D,
} from "three";

/** Options of `GlowPulse`. */
export interface GlowPulseOptions {
	/** Color of the glow. Defaults to a warm white. */
	color?: ColorRepresentation;
	/** Emissive intensity at the peak. Defaults to 0.8. */
	intensity?: number;
	/** Pulses per second. Defaults to 1. */
	frequency?: number;
	/** Seconds until the glow ends by itself. By default it runs until `dispose`. */
	duration?: number;
}

interface Emissive extends Material {
	emissive: Color;
	emissiveIntensity: number;
}
const glows = (material: Material): material is Emissive =>
	"emissive" in material;

/**
 * Pulsing highlight for the lit meshes under an object.
 *
 * Every mesh gets its own copy of its material while the glow lasts, so other objects that share the
 * material do not light up. `dispose` puts the original materials back.
 */
export class GlowPulse {
	private readonly swapped: {
		mesh: Mesh;
		original: Material | Material[];
		copies: Material[];
	}[] = [];
	private readonly glow: Color;
	private readonly base = new Map<Emissive, Color>();
	private time = 0;
	private readonly intensity: number;
	private readonly frequency: number;
	private readonly duration: number;

	/** Start the glow. Call `update` every frame. */
	constructor(object: Object3D, options: GlowPulseOptions = {}) {
		this.glow = new Color(options.color ?? "#fff1b8");
		this.intensity = options.intensity ?? 0.8;
		this.frequency = options.frequency ?? 1;
		this.duration = options.duration ?? Number.POSITIVE_INFINITY;
		object.traverse((child) => {
			if (!(child instanceof Mesh)) return;
			const original: Material | Material[] = child.material;
			const list = Array.isArray(original) ? original : [original];
			if (!list.some(glows)) return;
			const copies = list.map((material) => material.clone());
			for (const copy of copies)
				if (glows(copy)) {
					const light = copy.emissive
						.clone()
						.multiplyScalar(copy.emissiveIntensity);
					this.base.set(copy, light);
					copy.emissiveIntensity = 1;
				}
			child.material = Array.isArray(original) ? copies : copies[0];
			this.swapped.push({ mesh: child, original, copies });
		});
	}

	/**
	 * Advance by elapsed seconds.
	 * @returns False once `duration` has passed and the materials are restored.
	 */
	update(seconds: number): boolean {
		if (!this.swapped.length) return false;
		this.time += seconds;
		if (this.time >= this.duration) {
			this.dispose();
			return false;
		}
		const wave = 0.5 - 0.5 * Math.cos(this.time * this.frequency * 2 * Math.PI);
		const fade = Number.isFinite(this.duration)
			? Math.min(1, (4 * (this.duration - this.time)) / this.duration)
			: 1;
		for (const [material, light] of this.base)
			material.emissive
				.copy(this.glow)
				.multiplyScalar(wave * fade * this.intensity)
				.add(light);
		return true;
	}

	/** Restore the original materials and free the copies. Safe to call more than once. */
	dispose(): void {
		for (const { mesh, original, copies } of this.swapped) {
			// Leave a material that the host assigned in the meantime.
			const current = Array.isArray(mesh.material)
				? mesh.material[0]
				: mesh.material;
			if (current === copies[0]) mesh.material = original;
			for (const copy of copies) copy.dispose();
		}
		this.swapped.length = 0;
		this.base.clear();
	}
}
