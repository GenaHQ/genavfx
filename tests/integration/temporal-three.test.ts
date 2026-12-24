import { expect, test } from "bun:test";
import {
	ClockFragments,
	DashBurst,
	DistanceHistory,
	FractureFront,
	LayeredPortal,
	MaterialSweep,
	matricesOf,
	SpeedStreaks,
	TemporalEcho,
	type TemporalEffect,
	TemporalGroup,
	type TemporalPoint,
	TravelRibbon,
} from "../../packages/three/src/temporal";

// The workspace root has no Three.js of its own.
const three = (await import(
	Bun.resolveSync("three", `${import.meta.dir}/../../packages/three/src`)
)) as typeof import("three");
const { BoxGeometry, Group, Matrix4, Mesh, MeshStandardMaterial } = three;
type ThreeMesh = import("three").Mesh;
type Shader = import("three").ShaderMaterial;

const meshesOf = (effect: TemporalEffect) => {
	const all: ThreeMesh[] = [];
	effect.object.traverse((child) => {
		if (child instanceof Mesh) all.push(child);
	});
	return all;
};
/** Everything that decides the picture: visibility, uniforms, attributes and what is drawn of them. */
const picture = (effect: TemporalEffect) =>
	JSON.stringify(
		meshesOf(effect).map(({ visible, geometry, material }) => {
			if (!visible) return null;
			const uniforms = Object.entries((material as Shader).uniforms).filter(
				([, { value }]) => !value?.isTexture,
			);
			const attributes = Object.entries(geometry.attributes)
				.filter(([name]) => name !== "part" && name !== "normal")
				.map(([name, attribute]) => [
					name,
					Bun.hash(attribute.array as never).toString(),
				]);
			const { instanceCount } = geometry as { instanceCount?: number };
			return [uniforms, attributes, instanceCount, geometry.drawRange];
		}),
	);

/** Cross-sections of a ribbon. */
const sections = (ribbon: TravelRibbon) => {
	const { geometry } = ribbon.object as ThreeMesh;
	const { array } = (
		geometry.getAttribute("position") as unknown as {
			data: { array: Float32Array };
		}
	).data;
	const all: number[][] = [];
	const { instances } = ribbon.getStatistics();
	for (let i = 0; i < instances; i++)
		all.push([...array.subarray(i * 26, i * 26 + 12)]);
	return all;
};
const gaps = (ribbon: TravelRibbon) =>
	sections(ribbon)
		.map(([x, y, z], i, all) =>
			i
				? Math.hypot(x - all[i - 1][0], y - all[i - 1][1], z - all[i - 1][2])
				: 0,
		)
		.slice(1);

/** A bent way, by distance. */
const way = (d: number): TemporalPoint => [Math.sin(d * 0.3) * 2, 1, -d];

test("a ribbon has the same samples at every frame rate", () => {
	const walk = (steps: number) => {
		const history = new DistanceHistory(0.25, 5);
		// Straight, so that the corners of the steps do not change the way.
		for (let i = 0; i <= steps; i++) history.moveTo([0, 0, (-12 * i) / steps]);
		const { first: oldest, last: newest } = history;
		const at: number[] = [];
		for (let n = oldest; n <= newest; n++)
			at.push(history.at(n * 0.25, [0, 0, 0])[2]);
		return { oldest, newest, at, travel: history.travel };
	};
	const fine = walk(1200);
	for (const steps of [7, 60, 144]) {
		const coarse = walk(steps);
		expect(coarse.newest).toBe(fine.newest);
		expect(coarse.oldest).toBe(fine.oldest);
		expect(coarse.travel).toBeCloseTo(12, 9);
		for (const [i, z] of coarse.at.entries())
			expect(z).toBeCloseTo(fine.at[i], 6);
	}
	expect(fine.newest).toBe(48);
	expect(fine.newest - fine.oldest + 1).toBeLessThanOrEqual(
		Math.ceil(5 / 0.25) + 2,
	);
	// Standing still leaves nothing.
	const still = new DistanceHistory(0.25, 5);
	for (let i = 0; i < 100; i++) still.moveTo([1, 2, 3]);
	expect([still.first, still.last]).toEqual([0, 0]);
});

