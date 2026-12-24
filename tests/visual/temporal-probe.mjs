/**
 * Runs in a page of the development server. Draws every temporal effect with a renderer of its own and reads the
 * pixels back.
 */
export async function probe() {
	// Ids that Vite serves in development, so that everything shares one copy of Three.js.
	const load = (id) => import(`/@id/${id}`);
	const three = await load("three");
	const temporal = await load("@genavfx/three/temporal");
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
	renderer.setSize(size, size, false);
	const scene = new three.Scene();
	scene.background = new three.Color("#203040");
	const camera = new three.PerspectiveCamera(50, 1, 0.1, 200);
	const light = new three.DirectionalLight("#ffffff", 3);
	light.position.set(1, 2, 3);
	scene.add(light, new three.AmbientLight("#ffffff", 1));
	const gl = renderer.getContext();
	const look = (x, y, z, at = [0, 0, 0]) => {
		camera.position.set(x, y, z);
		camera.lookAt(...at);
	};
	const draw = (name) => {
		renderer.render(scene, camera);
		const data = new Uint8Array(size * size * 4);
		gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, data);
		if (name) pictures[name] = canvas.toDataURL();
		return data;
	};
	const changed = (a, b, limit = 6) => {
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
	/** Take an effect, compare pictures and make sure that nothing stays behind. */
	const during = (name, effect, body) => {
		const start = memory();
		scene.add(effect.object);
		body(effect);
		const { drawCalls } = effect.getStatistics();
		check(`${name} draw calls`, drawCalls >= 1 && drawCalls <= 2, drawCalls);
		effect.dispose();
		effect.dispose();
		check(
			`${name} left the scene`,
			!effect.object.parent,
			effect.object.parent,
		);
		check(
			`${name} disposal`,
			String(memory()) === String(start),
			`${start} → ${memory()}`,
		);
	};
	look(0, 1, 8);
	const empty = draw();

	during("streaks", new temporal.SpeedStreaks({ clear: 0.5 }), (streaks) => {
		streaks.update({ time: 1, speed: 1, travel: 40 });
		const fast = draw("effect-streaks");
		let middle = 0;
		let edge = 0;
		for (let y = 0; y < size; y++)
			for (let x = 0; x < size; x++) {
				const i = (y * size + x) * 4;
				if (Math.abs(fast[i] - empty[i]) <= 3) continue;
				if (Math.hypot(x / size - 0.5, y / size - 0.5) * 2 < 0.49) middle++;
				else edge++;
			}
		check("streaks at the edge", edge > 500, edge);
		check("streaks leave the middle free", middle === 0, middle);
		streaks.update({ time: 1, speed: 0.4, travel: 40 });
		const slow = changed(empty, draw());
		check(
			"streaks follow the speed",
			slow > 0 && slow < edge,
			`${slow} < ${edge}`,
		);
		streaks.setReducedMotion(true);
		streaks.update({ time: 1, speed: 1, travel: 40 });
		const calm = changed(empty, draw("effect-streaks-reduced"));
		check(
			"streaks with reduced motion",
			calm < edge * 0.6,
			`${calm} < ${edge}`,
		);
	});

	during("dash", new temporal.DashBurst(), (dash) => {
		look(4, 2, 5);
		const dark = draw();
		dash.trigger({ time: 1, position: [0, 0, 1], direction: [0, 0, -1] });
		const at = (time, name) => {
			dash.moveTo([0, 0, 1 - (time - 1) * 8]);
			dash.update(time);
			return draw(name);
		};
		const early = at(1.12, "effect-dash");
		check("dash shows", changed(dark, early) > 800, changed(dark, early));
		at(1.6);
		check("dash is over", changed(dark, at(3)) === 0, changed(dark, at(3)));
		check(
			"dash backward",
			changed(early, at(1.12)) === 0,
			changed(early, at(1.12)),
		);
		const brightest = (data) => {
			let most = 0;
			let sum = 0;
			for (let i = 0; i < data.length; i += 4) {
				const gain =
					Math.max(0, data[i] - dark[i]) +
					Math.max(0, data[i + 1] - dark[i + 1]);
				most = Math.max(most, gain);
				sum += gain;
			}
			return [most, sum];
		};
		const normal = brightest(early);
		dash.setReducedFlash(true);
		const calm = brightest(at(1.12, "effect-dash-reduced-flash"));
		check(
			"dash with reduced flash",
			calm[1] < normal[1] * 0.6 && calm[0] <= normal[0],
			`${calm} < ${normal}`,
		);
		at(1.12);
	});

	during("clock", new temporal.ClockFragments(), (clock) => {
		look(0, 0, 5);
		const dark = draw();
		clock.place([0, 0, 0]);
		clock.update(3, 1);
		const three = draw("effect-clock");
		check("clock shows", changed(dark, three) > 800, changed(dark, three));
		clock.update(2.5, 1);
		check("clock turns", changed(three, draw()) > 400, changed(three, draw()));
		clock.update(3, 1);
		check(
			"clock backward",
			changed(three, draw()) === 0,
			changed(three, draw()),
		);
	});

	during("portal", new temporal.LayeredPortal({ radius: 1.6 }), (portal) => {
		// A bright box behind the portal shows whether the veils cover it.
		const box = new three.Mesh(
			new three.BoxGeometry(1, 1, 0.1),
			new three.MeshBasicMaterial({ color: "#ff0000" }),
		);
		box.position.z = -3;
		scene.add(box);
		look(0, 0, 6);
		const red = (data) => {
			let count = 0;
			for (let i = 0; i < data.length; i += 4)
				if (data[i] > 200 && data[i + 1] < 60) count++;
			return count;
		};
		const open = red(draw());
		portal.place([0, 0, 0]);
		const seen = new Map();
		const steps = [0, 0.15, 0.3, 0.5, 0.65, 0.8, 1];
		for (const p of steps) {
			portal.update(p * 3, p);
			seen.set(p, draw(`effect-portal-${p}`));
		}
		check(
			"portal closed at 0.5",
			red(seen.get(0.5)) === 0,
			`${red(seen.get(0.5))} of ${open}`,
		);
		check(
			"portal open at 1",
			red(seen.get(1)) > open * 0.9,
			`${red(seen.get(1))} of ${open}`,
		);
		check("portal absent at 0", red(seen.get(0)) === open, red(seen.get(0)));
		let worst = 0;
		for (let round = 0; round < 25; round++)
			for (const p of round % 2 ? steps : [...steps].reverse()) {
				portal.update(p * 3, p);
				worst = Math.max(worst, changed(seen.get(p), draw(), 0));
			}
		check("portal after 25 crossings", worst === 0, `${worst} pixels`);
		// Through the plane of the portal.
		portal.update(1, 0.5);
		look(0, 0, 0.05, [0, 0, -5]);
		const near = red(draw());
		check("portal does not fill the screen at the crossing", near > 0, near);
		scene.remove(box);
		box.geometry.dispose();
		box.material.dispose();
	});

	during("fracture", new temporal.FractureFront(), (front) => {
		look(5, 5, 8, [0, 0, 0]);
		const dark = draw();
		const at = (distance, name) => {
			front.update({ time: 0, distance, position: [0, 0, -(distance - 100)] });
			return draw(name);
		};
		const one = at(100, "effect-fracture");
		check("fracture shows", changed(dark, one) > 2000, changed(dark, one));
		let step = 0;
		let last = one;
		for (let d = 100; d < 134; d += 0.05) {
			front.update({ time: 0, distance: d, position: [0, 0, 0] });
			const now = draw();
			if (d > 100) step = Math.max(step, changed(last, now, 60));
			last = now;
		}
		check(
			"fracture moves without a jump",
			step < 2500,
			`${step} pixels in 5 cm`,
		);
		check(
			"fracture backward",
			changed(one, at(100), 0) === 0,
			changed(one, at(100), 0),
		);
	});

	// Ribbon and echo: a shift in the middle of the movement gives the same picture.
	for (const [name, make, follow] of [
		[
			"ribbon",
			() => new temporal.TravelRibbon({ length: 5, width: 0.6 }),
			(ribbon, i, point) => {
				ribbon.moveTo(point);
				ribbon.update();
			},
		],
		[
			"echo",
			() =>
				new temporal.TemporalEcho({
					parts: [
						new three.BoxGeometry(1, 1, 1),
						new three.SphereGeometry(0.5, 12, 8),
					],
					lifetime: 0.8,
				}),
			(echo, i, [x, y, z]) => {
				const matrix = new three.Matrix4();
				echo.record(i / 60, [
					matrix.clone().setPosition(x, y, z),
					matrix.clone().setPosition(x, y + 0.9, z),
				]);
				echo.update(i / 60);
			},
		],
	])
		during(name, make(), (effect) => {
			const run = (shifts) => {
				effect.reset();
				let origin = 0;
				let z = 0;
				for (let i = 0; i <= 100; i++) {
					if (shifts && i % 23 === 22) {
						const offset = i * 0.12 - origin;
						origin += offset;
						effect.rebase([0, 0, offset]);
					}
					z = origin - i * 0.12;
					follow(effect, i, [Math.sin(i * 0.1), 0, z]);
				}
				look(5, 3, z + 5, [0, 0, z + 1.5]);
				return draw(shifts ? `effect-${name}-shifted` : `effect-${name}`);
			};
			const plain = run(false);
			effect.object.visible = false;
			const dark = draw();
			effect.object.visible = true;
			check(`${name} shows`, changed(dark, plain) > 800, changed(dark, plain));
			const shifted = run(true);
			check(
				`${name} after shifts`,
				changed(plain, shifted) < 30,
				`${changed(plain, shifted)} pixels`,
			);
		});

	// Outfit sweep: every ending gives the original picture and the original materials back.
	{
		const texture = new three.DataTexture(
			new Uint8Array([255, 120, 60, 255, 60, 120, 255, 255]),
			2,
			1,
		);
		texture.needsUpdate = true;
		const outfit = new three.Group();
		const materials = [
			new three.MeshStandardMaterial({ color: "#dd8855" }),
			new three.MeshPhysicalMaterial({ color: "#55aadd", clearcoat: 1 }),
			new three.MeshBasicMaterial({ map: texture }),
			new three.MeshToonMaterial({ color: "#88cc66" }),
			new three.MeshPhongMaterial({ color: "#cc66aa" }),
			new three.MeshLambertMaterial({ color: "#eeeeaa" }),
		];
		const shapes = new three.SphereGeometry(0.6, 24, 16);
		for (const [i, material] of materials.entries()) {
			const mesh = new three.Mesh(shapes, material);
			mesh.position.set((i % 3) * 1.4 - 1.4, i < 3 ? 0.7 : -0.7, 0);
			outfit.add(mesh);
		}
		const many = new three.InstancedMesh(shapes, materials[0], 2);
		many.setMatrixAt(
			0,
			new three.Matrix4().makeScale(0.4, 0.4, 0.4).setPosition(-2, 0, 0.6),
		);
		many.setMatrixAt(
			1,
			new three.Matrix4().makeScale(0.4, 0.4, 0.4).setPosition(2, 0, 0.6),
		);
		outfit.add(many);
		scene.add(outfit);
		look(0, 0, 6);
		const whole = draw("outfit-before");
		outfit.visible = false;
		const none = draw();
		outfit.visible = true;
		const same = () =>
			outfit.children.every(
				(mesh, i) => mesh.material === (materials[i] ?? materials[0]),
			);
		const start = memory();
		for (const pattern of ["sweep", "dissolve"])
			for (const end of ["cancel", "finish", "dispose"]) {
				const sweep = new temporal.MaterialSweep(outfit, {
					pattern,
					mode: end === "dispose" ? "hide" : "reveal",
				});
				const reveals = end !== "dispose";
				const first = changed(reveals ? none : whole, draw(), 12);
				sweep.setProgress(0.5);
				const half = draw(end === "finish" ? `outfit-${pattern}` : undefined);
				const parts = [changed(whole, half), changed(none, half)];
				sweep.setProgress(1);
				const last = changed(reveals ? whole : none, draw(), 12);
				check(
					`outfit ${pattern} ${end} ends are clean`,
					first === 0 && last === 0,
					`${first}, ${last}`,
				);
				check(
					`outfit ${pattern} ${end} is partial`,
					parts[0] > 1500 && parts[1] > 1500,
					parts,
				);
				sweep.setProgress(0.4);
				sweep[end]();
				outfit.visible = true;
				const back = changed(whole, draw("outfit-after"), 0);
				check(
					`outfit ${pattern} ${end} restores`,
					same() && back === 0,
					`${back} pixels`,
				);
			}
		check(
			"outfit disposal",
			String(memory()) === String(start),
			`${start} → ${memory()}`,
		);
		scene.remove(outfit);
		many.dispose();
		shapes.dispose();
		texture.dispose();
		for (const material of materials) material.dispose();
	}
	renderer.dispose();
	renderer.forceContextLoss();
	return { checks, pictures };
}
