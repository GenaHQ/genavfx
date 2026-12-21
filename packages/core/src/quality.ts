const levels = ["Low", "Medium", "High", "Ultra"] as const;
export type Quality = (typeof levels)[number] | "Auto";
export interface QualityPolicy {
	quality: Quality;
	targetFPS: number;
	maxParticles: number;
	maxActiveEffects: number;
	maxDrawCalls: number;
}
export interface View {
	matrix: Float32Array;
	x: number;
	y: number;
	z: number;
	height: number;
}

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
export class QualityController {
	tier = 3;
	frameMs = 0;
	private pressure = 0;
	private recovery = 0;
	private cooldown = 0;
	get level() {
		return levels[this.tier];
	}
	reset(quality: Quality) {
		this.tier = quality === "Auto" ? 3 : levels.indexOf(quality);
		this.pressure = this.recovery = this.cooldown = this.frameMs = 0;
	}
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
