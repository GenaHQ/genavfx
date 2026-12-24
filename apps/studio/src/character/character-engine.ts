// Runs the Character stage: a rigged character, the weapon in its hand and a
// catalog effect that follows one of its bones.
import { presets, type Runtime } from "@genavfx/core";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { type PlaybackReadout, showPlayback } from "../playback-readout";
import { AttachedEffect } from "./attached-effect";
import { stage } from "./character-stage";
import type { Grip } from "./held-weapon";
import type { Anchor } from "./humanoid-anchors";
import {
	type Character,
	parse,
	prepare,
	release,
	type Source,
} from "./load-character";
import { sampleCharacter } from "./sample-character";
import { SwingTrigger } from "./swing-trigger";
import { WeaponHolder, type WeaponState } from "./weapon-holder";

/** Everything the page shows around the stage. */
export interface CharacterState {
	clips: string[];
	clip: string;
	anchors: string[];
	anchor: string;
	/** Name of the node the effect follows. */
	bone: string;
	effect: string;
	/** Whether the effect waits for a swing instead of playing all the time. */
	onSwing: boolean;
	swingSpeed: number;
	weapon?: WeaponState;
	/** Whether the character came from a file instead of the bundled sample. */
	imported: boolean;
	playing: boolean;
	notice: string;
}
export const startState: CharacterState = {
	clips: [],
	clip: "",
	anchors: [],
	anchor: "",
	bone: "",
	effect: "Ember Arc",
	onSwing: false,
	swingSpeed: 3,
	imported: false,
	playing: false,
	notice: "",
};
/** Offered under "Attach to" while a weapon is held. */
const weaponTip = "Weapon tip";
const keep = (values: string[], value: string) =>
	values.includes(value) ? value : (values[0] ?? "");

export class CharacterEngine {
	private state = startState;
	private readonly scene = new T.Scene();
	private readonly disposeStage = stage(this.scene);
	private readonly camera = new T.PerspectiveCamera(30, 1, 0.1, 60);
	private readonly controls: OrbitControls;
	private readonly renderer: T.WebGLRenderer;
	private readonly effect: AttachedEffect;
	private readonly trigger = new SwingTrigger(startState.swingSpeed);
	private readonly weapons = new WeaponHolder(this.scene);
	private readonly resize = new ResizeObserver(() => this.fitCanvas());
	private character?: Character;
	private action?: T.AnimationAction;
	/** Latest request for a character and for a weapon. Older ones are dropped. */
	private characterTicket = 0;
	private weaponTicket = 0;
	// The pose loops over the clip. The effect keeps its own clock across loops.
	private time = 0;
	private effectTime = 0;
	private length = 1;
	/** Seconds in one pass of the selected effect. */
	private pass = 1;
	private last = performance.now();
	private raf = 0;

	/** `show` receives the state whenever it changes. */
	constructor(
		private readonly canvas: HTMLCanvasElement,
		private readonly readout: PlaybackReadout,
		runtime: Runtime,
		private readonly show: (state: CharacterState) => void,
	) {
		this.camera.position.set(1.6, 1.7, 6.4);
		this.controls = new OrbitControls(this.camera, canvas);
		this.controls.target.set(0, 0.95, 0);
		this.controls.maxPolarAngle = Math.PI / 2;
		this.controls.update();
		this.renderer = new T.WebGLRenderer({ canvas, antialias: true });
		this.renderer.shadowMap.enabled = true;
		this.renderer.shadowMap.type = T.PCFShadowMap;
		// Presets span a few units. A third suits a 1.8-unit character.
		this.effect = new AttachedEffect(runtime, this.scene, 0.34);
		this.controls.addEventListener("change", this.draw);
		this.resize.observe(canvas);
		this.set({
			playing: !matchMedia("(prefers-reduced-motion: reduce)").matches,
		});
		this.showSample();
		this.raf = requestAnimationFrame(this.frame);
	}

	/** Pick another clip, attachment point or effect, and start over. */
	choose(
		change: Partial<Pick<CharacterState, "clip" | "anchor" | "effect">>,
	): void {
		this.set(change);
		this.configure();
	}

	setOnSwing(onSwing: boolean): void {
		this.set({ onSwing });
		this.draw();
	}

	setSwingSpeed(swingSpeed: number): void {
		this.set({ swingSpeed });
		this.trigger.setSpeed(swingSpeed);
		this.draw();
	}

	seek(time: number): void {
		this.time = this.effectTime = time;
		this.set({ playing: false });
		this.draw();
	}

	toggle(): void {
		this.set({ playing: !this.state.playing });
		this.draw();
	}

	importCharacter(file: File): void {
		void this.load(file.arrayBuffer().then(parse), true);
	}

	showSample(): void {
		void this.load(sampleCharacter(), false);
	}

