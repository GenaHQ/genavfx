// An ordinary Three.js scene: a track from pooled strips, posts, and a ride made of rigid parts in two looks.
import {
	BoxGeometry,
	CapsuleGeometry,
	Color,
	ConeGeometry,
	DirectionalLight,
	Fog,
	Group,
	HemisphereLight,
	InstancedMesh,
	Matrix4,
	Mesh,
	MeshStandardMaterial,
	PerspectiveCamera,
	Scene,
	WebGLRenderer,
} from "three";
import { trackWidth } from "./track-model";

/** Ground, posts and sky of every era. */
export const eras = [
	{ ground: "#5f8f56", post: "#3f6b45", sky: "#a8d5c4" },
	{ ground: "#d0a566", post: "#a5743d", sky: "#f1d6a4" },
	{ ground: "#4a5673", post: "#7a5fd0", sky: "#262b50" },
	{ ground: "#7d8398", post: "#c8d4ea", sky: "#141a33" },
] as const;

const strips = 80;
const posts = 24;

export function createScene(canvas: HTMLCanvasElement) {
	const renderer = new WebGLRenderer({ canvas, antialias: true });
	const scene = new Scene();
	const camera = new PerspectiveCamera(55, 1, 0.1, 160);
	const sun = new DirectionalLight("#fff4e0", 2.2);
	sun.position.set(-4, 9, 5);
	scene.add(new HemisphereLight("#eaf4ff", "#7a6a58", 1.5), sun);
	const sky = new Color(eras[0].sky);
	scene.background = sky;
	scene.fog = new Fog(sky, 35, 75);

	const material = new MeshStandardMaterial({ roughness: 0.9 });
	const ground = new InstancedMesh(
		new BoxGeometry(trackWidth, 0.3, 0.98),
		material,
		strips,
	);
	const pillars = new InstancedMesh(
		new BoxGeometry(0.4, 1, 0.4),
		material,
		posts,
	);
	const color = new Color();
	for (const mesh of [ground, pillars]) {
		mesh.setColorAt(0, color);
		mesh.frustumCulled = false;
	}
	scene.add(ground, pillars);

	// The ride. The board is the same in both looks.
	const ride = new Group();
	const shapes = {
		hull: new CapsuleGeometry(0.42, 0.75, 6, 16).rotateX(Math.PI / 2),
		nose: new ConeGeometry(0.26, 0.55, 16).rotateX(-Math.PI / 2),
		board: new BoxGeometry(1.15, 0.12, 1.7),
	};
	const look = (hull: string, nose: string) => {
		const group = new Group();
		const body = new Mesh(
			shapes.hull,
			new MeshStandardMaterial({ color: hull, roughness: 0.45 }),
		);
		const tip = new Mesh(
			shapes.nose,
			new MeshStandardMaterial({ color: nose, roughness: 0.4 }),
		);
		body.position.y = 0.62;
		tip.position.set(0, 0.62, -1);
		group.add(body, tip);
		return group;
	};
	const looks = [
		look("#f26b4c", "#ffe2a8"),
		look("#4f7df2", "#d6f4ff"),
	] as const;
	const board = new Mesh(
		shapes.board,
		new MeshStandardMaterial({ color: "#29324a" }),
	);
	board.position.y = 0.12;
	ride.add(...looks, board);
	scene.add(ride);

	const matrix = new Matrix4();
	/** Place strips and posts for a distance. What lies before the front has fallen. */
	function lay(
		distance: number,
		front: number,
		eraAt: (d: number) => number,
		worldZ: (d: number) => number,
	) {
		const first = Math.floor(distance) - 14;
		for (let i = 0; i < strips; i++) {
			// A strip keeps its slot while it is in use.
			const d = first + ((((i - first) % strips) + strips) % strips);
			const there = d > front ? 1 : 0;
			matrix.makeScale(there, there, there).setPosition(0, -0.15, worldZ(d));
			ground.setMatrixAt(i, matrix);
			color.set(eras[eraAt(d)].ground).multiplyScalar(d % 2 ? 0.94 : 1);
			ground.setColorAt(i, color);
		}
		const start = Math.floor(distance / 6) - 3;
		for (let i = 0; i < posts; i++) {
			const d = (start + (i >> 1)) * 6;
			const tall = 1 + (((((d / 6) * 7) % 5) + 5) % 5);
			const there = d > front ? 1 : 0;
			matrix
				.makeScale(there, tall * there, there)
				.setPosition(i & 1 ? 4.2 : -4.2, tall / 2 - 0.3, worldZ(d));
			pillars.setMatrixAt(i, matrix);
			pillars.setColorAt(i, color.set(eras[eraAt(d)].post));
		}
		for (const mesh of [ground, pillars]) {
			mesh.instanceMatrix.needsUpdate = true;
			if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
		}
	}
	function resize() {
		const { clientWidth: width, clientHeight: height } = canvas;
		if (!width || !height) return;
		renderer.setPixelRatio(Math.min(2, devicePixelRatio));
		renderer.setSize(width, height, false);
		camera.aspect = width / height;
		// A narrow page needs a wider view for the same track.
		camera.fov = camera.aspect < 1 ? 75 : 55;
		camera.updateProjectionMatrix();
	}
	const observer = new ResizeObserver(resize);
	observer.observe(canvas);
	resize();
	return {
		renderer,
		scene,
		camera,
		ride,
		looks,
		shapes,
		parts: [looks[0].children[0], looks[0].children[1], board],
		lay,
		setSky(era: number) {
			sky.set(eras[era].sky);
			(scene.fog as Fog).color.copy(sky);
		},
		dispose() {
			observer.disconnect();
			scene.traverse((object) => {
				if (!(object instanceof Mesh)) return;
				object.geometry.dispose();
				(object.material as MeshStandardMaterial).dispose();
				if (object instanceof InstancedMesh) object.dispose();
			});
			renderer.dispose();
		},
	};
}
