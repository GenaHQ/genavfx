import { expect, test } from "bun:test";
import {
	AtmosphereGlow,
	CloudMaterial,
	createCloudGeometry,
	LightBeam,
} from "../../packages/three/src/atmosphere";
import { Foliage, growth, WindField } from "../../packages/three/src/foliage";
import { surfacePresets } from "../../packages/three/src/surface-presets";
import {
	createOceanUniforms,
	OceanMaterial,
	oceanQuality,
	Waterfall,
} from "../../packages/three/src/water";

// The workspace root has no Three.js of its own.
const three = (await import(
	Bun.resolveSync("three", `${import.meta.dir}/../../packages/three/src`)
)) as typeof import("three");
const { BoxGeometry, Matrix4, MeshStandardMaterial, ShaderLib, Vector3 } =
	three;

/** Runs a patch on the real shader of Three.js, so a renamed chunk fails here and not in a game. */
function patched(material: InstanceType<typeof three.Material>, lib: string) {
	const source = (
		ShaderLib as Record<
			string,
			{ vertexShader: string; fragmentShader: string }
		>
	)[lib];
	const shader = { uniforms: {}, ...source };
	material.onBeforeCompile(shader as never, undefined as never);
	return shader as {
		uniforms: Record<string, unknown>;
		vertexShader: string;
		fragmentShader: string;
	};
}

test("growth starts at nothing, goes a little too far and ends exactly grown", () => {
	expect(growth(-1)).toBe(0);
	expect(growth(0)).toBe(0);
	expect(growth(0.8)).toBe(1);
	expect(growth(99, 2)).toBe(1);
	const curve = Array.from({ length: 80 }, (_, i) => growth(i / 100));
	expect(Math.max(...curve)).toBeGreaterThan(1.05);
	expect(Math.max(...curve)).toBeLessThan(1.15);
	const calm = Array.from({ length: 80 }, (_, i) => growth(i / 100, 0.8, 0));
	expect(Math.max(...calm)).toBeLessThanOrEqual(1);
	expect(growth(Number.NaN)).toBe(0);
});

test("foliage keeps the model untouched, grows per plant and moves its shadow too", () => {
	const model = new BoxGeometry(1, 2, 1).translate(0, 1, 0);
	const wind = new WindField(0.5);
	const field = new Foliage(
		model,
		new MeshStandardMaterial({ vertexColors: true }),
		3,
		wind,
		{ young: "#ffffff" },
	);
	expect(model.getAttribute("instanceGrowth")).toBeUndefined();
	const grown = field.object.geometry.getAttribute("instanceGrowth");
	expect(field.drawn).toBe(0);
	field.setGrowth(1, 0.5);
	expect(Array.from(grown.array)).toEqual([0.5, 0, 0]);
	const version = grown.version;
	field.setGrowth(1, 0.5);
	expect(grown.version).toBe(version);
	field.setMatrix(2, new Matrix4().makeTranslation(1, 2, 3));
	const lit = patched(field.object.material, "standard");
	const depth = field.object.customDepthMaterial;
	if (!depth) throw Error("no depth material");
	const shadow = patched(depth, "depth");
	for (const shader of [lit, shadow]) {
		expect(shader.vertexShader).toContain("transformed.y *= stem");
		// All fields share the clock and the strength of one wind.
		expect(shader.uniforms.windTime).toBe(wind.uniforms.windTime);
	}
	expect(lit.vertexShader).toContain("vColor.rgb = mix(foliageYoung");
	expect(shadow.vertexShader).not.toContain("foliageYoung, vColor");
	wind.strength = 2;
	wind.update(0.5);
	expect(wind.uniforms.windStrength.value).toBe(2);
	expect(wind.uniforms.windTime.value).toBe(0.5);
	field.dispose();
});

test("hidden and absent plants are not drawn, and every plant keeps its place", () => {
	const count = 40;
	const field = new Foliage(
		new BoxGeometry(),
		new MeshStandardMaterial(),
		count,
		new WindField(),
	);
	const grown = field.object.geometry.getAttribute("instanceGrowth");
	const growthOf = Array(count).fill(0);
	const visible = Array(count).fill(true);
	for (let i = 0; i < count; i++)
		field.setMatrix(i, new Matrix4().makeTranslation(i, 0, 0));
	const at = new Matrix4();
	for (let step = 1; step < 600; step++) {
		const plant = (step * 7919) % count;
		if (step % 3) {
			growthOf[plant] = step % 5 ? (step % 11) / 10 : 0;
			field.setGrowth(plant, growthOf[plant]);
		} else {
			visible[plant] = !visible[plant];
			field.setVisible(plant, visible[plant]);
		}
		if (step % 4 === 0)
			field.setMatrix(plant, new Matrix4().makeTranslation(plant, step, 0));
		const drawn = new Map<number, number>();
		for (let slot = 0; slot < field.drawn; slot++) {
			field.object.getMatrixAt(slot, at);
			drawn.set(at.elements[12], grown.getX(slot));
		}
		const expected = growthOf.flatMap((value, i) =>
			visible[i] && value > 0 ? [i] : [],
		);
		expect([...drawn.keys()].sort((a, b) => a - b)).toEqual(expected);
		for (const [i, value] of drawn) expect(value).toBeCloseTo(growthOf[i], 6);
	}
	field.dispose();
});