test("a ribbon keeps its length, and a shift neither moves nor stretches it", () => {
	const ribbon = new TravelRibbon({ length: 3, spacing: 0.2 });
	let origin = 0;
	const follow = (d: number) => {
		const [x, y, z] = way(d);
		ribbon.moveTo([x, y, z - origin]);
		ribbon.update();
	};
	for (let i = 0; i <= 200; i++) follow(i * 0.1);
	const before = sections(ribbon);
	expect(gaps(ribbon).reduce((sum, gap) => sum + gap, 0)).toBeCloseTo(3, 0);
	ribbon.rebase([0, 0, 1000]);
	origin = -1000;
	ribbon.update();
	const after = sections(ribbon);
	expect(after.length).toBe(before.length);
	for (const [i, [x, y, z]] of after.entries()) {
		expect(x).toBeCloseTo(before[i][0], 3);
		expect(y).toBeCloseTo(before[i][1], 3);
		expect(z - 1000).toBeCloseTo(before[i][2], 3);
	}
	for (let i = 201; i <= 220; i++) {
		follow(i * 0.1);
		expect(Math.max(...gaps(ribbon))).toBeLessThan(0.21);
	}
	ribbon.dispose();
});

test("a teleport, a reset and a missing body start the ribbon again", () => {
	const ribbon = new TravelRibbon({ length: 3, maxStep: 5 });
	const run = (from: number) => {
		for (let i = 0; i <= 20; i++) ribbon.moveTo([0, 0, from - i * 0.1]);
		ribbon.update();
	};
	run(0);
	expect(ribbon.getStatistics().drawCalls).toBe(1);
	// Farther than maxStep.
	ribbon.moveTo([50, 0, 0]);
	ribbon.update();
	expect(ribbon.getStatistics().drawCalls).toBe(0);
	expect(ribbon.travel).toBe(0);
	run(3);
	ribbon.reset();
	// Nearer than maxStep, but told.
	run(1);
	expect(Math.max(...gaps(ribbon))).toBeLessThan(0.2);
	ribbon.moveTo(null);
	ribbon.moveTo([Number.NaN, 0, 0]);
	ribbon.update();
	expect(ribbon.getStatistics().triangles).toBe(0);
	ribbon.dispose();
});

test("a rewound ribbon is the one of that time", () => {
	const ribbon = new TravelRibbon({ length: 3, spacing: 0.2, memory: 6 });
	const seen: { travel: number; picture: number[][] }[] = [];
	for (let i = 0; i <= 150; i++) {
		ribbon.moveTo(way(i * 0.1));
		ribbon.update();
		seen.push({ travel: ribbon.travel, picture: sections(ribbon) });
	}
	const most = ribbon.samples;
	expect(most).toBeLessThanOrEqual(9 / 0.2 + 2);
	for (let i = 150; i >= 100; i -= 5) {
		expect(ribbon.rewind(seen[i].travel)).toBe(true);
		ribbon.update();
		const now = sections(ribbon);
		expect(now.length).toBe(seen[i].picture.length);
		for (const [k, values] of now.entries())
			for (const [v, value] of values.entries())
				expect(Math.abs(value - seen[i].picture[k][v])).toBeLessThan(0.02);
	}
	// Continue on another way.
	for (let i = 1; i <= 20; i++) {
		const [x, y, z] = way(10);
		ribbon.moveTo([x + i * 0.1, y, z]);
	}
	ribbon.update();
	expect(Math.max(...gaps(ribbon))).toBeLessThan(0.21);
	expect(ribbon.rewind(-1)).toBe(false);
	ribbon.update();
	expect(ribbon.getStatistics().drawCalls).toBe(0);
	ribbon.dispose();
});

