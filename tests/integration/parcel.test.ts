import { afterAll, expect, test } from "bun:test";
import Ajv from "ajv";
import {
	createParticleStage,
	particlePresets,
	particleSprites,
} from "../../packages/core/src";
import schema from "../../packages/schema/particles.schema.json";
import {
	PanelBurst,
	StackRipple,
	XrayReveal,
} from "../../packages/three/src/parcel";

// The workspace root has no Three.js of its own.
const three = (await import(
	Bun.resolveSync("three", `${import.meta.dir}/../../packages/three/src`)
)) as typeof import("three");
const { Box3, InstancedMesh, Matrix4, Mesh, Vector3 } = three;
type Material = import("three").Material;
type Vec4 = import("three").Vector4;

const stage = await createParticleStage(
	await Bun.file(
		"packages/core/src/generated/genavfx_wasm_bg.wasm",
	).arrayBuffer(),
);
afterAll(() => stage.dispose());
const validate = new Ajv().compile(schema);
const count = () => stage.packets().length / 16;

test("the schema and Rust know the heart and the paw in every facing", () => {
	expect(particleSprites.slice(9, 12)).toEqual(["chunk", "heart", "paw"]);
	const base = particlePresets["heart-puff"];
	for (const sprite of ["heart", "paw"] as const)
		for (const facing of ["camera", "surface", "velocity", "tumble"] as const) {
			const document = {
				...base,
				id: `${sprite}-${facing}`,
				emitters: [{ ...base.emitters[0], sprite, facing }],
			};
			expect(validate(document)).toBe(true);
			stage.clear();
			stage.play(document);
			stage.update(1 / 60);
			expect(count()).toBe(base.emitters[0].burst as number);
			// Sprite and facing share one number of the packet.
			expect(stage.packets()[12] % 16).toBe(particleSprites.indexOf(sprite));
		}
});

test("parcel presets end in time, and paw prints need a way", () => {
	const lasts = (name: keyof typeof particlePresets) => {
		stage.clear();
		stage.play(name, { seed: 3 });
		let ticks = 0;
		do stage.update(1 / 60);
		while (count() > 0 && ++ticks < 600);
		return ticks / 60;
	};
	expect(lasts("tape-snap")).toBeLessThan(0.4);
	expect(lasts("cardboard-scraps")).toBeLessThan(1.2);
	expect(lasts("heart-puff")).toBeLessThan(1.6);
	const peanuts = lasts("packing-peanuts");
	expect(peanuts).toBeGreaterThan(1.7);
	expect(peanuts).toBeLessThan(2.8);

	stage.clear();
	const steps = stage.play("paw-steps");
	for (let i = 0; i < 60; i++) stage.update(1 / 60);
	expect(count()).toBe(0);
	for (let i = 1; i <= 60; i++) {
		steps.place([0, 0, i / 60]);
		stage.update(1 / 60);
	}
	const perMeter = particlePresets["paw-steps"].emitters[0].perMeter as number;
	expect(Math.abs(count() - perMeter)).toBeLessThanOrEqual(1);
	// Flat on the ground: the prints stay just above the way.
	const packets = stage.packets();
	for (let i = 0; i < packets.length; i += 16)
		expect(packets[i + 1]).toBeLessThan(0.05);
	steps.stop();
	for (let i = 0; i < 600 && count(); i++) stage.update(1 / 60);
	expect(count()).toBe(0);
});

/** Runs the hook of a material on the real shader of Three.js, so a renamed chunk fails here and not in a game. */
function compiled(material: Material, library: string) {
	const source = (
		three.ShaderLib as Record<
			string,
			{ vertexShader: string; fragmentShader: string }
		>
	)[library];
	const shader = {
		vertexShader: source.vertexShader,
		fragmentShader: source.fragmentShader,
		uniforms: {} as Record<string, { value: unknown }>,
	};
	material.onBeforeCompile(shader as never, null as never);
	return shader;
}
const times = (text: string, part: string) => text.split(part).length - 1;

