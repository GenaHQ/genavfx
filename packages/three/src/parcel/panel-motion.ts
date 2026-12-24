import { Matrix4, Quaternion, Vector3 } from "three";
import { seeded } from "../temporal/temporal-effect";
import { tape } from "./panel-material";

/** Panels of one box: four walls, a flap on each of them, and the bottom. */
export const panelsPerBox = 9;
/** Random numbers of a wall: time, way out, way up, side, three for the turn. */
const randoms = 7;
const up = new Vector3(0, 1, 0);

const matrix = new Matrix4();
const step = new Matrix4();
const wall = new Matrix4();
const turn = new Quaternion();
const spin = new Quaternion();
const axis = new Vector3();
const middle = new Vector3();
const out = new Vector3();
const place = new Vector3();
const scale = new Vector3();
const local = new Vector3();

const share = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (value: number) => {
	const t = share(value);
	return t * t * (3 - 2 * t);
};
/** Fast at first, a little too far, then back. */
const overshoot = (value: number, over: number) => {
	const t = share(value) - 1;
	return 1 + t * t * ((over + 1) * t + over);
};
/** Falls on the floor and bounces twice. */
const drop = (value: number) => {
	const t = share(value);
	if (t < 0.55) return (t / 0.55) ** 2;
	if (t < 0.82) return 1 - 0.09 * (1 - ((t - 0.685) / 0.135) ** 2);
	return 1 - 0.022 * (1 - ((t - 0.91) / 0.09) ** 2);
};

/** Where the next panel goes. Kept here, so that a frame creates nothing. */
let target: Float32Array<ArrayBufferLike> = new Float32Array();
let cursor = 0;
/** Write the matrix, scaled to a panel. */
function store(width: number, height: number, thickness: number) {
	matrix.scale(scale.set(width, height, thickness)).toArray(target, cursor);
	cursor += 16;
}
function describe(
	width: number,
	height: number,
	thickness: number,
	kind: number,
) {
	target[cursor++] = width;
	target[cursor++] = height;
	target[cursor++] = thickness;
	target[cursor++] = kind;
}

/** One box that opens. All of it is a function of its age, so any age can be shown in any order. */
export class PanelBox {
	/** Seconds since the start. Negative for a free place. */
	age = -1;
	/** The box folds down flat instead of letting its panels go. */
	folds = false;
	private readonly position = new Vector3();
	/** From the frame of the panels, whose opening side is +Y, to the world. */
	private readonly rotation = new Quaternion();
	/** Width, height and depth in that frame. */
	private readonly size = new Vector3();
	private readonly random = new Float32Array(4 * randoms);

	/** @param extent Width, height and depth of a closed box in its own frame. */
	constructor(
		private readonly extent: Vector3,
		private readonly thickness: number,
	) {}

