import {
	AttachedEmitter,
	type MountPose,
	type ParticleSource,
} from "./attached-emitter";
import type {
	ParticleStage,
	PlayOptions,
	TrailOptions,
	Triple,
} from "./particles";

/** Options of `LinkEmitter`. */
export interface LinkEmitterOptions
	extends Omit<PlayOptions, "position" | "normal" | "rotation"> {
	/** Arcs between the two points, 1–16. Each one moves an effect of its own. Defaults to 3. */
	strands?: number;
	/** Height of an arc as a share of the distance between the points, 0–2. 0 gives straight lines. Defaults to 0.3. */
	bulge?: number;
	/** Speed of the effects along their arcs in m/s, above 0. Defaults to 5. */
	speed?: number;
	/** Turns of the arcs about the line between the points per second. Defaults to 0.15. */
	twist?: number;
	/** Also draw a ribbon behind every effect. Each strand takes one of the 64 trails of a stage. */
	trail?: TrailOptions;
}

interface Bead {
	emitter: AttachedEmitter;
	pose: {
		position: [number, number, number];
		rotation: [number, number, number, number];
	};
	share: number;
}

const finite = (point: Triple | null | undefined): point is Triple =>
	!!point && point.every(Number.isFinite);

/**
 * Draws a link between two moving points, such as a magnet and what it pulls. A few looping effects travel
 * from the first point to the second on arcs that bulge away from the line between them, again and again. An
 * effect that leaves particles while it moves (`perMeter`), such as `magnet-arcs`, traces the arcs whatever the
 * distance. +Y of the effect points along the arc.
 *
 * The points are plain world positions. Whether there is a link, and how strong it is, are decisions of the host.
 */
export class LinkEmitter {
	/** `bulge`, `speed` and `twist` can be changed while the link runs. */
	readonly options: LinkEmitterOptions;
	private readonly beads: Bead[] = [];
	private linked = false;
	private phase = 0;
	private angle = 0;
	private upright = false;

	/**
	 * @param effect Id or document of a looping effect.
	 * @throws RangeError for options outside their ranges.
	 */
	constructor(
		stage: Pick<ParticleStage, "play" | "trail">,
		effect: ParticleSource,
		options: LinkEmitterOptions = {},
	) {
		const {
			strands = 3,
			bulge = 0.3,
			speed = 5,
			twist = 0.15,
			seed,
			...play
		} = options;
		if (!Number.isInteger(strands) || strands < 1 || strands > 16)
			throw RangeError("strands must be 1–16");
		if (!(bulge >= 0 && bulge <= 2)) throw RangeError("bulge must be 0–2");
		if (!(speed > 0 && Number.isFinite(speed)))
			throw RangeError("speed must be above 0");
		if (!Number.isFinite(twist)) throw RangeError("twist must be finite");
		this.options = { ...options };
		for (let i = 0; i < strands; i++) {
			const bead: Bead = {
				pose: { position: [0, 0, 0], rotation: [0, 0, 0, 1] },
				share: 0,
				emitter: new AttachedEmitter(
					stage,
					effect,
					(): MountPose | null => (this.linked ? bead.pose : null),
					{ ...play, seed: seed === undefined ? undefined : seed + i },
				),
			};
			this.beads.push(bead);
		}
	}

	/**
	 * Move the effects along their arcs. Call once per frame before `ParticleStage.update`.
	 * @param seconds Time since the last call, in the time of the stage. 0 keeps the effects where they are.
	 * @param from World position where the arcs start, or `null` while there is no link.
	 * @param to World position where they end, or `null` while there is no link.
	 */
	update(seconds: number, from: Triple | null, to: Triple | null): void {
		this.linked = finite(from) && finite(to) && this.pose(seconds, from, to);
		for (const bead of this.beads) bead.emitter.update();
	}

