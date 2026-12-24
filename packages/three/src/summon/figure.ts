import * as T from "three";
import { spiritFragment, spiritVertex } from "./spirit-shader";

const sun = new T.Vector3(0.42, 0.78, 0.46).normalize();
const geometries = new Map<string, T.BufferGeometry>();

/** Build a shape once and share it. Disposing it only frees the copy on the graphics card. */
export function sculpted(name: string, build: () => T.BufferGeometry) {
	let geometry = geometries.get(name);
	if (!geometry) {
		geometry = build();
		geometries.set(name, geometry);
	}
	return geometry;
}

export interface FigureLook {
	tint: number;
	rim: number;
	/** Scale of the dissolve grain and the light waves in model units. */
	grain?: number;
	/** Depth of the surface patterns. Follow the size of the figure. */
	relief?: number;
}

/** Everything that changes over the skill besides the pose. */
export interface FigureState {
	clock: number;
	/** Share of the body that has materialised, 0 to 1. */
	form: number;
	opacity: number;
	/** 0 shows the painted surface, 1 a body of light. */
	spirit?: number;
	heat?: number;
	flash?: number;
	/** Colours of the light and the outline, when they differ from the look. */
	tint?: number;
	rim?: number;
	/** Colour that the paint is multiplied by. White by default. */
	dye?: number;
}

/** Numbers of the surface patterns on a sculpture. */
function patterns(geometry: T.BufferGeometry) {
	const { array, itemSize } = geometry.attributes.surface;
	const used = new Set<number>();
	for (let i = 0; i < array.length; i += itemSize) used.add(array[i]);
	return used;
}

/** Layers of a coat of fur, and hairs along one unit of the resting shape. */
const shells = 14,
	density = 128;

/** The furred part of a sculpture, drawn once for each layer of the coat. */
function coat(geometry: T.BufferGeometry) {
	const { pelt } = geometry.attributes;
	const index = geometry.index?.array;
	if (!pelt || !index) return;
	const furred = (i: number) =>
		Math.hypot(pelt.getX(i), pelt.getY(i), pelt.getZ(i)) > 0.004;
	const faces: number[] = [];
	for (let i = 0; i < index.length; i += 3)
		if (furred(index[i]) || furred(index[i + 1]) || furred(index[i + 2]))
			faces.push(index[i], index[i + 1], index[i + 2]);
	const layers = new T.InstancedBufferGeometry();
	for (const [name, attribute] of Object.entries(geometry.attributes))
		layers.setAttribute(name, attribute);
	layers.setIndex(faces);
	layers.instanceCount = shells;
	return layers;
}

/** The passes of a sculpture and the uniforms they share. */
function skin(
	parent: T.Object3D,
	geometry: T.BufferGeometry,
	{ tint, rim, grain = 1, relief = 1 }: FigureLook,
	bones: number,
	draw: (shape: T.BufferGeometry, material: T.ShaderMaterial) => T.Mesh,
) {
	const rows = new Float32Array(bones * 12);
	const uniforms = {
		bones: { value: rows },
		tint: { value: new T.Color(tint) },
		rim: { value: new T.Color(rim) },
		sun: { value: sun },
		grain: { value: grain },
		relief: { value: relief },
		clock: { value: 0 },
		form: { value: 1 },
		opacity: { value: 1 },
		spirit: { value: 0 },
		heat: { value: 0 },
		flash: { value: 0 },
		dye: { value: new T.Color(0xffffff) },
	};
	const group = new T.Group();
	parent.add(group);
	const fragmentShader = spiritFragment(patterns(geometry));
	const fur = coat(geometry);
	// Fill the depth buffer first, so a fading body never shows its own far side.
	const passes = [
		{ prepass: true, shape: geometry },
		...(fur ? [{ prepass: true, shape: fur }] : []),
		{ prepass: false, shape: geometry },
		...(fur ? [{ prepass: false, shape: fur }] : []),
	];
	const meshes = passes.map(({ prepass, shape }) => {
		const mesh = draw(
			shape,
			new T.ShaderMaterial({
				uniforms,
				defines: {
					BONES: bones,
					...(prepass && { PREPASS: "" }),
					...(shape === fur && { SHELLS: shells, FUR: `${density}.` }),
				},
				vertexShader: spiritVertex,
				fragmentShader,
				side: shape === fur ? T.FrontSide : T.DoubleSide,
				forceSinglePass: true,
				transparent: true,
				colorWrite: !prepass,
				depthFunc: prepass ? T.LessEqualDepth : T.EqualDepth,
				depthWrite: prepass,
			}),
		);
		mesh.frustumCulled = false;
		mesh.renderOrder = prepass ? 3 : 4;
		group.add(mesh);
		return mesh;
	});
	return {
		group,
		meshes,
		rows,
		show({
			clock,
			form,
			opacity,
			spirit = 0,
			heat = 0,
			flash = 0,
			...colors
		}: FigureState) {
			group.visible = form > 0.01 && opacity > 0.004;
			uniforms.clock.value = clock;
			uniforms.form.value = form;
			uniforms.opacity.value = opacity;
			uniforms.spirit.value = spirit;
			uniforms.heat.value = heat;
			uniforms.flash.value = flash;
			uniforms.tint.value.set(colors.tint ?? tint);
			uniforms.rim.value.set(colors.rim ?? rim);
			uniforms.dye.value.set(colors.dye ?? 0xffffff);
		},
	};
}

