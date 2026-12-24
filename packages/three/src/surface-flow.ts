import {
	BufferAttribute,
	BufferGeometry,
	Color,
	type ColorRepresentation,
	DynamicDrawUsage,
	Mesh,
	MeshStandardMaterial,
	Vector3,
} from "three";

/** One strip of a `SurfaceFlow`, given in the local space of its mesh. */
export interface FlowPath {
	/** Center line, at least two points. */
	points: readonly Vector3[];
	/** Surface normal at each point. The strip lies across it. */
	normals: readonly Vector3[];
	/** Full width. */
	width: number;
	/**
	 * Distance before the last point where the pale banks are left out, for a strip that runs into
	 * another one. Defaults to 0.
	 */
	openEnd?: number;
}

/** Look of a `SurfaceFlow`. Distances share the unit of the paths. */
export interface SurfaceFlowOptions {
	/**
	 * `water` shows drifting streaks and pale banks, `pulse` bright beads on a thin line, and `dash`
	 * separate marks. `fall` is water in free fall, with long streaks and foam at both ends. Defaults to `water`.
	 */
	pattern?: "water" | "pulse" | "dash" | "fall";
	/** Main color. */
	color?: ColorRepresentation;
	/** Color of the streaks, banks and the advancing front. */
	highlight?: ColorRepresentation;
	/** Distance the pattern travels per second. Defaults to 0.6. */
	speed?: number;
	/** Distance between repeats of the pattern. Defaults to 1. */
	spacing?: number;
	/** Share of the color that shines without light, 0–1. Defaults to 0. */
	glow?: number;
	/** Material roughness. Defaults to 0.25. */
	roughness?: number;
}

/** How far one path is filled. */
export interface FlowState {
	/** Filled share of the path, 0–1. */
	amount: number;
	/** Fill and flow from the last point to the first. */
	reverse?: boolean;
	/** Distance already travelled before this path, so that the pattern continues from the previous one. */
	offset?: number;
}

const patterns = { water: 0, pulse: 1, dash: 2, fall: 3 };

/**
 * Lit strips that fill along their length and then keep flowing: rivers, conveyor marks, wires.
 *
 * All paths share one mesh and one draw call. The host decides how full each path is, so the strip
 * holds no simulation of its own. Only the filled part is drawn; put a bed under it if it should be
 * visible while empty.
 */
export class SurfaceFlow {
	/** Add this mesh to the object the paths belong to. */
	readonly object: Mesh<BufferGeometry, MeshStandardMaterial>;
	private readonly state: BufferAttribute;
	private readonly ranges: { start: number; count: number }[] = [];
	private readonly lengths: number[] = [];
	private readonly time = { value: 0 };

	/** Build the strips. Every path starts empty. */
	constructor(paths: readonly FlowPath[], options: SurfaceFlowOptions = {}) {
		const total = paths.reduce((sum, path) => sum + path.points.length * 2, 0);
		const position = new Float32Array(total * 3);
		const normal = new Float32Array(total * 3);
		const strip = new Float32Array(total * 4);
		const open = new Float32Array(total);
		const index: number[] = [];
		const ahead = new Vector3();
		const side = new Vector3();
		let vertex = 0;
		for (const { points, normals, width, openEnd = 0 } of paths) {
			if (points.length < 2 || normals.length !== points.length)
				throw RangeError("A path needs two points and one normal per point");
			const start = vertex;
			const marks = [0];
			for (let i = 1; i < points.length; i++)
				marks.push(marks[i - 1] + points[i].distanceTo(points[i - 1]));
			const length = marks[marks.length - 1];
			for (const [i, point] of points.entries()) {
				ahead.subVectors(
					points[Math.min(i + 1, points.length - 1)],
					points[Math.max(i - 1, 0)],
				);
				side.crossVectors(ahead, normals[i]).normalize();
				for (const edge of [-1, 1]) {
					for (let axis = 0; axis < 3; axis++) {
						position[vertex * 3 + axis] =
							point.getComponent(axis) +
							side.getComponent(axis) * edge * width * 0.5;
						normal[vertex * 3 + axis] = normals[i].getComponent(axis);
					}
					strip.set([marks[i], length, edge, width], vertex * 4);
					open[vertex] = openEnd;
					vertex++;
				}
				if (i) {
					const a = vertex - 4;
					index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
				}
			}
			this.ranges.push({ start, count: vertex - start });
			this.lengths.push(length);
		}
		const geometry = new BufferGeometry();
		geometry.setAttribute("position", new BufferAttribute(position, 3));
		geometry.setAttribute("normal", new BufferAttribute(normal, 3));
		geometry.setAttribute("strip", new BufferAttribute(strip, 4));
		geometry.setAttribute("openEnd", new BufferAttribute(open, 1));
		this.state = new BufferAttribute(new Float32Array(total * 3), 3);
		this.state.setUsage(DynamicDrawUsage);
		geometry.setAttribute("flowState", this.state);
		geometry.setIndex(index);
		this.object = new Mesh(geometry, this.createMaterial(options));
		this.object.visible = false;
	}

