// The emitter values that the inspector shows. Curves are edited as JSON.
import {
	type ParticleEmitter,
	type ParticleVolume,
	particleSprites,
} from "@genavfx/core";

interface Common {
	label: string;
	/** Key of the emitter, or key and nested key. */
	path: readonly string[];
}
export type Field = Common &
	(
		| {
				kind: "number";
				/** Limits of the slider. The number box accepts everything the format allows. */
				min?: number;
				max: number;
				step: number;
				fallback?: number;
		  }
		| { kind: "range"; step: number }
		| { kind: "choice"; options: readonly string[] }
		| { kind: "check" }
	);

const number = (
	label: string,
	path: string,
	max: number,
	step: number,
	min = 0,
	fallback = 0,
): Field => ({
	kind: "number",
	label,
	path: path.split("."),
	max,
	step,
	min,
	fallback,
});
const range = (label: string, path: string, step: number): Field => ({
	kind: "range",
	label,
	path: [path],
	step,
});
const choice = (
	label: string,
	path: string,
	options: readonly string[],
): Field => ({ kind: "choice", label, path: path.split("."), options });

/** Starting values for a volume of another kind. */
export const volumes: Record<ParticleVolume["kind"], ParticleVolume> = {
	point: { kind: "point" },
	sphere: { kind: "sphere", radius: 0.4, inner: 0 },
	hemisphere: { kind: "hemisphere", radius: 0.4, inner: 0 },
	disc: { kind: "disc", radius: 0.4, inner: 0 },
	cone: { kind: "cone", radius: 0.1, angle: 0.5 },
	box: { kind: "box", size: [1, 1, 1] },
};

/** Groups of fields for an emitter. The volume decides which of its fields exist. */
export function fieldGroups({ volume }: ParticleEmitter): [string, Field[]][] {
	const shape: Field[] = [
		choice("Volume", "volume.kind", Object.keys(volumes)),
	];
	if ("radius" in volume)
		shape.push(number("Radius", "volume.radius", 3, 0.05));
	if ("inner" in volume)
		shape.push(number("Hollow part", "volume.inner", 1, 0.05));
	if ("angle" in volume)
		shape.push(number("Cone angle", "volume.angle", 3.14, 0.02));
	if ("size" in volume)
		for (const [i, axis] of ["X", "Y", "Z"].entries())
			shape.push(number(`Box ${axis}`, `volume.size.${i}`, 6, 0.1));
	shape.push(
		range("Speed outward", "speed", 0.1),
		range("Speed along normal", "lift", 0.1),
		range("Swirl speed", "swirl", 0.1),
	);
	return [
		[
			"Emission",
			[
				number("Burst count", "burst", 100, 1),
				number("Rate per second", "rate", 100, 1),
				number("Rate per meter", "perMeter", 20, 0.1),
				number("Delay", "delay", 3, 0.05),
				number("Duration", "duration", 5, 0.05),
				{ kind: "check", label: "Loop until stopped", path: ["loop"] },
				range("Lifetime", "lifetime", 0.05),
				choice("Space", "space", ["world", "local"]),
			],
		],
		["Direction", shape],
		[
			"Motion",
			[
				number("Gravity", "gravity", 3, 0.05, -3),
				number("Drag", "drag", 10, 0.1),
				number("Orbit", "orbit", 10, 0.1, -10),
				number("Attraction", "attract", 20, 0.1, -20),
				number("Wind response", "wind", 5, 0.1),
				number("Inherited velocity", "inheritVelocity", 1, 0.05),
				number("Turbulence", "turbulence.strength", 20, 0.1),
				number("Turbulence rate", "turbulence.frequency", 5, 0.1),
			],
		],
		[
			"Look",
			[
				choice("Sprite", "sprite", particleSprites),
				choice("Facing", "facing", ["camera", "velocity", "surface", "tumble"]),
				range("Size", "size", 0.01),
				number("Aspect", "aspect", 20, 0.1, 1, 1),
				range("Angle", "angle", 0.1),
				range("Spin", "spin", 0.1),
				number("Intensity", "intensity", 4, 0.05, 0, 1),
				number("Additive", "additive", 1, 0.05),
			],
		],
	];
}
