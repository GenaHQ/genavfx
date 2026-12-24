import {
	createParticleStage,
	createSwarm,
	type ParticlePresetName,
	Path,
	PathEmitter,
	particlePresets,
	type SwarmStyle,
	swarmStyles,
	type Triple,
} from "@genavfx/core";
import { ParticleView } from "@genavfx/three/particles";
import {
	Stroke,
	type StrokeCap,
	type StrokeJoin,
	type StrokeOptions,
	type StrokePoint,
} from "@genavfx/three/stroke";
import { type SwarmPart, SwarmView } from "@genavfx/three/swarm";
import {
	AmbientLight,
	CanvasTexture,
	CircleGeometry,
	ConeGeometry,
	DirectionalLight,
	DoubleSide,
	Group,
	MeshStandardMaterial,
	OrthographicCamera,
	Plane,
	Raycaster,
	RepeatWrapping,
	Scene,
	SphereGeometry,
	SRGBColorSpace,
	Vector2,
	Vector3,
	WebGLRenderer,
} from "three";

const $ = <T extends HTMLElement>(id: string) =>
	document.getElementById(id) as T;
const value = (id: string) => Number($<HTMLInputElement>(id).value);
const color = () => $<HTMLInputElement>("color").value;

// 1. A flat board seen from the front. One unit is about 70 pixels.
const canvas = document.querySelector("canvas") as HTMLCanvasElement;
const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
const scene = new Scene();
const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 50);
camera.position.z = 20;
const sun = new DirectionalLight("#fff3e0", 2.6);
sun.position.set(-4, 7, 8);
scene.add(new AmbientLight("#dcecff", 1.7), sun);
const stage = await createParticleStage();
stage.setGravity([0, -7, 0]);
const view = new ParticleView();
scene.add(view.object);

const wave = (from: number, to: number, height: number, count = 60) =>
	Array.from({ length: count }, (_, i) => {
		const t = i / (count - 1);
		return { x: from + (to - from) * t, y: Math.sin(t * 7) * height };
	});
const ring = (radius: number, sides: number, turn = 0) =>
	Array.from({ length: sides }, (_, i) => {
		const a = turn + (i / sides) * Math.PI * 2;
		return { x: Math.cos(a) * radius, y: Math.sin(a) * radius };
	});
const triples = (points: readonly StrokePoint[]) =>
	points.map(({ x, y, z = 0 }): Triple => [x, y, z]);

// 2. A demo builds its objects and returns what to do every frame. `clean` runs when it ends.
type Frame = (dt: number, age: number) => void;
type Pointer = (kind: "down" | "move" | "up", at: Vector3) => void;
interface Demo {
	name: string;
	about: string;
	start(
		group: Group,
		clean: (() => void)[],
		listen: (pointer: Pointer) => void,
	): Frame;
}
const strokes: Stroke[] = [];
function stroke(group: Group, options: StrokeOptions = {}) {
	const line = new Stroke({
		width: value("width"),
		relief: value("relief"),
		color: color(),
		...options,
	});
	group.add(line.object);
	strokes.push(line);
	return line;
}

const live: Demo["start"] = (group, _, listen) => {
	let line: Stroke | null = null;
	const splash = (at: Vector3) =>
		stage.play("ink-splash", { position: [at.x, at.y, 0.2] });
	let trail: ReturnType<typeof stage.play> | null = null;
	listen((kind, at) => {
		if (kind === "down") {
			line = stroke(group);
			line.setWet(1);
			line.push(at);
			trail = stage.play("ink-trail", { position: [at.x, at.y, 0.2] });
		} else if (kind === "move" && line) {
			line.push(at);
			trail?.place([at.x, at.y, 0.2]);
		} else if (kind === "up" && line) {
			line.dry(1);
			trail?.stop();
			splash(at);
			line = null;
		}
	});
	// Until somebody draws, the page signs by itself.
	const own = stroke(group);
	const path = signature();
	let next = 0;
	return () => {
		if (next < path.length) own.push(path[next++]);
	};
};
function signature() {
	return Array.from({ length: 220 }, (_, i) => {
		const t = i / 219;
		return {
			x: -4 + t * 8 + Math.sin(t * 34) * 0.55,
			y: Math.cos(t * 34) * (1.3 - t * 0.7) + Math.sin(t * 5) * 0.5,
		};
	});
}