test("both patches fit all mesh materials in any order", () => {
	const kinds = [
		["physical", () => new three.MeshStandardMaterial()],
		["physical", () => new three.MeshPhysicalMaterial()],
		["lambert", () => new three.MeshLambertMaterial()],
		["toon", () => new three.MeshToonMaterial()],
		["basic", () => new three.MeshBasicMaterial()],
	] as const;
	for (const [library, create] of kinds) {
		const xray = new XrayReveal();
		const ripple = new StackRipple();
		const one = create();
		const other = create();
		xray.patch(one);
		ripple.patch(one);
		ripple.patch(other);
		xray.patch(other);
		const { version } = one;
		xray.patch(one);
		ripple.patch(one);
		expect(one.version).toBe(version);

		const shader = compiled(one, library);
		const { vertexShader, fragmentShader } = shader;
		expect(compiled(other, library)).toMatchObject({
			vertexShader,
			fragmentShader,
		});
		expect(one.customProgramCacheKey()).toBe(other.customProgramCacheKey());
		expect(one.customProgramCacheKey()).not.toBe(
			create().customProgramCacheKey(),
		);
		expect(times(vertexShader, "transformed += (rippleBy")).toBe(1);
		// The shift comes before the position is used, by the x-ray as well.
		expect(vertexShader.indexOf("transformed += (rippleBy")).toBeLessThan(
			vertexShader.indexOf("#include <project_vertex>"),
		);
		expect(vertexShader.indexOf("vXrayAt =")).toBeGreaterThan(
			vertexShader.indexOf("#include <project_vertex>"),
		);
		// Glass replaces the final alpha, so an opaque shader can show it.
		expect(fragmentShader.indexOf("gl_FragColor = xrayGlass")).toBeGreaterThan(
			fragmentShader.indexOf("#include <opaque_fragment>"),
		);
		expect(Object.keys(shader.uniforms).sort()).toEqual([
			"uRippleAt",
			"uRippleRun",
			"uRippleWay",
			"uXrayCenter",
			"uXrayPrint",
			"uXrayRim",
			"uXrayShape",
			"uXrayState",
		]);
	}
	const shadow = new three.MeshDepthMaterial();
	new StackRipple().patch(shadow);
	expect(compiled(shadow, "depth").vertexShader).toContain("rippleShift(");
	const own = new three.ShaderMaterial();
	expect(() => new XrayReveal().patch(own)).toThrow(TypeError);
	expect(() => new StackRipple().patch(own)).toThrow(TypeError);
});

test("hooks of the host run once, no matter when they arrive", () => {
	const ripple = new StackRipple();
	const early = new three.MeshStandardMaterial();
	early.onBeforeCompile = (shader) => {
		shader.fragmentShader += "// early";
	};
	ripple.patch(early);
	const late = new three.MeshStandardMaterial();
	ripple.patch(late);
	late.onBeforeCompile = (shader) => {
		shader.fragmentShader += "// late";
	};
	for (const [material, text] of [
		[early, "// early"],
		[late, "// late"],
	] as const) {
		const { vertexShader, fragmentShader } = compiled(material, "physical");
		expect(times(fragmentShader, text)).toBe(1);
		expect(times(vertexShader, "vec3 rippleShift(")).toBe(1);
	}
	// Hooks with different text never share a program.
	const plain = new three.MeshStandardMaterial();
	ripple.patch(plain);
	const keys = [early, late, plain].map((one) => one.customProgramCacheKey());
	expect(new Set(keys).size).toBe(3);

	// A hook that calls the one before it does not add the lines twice.
	const before = late.onBeforeCompile;
	late.onBeforeCompile = (shader, renderer) => {
		before.call(late, shader, renderer);
		shader.fragmentShader += "// chained";
	};
	const chained = compiled(late, "physical");
	expect(times(chained.vertexShader, "vec3 rippleShift(")).toBe(1);
	expect(times(chained.fragmentShader, "// late")).toBe(1);
	expect(times(chained.fragmentShader, "// chained")).toBe(1);
	// A key of the host stays part of the key.
	late.customProgramCacheKey = () => "host";
	expect(late.customProgramCacheKey()).toStartWith("host|");
});

/** Three.js calls this right before a draw. */
const drawWith = (material: Material, mesh: InstanceType<typeof Mesh>) =>
	material.onBeforeRender(
		null as never,
		null as never,
		null as never,
		mesh.geometry,
		mesh,
		null as never,
	);
const cube = (x = 0) => {
	const mesh = new Mesh(new three.BoxGeometry());
	mesh.position.x = x;
	mesh.updateMatrixWorld();
	mesh.geometry.computeBoundingSphere();
	return mesh;
};
const wait = (effect: { update(seconds: number): void }, seconds: number) => {
	for (let t = 0; t < seconds; t += 1 / 60) effect.update(1 / 60);
};