/** A body of three rigid parts. The last one can be missing. */
const poseAt = (time: number) =>
	[0, 1, 2].map((part) =>
		new Matrix4()
			.makeRotationY(time + part)
			.setPosition(part, Math.sin(time * 3), -time * 8),
	);
const parts = [
	new BoxGeometry(1, 1, 1),
	new BoxGeometry(0.4, 1, 0.4),
	new BoxGeometry(1, 0.2, 1),
];
/** Times of the poses that an echo shows, from their z. */
const shownTimes = (echo: TemporalEcho) => {
	const { geometry, material } = echo.object as unknown as {
		geometry: import("three").InstancedBufferGeometry;
		material: Shader;
	};
	const { data } = material.uniforms.uPoses.value.image;
	const slots = geometry.getAttribute("slot");
	return Array.from({ length: echo.getStatistics().instances }, (_, i) => ({
		time: data[slots.getX(i) * 3 * 16 + 14] / -8,
		fade: slots.getY(i),
	}));
};

test("an echo is bounded, independent of the frame rate and one draw call", () => {
	const shown = [30, 60, 144].map((rate) => {
		const echo = new TemporalEcho({
			parts,
			count: 5,
			lifetime: 0.5,
			memory: 1,
		});
		let taken = 0;
		for (let i = 0; i <= rate * 10; i++)
			if (echo.record(i / rate, poseAt(i / rate))) taken++;
		echo.update(10);
		expect(taken).toBeGreaterThanOrEqual(100);
		expect(taken).toBeLessThanOrEqual(101);
		const [now, most] = echo.samples;
		expect(now).toBe(most);
		expect(most).toBe(17);
		expect(echo.getStatistics()).toMatchObject({
			drawCalls: 1,
			triangles: 36 * echo.getStatistics().instances,
		});
		const times = shownTimes(echo);
		echo.dispose();
		return times;
	});
	for (const times of shown) {
		expect(times.length).toBeGreaterThanOrEqual(4);
		expect(times.length).toBeLessThanOrEqual(5);
		for (const [i, { time, fade }] of times.entries()) {
			expect(time).toBeLessThan(10);
			// Older ones are fainter.
			if (i) expect(fade).toBeLessThan(times[i - 1].fade);
		}
	}
});

test("an echo finds its poses again when the time runs backward", () => {
	const echo = new TemporalEcho({ parts, count: 5, lifetime: 0.5, memory: 2 });
	const seen = new Map<number, string>();
	for (let i = 0; i <= 240; i++) {
		echo.record(i / 60, poseAt(i / 60));
		echo.update(i / 60);
		seen.set(i, JSON.stringify(shownTimes(echo)));
	}
	for (let i = 240; i >= 130; i -= 10) {
		echo.update(i / 60);
		expect(JSON.stringify(shownTimes(echo))).toBe(seen.get(i) as string);
	}
	// In reverse the silhouettes trail on the side of the future, where the body comes from.
	echo.update(3, true);
	const ahead = shownTimes(echo);
	expect(ahead.length).toBeGreaterThan(3);
	for (const { time } of ahead) {
		expect(time).toBeGreaterThan(3);
		expect(time).toBeLessThan(3.5);
	}
	// A new course from 3 s forgets them.
	echo.record(3, poseAt(3));
	echo.update(3, true);
	expect(shownTimes(echo).length).toBe(0);
	echo.dispose();
});

test("an echo accepts missing parts and bodies, and shifts with the world", () => {
	const echo = new TemporalEcho({ parts, count: 4 });
	expect(echo.record(0, null)).toBe(false);
	expect(echo.record(Number.NaN, poseAt(0))).toBe(false);
	const body = new Group();
	body.position.set(1, 2, 3);
	const objects = [body, null, undefined];
	expect(echo.record(0, matricesOf(objects))).toBe(true);
	echo.rebase([10, 0, -10]);
	echo.update(0.1);
	const { data } = (echo.object.material as Shader).uniforms.uPoses.value.image;
	expect([...data.subarray(12, 16)]).toEqual([11, 2, -7, 1]);
	// The hidden parts stay hidden instead of appearing at the offset.
	expect([...data.subarray(16, 48)].every((value) => value === 0)).toBe(true);
	echo.reset();
	echo.update(0.1);
	expect(echo.getStatistics().drawCalls).toBe(0);
	expect(() => new TemporalEcho({ parts: [] })).toThrow(RangeError);
	expect(() => new TemporalEcho({ parts, memory: 1000 })).toThrow(RangeError);
	echo.dispose();
});