	async importWeapon(file: File): Promise<void> {
		const ticket = ++this.weaponTicket;
		try {
			const source = await parse(await file.arrayBuffer());
			if (ticket !== this.weaponTicket) return release(source.scene);
			this.weapons.take(source, file.name);
			// A weapon that was just picked up shows its effect when it swings.
			this.set({ notice: "", onSwing: true });
			this.listAnchors(weaponTip);
			this.configure();
		} catch (error) {
			if (ticket === this.weaponTicket) this.report(error);
		}
	}

	removeWeapon(): void {
		this.weaponTicket++;
		this.weapons.drop();
		this.set({ notice: "" });
		this.listAnchors(this.state.anchor);
		this.configure();
	}

	holdWeapon(hand: string): void {
		this.weapons.hold(hand);
		this.regrip();
	}

	fitWeapon(grip: Grip): void {
		this.weapons.fit(grip);
		this.regrip();
	}

	dispose(): void {
		this.characterTicket++;
		this.weaponTicket++;
		cancelAnimationFrame(this.raf);
		this.resize.disconnect();
		this.controls.dispose();
		this.effect.dispose();
		this.weapons.drop();
		if (this.character) release(this.character.root);
		this.disposeStage();
		this.renderer.dispose();
	}

	private set(change: Partial<CharacterState>) {
		this.state = { ...this.state, ...change };
		this.show(this.state);
	}

	private report(error: unknown) {
		this.set({ notice: String(error) });
	}

	/** A new grip moves the tip along another path. */
	private regrip() {
		this.trigger.reset();
		this.set({ weapon: this.weapons.state });
		this.draw();
	}

	private pose(seconds: number) {
		// A looping action wraps at its exact end. Hold the final pose there instead.
		this.character?.mixer.setTime(Math.min(seconds, this.length - 1e-4));
		this.weapons.update();
	}

	private readonly draw = () => {
		if (!this.character) return;
		const { time, length } = this;
		// Scanning for swings poses the whole clip, so it comes before this frame's pose.
		const seconds = this.state.onSwing
			? this.trigger.phase(time, length, this.pass, (at) => {
					this.pose(at);
					return this.effect.point();
				})
			: this.effectTime;
		this.pose(time);
		this.effect.draw(seconds);
		this.renderer.render(this.scene, this.camera);
		showPlayback(this.readout, time, length);
	};

	private readonly frame = (now: number) => {
		const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
		this.last = now;
		if (this.state.playing) {
			this.time = (this.time + dt) % this.length;
			this.effectTime += dt;
			this.draw();
		}
		this.raf = requestAnimationFrame(this.frame);
	};

	private fitCanvas() {
		const w = this.canvas.clientWidth,
			h = this.canvas.clientHeight;
		if (!w || !h) return;
		this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
		this.renderer.setSize(w, h, false);
		this.camera.aspect = w / h;
		this.camera.updateProjectionMatrix();
		this.draw();
	}

	/** Start the chosen clip and effect from the beginning. */
	private configure() {
		const { character, state } = this;
		if (!character) return;
		const preset = presets.find(({ name }) => name === state.effect);
		const bone =
			state.anchor === weaponTip
				? this.weapons.tip
				: character.bones.get(state.anchor as Anchor);
		if (!preset || !bone) return;
		this.effect.play(preset);
		this.effect.follow(bone);
		this.set({ bone: bone.name });
		this.action?.stop();
		const clip = character.clips.find(({ name }) => name === state.clip);
		this.action = clip && character.mixer.clipAction(clip).play();
		// Without a clip the timeline covers one pass of the effect.
		this.length = clip?.duration || preset.duration;
		this.pass = preset.duration;
		this.time = this.effectTime = 0;
		this.trigger.reset();
		this.draw();
	}

	/** Offer the points of this character, and stay on `anchor` if it has it. */
	private listAnchors(anchor: string) {
		if (!this.character) return;
		const anchors: string[] = [...this.character.bones.keys()];
		if (this.weapons.tip) anchors.push(weaponTip);
		this.set({
			anchors,
			anchor: keep(anchors, anchor),
			weapon: this.weapons.state,
		});
	}

	private present(source: Source, imported: boolean) {
		let next: Character;
		try {
			next = prepare(source);
		} catch (error) {
			release(source.scene);
			throw error;
		}
		if (this.character) {
			this.character.mixer.stopAllAction();
			release(this.character.root);
		}
		this.character = next;
		this.action = undefined;
		this.scene.add(next.root);
		this.weapons.setHands(
			new Map([...next.bones].filter(([name]) => name.endsWith("hand"))),
		);
		this.listAnchors(this.state.anchor);
		const clips = next.clips.map(({ name }) => name);
		this.set({ clips, clip: keep(clips, ""), imported, notice: "" });
		this.configure();
	}

	/** Show a character once it is parsed, unless a later choice overtook it. */
	private async load(reading: Promise<Source>, imported: boolean) {
		const ticket = ++this.characterTicket;
		try {
			const source = await reading;
			if (ticket === this.characterTicket) this.present(source, imported);
			else release(source.scene);
		} catch (error) {
			if (ticket === this.characterTicket) this.report(error);
		}
	}
}
