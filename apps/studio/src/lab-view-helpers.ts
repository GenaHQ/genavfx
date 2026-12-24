// Shared Lab view options and timeline layout helpers.
import type { DocumentVFX, Layer } from "@genavfx/core";

export type View = {
	grid: boolean;
	wireframe: boolean;
	bounds: boolean;
	background: string;
	copies: number;
};
/** End of the last layer in seconds. Zero for a composition without layers. */
export function duration(doc: DocumentVFX) {
	return Math.max(0, ...doc.layers.map((l) => l.delay + l.duration));
}

export function layerKey(layers: Layer[], i: number) {
	const kind = layers[i].kind;
	return `${kind}-${layers.slice(0, i).filter((other) => other.kind === kind).length}`;
}

export function bandStyle(layer: Layer, total: number) {
	return {
		marginLeft: `${(100 * layer.delay) / total}%`,
		width: `${(100 * layer.duration) / total}%`,
		background: `linear-gradient(to right,${layer.color},${layer.endColor})`,
	};
}