	/**
	 * Start at age 0.
	 * @param direction World direction of the side that opens first.
	 */
	start(
		position: Vector3,
		rotation: Quaternion,
		direction: Vector3,
		seed: number,
		folds: boolean,
	): void {
		this.age = 0;
		this.folds = folds;
		this.position.copy(position);
		const next = seeded(seed);
		for (let i = 0; i < this.random.length; i++) this.random[i] = next();
		// The side of the box that looks most into the direction becomes the top.
		local.copy(direction).applyQuaternion(turn.copy(rotation).invert());
		const x = Math.abs(local.x);
		const y = Math.abs(local.y);
		const z = Math.abs(local.z);
		const { extent } = this;
		if (x > y && x > z) {
			axis.set(Math.sign(local.x), 0, 0);
			this.size.set(extent.y, extent.x, extent.z);
		} else if (z > y) {
			axis.set(0, 0, Math.sign(local.z));
			this.size.set(extent.x, extent.z, extent.y);
		} else {
			axis.set(0, local.y < 0 ? -1 : 1, 0);
			this.size.copy(extent);
		}
		// Quarter turns keep the sides on the axes of the box. A half turn needs an axis of its own.
		if (axis.y < 0) turn.set(1, 0, 0, 0);
		else turn.setFromUnitVectors(up, axis);
		this.rotation.copy(rotation).multiply(turn);
	}
	/** Width, height, thickness and tape of every panel, which do not change while the box opens. */
	describe(into: Float32Array, offset: number): void {
		const { x: w, y: h, z: d } = this.size;
		const t = this.thickness;
		target = into;
		cursor = offset;
		for (let i = 0; i < 4; i++) {
			const wide = i % 2 === 0;
			describe(wide ? w - 2 * t : d, h, t, wide ? tape.none : tape.end);
			const width = (wide ? w : d) - 2 * t;
			describe(width, this.flap(wide), t, wide ? tape.seam : tape.none);
		}
		describe(w - 2 * t, d - 2 * t, t, tape.none);
	}
	/** Write a matrix for every panel. */
	write(into: Float32Array, offset: number, duration: number): void {
		const x = this.age / duration;
		const { x: w, y: h, z: d } = this.size;
		const t = this.thickness;
		const unit = (this.extent.x + this.extent.y + this.extent.z) / 3;
		const size = this.sizeAt(x);
		target = into;
		cursor = offset;
		for (let i = 0; i < 4; i++) {
			const wide = i % 2 === 0;
			// The flaps open one after the other, then the walls follow.
			const flapAt = (x - (wide ? 0 : 0.07) - this.pick(i, 0) * 0.025) / 0.34;
			const wallAt = this.folds
				? (x - 0.2 - 0.05 * i) / 0.42
				: (x - 0.17 - 0.09 * this.pick(i, 0)) / 0.5;
			const lean = this.folds
				? drop(wallAt) * (Math.PI / 2)
				: smooth(wallAt) * (1.35 + 0.35 * this.pick(i, 1));
			const reach = 2.35 + 0.35 * this.pick(i, 2);
			let swing = -Math.PI / 2 + overshoot(flapAt, 1.6) * reach;
			// Flat on the floor in the end, in line with the wall.
			if (this.folds) swing += (Math.PI / 2 - reach) * smooth((x - 0.3) / 0.35);

			// The hinge of the wall at its lower outer edge, with +Z outward.
			turn.setFromAxisAngle(up, (i * Math.PI) / 2);
			out.set(0, 0, 1).applyQuaternion(turn);
			place.copy(out).multiplyScalar((wide ? d : w) / 2);
			if (this.folds) place.multiplyScalar(size);
			place.y = -h / 2;
			spin.setFromAxisAngle(axis.set(1, 0, 0), lean);
			turn.multiply(spin);
			middle.set(0, (h / 2) * size, 0).applyQuaternion(turn);
			middle.add(place);
			// Into the world, where the wall flies on by itself.
			turn.premultiply(this.rotation);
			middle.applyQuaternion(this.rotation).add(this.position);
			if (!this.folds) {
				const flight = Math.max(
					0,
					this.age - (0.24 + 0.09 * this.pick(i, 0)) * duration,
				);
				out.applyQuaternion(this.rotation);
				const soft = flight * (flight / (flight + 0.08));
				middle.addScaledVector(
					out,
					soft * unit * (1.15 + 0.7 * this.pick(i, 1)),
				);
				middle.y +=
					unit * (soft * (0.9 + 0.9 * this.pick(i, 2)) - 2.7 * flight * flight);
				axis.set(
					this.pick(i, 4) - 0.5,
					this.pick(i, 5) - 0.5,
					this.pick(i, 6) - 0.5,
				);
				out.cross(up).multiplyScalar(-0.9);
				axis.add(out).normalize();
				spin.setFromAxisAngle(axis, soft * (2.4 + 2.6 * this.pick(i, 3)));
				turn.premultiply(spin);
			}
			matrix.copy(wall.compose(middle, turn, scale.set(1, 1, 1)));
			local.set(0, 0, -t / 2);
			this.shift(local, size);
			store((wide ? w - 2 * t : d) * size, h * size, t * size);

			// The flap on its upper edge. The short ones lie below the long ones.
			const length = this.flap(wide);
			matrix.copy(wall);
			local.set(0, h / 2 - (wide ? 0 : t), 0);
			this.shift(local, size);
			matrix.multiply(step.makeRotationX(swing));
			local.set(0, length / 2, -t / 2);
			this.shift(local, size);
			store(((wide ? w : d) - 2 * t) * size, length * size, t * size);
		}
		this.writeBottom(size, duration, unit);
		store((w - 2 * t) * size, (d - 2 * t) * size, t * size);
	}

	/** A random number of a wall. */
	private pick(wall: number, n: number): number {
		return this.random[wall * randoms + n];
	}
	private writeBottom(size: number, duration: number, unit: number) {
		spin.setFromAxisAngle(axis.set(1, 0, 0), Math.PI / 2);
		turn.copy(this.rotation).multiply(spin);
		middle
			.set(0, -this.size.y / 2, 0)
			.applyQuaternion(this.rotation)
			.add(this.position);
		if (!this.folds) {
			const flight = Math.max(0, this.age - 0.3 * duration);
			out.set(0, -1, 0).applyQuaternion(this.rotation);
			middle.addScaledVector(out, flight * unit * 0.5);
			middle.y -= unit * 1.6 * flight * flight;
			axis.set(this.random[4] - 0.5, 0.2, this.random[5] - 0.5).normalize();
			turn.premultiply(spin.setFromAxisAngle(axis, flight * 1.8));
		}
		matrix.compose(middle, turn, scale.set(1, 1, 1));
		local.set(0, 0, -this.thickness / 2);
		this.shift(local, size);
	}
	/** Move the matrix along its own axes. */
	private shift(by: Vector3, size: number) {
		matrix.multiply(
			step.makeTranslation(by.x * size, by.y * size, by.z * size),
		);
	}
	private flap(wide: boolean): number {
		const { x: w, z: d } = this.size;
		return wide ? d / 2 - this.thickness * 0.2 : Math.min(w, d) * 0.42;
	}
	private sizeAt(x: number): number {
		return 1 - smooth((x - 0.74) / 0.26);
	}
}
