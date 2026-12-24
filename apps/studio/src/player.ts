import type { ParticleStage, Runtime } from "@genavfx/core";
import { Preview } from "@genavfx/three";
import {
	isLayered,
	isParticles,
	isSummon,
	type LibraryEffect,
	library,
} from "./library-effects";
import { ParticlePlayer } from "./particle-player";
import { summonPictures } from "./summon-pictures";
import { SummonPlayer } from "./summon-player";

export const quality = ["Low", "Medium", "High", "Ultra", "Auto"] as const;
export type Profile = (typeof quality)[number];

// One reusable drawing buffer for all thumbnails. Capture before browser compositing.
export function thumbnails(runtime: Runtime, stage: ParticleStage) {
	const canvas = document.createElement("canvas");
	canvas.width = 320;
	canvas.height = 200;
	canvas.style.cssText = "position:fixed;top:-220px;width:320px;height:200px";
	document.body.append(canvas);
	const preview = new Preview(canvas);
	const particles = new ParticlePlayer(stage);
	preview.add(particles.object);
	// A transparent picture cannot hold light that only adds to what is behind it, so particles get the
	// background of the library.
	const still = document.createElement("canvas");
	still.width = 320;
	still.height = 200;
	const flat = still.getContext("2d") as CanvasRenderingContext2D;
	flat.fillStyle = "#050914";
	try {
		return Object.fromEntries(
			library.map((effect) => {
				// Their forms take too long to build for a picture of each.
				if (isSummon(effect)) return [effect.id, summonPictures[effect.id]];
				if (isParticles(effect)) {
					particles.select(effect);
					particles.seekStill();
					particles.draw();
					// The runtime still holds the packets of the last layered effect.
					preview.render(new Float32Array(0));
					flat.fillRect(0, 0, still.width, still.height);
					flat.drawImage(canvas, 0, 0, still.width, still.height);
					const url = still.toDataURL();
					particles.select();
					particles.draw();
					return [effect.id, url];
				}
				const def = runtime.compileEffect(effect);
				const instance = runtime.spawnEffect(def);
				runtime.seek(
					effect.duration * (effect.metadata?.preview.phase ?? 0.42),
				);
				runtime.updateRuntime(0);
				preview.render(runtime.getRenderPackets());
				const url = canvas.toDataURL();
				runtime.destroyEffect(instance);
				runtime.releaseEffect(def);
				return [effect.id, url];
			}),
		);
	} finally {
		particles.dispose();
		preview.dispose();
		canvas.remove();
	}
}

export class Player {
	private definition?: number;
	private instances: number[] = [];
	private effect?: LibraryEffect;
	private readonly particles: ParticlePlayer;
	private readonly summons = new SummonPlayer();
	private double = false;
	private stopped = false;
	private profile?: Profile;
	time = 0;
	playing = !matchMedia("(prefers-reduced-motion: reduce)").matches;
	speed = 1;
	constructor(
		readonly runtime: Runtime,
		stage: ParticleStage,
		readonly preview: Preview,
		readonly sample: (frameMs: number, cpuMs: number) => void,
	) {
		this.particles = new ParticlePlayer(stage);
		preview.add(this.particles.object);
		preview.add(this.summons.object);
		preview.warmUp();
		runtime.setView(preview.getView());
	}
	clear() {
		for (const id of this.instances) this.runtime.destroyEffect(id);
		this.instances = [];
		if (this.definition !== undefined)
			this.runtime.releaseEffect(this.definition);
		this.definition = undefined;
		this.particles.select();
		this.summons.select();
	}
	dispose() {
		this.clear();
		this.particles.dispose();
		this.summons.dispose();
	}
	/** Whether two effects need different playback instead of new parameters. */
	private differs(old: LibraryEffect, effect: LibraryEffect) {
		if (isSummon(old) && isSummon(effect)) return old.id !== effect.id;
		if (!isLayered(old) || !isLayered(effect)) return old !== effect;
		return old.id !== effect.id || old.shape !== effect.shape;
	}
	sync(effect: LibraryEffect, profile: Profile, double: boolean) {
		if (this.profile !== profile) {
			this.runtime.configure({ quality: profile });
			this.particles.setQuality(profile);
			this.profile = profile;
		}
		const old = this.effect;
		this.effect = effect;
		if (
			!old ||
			this.differs(old, effect) ||
			old.loop !== effect.loop ||
			old.seed !== effect.seed ||
			old.duration !== effect.duration ||
			this.double !== double
		) {
			this.clear();
			this.double = double;
			if (isParticles(effect)) this.particles.select(effect, double);
			else if (isSummon(effect)) {
				if (this.summons.select(effect)) this.preview.compile();
			} else {
				this.definition = this.runtime.compileEffect(effect);
				this.instances.push(
					this.runtime.spawnEffect(
						this.definition,
						[double ? -1.35 : 0, 0, 0],
						effect.seed,
					),
				);
				if (double)
					this.instances.push(
						this.runtime.spawnEffect(
							this.definition,
							[1.35, 0, 0],
							(effect.seed + 1) >>> 0,
						),
					);
			}
			this.stopped = false;
			this.seek(
				!old && !this.playing
					? effect.duration * 0.42
					: old?.id === effect.id
						? this.time
						: 0,
			);
		} else {
			if (isLayered(old) && isLayered(effect))
				for (const id of this.instances) {
					for (const key of ["intensity", "color", "emission"] as const) {
						if (old[key] !== effect[key])
							this.runtime.setParameter(id, key, effect[key]);
					}
				}
			this.draw(0);
		}
	}
	/** Playing effects that the runtime does not count, and their living particles. */
	getExtraStatistics() {
		const { effects, particles } = this.particles.getStatistics();
		return { effects: effects + Number(this.summons.playing), particles };
	}
	draw(dt: number, frameMs = 0) {
		const start = performance.now();
		this.runtime.updateRuntime(dt);
		if (dt) this.particles.advance(dt);
		const cpuMs = performance.now() - start;
		this.particles.draw();
		this.summons.draw(this.time, this.stopped);
		this.preview.render(this.runtime.getRenderPackets());
		this.sample(frameMs, cpuMs);
	}
	restart() {
		for (const id of this.instances) this.runtime.restartEffect(id);
		this.particles.seek(0);
		this.stopped = false;
		this.time = 0;
		this.playing = true;
		this.draw(0);
	}
	toggle() {
		if (this.stopped || this.time === this.effect?.duration) this.restart();
		else this.playing = !this.playing;
	}
	stop() {
		for (const id of this.instances) this.runtime.stopEffect(id);
		this.particles.clear();
		this.time = 0;
		this.stopped = true;
		this.playing = false;
		this.draw(0);
	}
	seek(time: number) {
		if (this.stopped) this.restart();
		this.time = Math.max(0, Math.min(time, this.effect?.duration ?? 0));
		this.runtime.seek(this.time);
		this.particles.seek(this.time);
		this.draw(0);
	}
	frame(dt: number) {
		if (!this.playing || !this.effect) return;
		const frameMs = dt * 1000;
		if (frameMs > 0) this.runtime.recordFrame(frameMs);
		const { duration, loop } = this.effect;
		const step = Math.max(0, Math.min(dt, 0.1)) * this.speed;
		if (!loop && this.time + step >= duration) {
			this.seek(duration);
			this.playing = false;
			return;
		}
		this.time = (this.time + step) % duration;
		this.draw(step, frameMs);
	}
}
