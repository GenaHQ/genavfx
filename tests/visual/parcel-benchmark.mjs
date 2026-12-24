/** Measure the parcel effects and print tables in Markdown. */

/** Runs in the page: what one update of each effect costs, with inputs that the caller reuses. */
async function updateCosts() {
	const load = (id) => import(`/@id/${id}`);
	const three = await load("three");
	const { PanelBurst, StackRipple, XrayReveal } = await load(
		"@genavfx/three/parcel",
	);
	const material = new three.MeshStandardMaterial();
	const xray = new XrayReveal();
	const ripple = new StackRipple();
	const burst = new PanelBurst({ duration: 1e6 });
	const fold = new PanelBurst({ duration: 1e6, capacity: 1 });
	xray.patch(material);
	ripple.patch(material);
	const point = [0, 0, 0];
	const hit = { duration: 1e6 };
	for (let i = 0; i < 4; i++) ripple.hit(point, hit);
	const start = { position: point, seed: 1 };
	for (let i = 0; i < 2; i++) burst.play(start);
	fold.play({ ...start, mode: "fold" });
	const updates = {
		"`XrayReveal`, opening and closing": (i) => {
			if (i % 120 === 0) xray.open(point, 3);
			else if (i % 120 === 60) xray.close();
			xray.update(1 / 60);
		},
		"`StackRipple`, four waves": () => ripple.update(1 / 60),
		"`PanelBurst`, two boxes tumble": () => burst.update(1 / 60),
		"`PanelBurst`, one box folds": () => fold.update(1 / 60),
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
			((time / count) * 1000).toFixed(2),
			(least / count).toFixed(1),
		]);
	}
	return rows;
}

/** Runs in the page: whole frames of a pile, with a read of one pixel that waits for the GPU. */
async function frameCosts() {
	const load = (id) => import(`/@id/${id}`);
	const three = await load("three");
	const { PanelBurst, StackRipple, XrayReveal } = await load(
		"@genavfx/three/parcel",
	);
	const { RoundedBoxGeometry } = await load(
		"three/addons/geometries/RoundedBoxGeometry.js",
	);
	const [width, height] = [1280, 720];
	const canvas = document.createElement("canvas");
	const renderer = new three.WebGLRenderer({ canvas, antialias: true });
	renderer.setSize(width, height, false);
	const gl = renderer.getContext();
	const info = gl.getExtension("WEBGL_debug_renderer_info");
	const camera = new three.PerspectiveCamera(38, width / height, 0.1, 60);
	const pixel = new Uint8Array(4);
	const rows = [];
	for (const side of [3, 4]) {
		const count = side ** 3;
		const scene = new three.Scene();
		const sun = new three.DirectionalLight("#ffffff", 2.5);
		sun.position.set(4, 7, 5);
		scene.add(sun, new three.HemisphereLight("#ffffff", "#806040", 1.5));
		camera.position.set(1.5 * side, 1.2 * side, 2.4 * side);
		camera.lookAt(0, 0, 0);
		const shape = new RoundedBoxGeometry(1, 1, 1, 2, 0.045);
		const make = () => {
			const material = new three.MeshStandardMaterial({ color: "#d9ab74" });
			const boxes = new three.InstancedMesh(shape, material, count);
			const matrix = new three.Matrix4();
			const at = (n) => ((n % side) - (side - 1) / 2) * 1.03;
			for (let i = 0; i < count; i++) {
				const [row, layer] = [side, side ** 2].map((n) => Math.floor(i / n));
				matrix.setPosition(at(i), at(row), at(layer));
				boxes.setMatrixAt(i, matrix);
			}
			boxes.visible = false;
			scene.add(boxes);
			return boxes;
		};
		const plain = make();
		const patched = make();
		const xray = new XrayReveal();
		const ripple = new StackRipple();
		const burst = new PanelBurst();
		xray.patch(patched.material);
		ripple.patch(patched.material);
		scene.add(burst.object);
		const measure = (name) => {
			const times = [];
			for (let i = 0; i < 40; i++) {
				const from = performance.now();
				for (let j = 0; j < 10; j++) renderer.render(scene, camera);
				gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
				if (i >= 10) times.push((performance.now() - from) / 10);
			}
			times.sort((a, b) => a - b);
			rows.push([
				count,
				name,
				times[15].toFixed(2),
				times[28].toFixed(2),
				renderer.info.render.calls,
			]);
		};
		plain.visible = true;
		measure("Not patched");
		plain.visible = false;
		patched.visible = true;
		measure("Patched, at rest");
		for (let i = 0; i < 4; i++)
			ripple.hit([0, 0, 0], { reach: 9, duration: 5 });
		ripple.update(0.5);
		measure("Four waves");
		ripple.clear();
		xray.open([0, 0, 0], side);
		xray.update(0.35);
		measure("X-ray, ring moves");
		xray.update(1);
		measure("X-ray, open");
		xray.dispose();
		burst.play({ position: [0, 0, side], seed: 1 });
		burst.update(0.4);
		measure("At rest, with one `PanelBurst`");
		burst.dispose();
		for (const boxes of [plain, patched]) {
			boxes.material.dispose();
			boxes.dispose();
		}
		shape.dispose();
	}
	const gpu = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "unknown";
	renderer.dispose();
	renderer.forceContextLoss();
	return { gpu, size: `${width} × ${height}`, rows };
}

const table = (head, rows) =>
	[head, head.map(() => "---"), ...rows]
		.map((row) => `| ${row.join(" | ")} |`)
		.join("\n");

export async function benchmark(browser, address) {
	const page = await browser.newPage();
	await page.goto(address, { timeout: 60000 });
	await page.locator('[data-stat="programs"]').waitFor({ state: "attached" });
	// The scene of the page itself must not draw meanwhile.
	await page.evaluate(() => dispatchEvent(new Event("pagehide")));
	const updates = await page.evaluate(updateCosts);
	const { gpu, size, rows } = await page.evaluate(frameCosts);
	console.log(`Chrome ${browser.version()}, ${gpu}, ${size}\n`);
	console.log(
		table(["One update", "µs, best of five", "Heap, bytes"], updates),
	);
	console.log();
	console.log(
		table(
			["Boxes", "State", "Frame ms, median", "Frame ms, p95", "Draw calls"],
			rows,
		),
	);
	await page.close();
}
