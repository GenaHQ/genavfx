// Everything that is only picture. It reads the state of a tick and never changes the simulation.
import {
	AmbientEmitter,
	type AmbientPresetName,
	CameraImpulse,
	FootImpacts,
	type FootSurfaceName,
	type ParticleEffect,
	type ShiftableStage,
	TemporalEventBridge,
	type TemporalMoment,
} from "@genavfx/core";
import { ParticleView } from "@genavfx/three/particles";
import {
	ClockFragments,
	DashBurst,
	FractureFront,
	LayeredPortal,
	MaterialSweep,
	matricesOf,
	SpeedStreaks,
	TemporalEcho,
	TemporalGroup,
	type TemporalPoint,
	type TemporalQuality,
	TravelRibbon,
} from "@genavfx/three/temporal";
import type { Matrix4, Object3D } from "three";
import type { createScene } from "./scene";
import {
	type Cue,
	portals,
	type TrackModel,
	tickRate,
	trackWidth,
} from "./track-model";

export interface EffectSettings {
	quality: TemporalQuality;
	reducedMotion: boolean;
	seed: number;
	trail: number;
	sampleRate: number;
}
/** What the picture of one frame needs. */
export interface Frame {
	/** Tick with its fraction. */
	tick: number;
	reversing: boolean;
	/** World position of the ride, or `null` while it is gone. */
	body: TemporalPoint | null;
	speed: number;
}
const surfaces: readonly FootSurfaceName[] = [
	"grass",
	"sand",
	"metal",
	"stone",
];
const airs: readonly AmbientPresetName[] = [
	"jungle-mist",
	"blowing-sand",
	"city-streaks",
	"orbital-dust",
];
const budgets = {
	off: [0, 0],
	low: [0.4, 800],
	medium: [0.7, 2000],
	high: [1, 5000],
} as const;
/** Seconds of the past that a rewind can show. */
const memory = 3;
const sweepTime = 0.9;

