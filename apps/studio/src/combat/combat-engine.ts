// Runs the Combat arena: one clock and one camera for a single attack on the
// training targets, a combo or a fight plan.
import { Combo, type FightStep } from "@genavfx/combat";
import type { Runtime } from "@genavfx/core";
import {
	PCFShadowMap,
	PerspectiveCamera,
	PMREMGenerator,
	WebGLRenderer,
	type WebGLRenderTarget,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { type PlaybackReadout, showPlayback } from "../playback-readout";
import { playbackRate, sides, techniqueLabel } from "./cinema-director";
import {
	type CombatSetup,
	type CombatView,
	firstSetup,
	firstView,
	reducedMotion,
} from "./combat-setup";
import { beatPhase, beatTrack, type Segment } from "./combat-track";
import { comboPlayer } from "./combo-player";
import { type Pair, pairs } from "./element-pairs";
import { type Cast, defaultHeroes } from "./fight-plan-storage";
import { TrainingStage } from "./training-stage";

/** Everything the page shows around the arena. */
export interface CombatState {
	title: string;
	phase: string;
	track: Segment[];
	/** Place on the track that is playing. */
	active: number;
	/** Whether a single attack is shown, with the training targets. */
	single: boolean;
	/** Whether a file replaces the training dummy. */
	imported: boolean;
	playing: boolean;
	notice: string;
}
export const startState: CombatState = {
	title: "",
	phase: "",
	track: [],
	active: -1,
	single: true,
	imported: false,
	playing: false,
	notice: "",
};

export class CombatEngine {
	private state = startState;
	private setup = firstSetup;
	private view = firstView();
	private readonly canvas: HTMLCanvasElement;
	private readonly readout: PlaybackReadout;
	private readonly show: (state: CombatState) => void;
	private readonly camera = new PerspectiveCamera(30, 1, 0.1, 80);
	private readonly controls: OrbitControls;
	private readonly renderer: WebGLRenderer;
	private readonly environment: WebGLRenderTarget;
	private readonly training: TrainingStage;
	private readonly combo: ReturnType<typeof comboPlayer>;
	private readonly resize = new ResizeObserver(() => this.fitCanvas());
	/** The combo or fight plan on stage. Undefined for a single attack. */
	private plan?: Combo;
	private custom = false;
	private cast: Cast = defaultHeroes;
	private time = 0;
	private playing = true;
	/** Seconds left of the hold on contact. */
	private hold = 0;
	private modelTicket = 0;
	private last = performance.now();
	private raf = 0;

	/** `show` receives the state whenever it changes. */
	constructor({
		canvas,
		markers,
		readout,
		runtimes,
		show,
	}: {
		canvas: HTMLCanvasElement;
		markers: HTMLElement[];
		readout: PlaybackReadout;
		runtimes: Runtime[];
		show: (state: CombatState) => void;
	}) {
		this.canvas = canvas;
		this.readout = readout;
		this.show = show;
		if (reducedMotion()) {
			this.time = 1.8;
			this.playing = false;
		}
		this.camera.position.set(-2.8, 3.45, 9);
		this.controls = new OrbitControls(this.camera, canvas);
		const center = this.controls.target.set(0, 1.12, 0);
		this.controls.maxPolarAngle = Math.PI / 2;
		this.controls.update();
		this.renderer = new WebGLRenderer({ canvas, antialias: true });
		this.renderer.shadowMap.enabled = true;
		this.renderer.shadowMap.type = PCFShadowMap;
		const room = new RoomEnvironment();
		const pmrem = new PMREMGenerator(this.renderer);
		this.environment = pmrem.fromScene(room, 0.04, 0.1, 100, { size: 64 });
		room.dispose();
		pmrem.dispose();
		const { texture } = this.environment;
		this.training = new TrainingStage(
			this.camera,
			center,
			this.renderer,
			texture,
			runtimes,
			markers,
		);
		this.combo = comboPlayer(
			this.camera,
			center,
			this.renderer,
			texture,
			markers,
		);
		this.prepare();
		this.controls.addEventListener("change", this.draw);
		this.resize.observe(canvas);
		this.raf = requestAnimationFrame(this.frame);
	}

	/** Show another setup, from its beginning when `restart` is set. */
	train(setup: CombatSetup, restart: boolean): void {
		this.setup = setup;
		if (restart) this.rewind();
		this.hold = 0;
		this.prepare();
	}

	/** Show a fight plan, paused as the attack of beat `index` is about to land. */
	direct(plan: Combo, index: number, cast: Cast): void {
		this.cast = cast;
		if (this.plan !== plan) {
			this.custom = true;
			this.plan = plan;
			this.prepare();
		}
		const beat = plan.beats[index];
		this.seek(beat.start + 0.61 * beat.duration);
	}

	/** Go back from the fight plan to the quick tools. */
	leavePlan(): void {
		this.custom = false;
		this.cast = defaultHeroes;
		this.train(this.setup, true);
	}

	/** The steps on stage, as the start of a new fight plan. */
	steps(): FightStep[] {
		if (!this.plan)
			return [
				{ attacker: 0, attack: this.setup.attack, outcome: "hit", dash: true },
			];
		return this.plan.beats.map(
			({ attacker, attack, outcome, dash, element }) => ({
				element,
				attacker,
				attack,
				outcome,
				dash,
			}),
		);
	}

	look(view: CombatView): void {
		this.view = view;
		this.draw();
	}

	seek(time: number): void {
		this.time = time;
		this.playing = false;
		this.hold = 0;
		this.draw();
	}

	toggle(): void {
		this.playing = !this.playing;
		this.draw();
	}

	replay(): void {
		this.rewind();
		this.draw();
	}

	async importModel(file: File): Promise<void> {
		const ticket = ++this.modelTicket;
		this.set({ notice: "" });
		try {
			await this.training.loadModel(file);
			if (ticket !== this.modelTicket) return;
			this.set({ imported: true });
			this.draw();
		} catch (error) {
			if (ticket === this.modelTicket) this.set({ notice: String(error) });
		}
	}

	clearModel(): void {
		this.modelTicket++;
		this.training.clearModel();
		this.set({ imported: false, notice: "" });
		this.draw();
	}

	dispose(): void {
		this.modelTicket++;
		cancelAnimationFrame(this.raf);
		this.resize.disconnect();
		this.controls.dispose();
		this.combo.dispose();
		this.training.dispose();
		this.environment.dispose();
		this.renderer.dispose();
	}

	/** Called on every frame, so it reports only what differs. */
	private set(change: Partial<CombatState>) {
		const next = { ...this.state, ...change };
		const keys = Object.keys(next) as (keyof CombatState)[];
		if (keys.every((key) => next[key] === this.state[key])) return;
		this.state = next;
		this.show(next);
	}

	private rewind() {
		this.time = this.hold = 0;
		this.playing = true;
	}

	/** Build what the clock runs over: the fight plan, a combo or one attack. */
	private prepare() {
		const { attack, length, pair } = this.setup;
		if (!this.custom) {
			this.plan = length === 1 ? undefined : new Combo(attack, length);
			const elements = pairs[pair] as Pair | undefined;
			if (elements && this.plan)
				for (const beat of this.plan.beats)
					if (beat.attacker === 0)
						beat.element = elements[(beat.strike - 1) % 2];
		}
		if (this.plan) this.combo.prepare(this.plan, this.cast);
		else this.training.prepare(this.setup);
		this.set({
			single: !this.plan,
			track: this.plan
				? beatTrack(this.plan, this.custom)
				: this.training.track,
		});
		if (!this.custom) this.draw();
	}

	private readonly draw = () => {
		const { plan, custom, time, playing } = this;
		const { cinema, shake } = this.view;
		if (plan) {
			const { beat, p } = this.combo.draw(plan, time, cinema, shake);
			this.set({
				title: custom
					? `${beat.index + 1} · ${sides[beat.attacker]} · ${techniqueLabel(beat)}`
					: `${this.setup.attack} ×${this.setup.length}`,
				phase: beatPhase(beat, p, custom),
				active: beat.index,
				playing,
			});
		} else
			this.set({
				title: this.setup.attack,
				...this.training.draw(time, cinema, shake),
				playing,
			});
		showPlayback(this.readout, time, (plan ?? this.training).duration);
	};

	private readonly frame = (now: number) => {
		const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
		this.last = now;
		if (this.playing) {
			if (this.hold > 0) this.hold -= dt;
			else this.advance(dt);
		}
		this.raf = requestAnimationFrame(this.frame);
	};

	private advance(dt: number) {
		const stage = this.plan ?? this.training;
		const current = this.plan?.at(this.time);
		const rate = current
			? playbackRate(current.beat, current.p, this.view.cinema)
			: this.training.rate(this.time);
		const next = this.time + dt * this.view.speed * rate;
		const crossed = stage.events(this.time, next);
		if (crossed.length && this.view.stop) {
			this.time = crossed[0].time;
			this.hold = 0.075;
		} else this.time = next % stage.duration;
		for (const detail of crossed)
			this.canvas.dispatchEvent(
				new CustomEvent("impact", { detail, bubbles: true }),
			);
		this.draw();
	}

	private fitCanvas() {
		const w = this.canvas.clientWidth,
			h = this.canvas.clientHeight;
		if (!w || !h) return;
		this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
		this.renderer.setSize(w, h, false);
		// The tools dock beside the stage, so the whole canvas is in view.
		this.camera.aspect = w / h;
		this.camera.fov =
			(2 * Math.atan(Math.max(0.255, 0.415 / this.camera.aspect)) * 180) /
			Math.PI;
		this.camera.updateProjectionMatrix();
		this.draw();
	}
}