test("ocean qualities differ and every shader chunk is found", () => {
	expect(
		(["low", "medium", "high"] as const).map((quality) =>
			oceanQuality({ quality }),
		),
	).toEqual([0, 1, 2]);
	const water = new OceanMaterial({ quality: "medium", deep: "#000000" });
	expect(water.defines?.OCEAN_QUALITY).toBe(1);
	const shader = patched(water, "standard");
	expect(shader.fragmentShader).toContain("oceanColor(vOceanPlace, vShore)");
	expect(shader.fragmentShader).toContain("normal = oceanBump");
	expect(shader.vertexShader).toContain("vShore =");
	water.update(2);
	expect((shader.uniforms.oceanTime as { value: number }).value).toBe(2);
	expect(createOceanUniforms({ reach: 1 }).oceanLook.value[0]).toBe(1);
	water.dispose();
});

test("a waterfall drops from its lip to its foot", () => {
	const fall = new Waterfall({ width: 0.5, height: 3, reach: 1 });
	expect(fall.foot.toArray()).toEqual([0, 0, 1]);
	const mesh = fall.object.children[0] as InstanceType<typeof three.Mesh>;
	mesh.geometry.computeBoundingBox();
	const box = mesh.geometry.boundingBox;
	expect(box?.max.y).toBeCloseTo(3, 5);
	expect(box?.min.y).toBeCloseTo(0, 5);
	expect((box?.max.x ?? 0) - (box?.min.x ?? 0)).toBeCloseTo(0.5, 5);
	// The visible side looks forward and up.
	const normal = mesh.geometry.getAttribute("normal");
	for (let i = 0; i < normal.count; i++) {
		expect(normal.getZ(i)).toBeGreaterThanOrEqual(0);
		expect(normal.getY(i)).toBeGreaterThanOrEqual(0);
	}
	expect(mesh.visible).toBe(false);
	fall.fill(1);
	expect(mesh.visible).toBe(true);
	fall.dispose();
});

test("clouds repeat for a seed and differ between seeds", () => {
	const points = (seed: number) =>
		Array.from(createCloudGeometry(seed, 1).getAttribute("position").array);
	expect(points(4)).toEqual(points(4));
	expect(points(4)).not.toEqual(points(5));
	const material = new CloudMaterial({ distance: 0.4 });
	material.light.set(0, 1, 0);
	expect(material.uniforms.light.value).toBe(material.light);
	material.dispose();
});

test("the halo reaches past its ball and a beam starts at its lamp", () => {
	const glow = new AtmosphereGlow(2, { thickness: 0.5 });
	glow.object.geometry.computeBoundingSphere();
	expect(glow.object.geometry.boundingSphere?.radius).toBeCloseTo(3, 5);
	glow.dispose();
	const beam = new LightBeam({ length: 4, start: 0.2, end: 1 });
	const position = beam.object.geometry.getAttribute("position");
	// The width at the lamp follows from the slope of the cone.
	const at = new Vector3();
	let far = 0;
	let tip = Number.POSITIVE_INFINITY;
	for (let i = 0; i < position.count; i++) {
		at.fromBufferAttribute(position, i);
		far = Math.max(far, at.z);
		tip = Math.min(tip, at.z);
	}
	expect(far).toBeCloseTo(4, 5);
	expect((1 * (0 - tip)) / (far - tip)).toBeCloseTo(0.2, 5);
	beam.strength = 0;
	expect(beam.object.visible).toBe(false);
	beam.dispose();
});

test("every surface look has the shape of its kind", () => {
	const kinds = new Set(Object.values(surfacePresets).map(({ kind }) => kind));
	expect(kinds).toEqual(
		new Set([
			"ocean",
			"flow",
			"waterfall",
			"foliage",
			"clouds",
			"atmosphere",
			"beam",
		]),
	);
	for (const [id, { name, category }] of Object.entries(surfacePresets)) {
		expect(id).toMatch(/^[a-z-]+$/);
		expect(name.length).toBeGreaterThan(0);
		expect(["water", "vegetation", "environment", "planetary"]).toContain(
			category,
		);
	}
});
