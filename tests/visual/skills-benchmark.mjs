/** Measure the crowded fight of the skill effects and print tables in Markdown. */

/** Runs in the page: time on the processor and the graphics card, and memory, of one stretch of the fight. */
async function measure({ quality, pipeline, width, height }) {
	const { skillsPage: page } = window;
	const { effects, renderer } = page;
	const gl = renderer.getContext();
	const timer = gl.getExtension("EXT_disjoint_timer_query_webgl2");
	const quantile = (list, share) =>
		[...list].sort((a, b) => a - b)[Math.floor(share * (list.length - 1))] ??
		Number.NaN;
	const select = document.getElementById("pipeline");
	select.value = pipeline;
	page.size(width, height);
	effects.setQuality(quality);
	page.show("crowd", 0.5);
	const update = [];
	const submit = [];
	const card = [];
	const waiting = [];
	const most = { instances: 0, drawCalls: 0, triangles: 0 };
	const collect = () => {
		while (
			waiting.length &&
			gl.getQueryParameter(waiting[0], gl.QUERY_RESULT_AVAILABLE)
		) {
			const query = waiting.shift();
			if (!gl.getParameter(timer.GPU_DISJOINT_EXT))
				card.push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6);
			gl.deleteQuery(query);
		}
	};
	const frames = 600;
	for (let i = 0; i < frames; i++) {
		await new Promise(requestAnimationFrame);
		const from = performance.now();
		page.advance(0.5 + i / 60);
		update.push(performance.now() - from);
		let query = null;
		if (timer) {
			query = gl.createQuery();
			gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
		}
		const drawn = performance.now();
		page.draw();
		submit.push(performance.now() - drawn);
		if (query) {
			gl.endQuery(timer.TIME_ELAPSED_EXT);
			waiting.push(query);
			collect();
		}
		const now = effects.getStatistics();
		for (const name of Object.keys(most))
			most[name] = Math.max(most[name], now[name]);
	}
	for (let i = 0; i < 60 && waiting.length; i++) {
		await new Promise(requestAnimationFrame);
		collect();
	}
	return {
		...most,
		update: [quantile(update, 0.5), quantile(update, 0.95)],
		submit: [quantile(submit, 0.5), quantile(submit, 0.95)],
		card: [quantile(card, 0.5), quantile(card, 0.95)],
	};
}

/** Runs in the page: what updates and poses allocate when the game reuses its own objects. */
async function allocations() {
	const { SkillEffects } = await import("/@id/@genavfx/three/skills");
	const effects = new SkillEffects();
	const at = [0, 0, 0];
	const to = [3, 1, 0];
	const pose = {
		at,
		dir: 0,
		progress: 0.5,
		fixed: false,
		whole: 1,
		hit: 0,
		left: 5,
		from: at,
		to,
		power: 1,
		spin: 0,
	};
	const handles = [];
	for (let i = 0; i < 20; i++)
		handles.push(
			effects.bolt({ kind: "saw", size: 1, color: "#fff" }),
			effects.field({ kind: "fire", radius: 1, life: 5 }),
			effects.cone({ kind: "fire", length: 1, arc: 1 }),
			effects.beam({ kind: "frost", color: "#fff" }),
			effects.guard({ color: "#fff", radius: 1, arc: 1 }),
			effects.telegraph({ shape: "lane", radius: 1 }),
			effects.aura({ kind: "stun", radius: 1, color: "#fff" }),
		);
	let tick = 0;
	const frame = () => {
		at[0] = (++tick % 100) / 100;
		for (let i = 0; i < handles.length; i++) handles[i].set(pose);
		effects.update(tick / 60);
	};
	for (let i = 0; i < 20000; i++) frame();
	await new Promise((done) => setTimeout(done, 300));
	const count = 2000;
	let bytes = Infinity;
	let time = Infinity;
	for (let round = 0; round < 5; round++) {
		globalThis.gc();
		const before = performance.memory.usedJSHeapSize;
		const from = performance.now();
		for (let i = 0; i < count; i++) frame();
		time = Math.min(time, performance.now() - from);
		bytes = Math.min(
			bytes,
			Math.abs(performance.memory.usedJSHeapSize - before),
		);
	}
	effects.dispose();
	return {
		handles: handles.length,
		bytes: bytes / count,
		micros: (time / count) * 1000,
	};
}

export async function benchmark(page, version) {
	const card = await page.evaluate(() => {
		const gl = window.skillsPage.renderer.getContext();
		return gl.getParameter(
			gl.getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL ??
				gl.RENDERER,
		);
	});
	console.log(`Chrome ${version}, ${card}\n`);
	console.log(
		"| Crowded fight | Skills | Effect calls | Triangles | Update ms, median / p95 | Submit ms, median / p95 | GPU ms, median / p95 |\n|---|---|---|---|---|---|---|",
	);
	const pair = (list) => list.map((n) => n.toFixed(2)).join(" / ");
	for (const [width, height, pipeline] of [
		[1920, 1080, "canvas"],
		[1920, 1080, "hdr"],
		[844, 390, "canvas"],
	])
		for (const quality of ["off", "low", "medium", "high"]) {
			const m = await page.evaluate(measure, {
				quality,
				pipeline,
				width,
				height,
			});
			console.log(
				`| ${width} × ${height}, ${pipeline}, ${quality} | ${m.instances} | ${m.drawCalls} | ${m.triangles} | ${pair(m.update)} | ${pair(m.submit)} | ${pair(m.card)} |`,
			);
		}
	const { handles, bytes, micros } = await page.evaluate(allocations);
	console.log(
		`\n${handles} handles set and one update: ${micros.toFixed(1)} µs, ${bytes.toFixed(1)} bytes of heap per frame`,
	);
}
