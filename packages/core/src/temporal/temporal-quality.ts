/** Detail of the temporal effects. `off` shows nothing. */
export type TemporalQuality = "off" | "low" | "medium" | "high";

const shares: Readonly<Record<TemporalQuality, number>> = {
	off: 0,
	low: 0.4,
	medium: 0.7,
	high: 1,
};
/**
 * Share of the particles that a quality keeps.
 * @throws RangeError for an unknown name.
 */
export function densityOf(quality: TemporalQuality): number {
	const share = shares[quality];
	if (share === undefined) throw RangeError(`Unknown quality ${quality}`);
	return share;
}
