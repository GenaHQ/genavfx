/**
 * Both functions run in the page of the skill effects. `probePage` drives the effects of the page and compares its
 * pictures. `probeAlone` has a renderer of its own, because only there nothing else holds resources.
 */
export function probePage() {
	const { skillsPage: page } = window;
	const { effects, renderer } = page;
	const checks = [];
	const pictures = {};
	const check = (name, pass, seen) =>
		checks.push({ name, pass: Boolean(pass), seen: String(seen) });
	const [width, height] = [640, 360];
	page.size(width, height);
	const copy = document.createElement("canvas");
	copy.width = width;
	copy.height = height;
	const pen = copy.getContext("2d", { willReadFrequently: true });
	/** Draw the frozen moment again and read it. */
	const shot = (name) => {
		page.draw();
		pen.drawImage(renderer.domElement, 0, 0);
		if (name) pictures[name] = copy.toDataURL();
		return pen.getImageData(0, 0, width, height).data;
	};
	const without = () => {
		effects.object.visible = false;
		const data = shot();
		effects.object.visible = true;
		return data;
	};
	/** Pixels that differ. Some graphics cards blend the samples of an edge a little differently every time. */
	const changed = (a, b, limit = 18) => {
		let count = 0;
		for (let i = 0; i < a.length; i += 4)
			if (
				Math.abs(a[i] - b[i]) +
					Math.abs(a[i + 1] - b[i + 1]) +
					Math.abs(a[i + 2] - b[i + 2]) >
				limit
			)
				count++;
		return count;
	};
	const rough = 100;

	// Every effect draws at each of its moments and on each quality, and a moment looks the same when it comes again.
	const calls = [];
	for (const quality of ["low", "medium", "high"]) {
		effects.setQuality(quality);
		for (const name of page.names) {
			const seen = [];
			for (const time of page.moments(name)) {
				page.show(name, time);
				calls.push(effects.getStatistics().drawCalls);
				const data = shot(
					quality === "high" && time === page.moments(name)[1] && name,
				);
				seen.push(changed(without(), data));
			}
			if (Math.min(...seen) < 5 || Math.max(...seen) < 250 || quality === "low")
				check(
					`${name} shows on ${quality}`,
					Math.min(...seen) >= 5 && Math.max(...seen) >= 250,
					seen,
				);
		}
	}
	check(
		"draw calls of a skill",
		Math.min(...calls) >= 1 && Math.max(...calls) <= 14,
		`${Math.min(...calls)}–${Math.max(...calls)}`,
	);
	const first = new Map();
	for (const name of page.names) {
		page.show(name, page.moments(name)[1]);
		first.set(name, shot());
	}
	const again = [];
	for (const name of [...page.names].reverse()) {
		page.show(name, page.moments(name)[1]);
		const count = changed(first.get(name), shot(), rough);
		if (count > 3) again.push(`${name} ${count}`);
	}
	check("the same time gives the same picture", !again.length, again);

	// A warning is complete on every quality, and stays readable on top of a fight.
	const lightness = (data, i) =>
		data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722;
	for (const shape of ["circle", "lane", "cone"]) {
		const name = `telegraph-${shape}`;
		effects.setQuality("high");
		page.show(name, 0.75);
		const best = shot();
		const floor = without();
		let contrast = 0;
		for (let i = 0; i < best.length; i += 4)
			if (Math.abs(lightness(best, i) - lightness(floor, i)) > 45) contrast++;
		check(
			`${name} differs in lightness, not only in color`,
			contrast > 900,
			contrast,
		);
		for (const quality of ["medium", "low"]) {
			effects.setQuality(quality);
			page.show(name, 0.75);
			const other = changed(best, shot(), rough);
			check(`${name} is complete on ${quality}`, other <= 3, other);
		}
	}
	effects.setQuality("high");
	page.show("telegraph-circle", 0.75);
	const clear = shot();
	const floor = without();
	const own = [];
	for (let i = 0; i < clear.length; i += 4)
		if (Math.abs(lightness(clear, i) - lightness(floor, i)) > 60) own.push(i);
	const now = 0.75;
	for (const [i, kind] of ["fire", "stink", "goo"].entries())
		effects
			.field({ kind, radius: 3, life: 9, seed: i })
			.set({ at: [2 + i * 0.4, 0, 1 - i * 0.4], left: 8 });
	effects.burst({
		kind: "ice",
		at: [2, 0.8, 1],
		size: 2.5,
		color: "#5cc8ff",
		start: 0.6,
	});
	effects.ring({
		kind: "dust",
		at: [2, 0, 1],
		radius: 3,
		color: "#d8c08a",
		start: 0.45,
	});
	effects.update(now);
	const busy = shot("telegraph-in-a-fight");
	const kept = own.filter(
		(i) => Math.abs(lightness(busy, i) - lightness(clear, i)) < 60,
	).length;
	check(
		"a warning lies over everything else",
		kept > own.length * 0.85,
		`${kept} of ${own.length}`,
	);

	// Full pools give up their oldest skills, never a warning, and take no more memory.
	const memory = () => JSON.stringify(renderer.info.memory);
	const before = memory();
	page.show("telegraph-circle", 0.5);
	const colors = ["#ff8a3d", "#5cc8ff", "#4be06a"];
	const place = (i) => [Math.sin(i * 2.4) * 6, 0.8, Math.cos(i * 2.4) * 6];
	const warnings = [];
	const old = effects.bolt({ kind: "saw", size: 0.5, color: "#fff" });
	old.set({ at: [0, 0.5, 0], dir: 0 });
	const flood = (from) => {
		for (let i = from; i < from + 90; i++) {
			const at = place(i);
			const color = colors[i % 3];
			const dir = i;
			const pick = (list) => list[i % list.length];
			effects.slash({ at, dir, radius: 1.4, arc: 2, color });
			effects.ring({
				kind: pick(["dust", "shock", "energy", "frost"]),
				at,
				radius: 2,
				color,
			});
			effects.chain({ points: [at, place(i + 1), place(i + 2)], color });
			effects.burst({
				kind: pick(["goo", "ice", "spark", "shell", "star"]),
				at,
				size: 1,
				color,
			});
			effects.gust({ at, dir, length: 3, arc: 1, color });
			effects
				.cone({ kind: pick(["fire", "frost"]), length: 3, arc: 0.8 })
				.set({ at, dir });
			effects
				.beam({ kind: pick(["frost", "leech"]), color })
				.set({ from: at, to: place(i + 1) });
			effects
				.bolt({
					kind: pick(["blade", "saw", "spit", "shard"]),
					size: 0.5,
					color,
				})
				.set({ at, dir });
			effects
				.field({
					kind: pick(["fire", "stink", "web", "dust", "goo"]),
					radius: 1.5,
					life: 5,
				})
				.set({ at, left: 4 });
			effects
				.guard({ color, radius: 1.1, arc: 1.8 })
				.set({ at, dir, whole: 0.6, hit: 0.5 });
			effects
				.aura({
					kind: pick(["overload", "frozen", "stun", "charge"]),
					radius: 1,
					color,
				})
				.set({ at });
			if (warnings.length < 40) {
				const warning = effects.telegraph({
					shape: pick(["circle", "lane", "cone"]),
					radius: 1.5,
					length: 4,
				});
				warning.set({ at, dir, progress: 0.5, fixed: false });
				warnings.push(warning);
			}
		}
	};
	flood(0);
	effects.update(0.6);
	shot("full-pools");
	const full = effects.getStatistics();
	flood(90);
	effects.update(0.7);
	shot();
	const fuller = effects.getStatistics();
	check(
		"pools do not grow",
		fuller.instances === full.instances,
		`${full.instances}, ${fuller.instances}`,
	);
	check("draw calls of full pools", fuller.drawCalls <= 14, fuller.drawCalls);
	check(
		"no warning was given up",
		warnings.every((w) => w.alive),
		warnings.length,
	);
	check("the oldest one was given up", !old.alive, old.alive);
	check("memory of full pools", memory() === before, `${before} → ${memory()}`);

	// Nothing is drawn when there is nothing, or when the effects are off.
	effects.setQuality("off");
	check(
		"off draws nothing",
		effects.getStatistics().drawCalls === 0 &&
			changed(without(), shot(), 0) === 0,
		effects.getStatistics().drawCalls,
	);
	effects.setQuality("high");
	effects.clear();
	effects.update(0.8);
	check(
		"clear removes everything",
		effects.getStatistics().drawCalls === 0 &&
			changed(without(), shot(), 0) === 0,
		JSON.stringify(effects.getStatistics()),
	);
	check("clear ends the handles", !warnings.some((w) => w.alive), "");
	return { checks, pictures };
}