test("the x-ray borrows the flags of a material only while it is open", () => {
	const xray = new XrayReveal();
	const material = new three.MeshStandardMaterial();
	xray.patch(material);
	const { version } = material;
	const flags = () => [
		material.transparent,
		material.depthWrite,
		material.forceSinglePass,
	];
	const solid = flags();
	const mesh = cube();
	expect(xray.progress).toBe(0);
	xray.update(1);
	expect(flags()).toEqual(solid);
	for (const [center, radius] of [
		[[0, Number.NaN, 0], 3],
		[[0, 0, 0], 0],
		[[0, 0, 0], Number.POSITIVE_INFINITY],
	] as const)
		xray.open(center, radius);
	xray.update(1);
	expect(xray.progress).toBe(0);

	xray.open(new Vector3(0, 0, 0), 3);
	expect(flags()).toEqual(solid);
	wait(xray, 0.2);
	drawWith(material, mesh);
	// The ring still moves: solid parts must hide each other.
	expect(flags()).toEqual([true, true, true]);
	const early = xray.progress;
	expect(early).toBeGreaterThan(0);
	wait(xray, 1);
	drawWith(material, mesh);
	expect(xray.progress).toBe(1);
	expect(flags()).toEqual([true, false, true]);
	// A parcel outside stays solid.
	drawWith(material, cube(5));
	expect(material.depthWrite).toBe(true);
	xray.close();
	wait(xray, 1);
	expect(xray.progress).toBe(0);
	expect(flags()).toEqual(solid);
	// Nothing of it asked for another shader.
	expect(material.version).toBe(version);

	// A pile larger than the radius keeps its depth.
	xray.open([0, 0, 0], 3);
	wait(xray, 0.1);
	drawWith(material, mesh);
	drawWith(material, cube(5));
	wait(xray, 1);
	drawWith(material, mesh);
	expect(material.depthWrite).toBe(true);

	// Another reveal takes over, and a glass material of the host stays one.
	material.transparent = false;
	const next = new XrayReveal();
	next.patch(material);
	expect(flags()).toEqual(solid);
	xray.dispose();
	const window = new three.MeshBasicMaterial({
		transparent: true,
		depthWrite: false,
	});
	next.patch(window);
	next.open([0, 0, 0], 3);
	wait(next, 1);
	next.dispose();
	next.dispose();
	expect([window.transparent, window.depthWrite]).toEqual([true, false]);
	expect(flags()).toEqual(solid);
	expect(next.progress).toBe(0);
	expect(() => new XrayReveal({ edgeWidth: 0 })).toThrow(RangeError);
	expect(() => new XrayReveal({ rimPower: -1 })).toThrow(RangeError);
});

test("the print of the glass has an opacity of its own", () => {
	const print = (printOpacity?: number) => {
		const xray = new XrayReveal({ printOpacity });
		const material = new three.MeshStandardMaterial();
		xray.patch(material);
		const shader = compiled(material, "physical");
		const { value } = shader.uniforms.uXrayPrint;
		const [most, least] = (value as import("three").Vector2).toArray();
		return { most, least, text: shader.fragmentShader };
	};
	const usual = print();
	expect([usual.most, usual.least]).toEqual([0.5, 0.22]);
	const faint = print(0.16);
	expect(faint.most).toBe(0.16);
	// It shows while the ring moves as well.
	expect(faint.least).toBeLessThan(faint.most);
	// Without print, the empty sides still must not write depth.
	expect(print(0)).toMatchObject({ most: 0, least: 0.22 });
	expect(print(7).most).toBe(1);
	expect(faint.text).toBe(usual.text);
});

