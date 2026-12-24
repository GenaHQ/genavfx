// Writes a complete program that shows one effect with the current settings.
import type { Values } from "./settings";

interface Snippet {
	/** Extra names from `@genavfx/core`. */
	core?: string;
	/** Before the loop. */
	setup: string;
	/** Every frame, before the effects advance. `seconds` and `time` exist. */
	frame?: string;
	/** Runs every `period` seconds as `play(seed)`. */
	period?: number;
}
const degrees = (value: unknown) =>
	Number(((Number(value) * Math.PI) / 180).toFixed(3));
const wire = "[[-2, 0.5, 0], [-0.9, 0.5, 0], [-0.9, 1.7, 0], [2, 1.7, 0]]";

const snippets: Record<string, (v: Values) => Snippet> = {
	impact: (v) => ({
		core: "impactResponse",
		period: 1.2,
		setup: `// Call this once for every confirmed contact of the simulation.
function play(seed: number) {
  effects.impact({
    point: [0, 0.8, 0],
    normal: [${(-Math.sin(degrees(v.tilt))).toFixed(3)}, ${Math.cos(degrees(v.tilt)).toFixed(3)}, 0],
    response: impactResponse("${v.material}", ${v.impulse}), // null for a light touch
    seed,
  });
}`,
	}),
	spring: (v) => ({
		period: 1.6,
		setup: `const spring = effects.spring({
  position: [0, 0.5, 0],
  normal: [0, 1, 0],
  radius: ${v.radius},
  stroke: 0.6, // meters of full travel
  color: "${v.color}",
});
let since = 0;
function play(seed: number) {
  spring.release(undefined, seed); // the travel that was set last
  since = 0;
}`,
		frame: `  since += seconds;
  spring.setTravel(Math.min(0.55, since * 0.4)); // measured by the simulation`,
	}),
	bell: (v) => ({
		period: 1.8,
		setup: `function play(seed: number) {
  effects.bell({
    point: [0, 1.35, 0],
    axis: [0, ${Math.cos(degrees(v.turn)).toFixed(3)}, ${Math.sin(degrees(v.turn)).toFixed(3)}],
    intensity: ${v.intensity},
    colors: ["${v.color}"],
    seed,
  });
}`,
	}),
	goal: (v) => ({
		period: 3.2,
		setup: `function play(seed: number) {
  effects.goal({ point: [0, 0.6, 0], budget: ${v.budget}, scale: ${v.scale}, seed });
}`,
	}),
	pulse: (v) =>
		v.run
			? {
					period: Number(v.duration) + 0.3,
					setup: `function play(_seed: number) {
  // It ends and frees itself after the duration.
  effects.pulse({
    points: ${wire},
    duration: ${v.duration},
    reverse: ${v.reverse},
    width: ${v.width},
    color: "${v.color}",
  });
}`,
				}
			: {
					setup: `const pulse = effects.pulse({
  points: ${wire},
  reverse: ${v.reverse},
  width: ${v.width},
  color: "${v.color}",
});
pulse.setProgress(${v.progress}); // 0–1, whenever the simulation says so
// pulse.dispose() removes it.`,
				},
	split: (v) => ({
		setup: `const look = { duration: ${v.duration}, color: "${v.color}", width: 0.16 };
const first = effects.pulse({ ...look, points: [[-2, 1.1, 0], [-0.3, 1.1, 0]] });
let split = false;`,
		frame: `  if (!split && first.progress >= 1) {
    split = true;
    effects.pulse({ ...look, points: [[-0.3, 1.1, 0], [0.4, 1.9, 0], [2, 1.9, 0]] });
    effects.pulse({ ...look, points: [[-0.3, 1.1, 0], [0.4, 0.4, 0], [2, 0.4, 0]] });
  }`,
	}),
	airflow: (v) => ({
		setup: `const air = effects.airflow({
  origin: [-1.9, 1.1, 0],
  direction: [1, 0, 0],
  length: ${v.length},
  width: ${v.width},
  angle: ${degrees(v.angle)},
  speed: ${v.speed},
  strength: ${v.strength},
});
${v.on ? "// air.set({ length }) follows a changed field, air.stop() fades it out." : "air.stop(); // air.start() fades it in."}`,
	}),
	magnet: (v) => ({
		setup: `const field = effects.magnet({ color: "${v.color}" });
${v.on ? "// field.stop() fades it out." : "field.stop(); // field.start() fades it in."}`,
		frame: `  // Two world points, or two objects of the scene. null hides the arcs.
  field.setEndpoints([${v.ax}, ${v.ay}, 0], [${v.bx}, ${v.by}${v.sway ? " + Math.sin(time * 2.6) * 0.25" : ""}, 0]);`,
	}),
	beam: (v) => ({
		setup: `// core: 0 leaves the bright line to a host that draws the ray itself. flow is light that runs along it, in m/s.
const beam = effects.beam({ width: ${v.width}, color: "${v.color}", core: ${v.core}, flow: ${v.flow} });
// The source, every bounce and the end, from the ray cast of the simulation.
beam.setPoints([[-1.9, 2.1, 0], [0, 0.6, 0], [2.2, 1.5, 0]]);
beam.hit = true; // sparks at the last point
${v.on ? "// beam.stop() switches it off." : "beam.stop();"}`,
	}),
	splash: (v) => ({
		period: 1.6,
		setup: `function play(seed: number) {
  effects.splash({
    point: [0, 0.75, 0],
    normal: [0, 1, 0],
    speed: ${v.speed},
    immersion: ${v.immersion},
    scale: ${v.scale},
    seed,
  });
}`,
	}),
	wake: (v) => ({
		setup: `const wake = effects.wake({ scale: ${v.scale}, seed: 1 });`,
		frame: `  const swing = (time * ${v.speed}) / 1.9;
  // null while the body does not touch the surface.
  wake.set([Math.sin(swing) * 1.9, 0.75, 0], ${v.immersion}, Math.abs(Math.cos(swing)) * ${v.speed});`,
	}),
	trail: (v) => ({
		setup: `const trail = effects.trail({
  minSpeed: ${v.minSpeed},
  lifetime: ${v.lifetime},
  width: ${v.width},
  color: "${v.color}",
  endColor: "#ff9f6b",
});
// trail.reset() after a teleport.`,
		frame: `  const swing = (time * ${v.speed}) / 1.9;
  trail.moveTo([Math.sin(swing) * 1.9, 1.2 + Math.sin(swing * 2) * 0.6, 0]);`,
	}),
	sequence: () => ({
		core: "impactResponse, PresentationTimeline",
		setup: `type Hit = { at: [number, number, number]; impulse: number };
const timeline = new PresentationTimeline<Hit>(
  {
    clear() {
      stage.clear();
      effects.clear();
    },
    advance(step) {
      effects.update(step);
      stage.update(step);
    },
  },
  ({ at, impulse }, { seed }) =>
    effects.impact({ point: at, response: impactResponse("wood", impulse), seed }),
);
timeline.begin("run-1");
for (let i = 0; i < 40; i++)
  timeline.submit(\`run-1:\${i}\`, { at: [(i % 5) - 2, 1, 0], impulse: 2 + (i % 4) * 2 }, { time: i * 0.4 });
// timeline.seek(3) shows the third second. A key that was submitted before is ignored.`,
	}),
};

