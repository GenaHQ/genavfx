// An ordinary Three.js scene: moss, eight toy creatures and the camera of a top-down game.
import {
	CapsuleGeometry,
	CircleGeometry,
	Color,
	ConeGeometry,
	DirectionalLight,
	Group,
	HalfFloatType,
	HemisphereLight,
	Mesh,
	MeshBasicMaterial,
	MeshStandardMaterial,
	PerspectiveCamera,
	Scene,
	SphereGeometry,
	Vector2,
	WebGLRenderer,
	WebGLRenderTarget,
} from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

export const moss = "#5f9e52";
export const bodyRadius = 0.72;
/** Colors of the creatures. */
export const seats = [
	"#93db2e",
	"#2fc9b4",
	"#ffa23a",
	"#f57fb4",
	"#6aa9ff",
	"#f6d640",
	"#c08bff",
	"#ff6f61",
] as const;

export type Pipeline = "canvas" | "hdr";

export function createScene(canvas: HTMLCanvasElement) {
	const renderer = new WebGLRenderer({ canvas, antialias: true });
	const scene = new Scene();
	scene.background = new Color(moss);
	const camera = new PerspectiveCamera(45, 1, 0.5, 200);
	const sun = new DirectionalLight("#fff2d8", 2.4);
	sun.position.set(-6, 14, 5);
	scene.add(new HemisphereLight("#f0fbff", "#6b7a4c", 1.9), sun);

	const flat = (color: string, opacity = 1) =>
		new MeshBasicMaterial({
			color,
			transparent: opacity < 1,
			opacity,
			depthWrite: opacity >= 1,
			toneMapped: false,
		});
	const disc = new CircleGeometry(1, 40).rotateX(-Math.PI / 2);
	const ground = new Mesh(disc, flat(moss));
	ground.scale.setScalar(60);
	scene.add(ground);
	// Patches of lighter and darker moss, always the same ones.
	for (let i = 0; i < 70; i++) {
		const patch = new Mesh(disc, flat(i % 2 ? "#69aa5b" : "#56924a"));
		const angle = i * 2.39996;
		const far = Math.sqrt(i / 70) * 22;
		const size = 0.35 + ((i * 7) % 10) * 0.09;
		patch.position.set(Math.cos(angle) * far, 0.004, Math.sin(angle) * far);
		patch.scale.set(size * 1.5, 1, size);
		patch.renderOrder = -1;
		scene.add(patch);
	}

	const shapes = {
		body: new SphereGeometry(bodyRadius, 32, 20),
		eye: new SphereGeometry(0.19, 16, 12),
		pupil: new SphereGeometry(0.1, 12, 8),
		horn: new ConeGeometry(0.15, 0.5, 12),
		foot: new CapsuleGeometry(0.17, 0.16, 4, 10),
	};
	const white = new MeshStandardMaterial({ color: "#ffffff", roughness: 0.4 });
	const black = new MeshStandardMaterial({ color: "#20242c", roughness: 0.3 });
	const shade = flat("#1c3a1a", 0.34);
	const creatures = seats.map((color, i) => {
		const group = new Group();
		const skin = new MeshStandardMaterial({ color, roughness: 0.62 });
		const dark = new MeshStandardMaterial({
			color: new Color(color).multiplyScalar(0.6),
			roughness: 0.7,
		});
		const body = new Mesh(shapes.body, skin);
		body.scale.set(1, 0.94, 1);
		body.position.y = 0.82;
		group.add(body);
		for (const side of [-1, 1]) {
			const eye = new Mesh(shapes.eye, white);
			eye.position.set(side * 0.24, 1.12, 0.52);
			const pupil = new Mesh(shapes.pupil, black);
			pupil.position.set(side * 0.24, 1.17, 0.66);
			const foot = new Mesh(shapes.foot, dark);
			foot.position.set(side * 0.34, 0.17, 0.1);
			const horn = new Mesh(shapes.horn, i % 2 ? white : dark);
			horn.position.set(side * 0.42, 1.55, -0.08);
			horn.rotation.z = -side * 0.5;
			group.add(eye, pupil, foot, horn);
		}
		const shadow = new Mesh(disc, shade);
		shadow.position.y = 0.012;
		shadow.scale.setScalar(bodyRadius * 1.12);
		group.add(shadow);
		scene.add(group);
		return group;
	});

	// The second way to the screen: a linear picture with light above 1, bloom and tone mapping at the end.
	const composer = new EffectComposer(
		renderer,
		new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 }),
	);
	const bloom = new UnrealBloomPass(new Vector2(1, 1), 0.32, 0.45, 1);
	composer.addPass(new RenderPass(scene, camera));
	composer.addPass(bloom);
	composer.addPass(new OutputPass());

	/** Look at a point from 55° above the horizon. */
	function aim(x: number, z: number, away: number) {
		const pitch = (55 * Math.PI) / 180;
		camera.position.set(
			x,
			0.6 + Math.sin(pitch) * away,
			z + Math.cos(pitch) * away,
		);
		camera.lookAt(x, 0.6, z);
	}
	function size(width: number, height: number, ratio: number) {
		renderer.setPixelRatio(ratio);
		renderer.setSize(width, height, false);
		composer.setPixelRatio(ratio);
		composer.setSize(width, height);
		camera.aspect = width / height;
		camera.updateProjectionMatrix();
	}
	const observer = new ResizeObserver(() => {
		const { clientWidth, clientHeight } = canvas;
		if (clientWidth && clientHeight)
			size(clientWidth, clientHeight, Math.min(2, devicePixelRatio));
	});
	observer.observe(canvas);
	size(
		canvas.clientWidth || 1280,
		canvas.clientHeight || 720,
		Math.min(2, devicePixelRatio),
	);
	aim(0, 0, 16);
	return {
		renderer,
		scene,
		camera,
		creatures,
		aim,
		size,
		render(pipeline: Pipeline) {
			if (pipeline === "hdr") composer.render();
			else renderer.render(scene, camera);
		},
		dispose() {
			observer.disconnect();
			bloom.dispose();
			composer.dispose();
			scene.traverse((object) => {
				if (!(object instanceof Mesh)) return;
				object.geometry.dispose();
				(object.material as MeshStandardMaterial).dispose();
			});
			renderer.dispose();
		},
	};
}
