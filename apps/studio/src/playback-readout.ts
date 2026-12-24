/** The parts of a playback bar that change on every frame. A page hands them to
 * its engine, which writes to them directly, so playing renders no React. */
export interface PlaybackReadout {
	slider: HTMLInputElement;
	clock: HTMLElement;
}

/** Show `time` in a clip that lasts `length` seconds. */
export function showPlayback(
	{ slider, clock }: PlaybackReadout,
	time: number,
	length: number,
) {
	// The browser clamps the value to the range, so the range comes first.
	slider.max = String(length);
	slider.value = String(time);
	// The stylesheet fills the slider up to its thumb from this fraction.
	slider.style.setProperty("--played", String(time / length));
	clock.textContent = `${time.toFixed(2)} / ${length.toFixed(2)} s`;
}