const shapes: Demo["start"] = (group) => {
	const caps: StrokeCap[] = ["round", "butt", "square"];
	const joins: StrokeJoin[] = ["round", "bevel", "miter"];
	for (const [i, join] of joins.entries()) {
		const line = stroke(group, { join, cap: caps[i] });
		const y = 2.2 - i * 2.2;
		line.set([
			{ x: -4, y },
			{ x: -2.4, y: y + 0.9 },
			{ x: -1.4, y: y - 0.7 },
			{ x: -0.6, y: y + 0.9 },
		]);
		stroke(group, { join }).set(
			ring(0.8, 3 + i, Math.PI / 2).map((p) => ({ x: p.x + 2.4, y: p.y + y })),
			{ closed: true },
		);
	}
	return () => {};
};

const simple =
	(
		options: StrokeOptions,
		path: StrokePoint[],
		play?: (line: Stroke, age: number) => void,
		set: Parameters<Stroke["set"]>[1] = {},
	): Demo["start"] =>
	(group) => {
		const line = stroke(group, options);
		line.set(path, set);
		let cycle = -1;
		return (_, age) => {
			if (!play || Math.floor(age / 2.6) === cycle) return;
			cycle = Math.floor(age / 2.6);
			line.reset();
			play(line, age);
		};
	};

const rune: Demo["start"] = (group) => {
	const look: StrokeOptions = {
		color: "#7b5cff",
		endColor: "#4be3ff",
		glow: 1.4,
		width: 0.13,
	};
	const parts = [
		ring(2.6, 90),
		ring(2.2, 3, Math.PI / 2),
		ring(2.2, 3, -Math.PI / 2),
		ring(1, 60),
	].map((points) => {
		const line = stroke(group, look);
		line.set(points, { closed: true });
		return line;
	});
	let cycle = -1;
	return (dt, age) => {
		group.rotation.z += dt * 0.15;
		if (Math.floor(age / 4) === cycle) return;
		cycle = Math.floor(age / 4);
		for (const line of parts) {
			line.reset();
			line.reveal(1.6);
			line.shine(3);
		}
	};
};

const laser: Demo["start"] = (group) => {
	const outer = stroke(group, {
		color: "#ff2f5b",
		glow: 1.2,
		opacity: 0.45,
		width: 0.5,
		relief: 0,
	});
	const core = stroke(group, {
		color: "#fff0f3",
		glow: 1.5,
		width: 0.14,
		relief: 0,
	});
	core.object.position.z = 0.1;
	return (_, age) => {
		const bend = Math.sin(age * 0.8) * 1.6;
		const path = [
			{ x: -5, y: -1.8 },
			{ x: -1, y: 1.6 + bend * 0.3 },
			{ x: 1.8, y: -1.2 },
			{ x: 5, y: 1 + bend },
		];
		outer.set(path);
		core.set(path);
		outer.setLook({ width: 0.46 + 0.08 * Math.sin(age * 40) });
	};
};

const throwing: Demo["start"] = (group) => {
	const line = stroke(group, {
		color: "#ffffff",
		width: 0.16,
		opacity: 0.85,
		glow: 0.5,
		relief: 0,
		dash: { mark: 0.18, gap: 0.24, speed: 0.9 },
	});
	return (_, age) => {
		const lift = 5.4 + Math.sin(age) * 1.4;
		line.set(
			Array.from({ length: 40 }, (_, i) => ({
				x: -4.5 + i * 0.23,
				y: -2 + (i / 40) * lift * 1.6 - (i / 40) ** 2 * lift * 1.5,
			})),
			{ width: (share) => 1 - share * 0.6 },
		);
	};
};