type Entry = [string, TemporalEffect, (time: number) => void];
/** All effects that are functions of time, with an update for a moment. */
const analytic = (seed = 1) => {
	const streaks = new SpeedStreaks({ seed });
	const dash = new DashBurst({ seed });
	const clock = new ClockFragments({ seed });
	const portal = new LayeredPortal({ seed });
	const front = new FractureFront({ seed });
	dash.trigger({ time: 1, position: [0, 1, -8], direction: [0, 0, -1] });
	const entries: Entry[] = [
		[
			"streaks",
			streaks,
			(t) => streaks.update({ time: t, speed: 0.8, travel: t * 9 }),
		],
		[
			"dash",
			dash,
			(t) => {
				dash.moveTo([0, 1, -8 * t]);
				dash.update(t);
			},
		],
		[
			"clock",
			clock,
			(t) => {
				clock.place([0, 1, -8 * t]);
				clock.update(t, 0.9);
			},
		],
		[
			"portal",
			portal,
			(t) => {
				portal.place([0, 2, -12]);
				portal.update(t, (t - 0.5) / 2);
			},
		],
		[
			"front",
			front,
			(t) =>
				front.update({
					time: t,
					distance: t * 7 - 3,
					position: [0, 0, 3 - t * 7],
				}),
		],
	];
	return entries;
};

test("the picture of a time is the same after going forward and seeking back", () => {
	for (const [name, effect, update] of analytic()) {
		const seen: string[] = [];
		for (let i = 0; i <= 150; i++) {
			update(i / 60);
			seen.push(picture(effect));
		}
		expect(new Set(seen).size, name).toBeGreaterThan(15);
		for (const i of [120, 77, 80, 30, 149, 66]) {
			update(i / 60);
			expect(picture(effect), name).toBe(seen[i]);
		}
		// A fresh effect that jumps there shows it as well.
		const [, other, jump] = analytic().find(([id]) => id === name) as Entry;
		jump(77 / 60);
		expect(picture(other), name).toBe(seen[77]);
		other.dispose();
		effect.dispose();
	}
});

test("the seed decides the pattern", () => {
	const at = (seed: number) =>
		analytic(seed).map(([, effect, update]) => {
			update(1.2);
			const result = picture(effect);
			effect.dispose();
			return result;
		});
	const [a, b, c] = [at(5), at(5), at(6)];
	expect(a).toEqual(b);
	for (const [i, one] of a.entries()) expect(one).not.toBe(c[i]);
});

test("quality and reduced motion lower the work, and off costs nothing", () => {
	for (const [name, effect, update] of analytic()) {
		const drawn = (
			quality: "off" | "low" | "medium" | "high",
			reduced = false,
		) => {
			effect.setQuality(quality);
			effect.setReducedMotion(reduced);
			update(1.2);
			return effect.getStatistics();
		};
		const [off, low, medium, high] = (
			["off", "low", "medium", "high"] as const
		).map((q) => drawn(q));
		expect(off, name).toEqual({ instances: 0, drawCalls: 0, triangles: 0 });
		expect(low.instances, name).toBeGreaterThan(0);
		expect(low.instances, name).toBeLessThan(medium.instances);
		expect(medium.instances, name).toBeLessThan(high.instances);
		expect(high.drawCalls, name).toBeLessThanOrEqual(2);
		expect(drawn("high", true).instances, name).toBeLessThan(high.instances);
		expect(() => effect.setQuality("ultra" as "high"), name).toThrow(
			RangeError,
		);
		effect.dispose();
	}
});

