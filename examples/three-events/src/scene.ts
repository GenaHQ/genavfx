import {
	ACESFilmicToneMapping,
	Bone,
	CanvasTexture,
	CapsuleGeometry,
	CircleGeometry,
	Color,
	DirectionalLight,
	Float32BufferAttribute,
	Fog,
	HemisphereLight,
	Mesh,
	MeshStandardMaterial,
	PerspectiveCamera,
	RepeatWrapping,
	Scene,
	Skeleton,
	SkinnedMesh,
	SRGBColorSpace,
	Uint16BufferAttribute,
	WebGLRenderer,
} from "three";

/** A plain floor under evening light, seen from above. */
export function createScene(canvas: HTMLCanvasElement) {
	const renderer = new WebGLRenderer({
		canvas,
		antialias: true,
		preserveDrawingBuffer: true,
	});
	renderer.toneMapping = ACESFilmicToneMapping;
	const scene = new Scene();
	scene.background = new Color("#2a1f3d");
	scene.fog = new Fog("#2a1f3d", 22, 46);
	scene.add(new HemisphereLight("#ffe9d1", "#5a3f7d", 2));
	const sun = new DirectionalLight("#fff0d8", 2.4);
	sun.position.set(-4, 9, 5);
	scene.add(sun);
	const floor = new Mesh(
		new CircleGeometry(26, 48).rotateX(-Math.PI / 2),
		new MeshStandardMaterial({ map: tiles(), roughness: 0.9 }),
	);
	scene.add(floor);
	const camera = new PerspectiveCamera(35, 1, 0.1, 100);
	camera.position.set(0, 12.5, 11);
	camera.lookAt(0, 0.4, 0.4);
	const resize = () => {
		const { innerWidth: width, innerHeight: height } = window;
		renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
		renderer.setSize(width, height, false);
		camera.aspect = width / height;
		camera.updateProjectionMatrix();
	};
	addEventListener("resize", resize);
	resize();
	return { renderer, scene, camera };
}

function tiles() {
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = 128;
	const pen = canvas.getContext("2d") as CanvasRenderingContext2D;
	pen.fillStyle = "#8d6fb0";
	pen.fillRect(0, 0, 128, 128);
	pen.fillStyle = "#9b7dbd";
	pen.fillRect(0, 0, 64, 64);
	pen.fillRect(64, 64, 64, 64);
	const texture = new CanvasTexture(canvas);
	texture.colorSpace = SRGBColorSpace;
	texture.wrapS = texture.wrapT = RepeatWrapping;
	texture.repeat.set(13, 13);
	return texture;
}

/** A soft body on two bones: enough to show that a skinned mesh bends in its silhouettes too. */
export function createRunner() {
	const geometry = new CapsuleGeometry(0.42, 0.9, 6, 20, 12).translate(
		0,
		0.87,
		0,
	);
	const { position } = geometry.attributes;
	const indices: number[] = [];
	const weights: number[] = [];
	for (let i = 0; i < position.count; i++) {
		const up = Math.min(1, Math.max(0, (position.getY(i) - 0.4) / 0.9));
		indices.push(0, 1, 0, 0);
		weights.push(1 - up, up, 0, 0);
	}
	geometry.setAttribute("skinIndex", new Uint16BufferAttribute(indices, 4));
	geometry.setAttribute("skinWeight", new Float32BufferAttribute(weights, 4));
	const mesh = new SkinnedMesh(
		geometry,
		new MeshStandardMaterial({ color: "#ff8f3d", roughness: 0.6 }),
	);
	mesh.frustumCulled = false;
	const root = new Bone();
	const chest = new Bone();
	const tip = new Bone();
	chest.position.y = 0.6;
	tip.name = "tip";
	tip.position.y = 1.35;
	root.add(chest);
	chest.add(tip);
	mesh.add(root);
	mesh.updateMatrixWorld(true);
	mesh.bind(new Skeleton([root, chest]));
	/** Lean back from the way that it dashes. */
	const pose = (x: number, z: number, yaw: number, lean: number) => {
		mesh.position.set(x, 0, z);
		mesh.rotation.y = yaw;
		chest.rotation.x = lean;
	};
	return { mesh, tip, pose };
}