const fuse: Demo["start"] = (group) => {
	const path = wave(-4.5, 4.5, 1.2, 160);
	const line = stroke(group, { color: "#7a5a3a", width: 0.14, relief: 1 });
	line.set(path);
	const route = new Path(triples(path));
	const sparks = new PathEmitter(stage, "ink-drop", {
		spacing: 0.12,
		spread: 0.05,
		colors: ["#ffb52e", "#ff5a1f", "#fff1b8"],
		strength: 1.6,
	});
	let last = 0;
	return (_, age) => {
		const share = (age % 4) / 3.4;
		if (share < last) sparks.reset();
		else if (share <= 1) sparks.sweep(route, last, share);
		last = share;
		line.showPart(Math.min(share, 1), 1);
	};
};
const stream: Demo["start"] = () => {
	const route = Path.curve([
		[-4.5, 2.4, 0],
		[-1.5, 1.6, 0],
		[0.4, -0.6, 0],
		[4.4, -1.6, 0],
	]);
	const drops = new PathEmitter(stage, "water-splash", {
		spacing: 0.45,
		spread: 0.12,
		scale: 0.7,
		along: "normal",
	});
	let at = 0;
	return (dt) => {
		const next = at + dt * 0.8;
		drops.sweep(route, at % 1, Math.min(1, (at % 1) + dt * 0.8));
		at = next;
	};
};

// Butterflies have wings, everything else is one simple body.
const wing = (side: 1 | -1) =>
	new CircleGeometry(0.5, 18)
		.scale(0.75, 1, 1)
		.rotateX(-Math.PI / 2)
		.translate(side * 0.38, 0, 0.05);
const flock =
	(
		style: SwarmStyle,
		count: number,
		tint: string,
		size: number,
	): Demo["start"] =>
	(group, clean) => {
		const material = new MeshStandardMaterial({
			color: tint,
			side: DoubleSide,
			roughness: 0.5,
			emissive: tint,
			emissiveIntensity: size < 0.1 ? 1.4 : 0.1,
		});
		const insect = style === swarmStyles.butterflies;
		const body =
			size < 0.1
				? new SphereGeometry(0.5, 10, 8)
				: new ConeGeometry(insect ? 0.09 : 0.3, 1, 10).rotateX(Math.PI / 2);
		const parts: SwarmPart[] = [{ geometry: body, material }];
		if (insect)
			for (const side of [1, -1] as const)
				parts.push({
					geometry: wing(side),
					material,
					flap: { angle: side * 0.95, rate: 5, rest: side * 0.25 },
				});
		const draw = new SwarmView(parts, { count, scale: size });
		group.add(draw.object);
		let run: ((dt: number) => void) | null = null;
		let ended = false;
		createSwarm({ ...style, count, radius: 2 }).then((swarm) => {
			if (ended) return swarm.dispose();
			clean.push(() => swarm.dispose());
			run = (dt) => {
				swarm.setGoals([[Math.sin(performance.now() * 0.0004) * 2.4, 0, 0]]);
				swarm.update(dt);
				draw.update(swarm, dt);
			};
		});
		clean.push(() => {
			ended = true;
			draw.dispose();
			material.dispose();
			for (const { geometry } of parts) geometry.dispose();
		});
		return (dt) => run?.(dt);
	};

function dots() {
	const picture = document.createElement("canvas");
	picture.width = picture.height = 64;
	const pen = picture.getContext("2d") as CanvasRenderingContext2D;
	pen.fillStyle = "#ffffff";
	pen.fillRect(0, 0, 64, 64);
	pen.fillStyle = "#ffb3c7";
	pen.beginPath();
	pen.arc(32, 32, 17, 0, 7);
	pen.fill();
	const texture = new CanvasTexture(picture);
	texture.wrapS = texture.wrapT = RepeatWrapping;
	texture.colorSpace = SRGBColorSpace;
	return texture;
}