test("a dash is bounded in brightness and shows only between its start and its end", () => {
	const dash = new DashBurst({ intensity: 50 });
	expect(dash.peakBrightness).toBe(1.6);
	dash.setReducedMotion(true);
	expect(dash.reducedFlash).toBe(true);
	expect(dash.peakBrightness).toBe(1);
	dash.setReducedFlash(false);
	expect(dash.peakBrightness).toBe(1.6);
	expect(
		dash.trigger({ time: 2, position: [0, 0, 0], direction: [0, 0, 0] }),
	).toBe(false);
	expect(
		dash.trigger({
			time: 2,
			position: [Number.NaN, 0, 0],
			direction: [1, 0, 0],
		}),
	).toBe(false);
	dash.update(2.1);
	expect(dash.visible).toBe(false);
	expect(
		dash.trigger({ time: 2, position: [0, 0, 0], direction: [1, 0, 0] }),
	).toBe(true);
	for (const [time, visible] of [
		[1.9, false],
		[2, true],
		[2.4, true],
		[3, false],
		[2.2, true],
	] as const) {
		dash.update(time);
		expect(dash.visible).toBe(visible);
	}
	// A body that is gone takes the exhaust with it.
	dash.moveTo(null);
	dash.update(2.2);
	const { uniforms } = (dash.object as ThreeMesh).material as Shader;
	expect(uniforms.uExhaust.value).toBe(0);
	dash.rebase([5, 0, 0]);
	expect(uniforms.uOrigin.value.x).toBe(5);
	dash.reset();
	dash.update(2.2);
	expect(dash.visible).toBe(false);
	dash.dispose();
});

test("missing places hide an effect instead of failing", () => {
	const portal = new LayeredPortal();
	const clock = new ClockFragments();
	for (const effect of [portal, clock]) {
		expect(effect.place([0, 0, 0], [0, 1, 0])).toBe(true);
		effect.update(1, 0.8);
		expect(effect.visible).toBe(true);
		expect(effect.place(null)).toBe(false);
		expect(effect.visible).toBe(false);
		expect(effect.place([0, 0, 0], [0, 0, 0])).toBe(false);
		effect.dispose();
	}
	const front = new FractureFront();
	front.update({ time: 0, distance: 5, position: null });
	expect(front.getStatistics().drawCalls).toBe(0);
	front.update({ time: 0, distance: Number.NaN, position: [0, 0, 0] });
	expect(front.getStatistics().drawCalls).toBe(0);
	front.dispose();
	const sweep = new MaterialSweep(null);
	sweep.setProgress(0.5);
	expect(sweep.meshes).toBe(0);
	sweep.finish();
	expect(sweep.state).toBe("finished");
});