test("reduced motion can change at any time without a new shader", () => {
	const effects = [new XrayReveal(), new StackRipple()] as const;
	const [xray, ripple] = effects;
	const material = new three.MeshStandardMaterial();
	for (const effect of effects) effect.patch(material);
	const { uniforms } = compiled(material, "physical");
	const version = material.version;
	const key = material.customProgramCacheKey();
	const state = uniforms.uXrayState.value as InstanceType<typeof Vector3>;
	const shape = uniforms.uXrayShape.value as Vec4;
	const way = uniforms.uRippleWay.value as Vec4[];

	xray.open([0, 0, 0], 3);
	wait(xray, 0.2);
	const { progress } = xray;
	const covered = shape.x;
	expect(covered).toBeLessThan(3);
	expect([state.x, state.y]).toEqual([1, 1]);
	xray.setReducedMotion(true);
	// All of it is covered at once and fades, without the light of a ring.
	expect(xray.progress).toBe(progress);
	expect(shape.x).toBe(3.5);
	expect(state.x).toBeLessThan(1);
	expect(state.y).toBe(0);
	xray.setReducedMotion(false);
	expect([shape.x, state.x, state.y]).toEqual([covered, 1, 1]);
	xray.close();
	wait(xray, 1);
	xray.setReducedMotion(true);
	expect(state.x).toBe(0);
	expect(material.transparent).toBe(false);

	ripple.hit([0, 0, 0], { strength: 0.3 });
	ripple.setReducedMotion(true);
	ripple.setReducedMotion(true);
	expect(way[0].w).toBeCloseTo(0.1);
	ripple.hit([0, 0, 0], { strength: 0.3 });
	expect(way[1].w).toBeCloseTo(0.1);
	ripple.setReducedMotion(false);
	expect(way[0].w).toBeCloseTo(0.3);
	expect(way[1].w).toBeCloseTo(0.3);
	expect(way[2].w).toBe(0);
	expect(material.version).toBe(version);
	expect(material.customProgramCacheKey()).toBe(key);

	// A box ends the way it began. The next one follows the setting.
	const burst = new PanelBurst();
	const lowest = () => {
		wait(burst, 0.8);
		return extent(burst).max.y;
	};
	burst.play({ position: [0, 0.5, 0], seed: 1 });
	burst.setReducedMotion(true);
	expect(lowest()).toBeGreaterThan(0.15);
	burst.clear();
	burst.play({ position: [0, 0.5, 0], seed: 1 });
	expect(lowest()).toBeLessThan(0.1);
	burst.clear();
	burst.setReducedMotion(false);
	burst.play({ position: [0, 0.5, 0], seed: 1 });
	expect(lowest()).toBeGreaterThan(0.15);
});

test("ripples share a fixed number of waves", () => {
	const ripple = new StackRipple({ waves: 2 });
	const material = new three.MeshStandardMaterial();
	ripple.patch(material);
	const { uniforms } = compiled(material, "physical");
	const at = uniforms.uRippleAt.value as Vec4[];
	const way = uniforms.uRippleWay.value as Vec4[];
	const running = () => way.filter(({ w }) => w > 0).length;
	expect(at).toHaveLength(2);
	expect(running()).toBe(0);
	ripple.hit([1, 0, 0]);
	expect(way[0].toArray()).toEqual([0, 0, 0, 0.08]);
	ripple.update(0.1);
	ripple.hit(new Vector3(2, 0, 0), { direction: [0, -3, 0], strength: 0.2 });
	expect(way[1].toArray()).toEqual([0, -1, 0, 0.2]);
	ripple.update(0.1);
	expect(running()).toBe(2);
	// The oldest one gives way.
	ripple.hit([3, 0, 0]);
	expect(at.map(({ x }) => x)).toEqual([3, 2]);
	expect(at.map(({ w }) => w)).toEqual([0, 0.1]);
	ripple.hit([0, Number.NaN, 0]);
	ripple.hit([9, 0, 0], { strength: 0 });
	expect(at.map(({ x }) => x)).toEqual([3, 2]);
	expect(() => ripple.hit([0, 0, 0], { speed: 0 })).toThrow(RangeError);
	// Reach over speed, and the shaking itself.
	wait(ripple, 4 / 8 + 0.7 + 0.05);
	expect(running()).toBe(0);
	ripple.hit([1, 0, 0]);
	ripple.clear();
	expect(running()).toBe(0);
	ripple.dispose();
	ripple.dispose();

	const calm = new StackRipple({ reducedMotion: true });
	calm.patch(material);
	calm.hit([0, 0, 0], { strength: 0.3 });
	// The same uniform objects now show the other pile of waves.
	expect((uniforms.uRippleWay.value as Vec4[])[0].w).toBeCloseTo(0.1);
	for (const waves of [0, 1.5, 17])
		expect(() => new StackRipple({ waves })).toThrow(RangeError);
});

const matrix = new Matrix4();
const panels = (burst: PanelBurst) =>
	Array.from({ length: burst.object.count }, (_, i) => {
		burst.object.getMatrixAt(i, matrix);
		return matrix.clone();
	});
const extent = (burst: PanelBurst) => {
	const box = new Box3().makeEmpty();
	const unit = new Box3(
		new Vector3(-0.5, -0.5, -0.5),
		new Vector3(0.5, 0.5, 0.5),
	);
	for (const panel of panels(burst))
		box.union(unit.clone().applyMatrix4(panel));
	return box;
};

