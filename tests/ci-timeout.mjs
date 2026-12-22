// Hosted runners draw WebGL on the CPU, where one frame of a busy scene can take
// seconds and a click waits for the page to answer between frames. Browser
// tests wrap their timeouts in this so that a slow runner is not a failure.
export const patient = (milliseconds) =>
	process.env.CI ? milliseconds * 10 : milliseconds;
