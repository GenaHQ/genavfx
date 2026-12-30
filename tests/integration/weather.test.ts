import { expect, test } from "bun:test";
import { ProjectileWake } from "../../packages/three/src/projectile-wake";
import {
	MAX_SHELTERS,
	SkyBolt,
	WEATHER_LOOKS,
	WeatherVolume,
} from "../../packages/three/src/weather";

// The workspace root has no Three.js of its own.
const { Box3, PerspectiveCamera, Vector3 } = (await import(
	Bun.resolveSync("three", `${import.meta.dir}/../../packages/three/src`)
)) as typeof import("three");

const camera = new PerspectiveCamera(60, 16 / 9, 0.1, 500);
camera.position.set(4, 24, -7);
camera.updateMatrixWorld(true);

test("the same seed gives the same places, and another seed gives others", () => {
	const places = (seed: number) => [
		...new WeatherVolume({
			look: WEATHER_LOOKS.rain,
			count: 50,
			seed,
		}).object.geometry.getAttribute("random").array,
	];
	expect(places(3)).toEqual(places(3));
	expect(places(3)).not.toEqual(places(4));
	for (const value of places(3)) {
		expect(value).toBeGreaterThanOrEqual(0);
		expect(value).toBeLessThan(1);
	}
});

test("a long storm keeps the offset within whole boxes", () => {
	const size = [20, 12, 20] as const;
	const volume = new WeatherVolume({
		look: WEATHER_LOOKS.rain,
		count: 10,
		size,
	});
	volume.wind.set(3, 0, -2);
	const { uFlow, uCenter } = volume.object.material.uniforms;
	let whole = 0;
	for (let i = 0; i < 4000; i++) {
		volume.update(1 / 30, camera);
		whole += (WEATHER_LOOKS.rain.fall * 1) / 30;
	}
	expect(Math.abs(uFlow.value.y)).toBeLessThan(size[1] * 8);
	// What was taken away is a whole number of boxes for every pace.
	const gone = (whole + uFlow.value.y) / (size[1] * 8);
	expect(gone).toBeCloseTo(Math.round(gone), 4);
	expect(uCenter.value.distanceTo(camera.position)).toBeLessThan(size[0]);
	volume.dispose();
});

test("a scope moves the box ahead and hides what is too close", () => {
	const volume = new WeatherVolume({ look: WEATHER_LOOKS.snow, count: 10 });
	const { uCenter, uNear } = volume.object.material.uniforms;
	volume.update(0, camera);
	const eye = uCenter.value.distanceTo(camera.position);
	const near = uNear.value;
	volume.update(0, camera, { zoom: 8 });
	expect(uCenter.value.distanceTo(camera.position)).toBeGreaterThan(eye * 3);
	expect(uNear.value).toBeCloseTo(near * 8, 6);
	volume.dispose();
});

test("the amount hides everything at 0, and limits are checked", () => {
	const volume = new WeatherVolume({ look: WEATHER_LOOKS.leaves, count: 40 });
	volume.update(0.1, camera);
	expect(volume.object.visible).toBe(true);
	volume.amount = 0.5;
	expect(volume.object.geometry.instanceCount).toBe(20);
	volume.amount = 0;
	volume.update(0.1, camera);
	expect(volume.object.visible).toBe(false);
	const room = new Box3(new Vector3(0, 0, 0), new Vector3(1, 1, 1));
	volume.setShelters([room]);
	expect(volume.object.material.uniforms.uDryMax.value[0].x).toBe(1);
	volume.setShelters([]);
	expect(volume.object.material.uniforms.uDryMax.value[0].x).toBe(-1);
	expect(() => volume.setShelters(Array(MAX_SHELTERS + 1).fill(room))).toThrow(
		RangeError,
	);
	expect(
		() => new WeatherVolume({ look: WEATHER_LOOKS.rain, count: 0 }),
	).toThrow(RangeError);
	volume.dispose();
});

test("a bolt flashes, flickers and goes", () => {
	const bolt = new SkyBolt({ duration: 0.5 });
	expect(bolt.light).toBe(0);
	bolt.strike(new Vector3(0, 200, 0), new Vector3(20, 0, 0), 7);
	expect(bolt.light).toBe(1);
	expect(bolt.object.visible).toBe(true);
	const start = bolt.object.geometry.getAttribute("start");
	const end = bolt.object.geometry.getAttribute("end");
	expect([start.getX(0), start.getY(0)]).toEqual([0, 200]);
	expect(end.getX(21)).toBeCloseTo(20, 5);
	const shape = [...start.array];
	bolt.strike(new Vector3(0, 200, 0), new Vector3(20, 0, 0), 7);
	expect([...start.array]).toEqual(shape);
	bolt.update(0.6);
	expect(bolt.light).toBe(0);
	expect(bolt.object.visible).toBe(false);
	bolt.dispose();
});

test("a wake has its cone, its trail and its threads, and frees them", () => {
	const wake = new ProjectileWake({ threads: 3 });
	let meshes = 0;
	let freed = 0;
	wake.object.traverse((node) => {
		if (!("geometry" in node)) return;
		meshes++;
		(
			node as unknown as {
				geometry: { addEventListener(name: string, call: () => void): void };
			}
		).geometry.addEventListener("dispose", () => freed++);
	});
	expect(meshes).toBe(5);
	wake.strength = 0;
	expect(wake.object.visible).toBe(false);
	wake.strength = 1;
	wake.update(0.1);
	wake.update(Number.NaN);
	wake.dispose();
	expect(freed).toBe(5);
	expect(() => new ProjectileWake({ threads: 9 })).toThrow(RangeError);
	expect(() => new ProjectileWake({ radius: 0 })).toThrow(RangeError);
});