	/** Place every bead on its arc. Returns false for points that coincide. */
	private pose(seconds: number, from: Triple, to: Triple): boolean {
		const { bulge = 0.3, speed = 5, twist = 0.15 } = this.options;
		const count = this.beads.length;
		const dx = to[0] - from[0];
		const dy = to[1] - from[1];
		const dz = to[2] - from[2];
		const distance = Math.hypot(dx, dy, dz);
		if (!(distance > 1e-6 && Number.isFinite(distance))) return false;
		const step = Number.isFinite(seconds) ? Math.max(seconds, 0) : 0;
		// Length of a shallow arc of this height.
		const length = distance * (1 + (8 / 3) * bulge * bulge);
		const advance = (speed * step) / length;
		this.phase = (this.phase + advance) % 1;
		this.angle = (this.angle + twist * step) % 1;
		const ax = dx / distance;
		const ay = dy / distance;
		const az = dz / distance;
		// Two directions across the line. The arcs bulge between them.
		const upright = Math.abs(ay) > 0.9;
		let ux = upright ? 0 : -az;
		let uy = upright ? az : 0;
		let uz = upright ? -ay : ax;
		const size = Math.hypot(ux, uy, uz);
		ux /= size;
		uy /= size;
		uz /= size;
		const vx = ay * uz - az * uy;
		const vy = az * ux - ax * uz;
		const vz = ax * uy - ay * ux;
		// The frame across a steep line is another one, so the arcs jump there.
		const turned = upright !== this.upright;
		this.upright = upright;
		for (const [i, bead] of this.beads.entries()) {
			const share = (this.phase + i / count) % 1;
			// Back at the start: that is a jump, not a way to travel.
			if (turned || advance >= 1 || share < bead.share) bead.emitter.reset();
			bead.share = share;
			const around = (this.angle + i / count) * Math.PI * 2;
			const c = Math.cos(around);
			const s = Math.sin(around);
			const nx = ux * c + vx * s;
			const ny = uy * c + vy * s;
			const nz = uz * c + vz * s;
			const out = 4 * bulge * distance * share * (1 - share);
			const lean = 4 * bulge * distance * (1 - 2 * share);
			bead.pose.position[0] = from[0] + dx * share + nx * out;
			bead.pose.position[1] = from[1] + dy * share + ny * out;
			bead.pose.position[2] = from[2] + dz * share + nz * out;
			// Direction of travel, and the shortest rotation from +Y to it.
			let tx = dx + nx * lean;
			let ty = dy + ny * lean;
			let tz = dz + nz * lean;
			const reach = Math.hypot(tx, ty, tz);
			tx /= reach;
			ty /= reach;
			tz /= reach;
			const w = 1 + ty;
			const norm = Math.hypot(tz, tx, w);
			const q = bead.pose.rotation;
			q[0] = w < 1e-6 ? 1 : tz / norm;
			q[1] = 0;
			q[2] = w < 1e-6 ? 0 : -tx / norm;
			q[3] = w < 1e-6 ? 0 : w / norm;
		}
		return true;
	}

	/** Change the energy of every arc, 0–8. At 0 nothing is emitted. */
	setStrength(strength: number): void {
		for (const bead of this.beads) bead.emitter.setStrength(strength);
		this.options.strength = strength;
	}
	/** Emit again after `stop`. */
	start(): void {
		for (const bead of this.beads) bead.emitter.start();
	}
	/** Stop emitting until `start`. Living particles finish. */
	stop(): void {
		for (const bead of this.beads) bead.emitter.stop();
	}
	/** Call after both points jumped: a teleport, a respawn or a replay seek. */
	reset(): void {
		for (const bead of this.beads) bead.emitter.reset();
	}
	/** End for good and let living particles finish. The link cannot be used afterwards. */
	release(): void {
		for (const bead of this.beads) bead.emitter.release();
	}
	/** Remove the effects and their particles at once. Safe to call more than once. */
	dispose(): void {
		for (const bead of this.beads) bead.emitter.dispose();
	}
}
