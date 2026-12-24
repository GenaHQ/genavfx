// Short programs for a host with a fixed tick and a rewind. They use only public exports.

/** Name of an example. */
export const usageNames = [
	"bridge",
	"streaks",
	"feet",
	"ribbon",
	"dash",
	"echo",
	"rewind",
	"portal",
	"outfit",
	"fracture",
	"air",
	"camera",
] as const;
export type UsageName = (typeof usageNames)[number];

/** Settings of the page that the programs repeat. */
export interface UsageSettings {
	quality: "off" | "low" | "medium" | "high";
	reducedMotion: boolean;
	seed: number;
}

const programs: Record<UsageName, (look: string, seed: number) => string> = {
	bridge:
		() => `import { createParticleStage, ShiftableStage, TemporalEventBridge } from "@genavfx/core";
import { ParticleView } from "@genavfx/three/particles";
import { Scene } from "three";

type Hit = { distance: number; side: number };
const scene = new Scene();
const inner = await createParticleStage();
const stage = new ShiftableStage(inner);
const view = new ParticleView();
scene.add(view.object);
let origin = 0;

const bridge = new TemporalEventBridge<Hit>({
  clear: () => stage.clear(),
  advance: (seconds) => { stage.update(seconds); },
  play(hit, { seed, replay }) {
    stage.play("landing-dust", { position: [hit.side, 0, origin - hit.distance], seed });
    if (!replay) console.log("play the sound once");
  },
}, { tickRate: 60 });

bridge.start("run-1");
bridge.emit({ tick: 12, id: "land", event: { distance: 4, side: 0 } });
bridge.advanceTo(90);  // every frame, with the tick that is shown
bridge.scrub(60);      // every frame while the player rewinds
bridge.resume(1, 45);  // the player lets go: branch 1 continues at tick 45

// The world moves back to its origin.
stage.rebase([0, 0, 1000]);
origin += 1000;
view.update(stage);`,
	streaks: (look) => `import { SpeedStreaks } from "@genavfx/three/temporal";
import { Scene } from "three";

const scene = new Scene();
const streaks = new SpeedStreaks({ ${look}, clear: 0.6 });
scene.add(streaks.object);

// Every frame. The distance keeps the lines smooth when the speed changes, and turns them around in a rewind.
export function frame(time: number, speed: number, distance: number) {
  streaks.update({ time, speed: speed / 25, travel: distance });
}`,
	feet: (
		look,
		seed,
	) => `import { createParticleStage, FootImpacts } from "@genavfx/core";

const stage = await createParticleStage();
const feet = new FootImpacts(stage, { ${look.replace(/, seed: \d+/, "")} });

// For a contact that the simulation reports, never for a frame of an animation.
feet.contact({
  position: [0, 0, -4],
  normal: [0, 1, 0],
  velocity: [0, 0, -12],
  surface: "sand", // or { colors: ["#c2a26b"], strength: 1.2, scale: 1 }
  seed: ${seed},
});
stage.update(1 / 60);`,
	ribbon: (look) => `import { TravelRibbon } from "@genavfx/three/temporal";
import { Scene } from "three";

const scene = new Scene();
const ribbon = new TravelRibbon({ ${look.replace(/, seed: \d+/, "")}, length: 5, memory: 60 });
scene.add(ribbon.object);
const travelAt: number[] = [];

export function tick(tick: number, x: number, y: number, z: number) {
  ribbon.moveTo([x, y, z]);
  travelAt[tick] = ribbon.travel;
}
export function rewindTo(tick: number) {
  ribbon.rewind(travelAt[tick] ?? -1);
}
// Every frame, before rendering. ribbon.reset() after a teleport, ribbon.rebase(offset) after a shift.
ribbon.update();`,
	dash: (look, seed) => `import { DashBurst } from "@genavfx/three/temporal";
import { Scene } from "three";

const scene = new Scene();
const dash = new DashBurst({ ${look}, reducedFlash: true });
scene.add(dash.object);

dash.trigger({ time: 2.5, position: [0, 1, 0], direction: [0, 0, -1], duration: 0.5, seed: ${seed} });
export function frame(time: number, x: number, y: number, z: number) {
  dash.moveTo([x, y, z]);
  dash.update(time); // may run backward
}`,
	echo: (
		look,
	) => `import { matricesOf, TemporalEcho } from "@genavfx/three/temporal";
import { BoxGeometry, Group, Mesh, Scene } from "three";

const scene = new Scene();
const torso = new Mesh(new BoxGeometry(0.5, 0.8, 0.3));
const head = new Mesh(new BoxGeometry(0.3, 0.3, 0.3));
const body = new Group().add(torso, head);
scene.add(body);

const echo = new TemporalEcho({
  ${look.replace(/, seed: \d+/, "")},
  parts: [torso.geometry, head.geometry],
  count: 6,
  lifetime: 0.5,
  memory: 3, // seconds that a rewind can show
});
scene.add(echo.object);

export function frame(time: number, rewinding: boolean) {
  if (!rewinding) echo.record(time, matricesOf([torso, head]));
  echo.update(time, rewinding);
}`,
	rewind: (
		look,
	) => `import { ClockFragments, TemporalEcho } from "@genavfx/three/temporal";
import { BoxGeometry, Scene } from "three";

const scene = new Scene();
const clock = new ClockFragments({ ${look}, radius: 1.5 });
const echo = new TemporalEcho({ parts: [new BoxGeometry(1, 1, 1)], memory: 3 });
scene.add(clock.object, echo.object);

/** \`time\` is the time of the run that the player scrubs, \`amount\` fades the clock in and out. */
export function frame(time: number, amount: number, x: number, y: number, z: number) {
  const rewinding = amount > 0;
  clock.place([x, y, z], [0, 0, 1]);
  clock.update(time, amount);
  echo.setColor(rewinding ? "#4da3ff" : "#9be4ff");
  echo.update(time, rewinding);
}`,
	portal: (look) => `import { LayeredPortal } from "@genavfx/three/temporal";
import { Scene } from "three";

const scene = new Scene();
const portal = new LayeredPortal({ ${look}, radius: 3 });
scene.add(portal.object);
portal.place([0, 2, -70], [0, 0, 1]);

/** \`ahead\` is the distance to the portal. At progress 0.5 it covers everything behind it. */
export function frame(time: number, ahead: number) {
  portal.update(time, (30 - ahead) / 26);
}`,
	outfit: (look) => `import { MaterialSweep } from "@genavfx/three/temporal";
import type { Object3D } from "three";

/** Exchange two looks. Call \`cancel\` when the player rewinds to before it. */
export function change(old: Object3D, next: Object3D) {
  const options = { axis: [0, 1, 0], ${look.replace(/quality: "\w+", /, "")} } as const;
  const hide = new MaterialSweep(old, { ...options, mode: "hide" });
  const show = new MaterialSweep(next, options);
  return {
    setProgress(progress: number) {
      hide.setProgress(progress);
      show.setProgress(progress);
    },
    finish() { hide.finish(); show.finish(); },
    cancel() { hide.cancel(); show.cancel(); },
  };
}`,
	fracture: (look) => `import { FractureFront } from "@genavfx/three/temporal";
import { Scene } from "three";

const scene = new Scene();
const front = new FractureFront({ ${look}, width: 6, ahead: 5, behind: 9 });
scene.add(front.object);

/** The distance may shrink again. The origin of the world is at distance \`origin\`. */
export function frame(time: number, distance: number, origin: number) {
  front.update({ time, distance, position: [0, 0, origin - distance], direction: [0, 0, -1] });
}`,
	air: (
		look,
	) => `import { AmbientEmitter, createParticleStage, ShiftableStage } from "@genavfx/core";

const stage = new ShiftableStage(await createParticleStage());
const air = new AmbientEmitter(stage, "blowing-sand", { ${look} });

export function frame(seconds: number, x: number, y: number, z: number, speed: number) {
  air.update({ position: [x, y, z] }, [0, 0, -speed]);
  stage.update(seconds);
}`,
	camera: (_look, seed) => `import { CameraImpulse } from "@genavfx/core";
import { PerspectiveCamera } from "three";

const camera = new PerspectiveCamera();
const impulse = new CameraImpulse({ maxOffset: 0.15, reducedMotion: false });
impulse.add({ time: 2.5, direction: [0, -1, 0], strength: 0.6, seed: ${seed} });

/** Only for drawing: the rules keep using the camera without the offset. */
export function frame(time: number) {
  const { position, rotation } = impulse.sample(time);
  camera.translateX(position[0]).translateY(position[1]).translateZ(position[2]);
  camera.rotateX(rotation[0]).rotateY(rotation[1]).rotateZ(rotation[2]);
}`,
};

/** Program for a capability with the settings of the page. */
export function usageExample(name: UsageName, settings: UsageSettings): string {
	const { quality, reducedMotion, seed } = settings;
	return `${programs[name](`quality: "${quality}", reducedMotion: ${reducedMotion}, seed: ${seed}`, seed)}\n`;
}
