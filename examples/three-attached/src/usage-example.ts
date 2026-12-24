// Writes a complete program per demo with the current settings: the smallest host that uses the same API.
import type { Settings } from "./demo";

export interface UsageSettings extends Settings {
	/** Id of the demo, see `demos`. */
	demo: string;
	timeScale: number;
	/** Share of the authored particles and the most alive. */
	budget: readonly [density: number, maxParticles: number];
	background: string;
}

interface Program {
	/** Names imported from `@genavfx/core` besides `createParticleStage`. */
	core: string[];
	/** Whether a socket of the scene is the mount. */
	mount: boolean;
	/** Names imported from `three` besides those of the scene. */
	three: string[];
	/** Fixtures and emitters. */
	setup: string[];
	/** Body of the frame, with `step` as the scaled seconds. */
	frame: string[];
	/** What to free before the stage. */
	cleanup: string[];
}

const number = (value: number) => String(Number(value.toFixed(3)));
const material = (color: string) =>
	`new MeshStandardMaterial({ color: "${color}", roughness: 0.6 })`;

function nozzle(s: UsageSettings): Program {
	const angle = (s.direction * Math.PI) / 180;
	const direction = [Math.sin(angle), Math.cos(angle), 0].map(number);
	const motion = {
		body: [
			`  // The host knows how the body moves: linear + angular × arm is the velocity of the nozzle, once.`,
			`  plume.update({ linear: [0, 0, 0], angular: [0, turn, 0], center: [0, 1.1, 0] });`,
		],
		derived: [
			`  // Without a velocity the stage takes the distance between two frames.`,
			`  plume.update();`,
		],
		none: [
			`  // A velocity of zero: the plume inherits nothing.`,
			`  plume.update([0, 0, 0]);`,
		],
	}[s.velocity];
	return {
		core: ["AttachedEmitter"],
		mount: true,
		three: ["BoxGeometry", "Group", "Mesh", "MeshStandardMaterial", "Object3D"],
		setup: [
			`// A part on a turning arm. The socket is an empty node whose +Y points out of the nozzle.`,
			`const arm = new Group();`,
			`arm.position.y = 1.1;`,
			`const part = new Mesh(new BoxGeometry(1.6, 0.12, 0.16), ${material("#f4f7fb")});`,
			`part.position.x = 0.8;`,
			`const socket = new Object3D();`,
			`socket.position.set(1.6, 0, 0.1);`,
			`socket.rotation.x = Math.PI / 2;`,
			`arm.add(part, socket);`,
			`scene.add(arm);`,
			``,
			`const plume = new AttachedEmitter(stage, "thruster-plume", objectMount(socket), {`,
			`  direction: [${direction.join(", ")}],`,
			`  strength: ${number(s.intensity)},`,
			`  inherit: ${number(s.inherit)},`,
			`  seed: ${s.seed},`,
			`});`,
			`const glow = new AttachedEmitter(stage, "nozzle-glow", objectMount(socket), { seed: ${s.seed + 1} });`,
			`const turn = ${number(s.speed * 3)}; // rad/s about +Y`,
		],
		frame: [`  arm.rotation.y += turn * step;`, ...motion, `  glow.update();`],
		cleanup: [`  plume.dispose();`, `  glow.dispose();`],
	};
}

function sockets(s: UsageSettings): Program {
	const angle = (s.direction * Math.PI) / 180;
	const direction = [Math.sin(angle), Math.cos(angle), 0].map(number);
	return {
		core: ["AttachedEmitterSet"],
		mount: true,
		three: ["BoxGeometry", "Mesh", "MeshStandardMaterial", "Object3D"],
		setup: [
			`const body = new Mesh(new BoxGeometry(1.8, 0.5, 0.9), ${material("#f4f7fb")});`,
			`body.position.y = 0.75;`,
			`scene.add(body);`,
			`// One empty node per socket, +Y out of the body: backward and down to the ground.`,
			`const sockets = { rear: new Object3D(), wheel: new Object3D() };`,
			`sockets.rear.position.set(-0.9, 0, 0);`,
			`sockets.rear.rotation.z = Math.PI / 2;`,
			`sockets.wheel.position.set(0.6, -0.75, 0.45);`,
			`body.add(sockets.rear, sockets.wheel);`,
			``,
			`const effects = new AttachedEmitterSet<keyof typeof sockets>(stage);`,
			`effects.attach("rear", "thruster-plume", objectMount(sockets.rear, { root: scene }), {`,
			`  direction: [${direction.join(", ")}], // in the frame of the socket`,
			`  inherit: ${number(s.inherit)},`,
			`  seed: ${s.seed},`,
			`});`,
			`effects.attach("wheel", "skid-dust", objectMount(sockets.wheel, { root: scene }), { seed: ${s.seed + 1} });`,
			``,
			`// Another module goes into the rear socket: the old effect finishes and a poof marks the swap.`,
			`const modules = ["bubble-wake", "wing-ribbons", "thruster-plume"] as const;`,
			`let swaps = 0;`,
			`const swapping = setInterval(() => {`,
			`  effects.swap("rear", modules[swaps++ % modules.length], { burst: "swap-poof" });`,
			`}, 2500);`,
			`let time = 0;`,
		],
		frame: [
			`  time += step * ${number(s.speed)};`,
			`  body.position.x = Math.sin(time * 0.9) * 2.4;`,
			`  const speed = Math.cos(time * 0.9) * ${number(2.16 * s.speed)};`,
			`  // Throttle and slip drive the strength. At 0 nothing is emitted.`,
			`  const drive = ${number(s.intensity)} * Math.min(1, Math.abs(speed) / 1.5);`,
			`  effects.get("rear")?.setStrength(drive);`,
			`  effects.get("wheel")?.setStrength(drive);`,
			s.velocity === "body"
				? `  effects.update({ linear: [speed, 0, 0], angular: [0, 0, 0], center: body.position.toArray() });`
				: s.velocity === "none"
					? `  effects.update([0, 0, 0]);`
					: `  effects.update();`,
		],
		cleanup: [`  clearInterval(swapping);`, `  effects.dispose();`],
	};
}

