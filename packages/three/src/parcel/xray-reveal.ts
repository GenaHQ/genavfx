import {
	type BufferGeometry,
	Color,
	type ColorRepresentation,
	type InstancedMesh,
	type Material,
	Matrix4,
	type Object3D,
	Sphere,
	Vector2,
	Vector3,
	Vector4,
} from "three";
import { above, share } from "../temporal/temporal-effect";
import { addLayer, type MaterialLayer } from "./material-patch";
import { type ParcelPoint, readPoint } from "./parcel-point";
import { editXray, xrayChunks } from "./xray-shader";

/** Options of `XrayReveal`. */
export interface XrayRevealOptions {
	/** Color of the rims and the ring. Defaults to a light blue. */
	rimColor?: ColorRepresentation;
	/** A higher power gives thinner rims. Defaults to 2.6. */
	rimPower?: number;
	/** Opacity of the glass away from its rims, 0–1. Defaults to 0.1. */
	bodyOpacity?: number;
	/**
	 * Most that dark print of the base color keeps while open, 0–1. The print of all layers adds up, so a deep pile
	 * wants less. Defaults to 0.5.
	 */
	printOpacity?: number;
	/** Width of the soft ring in meters. Defaults to 0.5. */
	edgeWidth?: number;
	/** Fade everything at once instead of a ring that travels. */
	reducedMotion?: boolean;
}

/** Seconds that opening and closing take. */
const opening = 0.8;
const closing = 0.45;
/** Share of the progress after which the ring has arrived. The bodies of the glass appear in the rest. */
const arrival = 0.7;
const smooth = (value: number) => value * value * (3 - 2 * value);
const bounds = new Sphere();
const matrix = new Matrix4();

/** What the reveal changes on a material of the host while it is open. */
interface Flags {
	transparent: boolean;
	depthWrite: boolean;
	forceSinglePass: boolean;
}

/**
 * Shows the inside of a pile. Patched materials turn to glass with bright rims behind a soft ring that grows from a
 * point. Dark print of the base color stays as a faint drawing.
 *
 * It adds no pass, no render target and no draw call. While it is closed the materials look and sort as before, and
 * opening compiles nothing.
 */
export class XrayReveal {
	private readonly center = new Vector3();
	private readonly shape: Vector4;
	private readonly state = new Vector3();
	private readonly layer: MaterialLayer;
	/** Every patched material with its own settings while the reveal is open. */
	private readonly materials = new Map<Material, Flags | null>();
	private readonly edge: number;
	private calm: boolean;
	private radius = 1;
	private shown = 0;
	private wanted = false;
	/** Something patched reaches beyond the radius, so the glass keeps its depth and its ring. */
	private partial = false;
	/** Look for that until the ring has arrived and a frame was drawn. */
	private watching = false;
	private drawn = false;
	/** Instanced meshes that were inside the radius when they were first drawn after `open`. */
	private inside = new WeakMap<Object3D, boolean>();

	/** @throws RangeError for a power or a width that is not above 0. */
	constructor(options: XrayRevealOptions = {}) {
		this.edge = above(options.edgeWidth ?? 0.5, "edgeWidth");
		this.calm = options.reducedMotion ?? false;
		this.shape = new Vector4(
			0,
			this.edge,
			above(options.rimPower ?? 2.6, "rimPower"),
			share(options.bodyOpacity ?? 0.1),
		);
		const print = share(options.printOpacity ?? 0.5);
		// Faint print shows while the ring moves as well, unless hardly anything of it is left.
		const least = print < 0.05 ? 0.22 : Math.min(0.22, print * 0.8);
		this.layer = {
			name: "xray",
			variant: "",
			uniforms: {
				uXrayCenter: { value: this.center },
				uXrayRim: { value: new Color(options.rimColor ?? "#a9e2ff") },
				uXrayShape: { value: this.shape },
				uXrayState: { value: this.state },
				uXrayPrint: { value: new Vector2(print, least) },
			},
			needs: xrayChunks,
			edit: editXray,
			draw: (material, object, geometry) =>
				this.sortDepth(material, object, geometry),
			release: (material) => {
				this.restore(material);
				this.materials.delete(material);
			},
		};
	}
	/** 0 closed, 1 fully open. */
	get progress(): number {
		return this.shown;
	}
	/**
	 * Patch a material of plain, instanced or batched meshes in place, best before its first frame. Repeating it is
	 * harmless. Other patches and an `onBeforeCompile` of the host keep working, also when they come later.
	 */
	patch(material: Material): void {
		addLayer(material, this.layer);
		if (this.materials.has(material)) return;
		this.materials.set(material, null);
		if (this.shown > 0) this.lend(material);
	}
	/**
	 * Start to open around a world point until `radius` meters are covered. A pile that lies inside all the way turns
	 * to glass. In a larger one the ring stays as the edge of a round window, and the glass shows its lines only. While
	 * it is open, another call moves the center at once. A place or a radius that is not usable does nothing.
	 */
	open(center: ParcelPoint, radius: number): void {
		if (!(radius > 0 && Number.isFinite(radius))) return;
		if (!readPoint(center, this.center)) return;
		this.radius = radius;
		this.wanted = this.watching = true;
		this.partial = this.drawn = false;
		this.inside = new WeakMap();
		this.show();
	}
	/** Fade everything at once, or let the ring travel again. The progress stays. */
	setReducedMotion(reduced: boolean): void {
		this.calm = reduced;
		this.show();
	}
	/** Start to close. */
	close(): void {
		this.wanted = false;
	}
	/** Advance by elapsed seconds, once per frame. */
	update(seconds: number): void {
		const goal = this.wanted ? 1 : 0;
		if (!(seconds > 0) || (this.shown === goal && !this.watching)) return;
		const before = this.shown;
		this.shown = this.wanted
			? Math.min(1, before + seconds / opening)
			: Math.max(0, before - seconds / closing);
		if (before === 0) for (const one of this.materials.keys()) this.lend(one);
		if (this.shown === 0)
			for (const one of this.materials.keys()) this.restore(one);
		if (this.shown === 0 || (this.drawn && this.arrived)) this.watching = false;
		this.show();
	}
	/**
	 * Close at once and let go of the materials. The added lines stay in their shaders without an effect, so that
	 * nothing compiles again, and end with `material.dispose()`. Safe to call more than once.
	 */
	dispose(): void {
		this.wanted = this.watching = false;
		this.shown = 0;
		this.show();
		for (const material of this.materials.keys()) this.restore(material);
		this.materials.clear();
	}

