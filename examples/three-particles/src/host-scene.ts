// An ordinary Three.js scene with a platform to play effects on.
import {
	AmbientLight,
	Color,
	DirectionalLight,
	Group,
	Mesh,
	MeshStandardMaterial,
	PerspectiveCamera,
	Scene,
	WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { $ } from "./dom";

/** Camera positions relative to the point it looks at. */
const views = {
	reset: [2.4, 1.7, 7],
	front: [0, 0, 7.6],
	side: [7.6, 0, 0.01],
	top: [0, 7.6, 0.01],
} as const;
export type CameraView = keyof typeof views;

export function createHostScene(canvas: HTMLCanvasElement) {
	const renderer = new WebGLRenderer({ canvas, antialias: true });
	renderer.shadowMap.enabled = true;
	const scene = new Scene();
	const backdrop = new Color("#a9dcf5");
	scene.background = backdrop;
	const camera = new PerspectiveCamera(38, 1, 0.1, 100);
	const orbit = new OrbitControls(camera, canvas);
	const sun = new DirectionalLight("#fff3e0", 2.6);
	sun.position.set(-3, 6, 5);
	sun.castShadow = true;
	const pivot = new Group();
	const platform = new Mesh(
		new RoundedBoxGeometry(2.4, 0.4, 1.6, 4, 0.12),
		new MeshStandardMaterial({ color: "#ce9360", roughness: 0.6 }),
	);
	platform.position.y = -0.2;
	platform.receiveShadow = true;
	pivot.add(platform);
	scene.add(new AmbientLight("#dcecff", 1.4), sun, pivot);

	let height = 0.5;
	let distance = 7.6;
	function look(view: CameraView) {
		orbit.target.set(0, height, 0);
		// Step back on a narrow canvas so that the sides stay in the picture.
		const far = distance / Math.min(1, camera.aspect);
		camera.position.fromArray(views[view]).setLength(far).add(orbit.target);
		orbit.update();
	}
	function resize() {
		const { clientWidth: width, clientHeight: tall } = canvas;
		if (!width || !tall) return;
		renderer.setPixelRatio(Math.min(2, devicePixelRatio));
		renderer.setSize(width, tall, false);
		camera.aspect = width / tall;
		// Panels cover the edges of a wide page. Center the scene in what they leave.
		const wide = width > 860;
		const right = wide ? $("panel").offsetWidth : 0;
		const left = wide ? (document.querySelector("nav")?.offsetWidth ?? 0) : 0;
		const bottom = wide ? $("controls").offsetHeight : 0;
		camera.setViewOffset(
			width,
			tall,
			(right - left) / 2,
			bottom / 2,
			width,
			tall,
		);
	}
	const observer = new ResizeObserver(resize);
	observer.observe(canvas);
	resize();
	look("reset");

	return {
		renderer,
		scene,
		camera,
		orbit,
		/** Turns with "Turn platform". */
		pivot,
		backdrop,
		look,
		resize,
		/** Look at a height from a distance and return to the starting view. */
		focus(y: number, from: number) {
			height = y;
			distance = from;
			look("reset");
		},
		dispose() {
			observer.disconnect();
			orbit.dispose();
			platform.geometry.dispose();
			platform.material.dispose();
			sun.dispose();
			renderer.dispose();
		},
	};
}
export type HostScene = ReturnType<typeof createHostScene>;
