// Record a page frame by frame, so that a clip is smooth on any machine.
//
// The clock of the page is paused and moved one step per picture. Everything that
// reads the time (the simulation, the cameras, the timers) then sees exactly one
// step between two pictures, however long a picture takes to draw and to save.
// Needs Chrome and ffmpeg on the PATH.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";

/** Timers fire on multiples of 16 ms, so one step is one drawn frame. */
const STEP = 16;
export const FPS = 60;
const FIRST_PORT = Number(process.env.CAPTURE_PORT ?? 4405);

export async function startRecorder() {
	const browser = await chromium.launch({
		channel: process.env.CI ? undefined : "chrome",
		args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"],
	});
	const servers = new Map();
	/** Uncaught errors of the pages. A clip of a broken page is not worth keeping. */
	const errors = [];

	/**
	 * Serve one app of the workspace and open a page of it with a clock we control.
	 * With `scale` the page is laid out smaller and drawn larger, for readable panels.
	 */
	async function open(root, path, [width, height], scale = 1) {
		if (!servers.has(root)) {
			const server = await createServer({
				root,
				logLevel: "error",
				server: { port: FIRST_PORT + servers.size, strictPort: true },
			});
			await server.listen();
			servers.set(root, server);
		}
		const { port } = servers.get(root).config.server;
		const page = await browser.newPage({
			viewport: { width: width / scale, height: height / scale },
			deviceScaleFactor: scale,
		});
		page.on("pageerror", (error) => errors.push(`${path}: ${error}`));
		await page.clock.install();
		await page.goto(`http://localhost:${port}${path}`, {
			waitUntil: "load",
			timeout: 120000,
		});
		await page.locator("canvas").first().waitFor({ timeout: 120000 });
		return page;
	}

	async function close() {
		await browser.close();
		for (const server of servers.values()) await server.close();
	}

	return { open, close, errors };
}

/** Resize the window until the canvas itself has the wanted size, and return its place. */
export async function fitCanvas(page, [width, height]) {
	const canvas = page.locator("canvas").first();
	for (let i = 0; i < 4; i++) {
		const box = await canvas.boundingBox();
		if (Math.round(box.width) === width && Math.round(box.height) === height)
			return { x: box.x, y: box.y, width, height, scale: 1 };
		const { width: w, height: h } = page.viewportSize();
		await page.setViewportSize({
			width: Math.round(w + width - box.width),
			height: Math.round(h + height - box.height),
		});
		await page.waitForTimeout(300);
	}
	throw Error(`The canvas does not reach ${width} × ${height}`);
}

/** Stop the clock of the page. Call it before the last changes that a clip starts from. */
export async function freeze(page) {
	// The clock can only stop at a moment that is still ahead. A busy page answers
	// late, so allow more time on each try.
	for (const ahead of [2 * STEP, 250, 2000]) {
		const now = await page.evaluate(() => Date.now());
		try {
			return await page.clock.pauseAt(now + ahead);
		} catch (error) {
			if (!/to the past/.test(String(error))) throw error;
		}
	}
	throw Error("The page is too busy to stop its clock");
}

/** CSS animations follow the display, not the clock, so they are moved by hand. */
const stepAnimations = (step) => {
	for (const animation of document.getAnimations()) {
		const end = animation.effect?.getComputedTiming().endTime ?? 0;
		if (animation.playState === "running") animation.pause();
		const time = Number(animation.currentTime ?? 0) + step;
		if (Number.isFinite(Number(end)) && time >= Number(end)) animation.finish();
		else animation.currentTime = time;
	}
};

/**
 * Save `seconds` of the page as a nearly lossless H.264 file at 60 frames per second.
 * `clip` limits the picture to one rectangle, and `each(frame)` runs before every
 * step, for scripted input. The clock stays paused afterwards.
 */
export async function record(page, file, { seconds, clip, each }) {
	await mkdir(dirname(file), { recursive: true });
	await freeze(page);
	const ffmpeg = spawn(
		"ffmpeg",
		[
			["-y", "-loglevel", "error"],
			["-f", "image2pipe", "-framerate", FPS, "-c:v", "mjpeg", "-i", "-"],
			["-c:v", "libx264", "-preset", "medium", "-crf", 16],
			["-pix_fmt", "yuv420p", "-movflags", "+faststart", file],
		].flat(),
		{ stdio: ["pipe", "inherit", "inherit"] },
	);
	const done = once(ffmpeg, "close");
	const cdp = await page.context().newCDPSession(page);
	// A page that is drawn larger than it is laid out comes back at its layout size,
	// unless the rectangle names the same scale. Then every drawn pixel is kept.
	clip ??= {
		x: 0,
		y: 0,
		...page.viewportSize(),
		scale: await page.evaluate(() => devicePixelRatio),
	};
	const frames = Math.round(seconds * FPS);
	for (let frame = 0; frame < frames; frame++) {
		await each?.(frame);
		await page.evaluate(stepAnimations, STEP);
		await page.clock.runFor(STEP);
		const { data } = await cdp.send("Page.captureScreenshot", {
			format: "jpeg",
			quality: 97,
			clip,
		});
		if (!ffmpeg.stdin.write(Buffer.from(data, "base64")))
			await once(ffmpeg.stdin, "drain");
	}
	ffmpeg.stdin.end();
	const [code] = await done;
	if (code) throw Error(`ffmpeg stopped with code ${code}`);
	await cdp.detach();
}
