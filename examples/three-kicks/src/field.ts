// An ordinary Three.js scene: a small football pitch with a goal, a player and a ball.
import {
	BoxGeometry,
	CapsuleGeometry,
	Color,
	DirectionalLight,
	Fog,
	GridHelper,
	Group,
	HemisphereLight,
	Mesh,
	MeshStandardMaterial,
	NeutralToneMapping,
	PerspectiveCamera,
	PlaneGeometry,
	Scene,
	SphereGeometry,
	WebGLRenderer,
} from "three";

export function createField(canvas: HTMLCanvasElement) {
	const renderer = new WebGLRenderer({
		canvas,
		antialias: true,
		preserveDrawingBuffer: true,
	});
	renderer.toneMapping = NeutralToneMapping;
	const scene = new Scene();
	const camera = new PerspectiveCamera(36, 1, 0.1, 200);
	const sun = new DirectionalLight("#fff0d2", 2.6);
	sun.position.set(8, 14, 9);
	scene.add(new HemisphereLight("#dcecff", "#5c6b45", 1.7), sun);
	const paint = (color: string) =>
		new MeshStandardMaterial({ color, roughness: 0.9 });
	const ground = new Mesh(new PlaneGeometry(160, 120), paint("#6d8b52"));
	ground.rotation.x = -Math.PI / 2;
	const lines = new GridHelper(160, 80, "#a9bd8e", "#7d9a61");
	lines.position.y = 0.01;
	const goal = new Group();
	for (const [w, h, x, y, z] of [
		[0.12, 2.4, 0, 1.2, -3],
		[0.12, 2.4, 0, 1.2, 3],
		[0.12, 0.12, 0, 2.4, 0],
	] as const) {
		const bar = new Mesh(
			new BoxGeometry(w, h, h < 1 ? 6.12 : 0.12),
			paint("#f4f1e8"),
		);
		bar.position.set(x, y, z);
		goal.add(bar);
	}
	goal.position.x = 22;
	const player = new Mesh(
		new CapsuleGeometry(0.27, 1.1, 6, 16),
		paint("#e8b23a"),
	);
	const ball = new Mesh(new SphereGeometry(0.185, 24, 16), paint("#ffffff"));
	scene.add(ground, lines, goal, player, ball);
	function backdrop(dark: boolean) {
		const color = new Color(dark ? "#141b2c" : "#a9c3d6");
		scene.background = color;
		scene.fog = new Fog(color, 50, 130);
		(ground.material as MeshStandardMaterial).color.set(
			dark ? "#26402f" : "#6d8b52",
		);
	}
	backdrop(false);
	return { renderer, scene, camera, player, ball, backdrop };
}
export type Field = ReturnType<typeof createField>;
