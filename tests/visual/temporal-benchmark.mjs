/** Measure the temporal track with and without its effects and print tables in Markdown. */
import assert from "node:assert/strict";

const quantile = (list, share) =>
	[...list].sort((a, b) => a - b)[Math.floor(share * (list.length - 1))] ?? 0;

/** Runs in the page: what one update of each effect allocates, with inputs that the caller reuses. */
async function updateCosts() {
	const load = (id) => import(`/@id/${id}`);
	const three = await load("three");
	const temporal = await load("@genavfx/three/temporal");
	const core = await load("@genavfx/core");
	const point = [0, 0, 0];
	const matrices = [new three.Matrix4()];
	const state = {
		time: 0,
		speed: 0.8,
		travel: 0,
		distance: 0,
		position: point,
	};
	const at = (i) => {
		state.time = i / 60;
		state.travel = state.distance = point[2] = i / 5;
		return state.time;
	};
	const ribbon = new temporal.TravelRibbon();
	const echo = new temporal.TemporalEcho({ parts: [new three.BoxGeometry()] });
	const dash = new temporal.DashBurst();
	dash.trigger({
		time: 0,
		position: point,
		direction: [0, 0, 1],
		duration: 1e6,
	});
	const clock = new temporal.ClockFragments();
	const portal = new temporal.LayeredPortal();
	const streaks = new temporal.SpeedStreaks();
	const front = new temporal.FractureFront();
	const camera = new core.CameraImpulse();
	const bridge = new core.TemporalEventBridge({
		clear() {},
		advance() {},
		play() {},
	});
	bridge.start("run");
	const sweep = new temporal.MaterialSweep(
		new three.Mesh(new three.BoxGeometry(), new three.MeshStandardMaterial()),
	);
	const shift = [0, 0, 1];
	const updates = {
		SpeedStreaks: (i) => (at(i), streaks.update(state)),
		TravelRibbon: (i) => (at(i), ribbon.moveTo(point), ribbon.update()),
		DashBurst: (i) => (at(i), dash.moveTo(point), dash.update(state.time)),
		TemporalEcho: (i) => (
			at(i), echo.record(state.time, matrices), echo.update(state.time)
		),
		ClockFragments: (i) => (
			at(i), clock.place(point), clock.update(state.time, 1)
		),
		LayeredPortal: (i) => (
			at(i), portal.place(point), portal.update(state.time, (i % 100) / 100)
		),
		FractureFront: (i) => (at(i), front.update(state)),
		MaterialSweep: (i) => sweep.setProgress((i % 100) / 100),
		CameraImpulse: (i) => camera.sample(i / 60),
		TemporalEventBridge: (i) => bridge.advanceTo(i),
		"Origin shift of a ribbon": () => ribbon.rebase(shift),
	};
	const rows = [];
	const count = 4000;
	const heap = () => performance.memory.usedJSHeapSize;
	let tick = 0;
	for (const [name, update] of Object.entries(updates)) {
		// Compiled code allocates less than the interpreter.
		for (let i = 0; i < 30000; i++) update(++tick);
		await new Promise((done) => setTimeout(done, 200));
		let least = Infinity;
		let time = Infinity;
		for (let round = 0; round < 5; round++) {
			globalThis.gc();
			const before = heap();
			const from = performance.now();
			for (let i = 0; i < count; i++) update(++tick);
			time = Math.min(time, performance.now() - from);
			least = Math.min(least, Math.abs(heap() - before));
		}
		rows.push([
			name,
			(least / count).toFixed(1),
			((time / count) * 1000).toFixed(2),
		]);
	}
	return rows;
}