	private createMaterial(options: SurfaceFlowOptions): MeshStandardMaterial {
		const material = new MeshStandardMaterial({
			color: options.color ?? "#36bbdd",
			roughness: options.roughness ?? 0.25,
		});
		const uniforms = {
			flowTime: this.time,
			flowHighlight: { value: new Color(options.highlight ?? "#e8fffc") },
			flowLook: {
				value: new Vector3(
					options.speed ?? 0.6,
					options.spacing ?? 1,
					options.glow ?? 0,
				),
			},
		};
		const pattern = patterns[options.pattern ?? "water"];
		material.defines = { ...material.defines, FLOW_PATTERN: pattern };
		material.onBeforeCompile = (shader) => {
			Object.assign(shader.uniforms, uniforms);
			shader.vertexShader = shader.vertexShader
				.replace(
					"#include <common>",
					`#include <common>
          attribute vec4 strip;
          attribute vec3 flowState;
          attribute float openEnd;
          varying float vOpenEnd;
          varying vec4 vStrip;
          varying vec3 vFlow;`,
				)
				.replace(
					"#include <begin_vertex>",
					`#include <begin_vertex>
          vStrip = strip;
          vOpenEnd = openEnd;
          vFlow = flowState;`,
				);
			shader.fragmentShader = shader.fragmentShader
				.replace(
					"#include <common>",
					`#include <common>
          uniform float flowTime;
          uniform vec3 flowHighlight;
          uniform vec3 flowLook;
          varying float vOpenEnd;
          varying vec4 vStrip;
          varying vec3 vFlow;
          float flowHash(float n) { return fract(sin(n * 91.7) * 4375.5); }`,
				)
				.replace(
					"#include <color_fragment>",
					`#include <color_fragment>
          float run = vFlow.y > .5 ? vStrip.y - vStrip.x : vStrip.x;
          float across = vStrip.z * .5 * vStrip.w;
          float half_ = vStrip.w * .5;
          // The front is a rounded nose, not a straight cut.
          float front = vFlow.x * (vStrip.y + half_) - run - half_ * vStrip.z * vStrip.z * step(vFlow.x, .9999);
          if (vFlow.x <= 0. || front < 0.) discard;
          float moved = run + vFlow.z - flowTime * flowLook.x;
          float mark = 0.;
          #if FLOW_PATTERN == 0
            float bank = half_ - abs(across);
            float wobble = sin((run + vFlow.z) * 7.) * .012 + sin(moved * 5.) * .01;
            mark = 1. - smoothstep(.028, .05, bank + wobble);
            mark *= smoothstep(vOpenEnd - .02, vOpenEnd + .02, vStrip.y - vStrip.x);
            for (int i = 0; i < 3; i++) {
              float lane = (float(i) - 1.) * .27;
              float place = moved / flowLook.y + float(i) * .37;
              float cell = floor(place);
              float seed = flowHash(cell + float(i) * 17.);
              vec2 at = vec2((fract(place) - .5) * flowLook.y, across - (lane + (seed - .5) * .16) * vStrip.w);
              float reach = (.16 + .2 * seed) * flowLook.y;
              at.x -= clamp(at.x, -reach, reach);
              mark = max(mark, .75 * (1. - smoothstep(.012, .026, length(at * vec2(.25, 1.)))));
            }
          #elif FLOW_PATTERN == 1
            float bead = fract(moved / flowLook.y) - .5;
            mark = exp(-bead * bead * 60.);
          #elif FLOW_PATTERN == 3
            float share = vStrip.x / vStrip.y;
            for (int i = 0; i < 6; i++) {
              float lane = (float(i) - 2.5) * .165;
              float place = moved / flowLook.y + float(i) * .61;
              float seed = flowHash(floor(place) + float(i) * 13.);
              vec2 at = vec2((fract(place) - .5) * flowLook.y, across - (lane + (seed - .5) * .1) * vStrip.w);
              float reach = (.2 + .22 * seed) * flowLook.y;
              at.x -= clamp(at.x, -reach, reach);
              mark = max(mark, .8 * (1. - smoothstep(.02, .05, length(at * vec2(.2, 1.)) / vStrip.w)));
            }
            float churn = flowHash(floor(vStrip.z * 6.)) * .08 + .03 * sin(across / vStrip.w * 21. + flowTime * 7.);
            mark = max(mark, smoothstep(.84, .95, share + churn));
            mark = max(mark, .8 * (1. - smoothstep(.02, .1, share + churn * .4)));
            // The sheet frays at the sides.
            float side = half_ * (.93 + .07 * sin(moved * 9. / vStrip.y));
            if (abs(across) > side) discard;
          #else
            vec2 dash = vec2((fract(moved / flowLook.y) - .5) * flowLook.y, across);
            dash.x -= clamp(dash.x, -flowLook.y * .22, flowLook.y * .22);
            if (length(dash) > half_) discard;
          #endif
          float nose = (1. - smoothstep(.04, .16, front)) * step(vFlow.x, .9999);
          diffuseColor.rgb = mix(diffuseColor.rgb, flowHighlight, clamp(max(mark, nose), 0., 1.));`,
				)
				.replace(
					"#include <emissivemap_fragment>",
					`#include <emissivemap_fragment>
          totalEmissiveRadiance += diffuseColor.rgb * flowLook.z;`,
				);
		};
		material.customProgramCacheKey = () => `genavfx-surface-flow-${pattern}`;
		return material;
	}

	/** Length of a path, for the `offset` of the next one. */
	length(path: number): number {
		return this.lengths[path];
	}

	/** Set how far a path is filled and which way it flows. */
	set(path: number, { amount, reverse = false, offset = 0 }: FlowState): void {
		const range = this.ranges[path];
		if (!range) throw RangeError(`Unknown path ${path}`);
		const full = Math.min(1, Math.max(0, amount));
		const { array } = this.state;
		for (let i = range.start; i < range.start + range.count; i++) {
			array[i * 3] = full;
			array[i * 3 + 1] = reverse ? 1 : 0;
			array[i * 3 + 2] = offset;
		}
		this.state.needsUpdate = true;
		this.object.visible =
			full > 0 || this.ranges.some(({ start }) => array[start * 3] > 0);
	}

	/** Advance the pattern by elapsed seconds. */
	update(seconds: number): void {
		// The pattern repeats, so the clock can wrap long before float precision suffers.
		this.time.value = (this.time.value + seconds) % 3600;
	}

	/** Remove the mesh and free its geometry and material. */
	dispose(): void {
		this.object.removeFromParent();
		this.object.geometry.dispose();
		this.object.material.dispose();
	}
}
