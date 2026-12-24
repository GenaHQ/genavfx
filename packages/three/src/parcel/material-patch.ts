import {
	type BufferGeometry,
	type IUniform,
	Material,
	type Object3D,
	ShaderMaterial,
} from "three";

/** Shader text that a layer changes. */
export interface ShaderText {
	vertexShader: string;
	fragmentShader: string;
}
/** What an effect adds to a material of the host. */
export interface MaterialLayer {
	/** A material holds one layer of each name. */
	readonly name: string;
	/** Tells apart layers of one name whose shader text differs. */
	readonly variant: string;
	/** Read whenever the material is drawn, so changed values need no call. */
	readonly uniforms: Readonly<Record<string, IUniform>>;
	/** Shader chunks of Three.js that must be there. */
	readonly needs: { vertex: readonly string[]; fragment: readonly string[] };
	/** Insert the code next to the chunks and leave the chunks themselves for other layers. */
	edit(shader: ShaderText): void;
	/** Called for every object right before it is drawn with the material. */
	draw?(material: Material, object: Object3D, geometry: BufferGeometry): void;
	/** Another layer of the same name takes the material over. */
	release?(material: Material): void;
}
/** The layer that a material shows now, behind uniforms that stay the same for the life of the material. */
interface Slot {
	layer: MaterialLayer;
	readonly uniforms: Record<string, IUniform>;
}

/** Slots of a material, sorted by name so that every order of patches gives the same shader. */
const patched = new WeakMap<Material, Slot[]>();

/** Replace a method of one material. What the host has set, or sets later, is wrapped as well. */
function intercept<
	K extends "onBeforeCompile" | "customProgramCacheKey" | "onBeforeRender",
>(material: Material, name: K, wrap: (host: Material[K]) => Material[K]): void {
	let wrapped = wrap(material[name]);
	Object.defineProperty(material, name, {
		configurable: true,
		enumerable: true,
		get: () => wrapped,
		set(host: Material[K]) {
			wrapped = wrap(host);
		},
	});
}

/** Give a material slots for layers. The order in which layers and hooks of the host arrive does not matter. */
function prepare(material: Material): Slot[] {
	const slots: Slot[] = [];
	/** A hook of the host may call the one that it replaces, which already adds the layers. */
	const finished = new WeakSet<object>();
	let compile = material.onBeforeCompile;
	intercept(material, "onBeforeCompile", (host) => {
		compile = host;
		return function (this: Material, shader, renderer) {
			host.call(this, shader, renderer);
			if (finished.has(shader)) return;
			finished.add(shader);
			for (const { layer, uniforms } of slots) {
				Object.assign(shader.uniforms, uniforms);
				layer.edit(shader);
			}
		};
	});
	intercept(material, "customProgramCacheKey", (host) => {
		// The standard key is the text of the hook, and all wrapped hooks have the same text.
		const standard = host === Material.prototype.customProgramCacheKey;
		return function (this: Material) {
			const own = standard ? compile.toString() : host.call(this);
			const layers = slots.map(({ layer }) => layer.name + layer.variant);
			return `${own}|genavfx-${layers.join("-")}`;
		};
	});
	intercept(
		material,
		"onBeforeRender",
		(host) =>
			function (this: Material, renderer, scene, camera, geometry, object, g) {
				host.call(this, renderer, scene, camera, geometry, object, g);
				for (let i = 0; i < slots.length; i++)
					slots[i].layer.draw?.(material, object, geometry);
			},
	);
	patched.set(material, slots);
	return slots;
}

/**
 * Put a layer into a material in place. Doing it again changes nothing, and a layer of the same name takes over
 * without a new shader.
 * @throws TypeError for a shader of the host without the chunks that the layer needs.
 */
export function addLayer(material: Material, layer: MaterialLayer): void {
	if (material instanceof ShaderMaterial) {
		const { needs } = layer;
		const has = (text: string, chunk: string) =>
			text.includes(`#include <${chunk}>`);
		if (
			!needs.vertex.every((chunk) => has(material.vertexShader, chunk)) ||
			!needs.fragment.every((chunk) => has(material.fragmentShader, chunk))
		)
			throw TypeError(
				`The shader needs the chunks ${[...needs.vertex, ...needs.fragment].join(", ")}`,
			);
	}
	const slots = patched.get(material) ?? prepare(material);
	const slot = slots.find((one) => one.layer.name === layer.name);
	if (slot?.layer === layer) return;
	if (slot) {
		const { variant } = slot.layer;
		slot.layer.release?.(material);
		slot.layer = layer;
		if (variant !== layer.variant) material.needsUpdate = true;
		return;
	}
	const added: Slot = { layer, uniforms: {} };
	for (const name of Object.keys(layer.uniforms))
		added.uniforms[name] = {
			get value() {
				return added.layer.uniforms[name].value;
			},
		} as IUniform;
	slots.push(added);
	slots.sort((a, b) => (a.layer.name < b.layer.name ? -1 : 1));
	material.needsUpdate = true;
}

/** Whether a material shows this layer and not one that took its place. */
export const showsLayer = (material: Material, layer: MaterialLayer) =>
	patched.get(material)?.some((slot) => slot.layer === layer) ?? false;

/** Insert text before or after a chunk. */
export function beside(
	source: string,
	chunk: string,
	{ before = "", after = "" }: { before?: string; after?: string },
): string {
	const token = `#include <${chunk}>`;
	return source.replace(token, () => `${before}\n${token}\n${after}`);
}
