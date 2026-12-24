// Copies the poses of lasting effects into the instance buffer. They run every frame and allocate nothing.
import { EXTRA, FORM, PLACE } from "./skill-pool";
import type {
	AuraPose,
	BeamPose,
	BoltPose,
	ConePose,
	FieldPose,
	GuardPose,
	SkillPoint,
	TelegraphPose,
} from "./skill-types";

const share = (value: number) => (value > 0 ? Math.min(1, value) : 0);
/** `Math.hypot` allocates in V8. */
const distance = (x: number, y: number, z: number) =>
	Math.sqrt(x * x + y * y + z * z);

/** Three coordinates and a number behind them. */
export function writePoint(
	data: Float32Array,
	offset: number,
	point: SkillPoint,
	fourth: number,
): void {
	data[offset] = point[0];
	data[offset + 1] = point[1];
	data[offset + 2] = point[2];
	data[offset + 3] = fourth;
}
export function writeCone(
	data: Float32Array,
	i: number,
	{ at, dir, power = 1 }: ConePose,
): boolean {
	writePoint(data, i + PLACE, at, dir);
	data[i + FORM + 3] = share(power);
	return true;
}
export function writeBeam(
	data: Float32Array,
	i: number,
	{ from, to, power = 1 }: BeamPose,
): boolean {
	writePoint(data, i + PLACE, from, 0);
	writePoint(data, i + EXTRA, to, 0);
	data[i + FORM + 2] = share(power);
	return true;
}
/** Length of the trail in widths of the body: blade, saw, spit, shard. */
const trails = [0, 1.7, 2.1, 3];
/** A longer step is a jump, not a flight. Meters. */
const jump = 5;
export function writeBolt(
	data: Float32Array,
	i: number,
	{ at, dir, spin }: BoltPose,
	first: boolean,
): boolean {
	const step = distance(
		at[0] - data[i + PLACE],
		at[1] - data[i + PLACE + 1],
		at[2] - data[i + PLACE + 2],
	);
	writePoint(data, i + PLACE, at, dir);
	data[i + FORM + 3] = spin ?? 0;
	data[i + EXTRA + 3] = spin === undefined ? 0 : 1;
	if (first || !(step < jump)) {
		data[i + FORM + 2] = 0;
		for (let k = 0; k < 3; k++) data[i + EXTRA + k] = at[k];
		return true;
	}
	data[i + FORM + 2] += step;
	// The end of the trail follows like a stone on a rope, so the trail bends when the flight does.
	const rope = trails[data[i + FORM]] * data[i + FORM + 1];
	const x = data[i + EXTRA] - at[0];
	const y = data[i + EXTRA + 1] - at[1];
	const z = data[i + EXTRA + 2] - at[2];
	const pull = Math.min(1, rope / Math.max(1e-6, distance(x, y, z)));
	data[i + EXTRA] = at[0] + x * pull;
	data[i + EXTRA + 1] = at[1] + y * pull;
	data[i + EXTRA + 2] = at[2] + z * pull;
	return true;
}
/** @returns False when the field has dried up. */
export function writeField(
	data: Float32Array,
	i: number,
	{ at, left }: FieldPose,
): boolean {
	writePoint(data, i + PLACE, at, 0);
	data[i + FORM + 2] = Math.max(0, left);
	return left > 0;
}
export function writeGuard(
	data: Float32Array,
	i: number,
	{ at, dir, whole, hit }: GuardPose,
): boolean {
	writePoint(data, i + PLACE, at, dir);
	data[i + FORM + 3] = share(hit);
	data[i + EXTRA] = share(whole);
	return true;
}
export function writeTelegraph(
	data: Float32Array,
	i: number,
	{ at, dir, progress, fixed }: TelegraphPose,
): boolean {
	writePoint(data, i + PLACE, at, dir);
	data[i + EXTRA] = share(progress);
	data[i + EXTRA + 1] = fixed ? 1 : 0;
	return true;
}
export function writeAura(
	data: Float32Array,
	i: number,
	{ at, power = 1 }: AuraPose,
): boolean {
	writePoint(data, i + PLACE, at, 0);
	data[i + FORM + 2] = share(power);
	return true;
}