const bursts: ParticlePresetName[] = [
	"ink-drop",
	"ink-splash",
	"ink-dust",
	"impact-burst",
	"cartoon-star",
	"wood-debris",
	"honey-splash",
	"honey-drip",
	"sweat-drop",
	"surprise-lines",
	"leaf-burst",
	"fruit-bits",
	"wind-streak",
	"motion-streaks",
];
const demos: Demo[] = [
	{
		name: "live-ink",
		about: "Draw on the board. Fresh ink is glossy and dries when you let go.",
		start: live,
	},
	{
		name: "caps-and-joins",
		about:
			"Round, butt and square ends. Round, bevel and miter corners, open and closed.",
		start: shapes,
	},
	{
		name: "dashed",
		about: "Marks travel along the path. The path itself is not rebuilt.",
		start: simple(
			{ dash: { mark: 0.5, gap: 0.3, speed: 1 } },
			wave(-4.5, 4.5, 1.5),
		),
	},
	{
		name: "variable-width",
		about: "The width follows a function of the path.",
		start: simple({ width: 0.7 }, wave(-4.5, 4.5, 1.5), undefined, {
			width: (share) => 0.15 + Math.sin(share * Math.PI) * 0.85,
		}),
	},
	{
		name: "textured",
		about: "A repeating texture and a gradient.",
		start: (group, clean) => {
			const texture = dots();
			clean.push(() => texture.dispose());
			return simple(
				{
					texture,
					textureLength: 0.6,
					width: 0.6,
					color: "#ff786b",
					endColor: "#ffd43b",
				},
				wave(-4.5, 4.5, 1.5),
			)(group, clean, () => {});
		},
	},
	{
		name: "reveal",
		about: "An animated route with round ends.",
		start: simple({}, wave(-4.5, 4.5, 1.5), (line) => line.reveal(1.8)),
	},
	{
		name: "erase",
		about: "The stroke leaves from its start.",
		start: simple({}, wave(-4.5, 4.5, 1.5), (line) => line.erase(1.8)),
	},
	{
		name: "dissolve",
		about: "The stroke falls apart into grains with a glowing edge.",
		start: simple({}, wave(-4.5, 4.5, 1.5), (line) =>
			line.dissolve(1.8, "#4b8bff"),
		),
	},
	{
		name: "highlight-and-hit",
		about:
			"A band of light passes. Hits swell and flash at one place and change nothing else.",
		start: (group) => {
			const line = stroke(group);
			line.set(wave(-4.5, 4.5, 1.5));
			let next = 0;
			return (_, age) => {
				if (age < next) return;
				next = age + 0.7;
				if (Math.round(age / 0.7) % 4 === 0) line.shine(0.9, "#ffe38a");
				else line.hit(Math.random() * line.length, 1);
			};
		},
	},
	{
		name: "magic-rune",
		about: "Closed strokes with glow, reveal and shine.",
		start: rune,
	},
	{
		name: "laser",
		about: "Two strokes that are set again every frame.",
		start: laser,
	},
	{
		name: "throw-preview",
		about: "A dashed, tapering prediction path.",
		start: throwing,
	},
	{
		name: "burning-fuse",
		about: "PathEmitter sweeps along the path, the same at every frame rate.",
		start: fuse,
	},
	{
		name: "water-stream",
		about: "Splashes along a smooth curve.",
		start: stream,
	},
	{
		name: "butterflies",
		about: "Fluttering members with flapping wings.",
		start: flock(swarmStyles.butterflies, 9, "#5aa9f5", 0.5),
	},
	{
		name: "fireflies",
		about: "Slow glowing points.",
		start: flock(swarmStyles.fireflies, 40, "#d8ff6b", 0.08),
	},
	{
		name: "insects",
		about: "A dense nervous ball.",
		start: flock(swarmStyles.insects, 90, "#332b32", 0.09),
	},
	{
		name: "fish",
		about: "A school that turns together.",
		start: flock(swarmStyles.fish, 60, "#ff921f", 0.32),
	},
	{
		name: "energy",
		about: "Members circle a moving goal.",
		start: flock(swarmStyles.energy, 80, "#7be3ff", 0.07),
	},
	{
		name: "leaves",
		about: "Drifting with the wind around a goal.",
		start: flock(swarmStyles.leaves, 30, "#85cf48", 0.28),
	},
	...bursts.map(
		(name): Demo => ({
			name,
			about: particlePresets[name].name,
			start: () => {
				let next = 0;
				const looping = particlePresets[name].emitters.some((e) => e.loop);
				const effect = looping
					? stage.play(name, {
							scale: 2,
							rotation:
								name === "wind-streak"
									? [0, 0, -Math.SQRT1_2, Math.SQRT1_2]
									: undefined,
						})
					: null;
				return (_, age) => {
					effect?.place(
						[Math.sin(age * 3) * (name === "motion-streaks" ? 3 : 0), 0.6, 0],
						name === "wind-streak"
							? [0, 0, -Math.SQRT1_2, Math.SQRT1_2]
							: undefined,
					);
					if (looping || age < next) return;
					next = age + 1.1;
					stage.play(name, { position: [0, 0, 0], scale: 2.2 });
				};
			},
		}),
	),
];

