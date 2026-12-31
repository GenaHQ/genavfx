import {
	AttachedEmitter,
	createParticleStage,
	desktopEffects,
	EffectBudget,
	type EffectLevel,
	EffectSequence,
	IntensityCurve,
	mobileEffects,
	type ParticleDocument,
	type ParticleEmitter,
	SequencePlayer,
	type Triple,
} from "@genavfx/core";
import { AtlasSprites, paintAtlas } from "@genavfx/three/atlas-sprites";
import { objectMount } from "@genavfx/three/mount";
import { ParticleView } from "@genavfx/three/particles";
import { Shockwaves } from "@genavfx/three/shockwave";
import { SkinnedEcho } from "@genavfx/three/temporal";
import { type Bone, Group, type SkinnedMesh } from "three";

const document_ = (
	id: string,
	...emitters: ParticleEmitter[]
): ParticleDocument => ({
	schemaVersion: "1.0",
	id,
	name: id,
	category: "example",
	emitters,
});
const point = { kind: "sphere", radius: 0.15, inner: 0 } as const;

/** Sparks of a fuse. Their number and speed follow the strength that the page gives. */
const fuse = document_("fuse", {
	sprite: "sparkle",
	facing: "camera",
	space: "world",
	volume: point,
	rate: 26,
	loop: true,
	lifetime: [0.25, 0.5],
	speed: [0.5, 1.6],
	gravity: 0.2,
	size: [0.24, 0.46],
	colors: ["#ffffff"],
	// Hot, golden, then red: more stops than a start and an end color.
	colorCurve: [
		[0, "#fff6c9"],
		[0.35, "#ffc531"],
		[1, "#ff3b2e"],
	],
	additive: 0.2,
	opacityCurve: [
		[0, 1],
		[0.7, 1],
		[1, 0],
	],
});
const smoke = document_("smoke", {
	sprite: "cloud",
	angle: [0, 6.28],
	facing: "camera",
	space: "world",
	volume: { kind: "sphere", radius: 0.5, inner: 0 },
	burst: 20,
	lifetime: [0.35, 0.6],
	speed: [2.5, 5],
	drag: 4,
	gravity: -0.1,
	size: [0.7, 1.3],
	colors: ["#ff8b5e", "#ffb35c", "#ff6f91"],
	colorCurve: [
		[0, "#ffffff"],
		[0.6, "#ffe4ef"],
		[1, "#9a7fd1"],
	],
	sizeCurve: [
		[0, 0.4],
		[0.3, 1],
		[1, 0.5],
	],
	opacityCurve: [
		[0, 1],
		[0.6, 0.9],
		[1, 0],
	],
});
const confetti = document_("confetti", {
	sprite: "square",
	facing: "tumble",
	space: "world",
	volume: point,
	burst: 60,
	lifetime: [0.6, 1.3],
	speed: [4, 8],
	lift: [2, 4],
	drag: 1.6,
	gravity: 0.8,
	spin: [-9, 9],
	size: [0.12, 0.22],
	colors: ["#ff5470", "#ffd23f", "#36d1b7", "#5b8cff", "#c77dff"],
});

/** The bubbles over the runner, painted with code: an exclamation mark that wobbles over three cells. */
const mark = (turn: number) => (pen: CanvasRenderingContext2D) => {
	pen.rotate(turn);
	pen.lineCap = pen.lineJoin = "round";
	for (const [width, color] of [
		[0.62, "#8c1d2f"],
		[0.38, "#ffd23f"],
	] as const) {
		pen.strokeStyle = pen.fillStyle = color;
		pen.lineWidth = width;
		pen.beginPath();
		pen.moveTo(0, -0.5);
		pen.lineTo(0, 0.08);
		pen.moveTo(0, 0.52);
		pen.lineTo(0, 0.53);
		pen.stroke();
	}
};

/** Everything that a dash and its burst need, on the clock of the page. */
export async function createEffects(runner: { mesh: SkinnedMesh; tip: Bone }) {
	const stage = await createParticleStage();
	for (const one of [fuse, smoke, confetti]) stage.define(one);
	const view = new ParticleView();
	const waves = new Shockwaves();
	const texture = paintAtlas(3, 1, 128, [mark(-0.2), mark(0), mark(0.2)]);
	const sprites = new AtlasSprites({ texture, columns: 3, rows: 1 });
	const echo = new SkinnedEcho({ root: runner.mesh, color: "#ffd9a1" });
	const object = new Group().add(
		view.object,
		waves.object,
		sprites.object,
		echo.object,
	);
	const sparks = new AttachedEmitter(stage, "fuse", objectMount(runner.tip), {
		essential: true,
	});
	const player = new SequencePlayer(stage);
	let budget = new EffectBudget({ adaptive: true });
	let clock = 0;

	/** Beats faster until the burst, like a fuse that runs out. */
	const urgency = new IntensityCurve([
		[0, 0.35],
		[1.4, 0.7, "in"],
		[2, 1.8, "hold"],
		[2.1, 0.35],
	]);
	/** One timeline for effects of the stage, meshes and sprites. */
	const burst = new EffectSequence<Triple>([
		{ at: 0, run: (at) => play("smoke", at) },
		{
			at: 0.06,
			run: ([x, , z], late) =>
				waves.play({
					at: [x, 0, z],
					radius: 3.4,
					time: 0.45,
					height: 0.75,
					color: "#ffb52e",
					edge: "#fff3c4",
					lobes: 9,
					start: clock - late,
				}),
		},
		{ at: 0.2, run: (at) => play("confetti", at) },
	]);
	const play = (id: string, position: Triple) => {
		const [x, , z] = position;
		budget.play(stage, id, "important", { position }, Math.hypot(x, z));
	};
	return {
		object,
		stage,
		echo,
		burst: (at: Triple) => player.play(burst, { context: at }),
		warn: (at: Triple) =>
			sprites.play({
				at,
				cell: { first: 0, count: 3, fps: 12, loop: true },
				size: 0.9,
				time: 0.7,
				velocity: [0, 0.5, 0],
				lift: 0.5,
			}),
		ring: ([x, , z]: Triple) =>
			waves.play({
				kind: "pulse",
				at: [x, 0, z],
				radius: 1.5,
				time: 0.55,
				color: "#ff4d5e",
			}),
		/** The order matters: calls first, then the particles, then their picture. */
		update(seconds: number, since: number) {
			clock += seconds;
			player.update(seconds);
			sparks.setStrength(urgency.at(since));
			sparks.update();
			stage.update(seconds);
			budget.apply(stage);
			view.update(stage);
			waves.update(clock);
			sprites.update(clock);
			echo.update(clock);
		},
		record: (milliseconds: number) => budget.record(milliseconds),
		setLevel(level: EffectLevel, phone: boolean) {
			const levels = phone ? mobileEffects : desktopEffects;
			budget = new EffectBudget({ adaptive: true, level, levels });
			waves.setQuality(level === "ultra" ? "high" : level);
			echo.setQuality(level === "ultra" ? "high" : level);
		},
		setCalm(calm: boolean) {
			waves.setReducedFlash(calm);
			echo.setReducedMotion(calm);
		},
		get clock() {
			return clock;
		},
		statistics: () => ({
			level: budget.level,
			particles: stage.getStatistics().particles,
			waves: waves.getStatistics().instances,
			sprites: sprites.getStatistics().instances,
			silhouettes: echo.getStatistics().instances,
		}),
		dispose() {
			player.clear();
			for (const part of [sparks, view, waves, sprites, echo, texture, stage])
				part.dispose();
			object.removeFromParent();
		},
	};
}