export async function probeAlone() {
	// Ids that Vite serves in development, so that everything shares one copy of Three.js.
	const load = (id) => import(`/@id/${id}`);
	const three = await load("three");
	const { SkillEffects } = await load("@genavfx/three/skills");
	const checks = [];
	const check = (name, pass, seen) =>
		checks.push({ name, pass: Boolean(pass), seen: String(seen) });
	const size = 256;
	const renderer = new three.WebGLRenderer();
	renderer.setSize(size, size, false);
	const scene = new three.Scene();
	scene.background = new three.Color("#5f9e52");
	const camera = new three.PerspectiveCamera(45, 1, 0.1, 100);
	camera.position.set(0, 8, 6);
	camera.lookAt(0, 0, 0);
	const target = new three.WebGLRenderTarget(size, size, {
		type: three.FloatType,
	});
	const data = new Float32Array(size * size * 4);
	const draw = () => {
		renderer.setRenderTarget(target);
		renderer.render(scene, camera);
		renderer.readRenderTargetPixels(target, 0, 0, size, size, data);
		renderer.setRenderTarget(null);
		return data.slice();
	};
	const most = (list) => list.reduce((a, b) => Math.max(a, b), 0);
	const differs = (a, b) =>
		a.reduce((n, v, i) => n + (Math.abs(v - b[i]) > 0.01), 0);
	const memory = () =>
		[
			renderer.info.memory.geometries,
			renderer.info.memory.textures,
			renderer.info.programs?.length,
		].join();
	const empty = draw();
	const start = memory();

	for (let round = 0; round < 2; round++) {
		const effects = new SkillEffects();
		scene.add(effects.object);
		effects.update(0);
		const point = [0, 0.5, 0];
		effects.slash({ at: point, dir: 0, radius: 1.5, arc: 2, color: "#ff8a3d" });
		effects.ring({ kind: "energy", at: point, radius: 2, color: "#ffd23f" });
		effects.chain({ points: [point, [2, 0.5, 0]], color: "#ffd23f" });
		effects.burst({ kind: "star", at: point, size: 1, color: "#ffd23f" });
		effects.gust({ at: point, dir: 0, length: 2, arc: 1, color: "#fff" });
		effects
			.cone({ kind: "fire", length: 2, arc: 1 })
			.set({ at: point, dir: 0 });
		effects
			.beam({ kind: "frost", color: "#5cc8ff" })
			.set({ from: point, to: [2, 0.5, 0] });
		effects
			.bolt({ kind: "saw", size: 0.5, color: "#f64" })
			.set({ at: point, dir: 0 });
		effects
			.field({ kind: "fire", radius: 1, life: 3 })
			.set({ at: [0, 0, 0], left: 3 });
		effects
			.guard({ color: "#8cf", radius: 1, arc: 2 })
			.set({ at: point, dir: 0, whole: 1, hit: 1 });
		effects
			.telegraph({ shape: "circle", radius: 1 })
			.set({ at: [0, 0, 0], dir: 0, progress: 0.5, fixed: false });
		effects
			.aura({ kind: "stun", radius: 1, color: "#fd4" })
			.set({ at: [0, 0, 0] });
		effects.update(0.1);
		const bright = most(draw());
		check(
			"all twelve classes",
			effects.getStatistics().drawCalls === 12,
			effects.getStatistics().drawCalls,
		);
		check("light above 1 in a render target", bright > 1.2, bright.toFixed(2));
		effects.setReducedFlash(true);
		const calm = most(draw());
		check("no light above 1 with reduced flash", calm < 1.01, calm.toFixed(2));
		effects.setReducedFlash(false);

		// A wall in front of the effects hides them.
		const wall = new three.Mesh(
			new three.PlaneGeometry(8, 8),
			new three.MeshBasicMaterial({ color: "#000" }),
		);
		wall.position.set(0, 5.6, 4.2);
		wall.lookAt(camera.position);
		scene.add(wall);
		const behind = draw();
		effects.object.visible = false;
		const hidden = differs(behind, draw());
		check("a wall hides the effects", hidden === 0, hidden);
		effects.object.visible = true;
		wall.removeFromParent();
		wall.geometry.dispose();
		wall.material.dispose();

		effects.dispose();
		effects.dispose();
		check("disposal leaves the scene", !effects.object.parent, "");
		check(
			"disposal frees everything",
			memory() === start,
			`${start} → ${memory()}`,
		);
		const left = differs(empty, draw());
		check("nothing is left in the picture", left === 0, left);
	}
	target.dispose();
	renderer.dispose();
	return { checks, pictures: {} };
}
