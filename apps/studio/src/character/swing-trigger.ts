// Plays one pass of the effect for each swing of the point it follows.
import type { Point } from "@genavfx/combat";
import { sampleRate, sinceSwing, swingStarts } from "./swing-detection";

export class SwingTrigger {
	/** Swing times of the current clip. Undefined until the clip is scanned. */
	private starts?: number[];

	/** `speed` is how fast the point must move, in units a second. */
	constructor(private speed: number) {}

	setSpeed(speed: number): void {
		this.speed = speed;
		this.reset();
	}

	/** Forget the scan. Call when the clip, the followed point or its path changes. */
	reset(): void {
		this.starts = undefined;
	}

	/**
	 * Seconds into an effect that lasts `pass` seconds, at `time` in a clip that
	 * is `length` seconds long, or undefined while no swing is recent enough.
	 * `pointAt` poses the clip at a time and returns the followed point. It is
	 * called for the whole clip on the first call after `reset`.
	 */
	phase(
		time: number,
		length: number,
		pass: number,
		pointAt: (seconds: number) => Point,
	): number | undefined {
		if (!this.starts) {
			const path: Point[] = [];
			for (let i = 0; i / sampleRate < length; i++)
				path.push(pointAt(i / sampleRate));
			this.starts = swingStarts(path, sampleRate, this.speed);
		}
		return sinceSwing(this.starts, time, length, pass);
	}
}
