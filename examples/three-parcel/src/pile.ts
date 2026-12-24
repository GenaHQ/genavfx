import {
	CanvasTexture,
	CapsuleGeometry,
	CircleGeometry,
	Color,
	ConeGeometry,
	DirectionalLight,
	Group,
	HemisphereLight,
	InstancedMesh,
	Matrix4,
	Mesh,
	MeshStandardMaterial,
	Quaternion,
	Scene,
	SphereGeometry,
	SRGBColorSpace,
	Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

/** Kraft paper with dark print, drawn here. It carries everything that should stay readable as glass. */
function printedPaper(): CanvasTexture {
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = 256;
	const c = canvas.getContext("2d") as CanvasRenderingContext2D;
	c.fillStyle = "#d9ab74";
	c.fillRect(0, 0, 256, 256);
	c.fillStyle = "#ead7ae";
	c.fillRect(0, 108, 256, 40);
	c.strokeStyle = c.fillStyle = "#4a2d1a";
	c.lineWidth = 6;
	c.lineJoin = c.lineCap = "round";
	// This side up
	for (const x of [44, 82]) {
		c.beginPath();
		c.moveTo(x, 84);
		c.lineTo(x, 40);
		c.moveTo(x - 13, 54);
		c.lineTo(x, 38);
		c.lineTo(x + 13, 54);
		c.stroke();
	}
	// Address label
	c.strokeRect(142, 176, 82, 52);
	c.lineWidth = 4;
	for (const [y, to] of [
		[192, 210],
		[204, 200],
		[216, 184],
	]) {
		c.beginPath();
		c.moveTo(154, y);
		c.lineTo(to, y);
		c.stroke();
	}
	const texture = new CanvasTexture(canvas);
	texture.colorSpace = SRGBColorSpace;
	texture.anisotropy = 4;
	return texture;
}

/** A cat of simple shapes in the middle of the pile. */
function createCat() {
	const cat = new Group();
	const fur = new MeshStandardMaterial({ color: "#f29a4a", roughness: 0.8 });
	const dark = new MeshStandardMaterial({ color: "#3b2a20", roughness: 0.6 });
	const add = (
		geometry: ConstructorParameters<typeof Mesh>[0],
		material: MeshStandardMaterial,
		x: number,
		y: number,
		z: number,
	) => {
		const mesh = new Mesh(geometry, material);
		mesh.position.set(x, y, z);
		cat.add(mesh);
		return mesh;
	};
	add(new SphereGeometry(0.27, 24, 16), fur, 0, -0.16, 0).scale.set(1, 0.9, 1);
	add(new SphereGeometry(0.21, 24, 16), fur, 0, 0.17, 0.06);
	for (const x of [-0.12, 0.12]) {
		add(new ConeGeometry(0.075, 0.15, 12), fur, x, 0.36, 0.05).rotation.z =
			-x * 2;
		add(new SphereGeometry(0.026, 12, 8), dark, x * 0.65, 0.2, 0.255);
	}
	add(new SphereGeometry(0.02, 12, 8), dark, 0, 0.14, 0.27);
	const tail = add(new CapsuleGeometry(0.05, 0.3, 4, 12), fur, 0.25, -0.18, 0);
	tail.rotation.z = -0.9;
	return cat;
}

const hidden = new Matrix4().makeScale(0, 0, 0);
const matrix = new Matrix4();
const place = new Vector3();
const turn = new Quaternion();
const one = new Vector3();

/** The scene: 26 parcels in one instanced mesh around a cat. The same numbers every time. */
export function createPile() {
	const scene = new Scene();
	scene.background = new Color("#bfe0dc");
	const sun = new DirectionalLight("#fff4e0", 2.6);
	sun.position.set(4, 7, 5);
	sun.castShadow = true;
	sun.shadow.mapSize.set(1024, 1024);
	sun.shadow.camera.left = sun.shadow.camera.bottom = -4;
	sun.shadow.camera.right = sun.shadow.camera.top = 4;
	scene.add(sun, new HemisphereLight("#ffffff", "#b98f6a", 1.7));
	const floor = new Mesh(
		new CircleGeometry(4.2, 64).rotateX(-Math.PI / 2),
		new MeshStandardMaterial({ color: "#f4e4cb", roughness: 1 }),
	);
	floor.position.y = -1.75;
	floor.receiveShadow = true;
	const cat = createCat();
	scene.add(floor, cat);

	const paper = printedPaper();
	const material = new MeshStandardMaterial({ map: paper, roughness: 0.85 });
	const boxes = new InstancedMesh(
		new RoundedBoxGeometry(1, 1, 1, 2, 0.045),
		material,
		26,
	);
	boxes.castShadow = boxes.receiveShadow = true;
	const homes: Matrix4[] = [];
	const tints = ["#ffffff", "#f3dcc0", "#ffe9cf", "#e8cba6"];
	for (let i = 0; i < 27; i++) {
		if (i === 13) continue;
		const x = (i % 3) - 1;
		const y = (Math.floor(i / 3) % 3) - 1;
		const z = Math.floor(i / 9) - 1;
		const wave = Math.sin(i * 12.9898) * 0.5;
		place.set(x, y, z).multiplyScalar(1.03);
		turn.setFromAxisAngle(one.set(0, 1, 0), ((i * 7) % 4) * (Math.PI / 2));
		one.set(0.96 + wave * 0.05, 0.97, 0.96 - wave * 0.05);
		boxes.setColorAt(homes.length, new Color(tints[(i * 5) % 4]));
		homes.push(new Matrix4().compose(place, turn, one));
	}
	scene.add(boxes);
	const reset = () => {
		for (const [i, home] of homes.entries()) boxes.setMatrixAt(i, home);
		boxes.instanceMatrix.needsUpdate = true;
	};
	reset();
	return {
		scene,
		boxes,
		material,
		cat,
		floor,
		reset,
		/** Middle of a parcel. */
		placeOf(index: number, into: Vector3): Vector3 {
			return into.setFromMatrixPosition(homes[index]);
		},
		present(index: number): boolean {
			boxes.getMatrixAt(index, matrix);
			return matrix.elements[15] === 1 && matrix.determinant() !== 0;
		},
		/** Move a parcel away from its place, or remove it. */
		move(index: number, offset: Vector3 | null, angle = 0): void {
			if (offset) {
				matrix.makeRotationAxis(one.set(0.6, 0.3, 0.74), angle);
				place.setFromMatrixPosition(homes[index]);
				const { elements } = matrix.multiply(
					new Matrix4().copy(homes[index]).setPosition(0, 0, 0),
				);
				elements[12] = place.x + offset.x;
				elements[13] = place.y + offset.y;
				elements[14] = place.z + offset.z;
				boxes.setMatrixAt(index, matrix);
			} else boxes.setMatrixAt(index, hidden);
			boxes.instanceMatrix.needsUpdate = true;
		},
		dispose(): void {
			scene.traverse((child) => {
				if (!(child instanceof Mesh)) return;
				child.geometry.dispose();
				(child.material as MeshStandardMaterial).dispose();
			});
			boxes.dispose();
			paper.dispose();
			sun.dispose();
		},
	};
}
/** The scene of `createPile`. */
export type Pile = ReturnType<typeof createPile>;