/** A sculpture on bones. Its pose is set again for every frame, from the phase alone. */
export function figure(
	parent: T.Object3D,
	geometry: T.BufferGeometry,
	bones: number,
	look: FigureLook,
) {
	const { group, rows, show } = skin(
		parent,
		geometry,
		look,
		bones,
		(shape, material) => new T.Mesh(shape, material),
	);
	return {
		group,
		show,
		/** Place a bone. The matrix maps the resting shape to the world of `parent`. */
		set(bone: number, matrix: T.Matrix4) {
			const e = matrix.elements;
			for (let r = 0; r < 3; r++)
				for (let c = 0; c < 4; c++) rows[bone * 12 + r * 4 + c] = e[c * 4 + r];
		},
	};
}
export type Figure = ReturnType<typeof figure>;

/** Many rigid copies of one sculpture. Copies that are not set in a frame stay hidden. */
export function swarm(
	parent: T.Object3D,
	geometry: T.BufferGeometry,
	capacity: number,
	look: FigureLook,
) {
	const places = new T.InstancedBufferAttribute(
		new Float32Array(capacity * 16),
		16,
	).setUsage(T.DynamicDrawUsage);
	const { meshes, show } = skin(
		parent,
		geometry,
		look,
		1,
		(shape, material) => {
			const mesh = new T.InstancedMesh(shape, material, capacity);
			mesh.instanceMatrix = places;
			mesh.count = 0;
			return mesh;
		},
	);
	let count = 0;
	return {
		begin() {
			count = 0;
		},
		add(matrix: T.Matrix4) {
			if (count < capacity) matrix.toArray(places.array, 16 * count++);
		},
		show(state: FigureState) {
			places.needsUpdate = true;
			for (const mesh of meshes) (mesh as T.InstancedMesh).count = count;
			show(count ? state : { ...state, form: 0 });
		},
	};
}

export interface Joint {
	/** Joint this one hangs from. Parents come first. */
	parent?: string;
	/** Place of the joint in the resting shape. */
	at: readonly [number, number, number];
}
export type Skeleton = Readonly<Record<string, Joint>>;

/** Forward kinematics over named joints. Rotations start from rest on every frame. */
export function rig<const S extends Skeleton>(skeleton: S) {
	type Name = keyof S & string;
	const names = Object.keys(skeleton) as Name[];
	const index = Object.fromEntries(names.map((n, i) => [n, i])) as Record<
		Name,
		number
	>;
	const joints = names.map((name) => {
		const { parent, at } = skeleton[name];
		const pivot = new T.Vector3(...at);
		const up = parent === undefined ? -1 : names.indexOf(parent as Name);
		if (up >= names.indexOf(name)) throw Error(`${name} precedes its parent`);
		return {
			up,
			pivot,
			offset: pivot
				.clone()
				.sub(
					up < 0
						? new T.Vector3()
						: new T.Vector3(...skeleton[parent as Name].at),
				),
			turn: new T.Quaternion(),
			move: new T.Vector3(),
			scale: new T.Vector3(1, 1, 1),
			world: new T.Matrix4(),
		};
	});
	const euler = new T.Euler(),
		spin = new T.Quaternion(),
		place = new T.Vector3(),
		skin = new T.Matrix4(),
		back = new T.Matrix4();
	const joint = (name: Name) => joints[index[name]];
	return {
		index,
		names,
		reset() {
			for (const j of joints) {
				j.turn.identity();
				j.move.set(0, 0, 0);
				j.scale.set(1, 1, 1);
			}
		},
		/** Turn a joint further: yaw about Y, pitch about Z, which raises +X, and roll about X. */
		turn(name: Name, pitch: number, yaw = 0, roll = 0) {
			euler.set(roll, yaw, pitch, "YZX");
			joint(name).turn.multiply(spin.setFromEuler(euler));
		},
		move(name: Name, x: number, y: number, z = 0) {
			joint(name).move.add(place.set(x, y, z));
		},
		scale(name: Name, x: number, y = x, z = x) {
			joint(name).scale.set(x, y, z);
		},
		/** Solve the pose below `root` and hand it to the figure. */
		apply(root: T.Matrix4, target: Pick<Figure, "set">) {
			for (const [i, j] of joints.entries()) {
				place.copy(j.offset).add(j.move);
				j.world.compose(place, j.turn, j.scale);
				j.world.premultiply(j.up < 0 ? root : joints[j.up].world);
				back.makeTranslation(-j.pivot.x, -j.pivot.y, -j.pivot.z);
				target.set(i, skin.multiplyMatrices(j.world, back));
			}
		},
		/** Position of a point of the resting shape after `apply`. */
		locate(name: Name, x: number, y: number, z: number) {
			const j = joint(name);
			return new T.Vector3(x, y, z).sub(j.pivot).applyMatrix4(j.world);
		},
	};
}
