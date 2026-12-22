const levels = ["Low", "Medium", "High", "Ultra"] as const;
/** Detail tier. `Auto` starts at Ultra and follows measured frame times. */
export type Quality = (typeof levels)[number] | "Auto";
/** Quality tier and budgets accepted by `Runtime.configure`. All numeric fields are integers. */
export interface QualityPolicy {
	/** Fixed tier or `Auto`. Defaults to `Ultra`. */
	quality: Quality;
	/** Frame rate that `Auto` aims for, from 1 to 240. Defaults to 60. */
	targetFPS: number;
	/** Cap on generated particles across all instances, from 0 to 512000. Defaults to 512000. */
	maxParticles: number;
	/** Cap on instances that generate packets per update, from 1 to 256. Defaults to 256. */
	maxActiveEffects: number;
	/** Draw budget for the effect batches, at least 1. A value of 1 disables particles. Defaults to 2. */
	maxDrawCalls: number;
}
/** Camera used by `Runtime.setView` for culling and level of detail. */
export interface View {
	/** Column-major WebGL projection × view matrix with 16 elements. */
	matrix: Float32Array;
	/** Camera world X. */
	x: number;
	/** Camera world Y. */
	y: number;
	/** Camera world Z. */
	z: number;
	/** Viewport height in physical pixels. */
	height: number;
}

/** Check a complete policy. Throws RangeError for an unknown tier or a number outside its range. */
export function validate(policy: QualityPolicy) {
	const { quality, targetFPS, maxParticles, maxActiveEffects, maxDrawCalls } =
		policy;
	if (quality !== "Auto" && !levels.includes(quality))
		throw RangeError("Unknown quality");
	for (const [name, value, min, max] of [
		["targetFPS", targetFPS, 1, 240],
		["maxParticles", maxParticles, 0, 512000],
		["maxActiveEffects", maxActiveEffects, 1, 256],
		["maxDrawCalls", maxDrawCalls, 1, Number.MAX_SAFE_INTEGER],
	] as const)
		if (!Number.isSafeInteger(value) || value < min || value > max)
			throw RangeError(`Invalid ${name}`);
}

// Track elapsed pressure, not frame counts, so slow devices can react promptly.
/** Tracks frame times and selects the global tier. Used internally by `Runtime`. */
export class QualityController {
	/** Current tier index from 0 (Low) to 3 (Ultra). */
	tier = 3;
	/** Smoothed frame time in milliseconds, weighting the latest sample at 10%. Zero before the first sample. */
	frameMs = 0;
	private pressure = 0;
	private recovery = 0;
	private cooldown = 0;
	/** Name of the current tier. */
	get level() {
		return levels[this.tier];
	}
	/** Select a tier and clear the timing history. `Auto` starts at Ultra. */
	reset(quality: Quality) {
		this.tier = quality === "Auto" ? 3 : levels.indexOf(quality);
		this.pressure = this.recovery = this.cooldown = this.frameMs = 0;
	}
	/**
	 * Record a frame time in milliseconds. Under `Auto`, 500 ms above 118% of the target interval lowers the tier and
	 * 2.5 seconds at or below 104% raises it, followed by a one-second cooldown.
	 * @returns Whether the tier changed. Zero and values over 1000 are ignored.
	 * @throws RangeError if negative or not finite.
	 */
	sample(ms: number, policy: QualityPolicy) {
		if (!Number.isFinite(ms) || ms < 0)
			throw RangeError("Expected nonnegative frame duration");
		if (ms === 0 || ms > 1000) return false;
		this.frameMs = this.frameMs ? this.frameMs + (ms - this.frameMs) * 0.1 : ms;
		if (policy.quality !== "Auto") return false;
		if (this.cooldown > 0) {
			this.cooldown -= ms;
			return false;
		}
		const ratio = (this.frameMs * policy.targetFPS) / 1000;
		this.pressure = ratio > 1.18 ? this.pressure + ms : 0;
		this.recovery = ratio <= 1.04 ? this.recovery + ms : 0;
		if (this.pressure >= 500 && this.tier > 0) this.tier--;
		else if (this.recovery >= 2500 && this.tier < 3) this.tier++;
		else return false;
		this.pressure = this.recovery = 0;
		this.cooldown = 1000;
		return true;
	}
}