	/** Whether the ring has arrived, so that the glass may stop writing depth. */
	private get arrived(): boolean {
		return this.shown > arrival;
	}
	private show() {
		// Fast at first, so that a ring from deep inside shows without a wait.
		const left = Math.max(0, 1 - this.shown / arrival);
		const ring = 1 - left ** 1.35;
		const rest = smooth(Math.max(0, (this.shown - arrival) / (1 - arrival)));
		// The soft edge ends beyond the radius.
		this.shape.x = (this.radius + this.edge) * (this.calm ? 1 : ring);
		this.state.set(
			this.calm ? ring : this.shown > 0 ? 1 : 0,
			this.calm ? 0 : this.partial ? 1 : 1 - rest,
			this.partial ? 0 : rest,
		);
	}
	/** Blend while something shows. None of these flags is part of the shader that is already built. */
	private lend(material: Material) {
		const { transparent, depthWrite, forceSinglePass } = material;
		this.materials.set(material, { transparent, depthWrite, forceSinglePass });
		material.transparent = true;
		material.forceSinglePass = true;
	}
	private restore(material: Material) {
		const flags = this.materials.get(material);
		if (!flags) return;
		Object.assign(material, flags);
		this.materials.set(material, null);
	}
	/**
	 * Solid parts have to hide each other, and glass must not hide anything. So an object writes depth until all of it
	 * is glass.
	 */
	private sortDepth(
		material: Material,
		object: Object3D,
		geometry: BufferGeometry,
	) {
		const flags = this.materials.get(material);
		if (!flags) return;
		const inside = this.covers(object, geometry);
		this.drawn = true;
		if (this.watching && !inside) this.partial = true;
		material.depthWrite =
			flags.depthWrite && !(this.arrived && inside && !this.partial);
	}
	private covers(object: Object3D, geometry: BufferGeometry): boolean {
		if (!geometry.boundingSphere) geometry.computeBoundingSphere();
		const sphere = geometry.boundingSphere as Sphere;
		const mesh = object as InstancedMesh;
		if (!mesh.isInstancedMesh) {
			// A batched mesh knows a sphere around all of its parts once Three.js has culled it.
			bounds.copy(mesh.boundingSphere ?? sphere);
			return this.reaches(bounds.applyMatrix4(object.matrixWorld));
		}
		let inside = this.inside.get(object);
		if (inside === undefined) {
			inside = true;
			for (let i = 0; i < mesh.count && inside; i++) {
				mesh.getMatrixAt(i, matrix);
				matrix.premultiply(object.matrixWorld);
				inside = this.reaches(bounds.copy(sphere).applyMatrix4(matrix));
			}
			this.inside.set(object, inside);
		}
		return inside;
	}
	/** Whether the glass reaches over a sphere. A corner may stick into the soft edge. */
	private reaches({ center, radius }: Sphere): boolean {
		const far = center.distanceTo(this.center) + radius;
		return far <= this.radius + this.edge * 0.25;
	}
}