function contacts(s: UsageSettings): Program {
	const height = number(0.4 + s.speed * 0.9);
	return {
		core: ["AttachedEmitter"],
		mount: true,
		three: [
			"CylinderGeometry",
			"Mesh",
			"MeshStandardMaterial",
			"Object3D",
			"SphereGeometry",
		],
		setup: [
			`const pad = new Mesh(new CylinderGeometry(0.5, 0.5, 0.1), ${material("#f4f7fb")});`,
			`pad.position.y = 0.05;`,
			`const ball = new Mesh(new SphereGeometry(0.3), ${material("#ff9f43")});`,
			`const foot = new Object3D();`,
			`foot.position.y = -0.3;`,
			`ball.add(foot);`,
			`scene.add(pad, ball);`,
			``,
			`// Neither emitter runs by itself. One lends its mount to puffs, the other plays rings on demand.`,
			`const landing = new AttachedEmitter(stage, "foot-puff", objectMount(foot), { autoStart: false });`,
			`const rings = new AttachedEmitter(stage, "spring-ring", objectMount(pad), { autoStart: false, seed: ${s.seed} });`,
			`const height = ${height};`,
			`let phase = 0;`,
		],
		frame: [
			`  const landings = Math.floor(phase / Math.PI);`,
			`  phase += step * 4;`,
			`  pad.position.x = Math.sin(phase * 0.2) * 2;`,
			`  ball.position.set(pad.position.x, 0.4 + Math.abs(Math.sin(phase)) * height, 0);`,
			`  if (Math.floor(phase / Math.PI) > landings) {`,
			`    // The impact gives the strength. The puff stays where it began, the rings follow the pad.`,
			`    const impact = Math.min(4, ${number(s.intensity)} * height);`,
			`    landing.burst("foot-puff", { strength: impact });`,
			`    rings.setStrength(impact);`,
			`    rings.start();`,
			`  }`,
			`  landing.update();`,
			`  rings.update();`,
		],
		cleanup: [`  landing.dispose();`, `  rings.dispose();`],
	};
}

function wake(s: UsageSettings): Program {
	return {
		core: ["AttachedEmitter"],
		mount: true,
		three: ["Mesh", "MeshStandardMaterial", "Object3D", "SphereGeometry"],
		setup: [
			`const swimmer = new Mesh(new SphereGeometry(0.3), ${material("#ff9f43")});`,
			`const tail = new Object3D();`,
			`tail.position.x = -0.3;`,
			`swimmer.add(tail);`,
			`scene.add(swimmer);`,
			``,
			`const surface = 1.5; // height of the water in meters`,
			`const bubbles = new AttachedEmitter(stage, "bubble-wake", objectMount(tail), { seed: ${s.seed} });`,
			`let time = 0;`,
		],
		frame: [
			`  time += step * ${number(s.speed)};`,
			`  const { x, y } = swimmer.position;`,
			`  swimmer.position.set(Math.cos(time * 0.8) * 2.6, 0.85 + Math.sin(time * 0.8) * 0.95, 0);`,
			`  const speed = step > 0 ? Math.hypot(swimmer.position.x - x, swimmer.position.y - y) / step : 0;`,
			`  // Speed × immersion drives the wake: it thins out near the surface and stops in the air.`,
			`  const immersion = Math.min(1, Math.max(0, (surface - swimmer.position.y) / 0.3));`,
			`  bubbles.setStrength(Math.min(8, ${number(s.intensity)} * (speed / 2) * immersion));`,
			`  bubbles.update();`,
		],
		cleanup: [`  bubbles.dispose();`],
	};
}