/** Effects that a usage example exists for. */
export const usageNames = Object.keys(snippets);

/** TypeScript source for a page with one `<canvas>`. */
export function usageExample(
	id: string,
	values: Values,
	settings: {
		quality: string;
		budget: readonly [density: number, maxParticles: number];
		speed: number;
		seed: number;
	},
): string {
	const { core, setup, frame, period } = snippets[id](values);
	const { quality, budget, speed, seed } = settings;
	const lines = [
		`import { createParticleStage${core ? `, ${core}` : ""} } from "@genavfx/core";`,
		`import { MechanicalEffects } from "@genavfx/three/mechanical";`,
		`import { ParticleView } from "@genavfx/three/particles";`,
		`import { AmbientLight, Color, DirectionalLight, PerspectiveCamera, Scene, WebGLRenderer } from "three";`,
		"",
		`const canvas = document.querySelector("canvas") as HTMLCanvasElement;`,
		`const renderer = new WebGLRenderer({ canvas, antialias: true });`,
		`renderer.setSize(innerWidth, innerHeight);`,
		`const scene = new Scene();`,
		`scene.background = new Color("#2c3f58");`,
		`const sun = new DirectionalLight("#fff3e0", 2.4);`,
		`sun.position.set(-3, 6, 6);`,
		`scene.add(new AmbientLight("#dcecff", 1.3), sun);`,
		`const camera = new PerspectiveCamera(36, innerWidth / innerHeight, 0.1, 100);`,
		`camera.position.set(1.1, 2.1, 7);`,
		`camera.lookAt(0, 1.1, 0);`,
		"",
		`const stage = await createParticleStage();`,
		budget[0] !== 1 && `stage.setBudget(${budget.join(", ")});`,
		`const view = new ParticleView();`,
		`const effects = new MechanicalEffects(stage${quality === "high" ? "" : `, { quality: "${quality}" }`});`,
		`scene.add(view.object, effects.object);`,
		"",
		setup,
		"",
		period && `let next = 0;\nlet seed = ${seed};`,
		(period || frame) && `let time = 0;`,
		`let previous = performance.now();`,
		`renderer.setAnimationLoop((now) => {`,
		`  const seconds = Math.min(0.1, Math.max(0, now - previous) / 1000)${speed === 1 ? "" : ` * ${speed}`};`,
		`  previous = now;`,
		(period || frame) && `  time += seconds;`,
		period &&
			`  if (time >= next) {\n    next += ${Number(period.toFixed(2))};\n    play(seed++);\n  }`,
		frame,
		...(id === "sequence"
			? [`  timeline.advance(seconds);`]
			: [`  effects.update(seconds);`, `  stage.update(seconds);`]),
		`  view.update(stage);`,
		`  renderer.render(scene, camera);`,
		`});`,
		"",
		`addEventListener("pagehide", () => {`,
		`  renderer.setAnimationLoop(null);`,
		`  effects.dispose();`,
		`  view.dispose();`,
		`  stage.dispose();`,
		`  renderer.dispose();`,
		`});`,
	];
	return `${lines
		.filter((line) => line !== undefined && line !== false && line !== 0)
		.join("\n")}\n`;
}
