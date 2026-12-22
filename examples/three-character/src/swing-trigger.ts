// The Trigger controls: play the effect all the time, or one pass for each
// swing of the point it follows.
import type { Point } from "@genavfx/combat";
import { sampleRate, sinceSwing, swingStarts } from "./swing-detection";

const el = <E extends HTMLElement>(id: string) =>
	document.getElementById(id) as E;
const onSwing = "On swing";

export class SwingTrigger {
	private readonly mode = el<HTMLSelectElement>("trigger");
	private readonly speed = el<HTMLInputElement>("swing-speed");
	/** Swing times of the current clip. Undefined until the clip is scanned. */
	private starts?: number[];

	/** `changed` runs after the user changes one of the controls. */
	constructor(changed: () => void) {
		this.mode.onchange = () => {
			this.reveal();
			changed();
		};
		this.speed.oninput = () => {
			this.reset();
			changed();
		};
		this.reveal();
	}

	/** Whether the effect waits for a swing. */
	get active(): boolean {
		return this.mode.value === onSwing;
	}

	/** Switch to one pass per swing, as when a weapon is picked up. */
	enable(): void {
		this.mode.value = onSwing;
		this.reveal();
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
			this.starts = swingStarts(path, sampleRate, this.speed.valueAsNumber);
		}
		return sinceSwing(this.starts, time, length, pass);
	}

	private reveal(): void {
		el("swing").hidden = !this.active;
	}
}
