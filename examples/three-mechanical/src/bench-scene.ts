// An ordinary Three.js scene: a pegboard, a shelf, lights and a camera that leaves room for the panels.
import {
	AmbientLight,
	Color,
	DirectionalLight,
	Mesh,
	MeshStandardMaterial,
	PerspectiveCamera,
	Scene,
	WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { $ } from "./dom";

export function createBenchScene(canvas: HTMLCanvasElement) {
	const renderer = new WebGLRenderer({ canvas, antialias: true });
	renderer.shadowMap.enabled = true;
	const scene = new Scene();
	scene.background = new Color("#2c3f58");
	const camera = new PerspectiveCamera(36, 1, 0.1, 100);
	const orbit = new OrbitControls(camera, canvas);
	const sun = new DirectionalLight("#fff3e0", 2.4);
	sun.position.set(-3, 6, 6);
	sun.castShadow = true;
	sun.shadow.mapSize.set(2048, 2048);
	Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -4 });
	sun.shadow.normalBias = 0.02;
	const solid = (
		size: [number, number, number],
		at: [number, number, number],
		color: string,
	) => {
		const mesh = new Mesh(
			new RoundedBoxGeometry(...size, 3, 0.06),
			new MeshStandardMaterial({ color, roughness: 0.75 }),
		);
		mesh.position.set(...at);
		mesh.receiveShadow = true;
		return mesh;
	};
	const board = solid([8.6, 4.2, 0.12], [0, 1.65, -0.75], "#4d6d92");
	const shelf = solid([8.6, 0.2, 1.7], [0, -0.1, 0], "#b98250");
	scene.add(new AmbientLight("#dcecff", 1.3), sun, board, shelf);

	let height = 1.1;
	let span = 5.4;
	/** Step back until `span` meters fit between the panels. */
	function look() {
		orbit.target.set(0, height, 0);
		const tall = Math.max(3.4, span / visible());
		// The controls cover a part of a wide page.
		const covered = innerWidth > 1000 ? 1.18 : 1;
		const far = (tall * covered) / (2 * Math.tan((camera.fov * Math.PI) / 360));
		camera.position.set(0.16, 0.14, 1).setLength(far).add(orbit.target);
		orbit.update();
	}
	/** Width divided by height of what the panels leave. */
	function visible() {
		const { clientWidth: width, clientHeight: tall } = canvas;
		const side = innerWidth > 1000 ? 590 : 0;
		return Math.max(0.3, (width - side) / Math.max(1, tall));
	}
	function resize() {
		const { clientWidth: width, clientHeight: tall } = canvas;
		if (!width || !tall) return;
		renderer.setPixelRatio(Math.min(2, devicePixelRatio));
		renderer.setSize(width, tall, false);
		camera.aspect = width / tall;
		const wide = innerWidth > 1000;
		camera.setViewOffset(
			width,
			tall,
			wide ? 50 : 0,
			wide ? $("controls").offsetHeight / 2 : 0,
			width,
			tall,
		);
	}
	const observer = new ResizeObserver(() => {
		resize();
		look();
	});
	observer.observe(canvas);
	resize();
	look();
	return {
		renderer,
		scene,
		camera,
		orbit,
		/** Look at a height and fit a width in meters. */
		focus(y: number, width: number) {
			height = y;
			span = width;
			look();
		},
		dispose() {
			observer.disconnect();
			orbit.dispose();
			for (const mesh of [board, shelf]) {
				mesh.geometry.dispose();
				mesh.material.dispose();
			}
			sun.dispose();
			renderer.dispose();
		},
	};
}
