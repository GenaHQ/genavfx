/**
 * Runs in a page of the development server. Draws every parcel effect with a renderer of its own and reads the
 * pixels back.
 */
export async function probe() {
	// Ids that Vite serves in development, so that everything shares one copy of Three.js.
	const load = (id) => import(`/@id/${id}`);
	const three = await load("three");
	const { PanelBurst, StackRipple, XrayReveal } = await load(
		"@genavfx/three/parcel",
	);
	const { ParticleView } = await load("@genavfx/three/particles");
	const core = await load("@genavfx/core");
	const checks = [];
	const pictures = {};
	const check = (name, pass, seen) =>
		checks.push({ name, pass: Boolean(pass), seen: String(seen) });

	const size = 320;
	const canvas = document.createElement("canvas");
	const renderer = new three.WebGLRenderer({
		canvas,
		preserveDrawingBuffer: true,
	});
	renderer.shadowMap.enabled = true;
	renderer.setSize(size, size, false);
	const gl = renderer.getContext();
	const scene = new three.Scene();
	scene.background = new three.Color("#203040");
	const camera = new three.OrthographicCamera(-2.4, 2.4, 2.4, -2.4, 0.1, 50);
	const sun = new three.DirectionalLight("#ffffff", 2.5);
	sun.position.set(2, 5, 4);
	sun.castShadow = true;
	scene.add(sun, new three.HemisphereLight("#ffffff", "#806040", 1));
	const look = (x, y, z) => {
		camera.position.set(x, y, z);
		camera.lookAt(0, 0, 0);
	};
	const draw = (name) => {
		renderer.render(scene, camera);
		const data = new Uint8Array(size * size * 4);
		gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, data);
		if (name) pictures[name] = canvas.toDataURL();
		return data;
	};
	const changed = (a, b, limit = 0) => {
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
	const memory = () => [
		renderer.info.memory.geometries,
		renderer.info.memory.textures,
		renderer.info.programs.length,
	];
	/** Do something and make sure that nothing stays behind on the GPU. */
	const during = async (name, body) => {
		const start = memory();
		await body();
		renderer.render(scene, camera);
		check(
			`${name} disposal`,
			`${memory()}` === `${start}`,
			`${start} → ${memory()}`,
		);
	};
	const wait = (effect, seconds) => {
		for (let t = 0; t < seconds; t += 1 / 60) effect.update(1 / 60);
	};
	/** Eight parcels in one mesh, a ninth on its own, and something red in the middle. */
	const pile = (material, spread = 1.05) => {
		const shape = new three.BoxGeometry(1, 1, 1);
		const boxes = new three.InstancedMesh(shape, material, 8);
		const matrix = new three.Matrix4();
		for (let i = 0; i < 8; i++) {
			matrix.makeRotationY((i % 3) * 0.02);
			matrix.setPosition(
				((i & 1) - 0.5) * spread,
				(((i >> 1) & 1) - 0.5) * spread,
				((i >> 2) - 0.5) * spread,
			);
			boxes.setMatrixAt(i, matrix);
			boxes.setColorAt(i, new three.Color().setHSL(i / 8, 0.8, 0.5));
		}
		const single = new three.Mesh(shape, material);
		single.position.set(0, 1.6, 0);
		single.scale.setScalar(0.5);
		const core = new three.Mesh(
			new three.SphereGeometry(0.4),
			new three.MeshBasicMaterial({ color: "#ff0000" }),
		);
		const group = new three.Group().add(boxes, single, core);
		scene.add(group);
		return {
			boxes,
			single,
			remove() {
				group.removeFromParent();
				for (const mesh of [boxes, single, core]) {
					mesh.geometry.dispose();
					mesh.material.dispose();
				}
				boxes.dispose();
			},
		};
	};
	const red = (data) => {
		let count = 0;
		for (let i = 0; i < data.length; i += 4)
			if (data[i] > 150 && data[i] > data[i + 1] * 2.2 && data[i + 2] < 110)
				count++;
		return count;
	};

	// What Three.js itself keeps after the first lit mesh with a shadow is there from now on.
	look(4, 3, 6);
	const first = pile(new three.MeshStandardMaterial());
	first.boxes.castShadow = first.boxes.receiveShadow = true;
	first.single.castShadow = true;
	draw();
	first.boxes.instanceColor = null;
	draw();
	first.remove();
	const empty = draw();
	const programs = () => renderer.info.programs.map(({ id }) => id).join();

	// 1. The x-ray on every kind of material.
	for (const kind of ["Standard", "Lambert", "Toon", "Basic"])
		await during(`x-ray ${kind}`, () => {
			const make = () => new three[`Mesh${kind}Material`]();
			const plain = pile(make());
			const before = draw();
			plain.remove();
			const xray = new XrayReveal();
			const ripple = new StackRipple();
			const material = make();
			xray.patch(material);
			ripple.patch(material);
			const shown = pile(material);
			const closed = draw();
			check(
				`${kind} closed equals unpatched`,
				changed(before, closed) === 0,
				changed(before, closed),
			);
			// Instances and a plain mesh share the material, so the glass needs programs of its own. Prepare them.
			xray.open([0, 0, 0], 2.2);
			xray.update(9);
			renderer.compile(scene, camera);
			xray.close();
			xray.update(9);
			const ready = programs();
			xray.open([0, 0, 0], 2.2);
			wait(xray, 0.3);
			const ring = draw(`xray-ring-${kind}`);
			wait(xray, 1);
			const open = draw(`xray-${kind}`);
			check(
				`${kind} ring`,
				changed(closed, ring, 30) > 1500,
				changed(closed, ring, 30),
			);
			check(
				`${kind} open`,
				changed(closed, open, 30) > 15000,
				changed(closed, open, 30),
			);
			check(
				`${kind} shows the inside`,
				red(open) > red(closed) + 300,
				`${red(closed)} → ${red(open)}`,
			);
			check(
				`${kind} glass hides nothing`,
				!material.depthWrite,
				material.depthWrite,
			);
			ripple.hit([1, 0, 0], { strength: 0.2 });
			wait(ripple, 0.2);
			check(
				`${kind} both at once`,
				changed(open, draw(), 12) > 500,
				changed(open, draw(), 12),
			);
			ripple.clear();
			xray.close();
			wait(xray, 1);
			check(
				`${kind} closed again`,
				changed(before, draw()) === 0 &&
					!material.transparent &&
					material.depthWrite,
				changed(before, draw()),
			);
			check(
				`${kind} compiles nothing while it opens`,
				programs() === ready,
				`${ready} → ${programs()}`,
			);
			xray.dispose();
			ripple.dispose();
			shown.remove();
		});

	await during("x-ray of one kind of mesh", () => {
		const material = new three.MeshStandardMaterial();
		const xray = new XrayReveal();
		xray.patch(material);
		const shown = pile(material);
		shown.single.removeFromParent();
		renderer.compile(scene, camera);
		const ready = programs();
		const closed = draw();
		xray.open([0, 0, 0], 2.2);
		wait(xray, 1);
		check(
			"one kind opens",
			changed(closed, draw(), 30) > 15000,
			changed(closed, draw(), 30),
		);
		check(
			"one kind needs no warm-up",
			programs() === ready,
			`${ready} → ${programs()}`,
		);
		// A pile larger than the radius shows a round window with a ring around it.
		xray.open([0, 0, 1], 0.7);
		draw();
		wait(xray, 0.1);
		const window = changed(closed, draw("xray-window"), 30);
		check("window", window > 3000 && window < 20000, window);
		check("a window keeps the depth", material.depthWrite, material.depthWrite);
		shown.remove();
	});

	await during("print", () => {
		// Dark stripes on light paper.
		const dots = new Uint8Array(8 * 8 * 4).map((_, i) =>
			i % 4 === 3 ? 255 : (i >> 2) % 4 < 2 ? 20 : 220,
		);
		const paper = new three.DataTexture(dots, 8, 8);
		paper.needsUpdate = true;
		const material = new three.MeshBasicMaterial({ map: paper });
		const shown = pile(material);
		const solid = draw();
		const drawn = [0.5, 0.16, 0].map((printOpacity) => {
			const xray = new XrayReveal({ printOpacity });
			xray.patch(material);
			xray.open([0, 0, 0], 2.2);
			wait(xray, 0.4);
			const ring = draw(`xray-print-ring-${printOpacity}`);
			wait(xray, 1);
			const open = draw(`xray-print-${printOpacity}`);
			xray.dispose();
			return { ring, open, red: red(open) };
		});
		const [usual, faint, none] = drawn;
		check(
			"less print",
			changed(usual.open, faint.open, 12) > 4000,
			changed(usual.open, faint.open, 12),
		);
		check(
			"no print",
			changed(faint.open, none.open, 6) > 2000,
			changed(faint.open, none.open, 6),
		);
		check(
			"less print hides less of the inside",
			faint.red > usual.red && none.red >= faint.red,
			`${usual.red} < ${faint.red} ≤ ${none.red}`,
		);
		check(
			"print while the ring moves",
			changed(faint.ring, none.ring, 6) > 500,
			changed(faint.ring, none.ring, 6),
		);
		check(
			"the paper is back",
			changed(solid, draw()) === 0,
			changed(solid, draw()),
		);
		shown.remove();
		paper.dispose();
	});
	await during("reduced motion", () => {
		const material = new three.MeshStandardMaterial();
		const xray = new XrayReveal();
		const ripple = new StackRipple();
		xray.patch(material);
		ripple.patch(material);
		const shown = pile(material);
		shown.single.removeFromParent();
		const solid = draw();
		const ready = programs();
		xray.open([0, 0, 0], 2.2);
		wait(xray, 0.3);
		const ring = draw();
		xray.setReducedMotion(true);
		const fade = draw("xray-reduced-motion");
		check(
			"the ring turns into a fade",
			changed(ring, fade, 20) > 5000,
			changed(ring, fade, 20),
		);
		xray.close();
		wait(xray, 1);
		ripple.hit([0, 0, 0], { strength: 0.3 });
		wait(ripple, 0.15);
		const far = changed(solid, draw(), 20);
		ripple.setReducedMotion(true);
		const near = changed(solid, draw(), 20);
		check(
			"ripple with reduced motion",
			near > 0 && near < far * 0.7,
			`${near} < ${far}`,
		);
		check(
			"reduced motion compiles nothing",
			programs() === ready,
			`${ready} → ${programs()}`,
		);
		shown.remove();
	});

	// 2. The order of patches and hooks of the host.
	await during("orders", () => {
		const looks = [];
		for (const order of [
			["xray", "ripple", "host"],
			["host", "ripple", "xray"],
			["ripple", "host", "xray"],
		]) {
			const material = new three.MeshStandardMaterial();
			const effects = { xray: new XrayReveal(), ripple: new StackRipple() };
			for (const one of order)
				if (one === "host")
					material.onBeforeCompile = (shader) => {
						shader.fragmentShader = shader.fragmentShader.replace(
							"#include <color_fragment>",
							"#include <color_fragment>\ndiffuseColor.rgb = diffuseColor.gbr;",
						);
					};
				else effects[one].patch(material);
			const shown = pile(material);
			const solid = draw();
			effects.xray.open([0, 0, 0], 2.2);
			wait(effects.xray, 0.35);
			effects.ripple.hit([1, 1, 1], { strength: 0.2 });
			wait(effects.ripple, 0.2);
			looks.push([solid, draw(`order-${order.join("-")}`)]);
			shown.remove();
		}
		for (const [i, [solid, glass]] of looks.entries()) {
			check(
				`order ${i} shows glass`,
				changed(solid, glass, 30) > 3000,
				changed(solid, glass, 30),
			);
			check(
				`order ${i} looks like the first`,
				changed(looks[0][0], solid) + changed(looks[0][1], glass) === 0,
				changed(looks[0][1], glass),
			);
		}
	});

	// 3. The ripple moves whole boxes. Every box has a flat color of its own, seen from the front.
	await during("ripple", () => {
		look(0, 0, 10);
		const material = new three.MeshBasicMaterial();
		const ripple = new StackRipple();
		ripple.patch(material);
		const shape = new three.BoxGeometry(0.8, 0.8, 0.8, 6, 6, 6);
		const boxes = new three.InstancedMesh(shape, material, 9);
		const matrix = new three.Matrix4();
		const at = (i) => [(i % 3) * 1.4 - 1.4, Math.floor(i / 3) * 1.4 - 1.4, 0];
		for (let i = 0; i < 9; i++) {
			// Turned by quarters and scaled, so that a shift in the wrong space shows.
			matrix.makeRotationZ((i * Math.PI) / 2);
			matrix.scale(new three.Vector3().setScalar(0.8 + (i % 2) * 0.2));
			matrix.setPosition(...at(i));
			boxes.setMatrixAt(i, matrix);
			boxes.setColorAt(i, new three.Color(`rgb(${40 + i * 20},0,255)`));
		}
		scene.add(boxes);
		const rects = (data) => {
			const all = Array.from({ length: 9 }, () => [size, size, -1, -1]);
			for (let y = 0; y < size; y++)
				for (let x = 0; x < size; x++) {
					const o = (y * size + x) * 4;
					if (data[o + 2] < 200 || data[o + 1] > 8) continue;
					const rect = all[Math.round((data[o] - 40) / 20)];
					if (!rect) continue;
					rect[0] = Math.min(rect[0], x);
					rect[1] = Math.min(rect[1], y);
					rect[2] = Math.max(rect[2], x);
					rect[3] = Math.max(rect[3], y);
				}
			return all;
		};
		const rest = draw("ripple-rest");
		const home = rects(rest);
		ripple.hit([0, 0, 0], { strength: 0.25, reach: 5 });
		let bent = 0;
		let far = 0;
		const first = [];
		for (let tick = 1; tick <= 60; tick++) {
			ripple.update(1 / 60);
			const now = rects(draw(tick === 12 && "ripple"));
			for (let i = 0; i < 9; i++) {
				const [a, b] = [home[i], now[i]];
				bent = Math.max(
					bent,
					Math.abs(b[2] - b[0] - (a[2] - a[0])),
					Math.abs(b[3] - b[1] - (a[3] - a[1])),
				);
				const moved = Math.hypot(b[0] - a[0], b[1] - a[1]);
				far = Math.max(far, moved);
				if (moved > 2 && !(i in first)) first[i] = tick;
			}
		}
		check("ripple keeps boxes rigid", bent <= 1, `${bent} pixels`);
		check("ripple moves boxes", far > 6 && far < 20, `${far} pixels`);
		check(
			"ripple runs outward",
			first[1] < first[0] && first[5] < first[8],
			first.join(" "),
		);
		// The middle has no way out, but follows a given direction.
		check("ripple leaves the hit parcel", first[4] === undefined, first[4]);
		wait(ripple, 1);
		check("ripple ends", changed(rest, draw()) === 0, changed(rest, draw()));
		ripple.hit([0, 0, 0], { direction: [1, 0, 0], strength: 0.25 });
		wait(ripple, 0.08);
		const led = rects(draw());
		check(
			"ripple with a direction",
			led[4][0] > home[4][0] + 3,
			led[4][0] - home[4][0],
		);
		scene.remove(boxes);
		shape.dispose();
		material.dispose();
		boxes.dispose();
	});

	// 4. A patched depth material takes the shadow along.
	await during("shadow", () => {
		look(0, 8, 6);
		const material = new three.MeshStandardMaterial();
		const depth = new three.MeshDepthMaterial();
		const ripple = new StackRipple();
		const floor = new three.Mesh(
			new three.PlaneGeometry(8, 8).rotateX(-Math.PI / 2),
			new three.MeshStandardMaterial(),
		);
		floor.position.y = -1;
		floor.receiveShadow = true;
		const box = new three.Mesh(new three.BoxGeometry(), material);
		box.castShadow = true;
		box.customDepthMaterial = depth;
		// Only the shadow shows what the depth material does.
		ripple.patch(depth);
		scene.add(floor, box);
		const rest = draw();
		ripple.hit([-0.5, 0, 0], { strength: 0.4 });
		wait(ripple, 0.12);
		const moved = draw("ripple-shadow");
		check(
			"the shadow follows",
			changed(rest, moved, 20) > 100,
			changed(rest, moved, 20),
		);
		scene.remove(floor, box);
		for (const one of [
			floor.geometry,
			floor.material,
			box.geometry,
			material,
			depth,
		])
			one.dispose();
		sun.shadow.needsUpdate = true;
	});

	// 5. Boxes that open.
	for (const mode of ["tumble", "fold"])
		await during(`panels ${mode}`, () => {
			look(4, 3, 6);
			const burst = new PanelBurst({ size: 1.6 });
			burst.object.castShadow = true;
			burst.object.receiveShadow = true;
			scene.add(burst.object);
			// Compiles the panels while they are hidden. The shadow would need a first box that is drawn.
			renderer.compile(scene, camera);
			const ready = programs();
			check(
				`${mode} is empty before`,
				changed(empty, draw()) === 0,
				changed(empty, draw()),
			);
			burst.play({ position: [0, 0, 0], mode, seed: 2 });
			const closed = draw(`panels-${mode}-0`);
			check(
				`${mode} starts closed`,
				changed(empty, closed, 12) > 6000,
				changed(empty, closed, 12),
			);
			let last = closed;
			for (const step of [1, 2, 3]) {
				wait(burst, 0.23);
				const next = draw(`panels-${mode}-${step}`);
				check(
					`${mode} step ${step}`,
					changed(last, next, 12) > 1500,
					changed(last, next, 12),
				);
				last = next;
			}
			check(
				`${mode} draw calls`,
				renderer.info.render.calls <= 2,
				renderer.info.render.calls,
			);
			check(
				`${mode} warm-up`,
				programs() === ready,
				`${ready} → ${programs()}`,
			);
			wait(burst, 1);
			check(
				`${mode} ends`,
				!burst.playing && changed(empty, draw()) === 0,
				changed(empty, draw()),
			);
			burst.dispose();
			burst.dispose();
			check(
				`${mode} left the scene`,
				!burst.object.parent,
				burst.object.parent,
			);
		});

	// 6. The particle presets.
	const stage = await core.createParticleStage();
	for (const [name, seconds] of [
		["cardboard-scraps", 0.2],
		["tape-snap", 0.08],
		["packing-peanuts", 0.4],
		["heart-puff", 0.4],
		["paw-steps", 1],
	])
		await during(name, () => {
			look(name === "paw-steps" ? 0.01 : 2, name === "paw-steps" ? 9 : 2, 6);
			const dark = draw();
			const view = new ParticleView();
			scene.add(view.object);
			const effect = stage.play(name, { seed: 4, scale: 2 });
			for (let t = 0; t < seconds; t += 1 / 60) {
				if (name === "paw-steps") effect.place([0, 0, t * 2 - 1]);
				stage.update(1 / 60);
			}
			view.update(stage);
			const seen = draw(name);
			check(
				`${name} shows`,
				changed(dark, seen, 24) > 250,
				changed(dark, seen, 24),
			);
			effect.stop();
			wait(stage, 5);
			view.update(stage);
			check(`${name} ends`, changed(dark, draw()) === 0, changed(dark, draw()));
			view.dispose();
		});
	stage.dispose();
	renderer.dispose();
	renderer.forceContextLoss();
	return { checks, pictures };
}