test("a box starts closed, opens toward its direction and is gone in time", () => {
	const burst = new PanelBurst({ size: [1, 0.6, 0.8] });
	expect(burst.playing).toBe(false);
	expect(burst.object).toBeInstanceOf(InstancedMesh);
	const sides = [
		[1, 0, 0],
		[-1, 0, 0],
		[0, 1, 0],
		[0, -1, 0],
		[0, 0, 1],
		[0, 0, -1],
	] as const;
	for (const direction of sides) {
		burst.play({ position: [2, 3, 4], direction, seed: 5 });
		expect(burst.playing).toBe(true);
		expect(burst.object.count).toBe(9);
		// The panels fill the box and nothing around it.
		const closed = extent(burst);
		const size = closed.getSize(new Vector3());
		const middle = closed.getCenter(new Vector3());
		for (const [seen, wanted] of [
			[size, [1, 0.6, 0.8]],
			[middle, [2, 3, 4]],
		] as const)
			for (let axis = 0; axis < 3; axis++)
				expect(Math.abs(seen.getComponent(axis) - wanted[axis])).toBeLessThan(
					0.012,
				);
		// The flaps leave through the side of the direction first.
		burst.update(0.12);
		const open = extent(burst);
		const toward = new Vector3(...direction);
		const gain = open.getCenter(new Vector3()).sub(middle).dot(toward);
		expect(gain).toBeGreaterThan(0.05);
		burst.clear();
		expect(burst.playing).toBe(false);
	}
	burst.play({ position: [0, 0, 0] });
	wait(burst, 1.05);
	expect(burst.playing).toBe(true);
	wait(burst, 0.1);
	expect(burst.playing).toBe(false);
	expect(burst.object.visible).toBe(false);
	burst.play({ position: [0, Number.NaN, 0] });
	expect(burst.playing).toBe(false);
});

test("a box is a function of its age and seed", () => {
	const at = (seed: number, steps: number, mode?: "fold") => {
		const burst = new PanelBurst();
		burst.play({ position: [0, 1, 0], rotation: [0, 2, 0, 2], seed, mode });
		for (let i = 0; i < steps; i++) burst.update(0.6 / steps);
		return panels(burst).flatMap(({ elements }) => elements);
	};
	const far = (a: number[], b: number[]) =>
		Math.max(...a.map((value, i) => Math.abs(value - b[i])));
	expect(at(4, 6)).toEqual(at(4, 6));
	expect(far(at(4, 1), at(4, 60))).toBeLessThan(1e-5);
	expect(far(at(4, 6), at(5, 6))).toBeGreaterThan(0.05);

	// Folded down, everything lies on the floor of the box.
	const fold = new PanelBurst();
	fold.play({ position: [0, 0.5, 0], mode: "fold" });
	wait(fold, 0.8);
	const flat = extent(fold);
	expect(flat.max.y).toBeLessThan(0.1);
	expect(flat.min.y).toBeGreaterThan(-0.05);
	expect(flat.max.x - flat.min.x).toBeGreaterThan(2.5);
	// Reduced motion folds as well.
	const calm = new PanelBurst({ reducedMotion: true });
	calm.play({ position: [0, 0.5, 0] });
	wait(calm, 0.8);
	expect(extent(calm).max.y).toBeLessThan(0.1);
});

test("boxes share a capacity, reuse their buffers and free everything", () => {
	const burst = new PanelBurst({ capacity: 2 });
	const { array } = burst.object.instanceMatrix;
	const place = (x: number) => burst.play({ position: [x, 0, 0], seed: 1 });
	const middles = () => {
		const all: number[] = [];
		for (let i = 0; i < burst.object.count; i += 9) {
			burst.object.getMatrixAt(i + 8, matrix);
			all.push(Math.round(matrix.elements[12]));
		}
		return all;
	};
	place(10);
	burst.update(0.05);
	place(20);
	burst.update(0.05);
	expect(middles()).toEqual([10, 20]);
	place(30);
	expect(middles()).toEqual([30, 20]);
	expect(burst.object.instanceMatrix.array).toBe(array);

	const scene = new three.Scene();
	scene.add(burst.object);
	const freed: string[] = [];
	burst.object.geometry.addEventListener("dispose", () => freed.push("shape"));
	burst.object.material.addEventListener("dispose", () => freed.push("look"));
	burst.object.addEventListener("dispose", () => freed.push("matrices"));
	burst.dispose();
	expect(freed).toEqual(["shape", "look", "matrices"]);
	expect(scene.children).toHaveLength(0);
	expect(burst.playing).toBe(false);
	expect(() => new PanelBurst({ size: 0 })).toThrow(RangeError);
	expect(() => new PanelBurst({ size: [1, -1, 1] })).toThrow(RangeError);
	expect(() => new PanelBurst({ duration: 0 })).toThrow(RangeError);
	expect(() => new PanelBurst({ capacity: 0 })).toThrow(RangeError);
});
