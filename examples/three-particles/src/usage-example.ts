// Writes a complete program that plays an effect with the current settings.
import type { ParticleDocument } from "@genavfx/core";

export interface UsageSettings {
	document: ParticleDocument;
	/** The document is an unchanged preset, so its id is enough. */
	bundled: boolean;
	position: readonly [number, number, number];
	strength: number;
	scale: number;
	timeScale: number;
	tint?: string;
	seed?: number;
	loop: boolean;
	/** Share of the authored particles and the most alive. */
	budget: readonly [density: number, maxParticles: number];
	background: string;
}

/** TypeScript source for a page with one `<canvas>`. */
export function usageExample(settings: UsageSettings): string {
	const { document, bundled, strength, scale, tint, seed, budget } = settings;
	const options = [
		`position: [${settings.position.join(", ")}]`,
		strength !== 1 && `strength: ${strength}`,
		scale !== 1 && `scale: ${scale}`,
		tint && `colors: ["${tint}"]`,
		seed !== undefined && `seed: ${seed}`,
	].filter(Boolean);
	const looping = document.emitters.some((e) => e.loop);
	const moves = document.emitters.every((e) => e.perMeter && !e.rate);
	const again = settings.loop && !looping;
	const source = bundled ? `"${document.id}"` : "effectDocument";
	const lines = [
		`import { createParticleStage${bundled ? "" : ", type ParticleDocument"} } from "@genavfx/core";`,
		`import { ParticleView } from "@genavfx/three/particles";`,
		`import { AmbientLight, Color, DirectionalLight, PerspectiveCamera, Scene, WebGLRenderer } from "three";`,
		"",
		`const canvas = document.querySelector("canvas") as HTMLCanvasElement;`,
		`const renderer = new WebGLRenderer({ canvas, antialias: true });`,
		`renderer.setSize(innerWidth, innerHeight);`,
		`const scene = new Scene();`,
		`scene.background = new Color("${settings.background}");`,
		`const sun = new DirectionalLight("#fff3e0", 2.6);`,
		`sun.position.set(-3, 6, 5);`,
		`scene.add(new AmbientLight("#dcecff", 1.4), sun);`,
		`const camera = new PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 100);`,
		`camera.position.set(2.4, 2.2, 7);`,
		`camera.lookAt(0, 0.5, 0);`,
		"",
		...(bundled
			? []
			: [
					`const effectDocument: ParticleDocument = ${JSON.stringify(document, null, 2)};`,
					"",
				]),
		`const stage = await createParticleStage();`,
		settings.timeScale !== 1 && `stage.timeScale = ${settings.timeScale};`,
		(budget[0] !== 1 || budget[1] !== 10000) &&
			`stage.setBudget(${budget.join(", ")});`,
		`const view = new ParticleView();`,
		`scene.add(view.object);`,
		"",
		`const play = () => stage.play(${source}, { ${options.join(", ")} });`,
		`${again ? "let" : "const"} effect = play();`,
		looping && "// It loops. End it with effect.stop().",
		"",
		`let previous = performance.now();`,
		`renderer.setAnimationLoop((now) => {`,
		`  const seconds = Math.max(0, now - previous) / 1000;`,
		`  previous = now;`,
		moves &&
			`  effect.place([0, 1.2 + Math.sin(now / 200) * 1.2, 0]); // It only leaves particles while it moves.`,
		again
			? `  const ended = stage.update(seconds);\n  if (ended.includes(effect.id)) effect = play();`
			: `  stage.update(seconds);`,
		`  view.update(stage);`,
		`  renderer.render(scene, camera);`,
		`});`,
		"",
		`addEventListener("pagehide", () => {`,
		`  renderer.setAnimationLoop(null);`,
		`  stage.dispose();`,
		`  view.dispose();`,
		`  renderer.dispose();`,
		`});`,
	];
	return `${lines.filter((line) => line !== false).join("\n")}\n`;
}