export function createEffects(
	stage: ShiftableStage,
	bench: ReturnType<typeof createScene>,
	model: TrackModel,
	settings: EffectSettings,
	/** World Z of a distance, with the present origin. */
	worldZ: (distance: number) => number,
) {
	const { quality, reducedMotion, seed } = settings;
	const look = { quality, reducedMotion, seed };
	const [density, limit] = budgets[quality];
	stage.setBudget(density, limit);
	const view = new ParticleView();
	const group = new TemporalGroup(look);
	bench.scene.add(view.object, group.object);
	const streaks = group.add(new SpeedStreaks({ ...look, clear: 0.62 }));
	const ribbon = group.add(
		new TravelRibbon({
			...look,
			length: 8,
			memory: 45,
			width: 0.7,
			endColor: "#5a7dff",
		}),
	);
	ribbon.setLength(settings.trail);
	const echo = group.add(
		new TemporalEcho({
			...look,
			parts: [bench.shapes.hull, bench.shapes.nose, bench.shapes.board],
			lifetime: 0.5,
			sampleRate: settings.sampleRate,
			memory,
		}),
	);
	const dash = group.add(new DashBurst({ ...look, scale: 1.3 }));
	const clock = group.add(new ClockFragments(look));
	const gates = portals.map(() =>
		group.add(new LayeredPortal({ ...look, radius: 3 })),
	);
	const front = group.add(
		new FractureFront({ ...look, width: trackWidth, ahead: 4, behind: 8 }),
	);
	const feet = new FootImpacts(stage, look);
	const air = airs.map(
		(name) => new AmbientEmitter(stage, name, { ...look, intensity: 0 }),
	);
	const camera = new CameraImpulse({ reducedMotion });
	let charge: ParticleEffect | null = null;
	let sweeps: {
		portal: number;
		hide: MaterialSweep;
		show: MaterialSweep;
	} | null = null;
	let shownDash = -1;
	let rewind = 0;
	const counts = { played: 0, replayed: 0, clears: 0 };
	/** Distance along the ribbon at every tick. */
	const travel: number[] = [];
	const matrices: (Matrix4 | null)[] = [];
	const none: (Object3D | null)[] = [null, null, null];

	function play(cue: Cue, { time, seed: own, replay }: TemporalMoment) {
		counts.played++;
		if (replay) counts.replayed++;
		if (cue.type === "step")
			feet.contact({
				// A distance turns into a place only now, because the origin may have moved since.
				position: [cue.side, 0.03, worldZ(cue.distance)],
				velocity: [0, 0, -cue.speed],
				surface: surfaces[cue.era],
				seed: own,
			});
		else if (cue.type === "dash")
			camera.add({ time, direction: [0, 0.2, -1], strength: 0.8, seed: own });
	}
	const bridge = new TemporalEventBridge<Cue>(
		{
			clear(reason) {
				counts.clears++;
				stage.clear();
				charge = null;
				// Camera pushes are functions of time and may stay while the time runs backward.
				if (reason !== "scrub") camera.clear();
			},
			advance: (seconds) => stage.update(seconds),
			play,
			beginLoop(_cue, moment) {
				charge = stage.play("energy-charge", {
					seed: moment.seed,
					scale: 0.8,
					position: place,
				});
			},
			endLoop() {
				charge?.stop();
				charge = null;
			},
		},
		{ tickRate },
	);
	let place: TemporalPoint = [0, 0, 0];

	/** Exchange the look of the ride behind each portal. */
	function dress(tick: number) {
		const passed = model.era(model.distance(tick)) - 1;
		const progress =
			passed < 0 ? 1 : (tick - model.crossing(passed)) / tickRate / sweepTime;
		if (progress >= 1 || (sweeps && sweeps.portal !== passed)) {
			if (sweeps?.portal === passed) {
				sweeps.hide.finish();
				sweeps.show.finish();
			} else undress();
			sweeps = null;
			for (const [i, own] of bench.looks.entries())
				own.visible = i === (passed + 1) % 2;
		}
		if (progress >= 1) return;
		if (!sweeps) {
			const from = bench.looks[passed % 2];
			const to = bench.looks[(passed + 1) % 2];
			from.visible = true;
			to.visible = false;
			const edge = {
				seed,
				reducedMotion: settings.reducedMotion,
				axis: [0, 0, 1],
			} as const;
			sweeps = {
				portal: passed,
				hide: new MaterialSweep(from, { ...edge, mode: "hide" }),
				show: new MaterialSweep(to, edge),
			};
		}
		sweeps.hide.setProgress(progress);
		sweeps.show.setProgress(progress);
	}
	function undress() {
		sweeps?.hide.cancel();
		sweeps?.show.cancel();
		sweeps = null;
	}

	return {
		bridge,
		group,
		counts,
		sweeping: () => sweeps !== null,
		/** Record the way of one tick for the ribbon and the echo. */
		record(tick: number, body: TemporalPoint | null) {
			ribbon.moveTo(body);
			travel[tick] = ribbon.travel;
			echo.record(
				tick / tickRate,
				matricesOf(body ? bench.parts : none, matrices),
			);
		},
		/** Forget the way. Record the last ticks again afterwards. */
		forget() {
			ribbon.reset();
			echo.reset();
			for (const emitter of air) emitter.reset();
		},
		/** The world moved by an offset. */
		rebase(offset: TemporalPoint) {
			stage.rebase(offset);
			group.rebase(offset);
		},
		setTrail: (length: number) => ribbon.setLength(length),
		/** Place what follows the ride. Call it before the bridge advances the stage. */
		follow({ tick, body, speed }: Frame) {
			place = body ? [body[0], body[1] + 0.6, body[2]] : [0, -99, 0];
			if (charge && body) charge.place(place);
			const era = model.era(model.distance(tick));
			for (const [i, emitter] of air.entries()) {
				emitter.setIntensity(i === era ? 1 : 0);
				emitter.update(body && { position: [0, 0, body[2]] }, [0, 0, -speed]);
			}
		},
		/** Show the effects that are functions of time. */
		draw({ tick, reversing, body, speed }: Frame, seconds: number) {
			const time = tick / tickRate;
			const distance = model.distance(tick);
			const fast = Math.min(1, Math.max(0, (speed - 8) / 14));
			// The clock appears with the seconds of the wall, and turns with the time of the run.
			rewind = Math.min(
				1,
				Math.max(0, rewind + (reversing ? seconds : -seconds) * 4),
			);
			streaks.update({ time, speed: body ? fast : 0, travel: distance });
			if (reversing) ribbon.rewind(travel[Math.floor(tick)] ?? -1);
			ribbon.update();
			echo.setColor(reversing ? "#4da3ff" : "#9be4ff");
			echo.setIntensity(reversing ? 1 : 0.35 + 0.65 * fast);
			echo.update(time, reversing);
			// The dash of this time, which is another one after going back far enough.
			const last = model.dashes.filter((one) => one.tick <= tick).at(-1);
			if (last && last.tick !== shownDash) {
				const from = model.distance(last.tick);
				dash.trigger({
					time: last.tick / tickRate,
					position: [
						model.side(last.tick),
						model.height(last.tick) + 0.6,
						worldZ(from),
					],
					direction: [0, 0, -1],
					duration: 0.6,
					seed: last.seed,
				});
				shownDash = last.tick;
			} else if (!last) dash.reset();
			dash.moveTo(body && place);
			dash.update(time);
			clock.place(body && [place[0], place[1] + 0.3, place[2]], [0.3, 0.2, 1]);
			clock.update(time, rewind);
			for (const [i, gate] of gates.entries()) {
				gate.place([0, 2, worldZ(portals[i])]);
				// Opens before the ride arrives. A portal far behind is gone.
				const ahead = portals[i] - distance;
				gate.update(time, ahead < -14 ? 0 : (30 - ahead) / 26);
			}
			const edge = model.front(tick);
			front.update({ time, distance: edge, position: [0, 0, worldZ(edge)] });
			dress(tick);
			view.update(stage);
			return camera.sample(time);
		},
		/** Another dash may have the tick of the last one. */
		replan() {
			shownDash = -1;
		},
		dispose() {
			undress();
			for (const emitter of air) emitter.dispose();
			bridge.reset();
			group.dispose();
			view.dispose();
			bench.looks[0].visible = true;
			bench.looks[1].visible = false;
		},
	};
}
export type Effects = ReturnType<typeof createEffects>;