// 3. The page.
let group = new Group();
let clean: (() => void)[] = [];
let frame: Frame = () => {};
let listener: Pointer = () => {};
let age = 0;
let current = demos[0];
function show(demo: Demo) {
	for (const run of clean) run();
	for (const line of strokes.splice(0)) line.dispose();
	group.removeFromParent();
	stage.clear();
	group = new Group();
	scene.add(group);
	clean = [];
	listener = () => {};
	age = 0;
	current = demo;
	$("about").textContent = demo.about;
	for (const button of $("list").children)
		button.setAttribute(
			"aria-pressed",
			String(button.textContent === demo.name),
		);
	frame = demo.start(group, clean, (pointer) => {
		listener = pointer;
	});
}
for (const demo of demos) {
	const button = document.createElement("button");
	button.type = "button";
	button.textContent = demo.name;
	button.onclick = () => show(demo);
	$("list").append(button);
}
$("again").onclick = () => show(current);
for (const id of ["width", "relief", "color"])
	$(id).addEventListener("input", () => {
		for (const line of strokes)
			line.setLook({
				width: value("width"),
				relief: value("relief"),
				...(id === "color" ? { color: color() } : {}),
			});
	});

const ray = new Raycaster();
const board = new Plane(new Vector3(0, 0, 1), 0);
let drawing = false;
const locate = (event: PointerEvent) => {
	ray.setFromCamera(
		new Vector2(
			(event.clientX / innerWidth) * 2 - 1,
			1 - (event.clientY / innerHeight) * 2,
		),
		camera,
	);
	return ray.ray.intersectPlane(board, new Vector3()) as Vector3;
};
canvas.addEventListener("pointerdown", (event) => {
	drawing = true;
	canvas.setPointerCapture(event.pointerId);
	listener("down", locate(event));
});
canvas.addEventListener("pointermove", (event) => {
	if (!drawing) return;
	for (const step of event.getCoalescedEvents?.() ?? [event])
		listener("move", locate(step));
});
for (const name of ["pointerup", "pointercancel"] as const)
	canvas.addEventListener(name, (event) => {
		if (drawing) listener("up", locate(event));
		drawing = false;
	});

function resize() {
	renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
	renderer.setSize(innerWidth, innerHeight, false);
	const wide = innerWidth > 600;
	const unit = Math.max(
		11.5 / (innerWidth - (wide ? 280 : 0)),
		7.5 / innerHeight,
	);
	const left = wide ? 280 * unit : 0;
	camera.left = (-innerWidth * unit - left) / 2;
	camera.right = (innerWidth * unit - left) / 2;
	camera.top = (innerHeight * unit) / 2;
	camera.bottom = -camera.top;
	camera.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();
view.warmUp(() => renderer.compile(scene, camera));
show(current);

let before = performance.now();
let shown = 0;
renderer.setAnimationLoop((now) => {
	const dt = Math.min(0.1, (now - before) / 1000) * value("speed");
	before = now;
	age += dt;
	frame(dt, age);
	for (const line of strokes) line.update(dt);
	stage.update(dt);
	view.update(stage);
	renderer.render(scene, camera);
	if (now - shown < 300) return;
	shown = now;
	const { calls, triangles } = renderer.info.render;
	const { particles } = stage.getStatistics();
	$("stats").textContent =
		`${calls} calls, ${triangles} triangles, ${particles} particles`;
});