test("a sweep gives the original materials back in every ending", () => {
	const shared = new MeshStandardMaterial({ color: "#336699" });
	let patched = 0;
	shared.onBeforeCompile = () => {
		patched++;
	};
	const other = new MeshStandardMaterial();
	const raw = new three.ShaderMaterial();
	const outfit = new Group();
	const list = [other, shared];
	const single = new Mesh(new BoxGeometry(), shared);
	const several = new Mesh(new BoxGeometry(), list);
	const own = new Mesh(new BoxGeometry(), raw);
	outfit.add(single, several, own);
	const intact = () => {
		expect(single.material).toBe(shared);
		expect(several.material).toBe(list);
		expect(own.material).toBe(raw);
	};
	const disposed: string[] = [];
	for (const [name, material] of [
		["shared", shared],
		["other", other],
		["raw", raw],
	] as const)
		material.addEventListener("dispose", () => disposed.push(name));

	outfit.visible = false;
	for (const [end, mode, visible] of [
		["finish", "reveal", true],
		["cancel", "reveal", false],
		["dispose", "reveal", false],
		["finish", "hide", false],
		["cancel", "hide", true],
	] as const) {
		if (mode === "hide") outfit.visible = true;
		else outfit.visible = false;
		const sweep = new MaterialSweep(outfit, { mode, pattern: "dissolve" });
		expect(outfit.visible).toBe(true);
		expect(sweep.meshes).toBe(3);
		expect(sweep.skipped).toBe(1);
		const copy = single.material as import("three").MeshStandardMaterial;
		expect(copy).not.toBe(shared);
		expect(copy.color.getHex()).toBe(shared.color.getHex());
		// One copy per material, however many meshes use it.
		expect((several.material as unknown[])[1]).toBe(copy);
		let freed = 0;
		copy.addEventListener("dispose", () => freed++);
		// The shader patch of the host is kept.
		const chunk =
			"#include <common>\n#include <project_vertex>\n#include <clipping_planes_fragment>\n#include <opaque_fragment>";
		const shader = { uniforms: {}, vertexShader: chunk, fragmentShader: chunk };
		const count = patched;
		copy.onBeforeCompile(shader as never, null as never);
		expect(patched).toBe(count + 1);
		expect(shader.fragmentShader).toContain("discard");
		expect(copy.customProgramCacheKey()).not.toBe(
			shared.customProgramCacheKey(),
		);
		for (const progress of [0.3, 1, 0.2, 0]) sweep.setProgress(progress);
		sweep[end]();
		sweep.dispose();
		sweep.finish();
		intact();
		expect(freed).toBe(1);
		expect(outfit.visible).toBe(visible);
	}
	expect(disposed).toEqual([]);

	// A second sweep of the same meshes ends the first one, so that no copy counts as an original.
	const first = new MaterialSweep(outfit);
	const second = new MaterialSweep(outfit);
	expect(first.state).toBe("cancelled");
	second.dispose();
	intact();
	// A material that the host assigns meanwhile stays.
	const third = new MaterialSweep(outfit);
	single.material = other;
	third.finish();
	expect(single.material).toBe(other);
	expect(several.material).toBe(list);
	// A material that cannot be copied leaves everything as it was.
	single.material = shared;
	other.clone = () => {
		throw Error("no copy");
	};
	expect(() => new MaterialSweep(outfit)).toThrow("no copy");
	intact();
});

test("a group passes settings on, and disposal frees every resource once", () => {
	const group = new TemporalGroup({ quality: "low", reducedMotion: true });
	const ribbon = group.add(new TravelRibbon());
	const echo = group.add(new TemporalEcho({ parts }));
	const effects: TemporalEffect[] = [ribbon, echo];
	for (const [, effect, update] of analytic()) {
		group.add(effect);
		update(1.2);
		effects.push(effect);
	}
	const low = group.getStatistics();
	expect(low.drawCalls).toBe(6);
	group.setQuality("off");
	expect(group.getStatistics()).toEqual({
		instances: 0,
		drawCalls: 0,
		triangles: 0,
	});
	group.setQuality("high");
	group.setReducedMotion(false);
	expect(group.getStatistics().instances).toBeGreaterThan(low.instances * 2);
	group.rebase([1, 0, 0]);
	const freed = new Map<unknown, number>();
	const watch = (resource: {
		addEventListener(type: "dispose", f: () => void): void;
	}) => {
		freed.set(resource, 0);
		resource.addEventListener("dispose", () =>
			freed.set(resource, (freed.get(resource) ?? 0) + 1),
		);
	};
	for (const effect of effects)
		for (const mesh of meshesOf(effect)) {
			watch(mesh.geometry as never);
			watch(mesh.material as never);
		}
	watch((echo.object.material as Shader).uniforms.uPoses.value);
	expect(freed.size).toBe(17);
	group.reset();
	expect(group.getStatistics().drawCalls).toBe(0);
	group.dispose();
	group.dispose();
	expect([...freed.values()].every((count) => count === 1)).toBe(true);
	expect(group.object.children.length).toBe(0);
});