function magnets(s: UsageSettings): Program {
	return {
		core: ["LinkEmitter"],
		mount: false,
		three: ["BoxGeometry", "Mesh", "MeshStandardMaterial", "SphereGeometry"],
		setup: [
			`const magnet = new Mesh(new BoxGeometry(0.5, 0.7, 0.5), ${material("#ff6b6b")});`,
			`const ball = new Mesh(new SphereGeometry(0.28), ${material("#8fa3b8")});`,
			`scene.add(magnet, ball);`,
			``,
			`const range = 3.4; // meters`,
			`const link = new LinkEmitter(stage, "magnet-arcs", { strands: 3, seed: ${s.seed} });`,
			`let time = 0;`,
		],
		frame: [
			`  time += step * ${number(s.speed)};`,
			`  magnet.position.set(Math.sin(time * 0.5) * 1.6, 2.5, 0);`,
			`  ball.position.set(Math.sin(time * 0.8 + 1) * 2.6, 0.9, Math.cos(time * 0.8 + 1) * 1.1);`,
			`  const pull = Math.max(0, 1 - magnet.position.distanceTo(ball.position) / range);`,
			`  link.setStrength(Math.min(8, ${number(s.intensity)} * (0.4 + pull * 1.6)));`,
			`  // The ends are plain world positions. Out of range there is no end, and the link pauses.`,
			`  link.update(step, magnet.position.toArray(), pull > 0 ? ball.position.toArray() : null);`,
		],
		cleanup: [`  link.dispose();`],
	};
}

const programs: Record<string, (settings: UsageSettings) => Program> = {
	nozzle,
	sockets,
	contacts,
	wake,
	magnets,
};
/** Ids of the demos that have a program. */
export const usageDemos = Object.keys(programs);

/** TypeScript source for a page with one `<canvas>`. */
export function attachedUsage(settings: UsageSettings): string {
	const program = (programs[settings.demo] ?? nozzle)(settings);
	const { budget } = settings;
	const scene = [
		"AmbientLight",
		"Color",
		"DirectionalLight",
		"PerspectiveCamera",
		"Scene",
		"WebGLRenderer",
	];
	const three = [...new Set([...scene, ...program.three])].sort();
	const lines = [
		`import { ${[...program.core, "createParticleStage"].join(", ")} } from "@genavfx/core";`,
		program.mount && `import { objectMount } from "@genavfx/three/mount";`,
		`import { ParticleView } from "@genavfx/three/particles";`,
		`import { ${three.join(", ")} } from "three";`,
		``,
		`const canvas = document.querySelector("canvas") as HTMLCanvasElement;`,
		`const renderer = new WebGLRenderer({ canvas, antialias: true });`,
		`renderer.setSize(innerWidth, innerHeight);`,
		`const scene = new Scene();`,
		`scene.background = new Color("${settings.background}");`,
		`const sun = new DirectionalLight("#fff3e0", 2.6);`,
		`sun.position.set(-3, 6, 5);`,
		`scene.add(new AmbientLight("#dcecff", 1.4), sun);`,
		`const camera = new PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 100);`,
		`camera.position.set(0, 3.2, 7.5);`,
		`camera.lookAt(0, 1, 0);`,
		``,
		`const stage = await createParticleStage();`,
		settings.timeScale !== 1 && `stage.timeScale = ${settings.timeScale};`,
		(budget[0] !== 1 || budget[1] !== 10000) &&
			`stage.setBudget(${budget.join(", ")});`,
		`const view = new ParticleView();`,
		`scene.add(view.object);`,
		``,
		...program.setup,
		``,
		`let previous = performance.now();`,
		`renderer.setAnimationLoop((now) => {`,
		`  const seconds = Math.min(0.1, Math.max(0, now - previous) / 1000);`,
		`  previous = now;`,
		`  // Move the host by the time of the stage, then the emitters, then the stage.`,
		`  const step = seconds * stage.timeScale;`,
		...program.frame,
		`  stage.update(seconds);`,
		`  view.update(stage);`,
		`  renderer.render(scene, camera);`,
		`});`,
		``,
		`addEventListener("pagehide", () => {`,
		`  renderer.setAnimationLoop(null);`,
		...program.cleanup,
		`  stage.dispose();`,
		`  view.dispose();`,
		`  renderer.dispose();`,
		`});`,
	];
	return `${lines.filter((line) => line !== false).join("\n")}\n`;
}