export async function benchmark(browser, address) {
	const page = await browser.newPage({
		viewport: { width: 1280, height: 760 },
	});
	const errors = [];
	page.on("pageerror", (e) => errors.push(String(e)));
	await page.goto(address);
	await page
		.locator('#cues i[data-cue="dash"]')
		.first()
		.waitFor({ state: "attached" });
	await page.waitForTimeout(3000);
	const mark = (type) =>
		page
			.locator(`#cues [data-cue="${type}"]`)
			.first()
			.evaluate((e) => Math.round(Number.parseFloat(e.style.left) * 14.4));
	const dash = await mark("dash");
	const portal = await mark("portal");

	/** Repeat a stretch of the run and read the counters of the page in every frame. */
	const sample = (options) =>
		page.evaluate(async ({ from, frames, rounds, rewind }) => {
			const $ = (id) => document.getElementById(id);
			const names = [
				"frame ms",
				"instances",
				"particles",
				"effect calls",
				"draw calls",
				"triangles",
			];
			const cells = names.map((name) =>
				document.querySelector(`[data-stat="${name}"]`),
			);
			const next = () => new Promise(requestAnimationFrame);
			const heap = () => performance.memory.usedJSHeapSize;
			const collect = async () => {
				for (let i = 0; i < 3; i++) {
					globalThis.gc();
					await next();
				}
				return heap();
			};
			const samples = names.map(() => []);
			const intervals = [];
			let allocated = 0;
			let count = 0;
			let start = 0;
			// The first round warms up.
			for (let round = 0; round <= rounds; round++) {
				if (round === 1) start = await collect();
				if ($("reverse").getAttribute("aria-pressed") === "true")
					$("reverse").click();
				$("seek").value = String(from);
				$("seek").dispatchEvent(new Event("input"));
				if ($("play").textContent === "Play") $("play").click();
				let last = heap();
				let time = await next();
				for (let i = 0; i < frames; i++) {
					if (rewind && i % 30 === 29) $("reverse").click();
					const now = await next();
					const used = heap();
					if (round) {
						intervals.push(now - time);
						// A collection makes the heap smaller. Such frames do not count.
						if (used >= last) {
							allocated += used - last;
							count++;
						}
						// The counters of the page show the mean of the last 200 ms.
						if (i > 15)
							for (const [k, cell] of cells.entries())
								samples[k].push(Number(cell.textContent));
					}
					last = used;
					time = now;
				}
			}
			$("play").click();
			const end = await collect();
			return {
				samples,
				intervals,
				perFrame: allocated / Math.max(1, count),
				retained: end - start,
			};
		}, options);

	console.log(
		`${await browser.version()}, ${await page.evaluate(() => {
			const gl = document.createElement("canvas").getContext("webgl2");
			return gl.getParameter(
				gl.getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL ??
					gl.RENDERER,
			);
		})}, 1280 × 760\n`,
	);
	console.log(
		"| Scenario | Frame ms, median | Frame ms, p95 | Interval ms, median | Most instances | Most particles | Effect calls | All draw calls | Triangles | Heap per frame, bytes | Heap kept, bytes |",
	);
	console.log("|---|---|---|---|---|---|---|---|---|---|---|");
	const row = async (label, options) => {
		const { samples, intervals, perFrame, retained } = await sample({
			frames: 60,
			rounds: 8,
			...options,
		});
		const [milliseconds, ...counts] = samples;
		const [instances, particles, calls, draws, triangles] = counts.map((list) =>
			Math.max(...list),
		);
		const cells = [
			quantile(milliseconds, 0.5).toFixed(2),
			quantile(milliseconds, 0.95).toFixed(2),
			quantile(intervals, 0.5).toFixed(1),
			instances,
			particles,
			calls,
			draws,
			triangles,
			Math.round(perFrame),
			retained,
		];
		console.log(`| ${label} | ${cells.join(" | ")} |`);
	};
	for (const quality of ["high", "low"]) {
		await page.selectOption("#quality", quality);
		await page.uncheck("#loaded");
		await row(`Effects off, before ${quality}`, { from: 60 });
		await page.check("#loaded");
		await row(`Normal run, ${quality}`, { from: 60 });
		await row(`Dash, ${quality}`, { from: dash - 5 });
		await row(`Repeated rewinds, ${quality}`, {
			from: dash + 20,
			frames: 240,
			rewind: true,
		});
		await row(`Portal overlap, ${quality}`, { from: portal - 30 });
	}
	console.log(
		"\n| Effect alone | Heap per update, bytes | Update µs, mean |\n|---|---|---|",
	);
	for (const [name, bytes, micros] of await page.evaluate(updateCosts))
		console.log(`| ${name} | ${bytes} | ${micros} |`);
	await page.locator("aside summary").nth(1).click();
	const resources = async () => {
		await page.waitForTimeout(600);
		const read = (name) => page.locator(`[data-stat="${name}"]`).textContent();
		return `${await read("geometries")} | ${await read("textures")} | ${await read("programs")}`;
	};
	console.log(
		"\n| State | Geometries | Textures | Programs |\n|---|---|---|---|",
	);
	await page.uncheck("#loaded");
	console.log(`| Scene without effects | ${await resources()} |`);
	await page.check("#loaded");
	console.log(`| Effects loaded | ${await resources()} |`);
	for (let i = 0; i < 20; i++) {
		await page.uncheck("#loaded");
		await page.check("#loaded");
	}
	await page.uncheck("#loaded");
	console.log(`| After 21 more disposals | ${await resources()} |`);
	assert.deepEqual(errors, []);
	await page.close();
}
