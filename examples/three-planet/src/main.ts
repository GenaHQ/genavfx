import {
	createParticleStage,
	type ParticleEffect,
	type ParticlePresetName,
} from "@genavfx/core";
import {
	AtmosphereGlow,
	CloudMaterial,
	createCloudGeometry,
	LightBeam,
} from "@genavfx/three/atmosphere";
import { type FlowPath, SurfaceFlow } from "@genavfx/three/flow";
import {
	Foliage,
	type FoliageLook,
	growth,
	WindField,
} from "@genavfx/three/foliage";
import { ParticleView } from "@genavfx/three/particles";
import { surfacePresets } from "@genavfx/three/surface-presets";
import { OceanMaterial, Waterfall } from "@genavfx/three/water";
import {
	AmbientLight,
	BufferAttribute,
	type BufferGeometry,
	Color,
	ConeGeometry,
	CylinderGeometry,
	DirectionalLight,
	Group,
	IcosahedronGeometry,
	Matrix4,
	Mesh,
	MeshStandardMaterial,
	PerspectiveCamera,
	Quaternion,
	Scene,
	SphereGeometry,
	Vector3,
	WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const $ = <T extends HTMLElement>(id: string) =>
	document.getElementById(id) as T;
const value = (id: string) => Number($<HTMLInputElement>(id).value);
const RADIUS = 2;
const UP = new Vector3(0, 1, 0);
type Triple = [number, number, number];

// 1. A planet with its own light.
const canvas = document.querySelector("canvas") as HTMLCanvasElement;
const renderer = new WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
const scene = new Scene();
const camera = new PerspectiveCamera(36, 1, 0.1, 100);
camera.position.set(0, 3, 9.5);
const orbit = new OrbitControls(camera, canvas);
orbit.enablePan = false;
const sun = new DirectionalLight("#fff3e0", 2.7);
sun.position.set(-4, 6, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.03;
const ball = new Mesh(
	new SphereGeometry(RADIUS, 128, 96),
	new MeshStandardMaterial({ color: "#87ce65", roughness: 0.8 }),
);
ball.receiveShadow = true;
scene.add(new AmbientLight("#dcecff", 1.4), sun, ball);

// 2. Particles fall toward the middle of the planet and may land on it.
const stage = await createParticleStage();
stage.setGround([0, 0, 0], RADIUS);
const view = new ParticleView();
scene.add(view.object);
const wind = new WindField();

/** Direction from the center for a latitude and a longitude. */
const direction = (lat: number, lon: number) =>
	new Vector3(
		Math.cos(lat) * Math.sin(lon),
		Math.sin(lat),
		Math.cos(lat) * Math.cos(lon),
	);

function paint(source: BufferGeometry, color: string) {
	const geometry = source.index ? source.toNonIndexed() : source;
	const c = new Color(color);
	const colors = new Float32Array(geometry.getAttribute("position").count * 3);
	for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i);
	geometry.setAttribute("color", new BufferAttribute(colors, 3));
	return geometry;
}
const tree = () =>
	mergeGeometries([
		paint(new CylinderGeometry(0.03, 0.05, 0.2, 8), "#b97848").translate(
			0,
			0.1,
			0,
		),
		paint(new IcosahedronGeometry(0.17, 3), "#4da765").translate(0, 0.32, 0),
	]);
const grass = () =>
	mergeGeometries(
		[-0.4, 0, 0.45].map((lean, i) =>
			paint(new ConeGeometry(0.022, 0.2, 5), i % 2 ? "#4da347" : "#9ddb6a")
				.translate(0, 0.1, 0)
				.rotateZ(lean),
		),
	);

// 3. A demo builds its objects and returns what to do every frame. `clean` runs when it ends.
type Frame = (dt: number, age: number) => void;
interface Demo {
	name: string;
	about: string;
	start(group: Group, clean: (() => void)[]): Frame;
}
function river(longitude: number, width: number, height: number): FlowPath {
	const normals = Array.from({ length: 60 }, (_, i) =>
		direction(1.2 - (i / 59) * 2.3, longitude + 0.16 * Math.sin(i * 0.28)),
	);
	return {
		width,
		normals,
		points: normals.map((n) => n.clone().multiplyScalar(RADIUS + height)),
	};
}
function field(
	geometry: BufferGeometry,
	look: FoliageLook,
	count: number,
	size: number,
): Demo["start"] {
	return (group, clean) => {
		const material = new MeshStandardMaterial({
			vertexColors: true,
			roughness: 0.7,
		});
		const plants = new Foliage(geometry, material, count, wind, look);
		plants.object.castShadow = plants.object.receiveShadow = true;
		group.add(plants.object);
		clean.push(() => plants.dispose());
		const matrix = new Matrix4();
		const turn = new Quaternion();
		const delays: number[] = [];
		for (let i = 0; i < count; i++) {
			// A spiral covers a sphere evenly.
			const y = 1 - (2 * (i + 0.5)) / count;
			const normal = direction(Math.asin(y), i * 2.39996);
			const scale = size * (0.8 + 0.4 * ((i * 0.618) % 1));
			matrix.compose(
				normal.clone().multiplyScalar(RADIUS - 0.005),
				turn.setFromUnitVectors(UP, normal),
				new Vector3(scale, scale, scale),
			);
			plants.setMatrix(i, matrix);
			delays.push(1 - y + 0.3 * ((i * 0.382) % 1));
		}
		return (_, age) => {
			for (const [i, delay] of delays.entries())
				plants.setGrowth(i, growth(age - delay, 0.9));
		};
	};
}
/** Plays a particle preset at places on the planet, again after `repeat` seconds unless it is 0. */
const spray = (
	name: ParticlePresetName,
	places: [lat: number, lon: number][],
	about: string,
	repeat = 0,
): Demo => ({
	name,
	about,
	start(_, clean) {
		let effects: ParticleEffect[] = [];
		let next = 0;
		clean.push(() => {
			for (const effect of effects) effect.stop();
		});
		return (_dt, age) => {
			if (age < next) return;
			next = repeat ? age + repeat : Number.POSITIVE_INFINITY;
			effects = places.map(([lat, lon]) => {
				const normal = direction(lat, lon);
				const at = normal.clone().multiplyScalar(RADIUS + 0.03);
				return stage.play(name, {
					position: at.toArray() as Triple,
					normal: normal.toArray() as Triple,
					strength: value("amount"),
				});
			});
		};
	},
});
/** Plays a preset around the whole planet. */
const around = (
	name: ParticlePresetName,
	about: string,
	scale: number,
): Demo => ({
	name,
	about,
	start(_, clean) {
		const effect = stage.play(name, { scale, strength: value("amount") });
		clean.push(() => effect.stop());
		return () => {
			const half = value("axis") / 2;
			effect.place([0, 0, 0], [0, 0, Math.sin(half), Math.cos(half)]);
		};
	},
});

const demos: Demo[] = [
	{
		name: "ocean",
		about:
			"One material and a distance to the coast per vertex. Foam washes ashore.",
		start(group, clean) {
			const geometry = new SphereGeometry(RADIUS + 0.012, 160, 120);
			const position = geometry.getAttribute("position");
			const shore = new Float32Array(position.count);
			const islands = [
				[0.35, 0.1, 0.62],
				[-0.45, 0.75, 0.42],
				[-0.2, -0.85, 0.5],
				[0.9, -1.4, 0.45],
				[0.1, 2.6, 0.7],
			];
			const at = new Vector3();
			for (let i = 0; i < position.count; i++) {
				at.fromBufferAttribute(position, i).normalize();
				const wave = 0.06 * Math.sin(at.x * 9 + at.y * 7);
				const far = Math.min(
					...islands.map(
						([lat, lon, size]) =>
							at.angleTo(direction(lat, lon)) * RADIUS - size - wave,
					),
				);
				shore[i] = far || 1e-4;
				// The surface dives under the land instead of ending in a hard edge.
				at.multiplyScalar(
					RADIUS + 0.012 + Math.max(-0.05, Math.min(0, far) * 0.3),
				);
				position.setXYZ(i, at.x, at.y, at.z);
			}
			geometry.setAttribute("shore", new BufferAttribute(shore, 1));
			const water = new OceanMaterial(surfacePresets.ocean.options);
			const mesh = new Mesh(geometry, water);
			mesh.receiveShadow = true;
			group.add(mesh);
			clean.push(() => {
				geometry.dispose();
				water.dispose();
			});
			return (dt) => water.update(dt);
		},
	},
	{
		name: "river-flow",
		about:
			"Strips fill along any line and keep flowing. The road marks and the wire use the same class.",
		start(group, clean) {
			const flows = [
				new SurfaceFlow(
					[river(-0.7, 0.34, 0.01)],
					surfacePresets["river-flow"].options,
				),
				new SurfaceFlow([river(0, 0.06, 0.02)], {
					pattern: "dash",
					color: "#ffffff",
					spacing: 0.3,
				}),
				new SurfaceFlow([river(0.7, 0.08, 0.05)], {
					pattern: "pulse",
					color: "#ffc93c",
					speed: 1.4,
					glow: 0.8,
				}),
			];
			for (const flow of flows) group.add(flow.object);
			clean.push(() => {
				for (const flow of flows) flow.dispose();
			});
			let splashed = false;
			return (dt, age) => {
				for (const flow of flows) {
					flow.set(0, { amount: age / 2.5 });
					flow.update(dt);
				}
				if (age < 2.5 || splashed) return;
				splashed = true;
				const end = river(-0.7, 1, 0.02).points[59].toArray() as Triple;
				stage.play("water-splash", { position: end, normal: end });
			};
		},
	},
	{
		name: "waterfall",
		about: "A sheet of falling water with mist, foam and ripples at its foot.",
		start(group, clean) {
			const cliff = new Group();
			cliff.position.y = RADIUS - 0.15;
			const rock = new Mesh(
				new CylinderGeometry(0.62, 0.8, 1.35, 9),
				new MeshStandardMaterial({ color: "#a9adb5", roughness: 0.9 }),
			);
			rock.castShadow = rock.receiveShadow = true;
			rock.position.y = 0.55;
			const fall = new Waterfall({
				...surfacePresets.waterfall.options,
				width: 0.6,
				height: 1.15,
				reach: 0.34,
			});
			fall.object.position.set(0, 0.09, 0.58);
			cliff.add(rock, fall.object);
			group.add(cliff);
			cliff.updateWorldMatrix(true, true);
			const foot = fall.object.localToWorld(fall.foot.clone());
			const at = {
				position: foot.toArray() as Triple,
				normal: foot.toArray() as Triple,
			};
			const loops: ParticleEffect[] = [];
			clean.push(() => {
				for (const effect of loops) effect.stop();
				fall.dispose();
				rock.geometry.dispose();
				rock.material.dispose();
			});
			let ripple = 0.6;
			return (dt, age) => {
				fall.fill(age / 0.7);
				fall.update(dt);
				if (age > 0.6 && !loops.length)
					loops.push(
						stage.play("water-mist", at),
						stage.play("water-foam", at),
					);
				if (age < ripple) return;
				ripple = age + 1.6;
				stage.play("water-ripple", at);
			};
		},
	},
	{
		name: "grass-wind",
		about: "Roots stay put. Every tuft has its own phase, and gusts travel.",
		start: field(grass(), surfacePresets["grass-wind"].options, 1400, 1),
	},
	{
		name: "tree-sway",
		about:
			"Trees grow one after the other: stem, then leaves, with a small overshoot.",
		start: field(tree(), surfacePresets["tree-sway"].options, 130, 1.5),
	},
	{
		name: "stylized-clouds",
		about: "Seeded cloud shapes with a two-tone material that needs no lights.",
		start(group, clean) {
			const material = new CloudMaterial(
				surfacePresets["stylized-clouds"].options,
			);
			material.light.copy(sun.position).normalize();
			const clouds = Array.from({ length: 7 }, (_, i) => {
				const cloud = new Mesh(createCloudGeometry(i), material);
				cloud.scale.setScalar(0.34);
				group.add(cloud);
				return cloud;
			});
			clean.push(() => {
				material.dispose();
				for (const cloud of clouds) cloud.geometry.dispose();
			});
			return (_, age) => {
				for (const [i, cloud] of clouds.entries()) {
					const normal = direction(
						Math.sin(i * 2.1) * 0.8,
						i * 0.9 + age * 0.1,
					);
					cloud.position.copy(normal).multiplyScalar(RADIUS + 0.6);
					cloud.quaternion.setFromUnitVectors(UP, normal);
				}
			};
		},
	},
	{
		name: "atmospheric-glow",
		about: "A halo that keeps its shape from every side and distance.",
		start(group, clean) {
			scene.background = new Color("#27476b");
			const { options } = surfacePresets["atmospheric-glow"];
			const glow = new AtmosphereGlow(RADIUS, options);
			group.add(glow.object);
			clean.push(() => glow.dispose());
			return () => {
				glow.strength = 0.55 * value("amount");
			};
		},
	},
	{
		name: "light-beam",
		about: "A soft cone of light for lamps and lighthouses.",
		start(group, clean) {
			scene.background = new Color("#27476b");
			const beam = new LightBeam({
				...surfacePresets["light-beam"].options,
				length: 3.4,
				end: 0.55,
			});
			beam.object.position.y = RADIUS + 0.4;
			group.add(beam.object);
			clean.push(() => beam.dispose());
			return (_, age) => {
				beam.object.rotation.y = age;
				beam.strength = 0.8 * value("amount");
			};
		},
	},
	around(
		"orbital-particles",
		"Particles that circle the axis of their emitter. Tilt it below.",
		1.6,
	),
	around(
		"spherical-emission",
		"Even emission from a sphere. Rings lie flat on it.",
		2,
	),
	spray(
		"radial-gravity",
		[
			[0.9, 0.3],
			[-0.3, -0.8],
			[-0.6, 0.9],
		],
		"Fountains on every side fall back to the ground and end there.",
	),
	spray(
		"falling-leaves",
		[
			[0.8, -0.4],
			[0.2, 0.7],
			[-0.5, -0.2],
		],
		"Leaves tumble down and stay where they land.",
		2.4,
	),
	spray(
		"flower-bloom",
		[
			[0.6, 0],
			[0, -0.6],
			[0, 0.6],
		],
		"Petals and sparkles for a flower that opens.",
		1.2,
	),
	spray(
		"fireflies",
		[
			[0.7, 0.2],
			[0, -0.5],
			[-0.2, 0.7],
		],
		"Blinking lights that wander above the ground.",
	),
];

// 4. The panel.
const group = new Group();
scene.add(group);
let current = demos[0];
let clean: (() => void)[] = [];
let frame: Frame = () => {};
let age = 0;
function play(demo: Demo) {
	for (const free of clean) free();
	clean = [];
	group.clear();
	stage.clear();
	scene.background = new Color("#bfe6fa");
	current = demo;
	age = 0;
	$("about").textContent = demo.about;
	for (const button of $("list").children)
		button.setAttribute(
			"aria-pressed",
			String(button.textContent === demo.name),
		);
	frame = demo.start(group, clean);
}
$("list").replaceChildren(
	...demos.map((demo) => {
		const button = document.createElement("button");
		button.type = "button";
		button.textContent = demo.name;
		button.onclick = () => play(demo);
		return button;
	}),
);
$("again").onclick = () => play(current);
play(current);

let previous = performance.now();
renderer.setAnimationLoop((now) => {
	const dt = Math.min(0.1, Math.max(0, now - previous) / 1000) * value("speed");
	previous = now;
	const { innerWidth: width, innerHeight: height } = window;
	renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
	renderer.setSize(width, height, false);
	camera.aspect = width / height;
	// The panel covers the left side, or the bottom of a narrow screen.
	const [x, y] = width > 600 ? [-130, 0] : [0, height * 0.2];
	camera.setViewOffset(width, height, x, y, width, height);
	orbit.update();
	age += dt;
	wind.strength = value("wind");
	wind.update(dt);
	stage.setGravityCenter([0, 0, 0], value("gravity"));
	stage.setWind([value("wind"), 0, 0]);
	frame(dt, age);
	stage.update(dt);
	view.update(stage);
	renderer.render(scene, camera);
	const { calls, triangles } = renderer.info.render;
	$("stats").textContent =
		`${calls} draw calls, ${Math.round(triangles / 1000)}k triangles, ${stage.getStatistics().particles} particles`;
});
