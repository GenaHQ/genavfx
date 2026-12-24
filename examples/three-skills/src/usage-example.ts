// Short programs for the usage panel. They use only public exports.

const start = `import { SkillEffects } from "@genavfx/three/skills";

const effects = new SkillEffects({ quality: "high" });
scene.add(effects.object);
await renderer.compileAsync(scene, camera); // before the first fight
`;
const frame = `
// Every frame, before rendering:
effects.update(clock, camera);`;

const calls: Readonly<Record<string, string>> = {
	slash: `
// When the blow falls:
effects.slash({ at: [x, 0.75, z], dir: yaw, radius: 2.2, arc: 1.7, color: "#ff7a1f" });
`,
	ring: `
effects.ring({ kind: "shock", at: [x, 0, z], radius: 3, color: "#ff9f2e" });
`,
	chain: `
effects.chain({ points: [horn, first, second, third], color: "#ffc928" });
`,
	burst: `
effects.burst({ kind: "goo", at: [x, 0.8, z], size: 1.5, color: "#4be06a" });
`,
	gust: `
effects.gust({ at: [x, 0.6, z], dir: yaw, length: 3.8, arc: 1.5, color: "#9fe8f5" });
`,
	cone: `
const flame = effects.cone({ kind: "fire", length: 3.5, arc: 0.95 });
// Every frame while the nozzle burns:
flame.set({ at: nozzle, dir: yaw });
// Afterwards. The last puffs fly on.
flame.end();
`,
	beam: `
const ray = effects.beam({ kind: "frost", color: "#4fc3ff", width: 0.36 });
ray.set({ from: eye, to: prey }); // every frame
ray.end();
`,
	bolt: `
const blade = effects.bolt({ kind: "blade", size: 1.5, color: "#2fa9f5" });
blade.set({ at: [x, 0.5, z], dir: yaw }); // every frame
blade.end();
`,
	field: `
const web = effects.field({ kind: "web", radius: 2, life: 4 });
web.set({ at: [x, 0, z], left: seconds }); // every frame, it ends by itself at 0
`,
	guard: `
const plate = effects.guard({ color: "#f0a03c", radius: 1.25, arc: 2.1 });
plate.set({ at: [x, 0, z], dir: yaw, whole: health / full, hit: sinceHit }); // every frame
plate.end();
`,
	telegraph: `
const warning = effects.telegraph({ shape: "circle", radius: 2.2, danger: true });
warning.set({ at: [x, 0, z], dir: 0, progress: 1 - left / total, fixed: true }); // every frame
warning.end();
`,
	aura: `
const ice = effects.aura({ kind: "frozen", radius: 0.72, color: "#5cc8ff" });
ice.set({ at: [x, 0, z] }); // every frame
ice.end();
`,
};

/** Every class of effect. */
export const usageNames = Object.keys(calls);
/** Program for a button of the page. */
export const usage = (id: string): string =>
	start + (calls[id.split("-")[0]] ?? calls.slash) + frame;
