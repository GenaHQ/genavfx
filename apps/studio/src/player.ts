import { type Effect, presets, type Runtime } from "@genavfx/core";
import { Preview } from "@genavfx/three";

export const quality = ["Low", "Medium", "High", "Ultra", "Auto"] as const;
export type Profile = (typeof quality)[number];

// One reusable drawing buffer for all thumbnails. Capture before browser compositing.
export function thumbnails(runtime: Runtime) {
	const canvas = document.createElement("canvas");
	canvas.width = 320;
	canvas.height = 200;
	canvas.style.cssText = "position:fixed;top:-220px;width:320px;height:200px";
	document.body.append(canvas);
	const preview = new Preview(canvas);
	try {
		return Object.fromEntries(
			presets.map((effect) => {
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
		preview.dispose();
		canvas.remove();
	}
}

export class Player {
	private definition?: number;
	private instances: number[] = [];
	private effect?: Effect;
	private double = false;
	private stopped = false;
	private profile?: Profile;
	time = 0;
	playing = !matchMedia("(prefers-reduced-motion: reduce)").matches;
	speed = 1;
	constructor(
		readonly runtime: Runtime,
		readonly preview: Preview,
		readonly sample: (frameMs: number, cpuMs: number) => void,
	) {
		preview.warmUp();
		runtime.setView(preview.getView());
	}
	clear() {
		for (const id of this.instances) this.runtime.destroyEffect(id);
		this.instances = [];
		if (this.definition !== undefined)
			this.runtime.releaseEffect(this.definition);
		this.definition = undefined;
	}
	sync(effect: Effect, profile: Profile, double: boolean) {
		if (this.profile !== profile) {
			this.runtime.configure({ quality: profile });
			this.profile = profile;
		}
		const old = this.effect;
		this.effect = effect;
		if (
			!old ||
			old.id !== effect.id ||
			old.shape !== effect.shape ||
			old.loop !== effect.loop ||
			old.seed !== effect.seed ||
			old.duration !== effect.duration ||
			this.double !== double
		) {
			this.clear();
			this.double = double;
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
			this.stopped = false;
			this.seek(
				!old && !this.playing
					? effect.duration * 0.42
					: old?.id === effect.id
						? this.time
						: 0,
			);
		} else {
			for (const id of this.instances) {
				for (const key of ["intensity", "color", "emission"] as const) {
					if (old[key] !== effect[key])
						this.runtime.setParameter(id, key, effect[key]);
				}
			}
			this.draw(0);
		}
	}
	draw(dt: number, frameMs = 0) {
		const start = performance.now();
		this.runtime.updateRuntime(dt);
		const cpuMs = performance.now() - start;
		this.preview.render(this.runtime.getRenderPackets());
		this.sample(frameMs, cpuMs);
	}
	restart() {
		for (const id of this.instances) this.runtime.restartEffect(id);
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
		this.time = 0;
		this.stopped = true;
		this.playing = false;
		this.draw(0);
	}
	seek(time: number) {
		if (this.stopped) this.restart();
		this.time = Math.max(0, Math.min(time, this.effect?.duration ?? 0));
		this.runtime.seek(this.time);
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
