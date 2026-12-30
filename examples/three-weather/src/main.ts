import { ProjectileWake } from "@genavfx/three/projectile-wake";
import { SkyBolt, WEATHER_LOOKS, WeatherVolume } from "@genavfx/three/weather";
import {
	Box3,
	BoxGeometry,
	Color,
	DirectionalLight,
	Fog,
	Group,
	HemisphereLight,
	Mesh,
	MeshStandardMaterial,
	PerspectiveCamera,
	PlaneGeometry,
	Scene,
	SphereGeometry,
	Vector3,
	WebGLRenderer,
} from "three";

const find = <T extends Element>(selector: string) => {
	const node = document.querySelector<T>(selector);
	if (!node) throw Error(selector);
	return node;
};
const canvas = find<HTMLCanvasElement>("canvas");
const renderer = new WebGLRenderer({ canvas, antialias: true });
const scene = new Scene();
scene.background = new Color("#5d6b78");
scene.fog = new Fog("#5d6b78", 20, 90);
const camera = new PerspectiveCamera(60, 1, 0.05, 400);
const sky = new HemisphereLight("#cfe0f0", "#4a4438", 1.6);
const sun = new DirectionalLight("#ffffff", 1.4);
sun.position.set(6, 12, 4);
scene.add(sky, sun);

// A street of blocks, and a shed that stays dry.
const stone = new MeshStandardMaterial({ color: "#77736b", roughness: 0.9 });
const wood = new MeshStandardMaterial({ color: "#8a5d3b", roughness: 0.8 });
const town = new Group();
town.add(new Mesh(new PlaneGeometry(200, 200).rotateX(-Math.PI / 2), stone));
for (let i = 0; i < 12; i++) {
	const tall = 5 + ((i * 7) % 9);
	const block = new Mesh(new BoxGeometry(6, tall, 6), stone);
	block.position.set(i % 2 ? 9 : -9, tall / 2, -6 - Math.floor(i / 2) * 9);
	town.add(block);
}
const roof = new Mesh(new BoxGeometry(4.4, 0.2, 4.4), wood);
roof.position.set(0, 3, -5);
town.add(roof);
for (const x of [-2, 2])
	for (const z of [-7, -3]) {
		const post = new Mesh(new BoxGeometry(0.2, 3, 0.2), wood);
		post.position.set(x, 1.5, z);
		town.add(post);
	}
scene.add(town);
const shed = new Box3(new Vector3(-2.2, 0, -7.2), new Vector3(2.2, 3, -2.8));

const light = new Color(0.8, 0.85, 0.9);
const volumes = Object.fromEntries(
	Object.entries(WEATHER_LOOKS).map(([name, look]) => {
		const volume = new WeatherVolume({
			look,
			count: look.shape === "leaf" ? 260 : 2600,
		});
		volume.light.copy(light);
		volume.setShelters([shed]);
		scene.add(volume.object);
		return [name, volume];
	}),
);
const bolt = new SkyBolt();
scene.add(bolt.object);
const wake = new ProjectileWake({ radius: 0.03 });
const dart = new Mesh(
	new SphereGeometry(0.03, 24, 16).scale(1, 1, 3),
	new MeshStandardMaterial({
		color: "#23282c",
		metalness: 0.7,
		roughness: 0.3,
	}),
);
dart.add(wake.object);
dart.position.set(0, 1.6, -0.2);
dart.rotation.y = -1.25;
scene.add(dart);

const about: Record<string, string> = {
	rain: "Lines along the way of the drops. The shed stays dry.",
	snow: "Soft flakes that swing while they sink.",
	dust: "Grains that the wind carries over the ground.",
	leaves: "Leaves that tumble and catch the light from above.",
	lightning: "A bolt with branches, and the light it throws at the sky.",
	"projectile-wake": "Pressed air, wake and threads of light around a dart.",
};
let shown = "rain";
let strikes = 0;
let wait = 0;
const list = find("#list");
for (const name of Object.keys(about)) {
	const button = document.createElement("button");
	button.type = "button";
	button.textContent = name;
	button.addEventListener("click", () => choose(name));
	list.append(button);
}
function choose(name: string) {
	shown = name;
	wait = 0;
	find("#about").textContent = about[name];
	for (const button of list.querySelectorAll("button"))
		button.setAttribute("aria-pressed", String(button.textContent === name));
	dart.visible = name === "projectile-wake";
	for (const [key, volume] of Object.entries(volumes))
		volume.amount =
			key === name || (name === "lightning" && key === "rain") ? 1 : 0;
}
choose("rain");

const value = (id: string) => Number(find<HTMLInputElement>(id).value);
let last = performance.now();
renderer.setAnimationLoop((now) => {
	const seconds = Math.min(0.05, (now - last) / 1000) * value("#speed");
	last = now;
	const wide = canvas.clientWidth;
	const tall = canvas.clientHeight;
	if (canvas.width !== wide || canvas.height !== tall)
		renderer.setSize(wide, tall, false);
	const zoom = value("#zoom");
	const near = shown === "projectile-wake";
	camera.aspect = wide / tall;
	camera.fov =
		(2 * Math.atan(Math.tan(((near ? 40 : 60) * Math.PI) / 360) / zoom) * 180) /
		Math.PI;
	camera.updateProjectionMatrix();
	camera.position.set(near ? 0.2 : 0, 1.7, near ? 0.75 : 4);
	camera.lookAt(near ? -0.35 : 0, near ? 1.6 : 2.4, near ? -0.1 : -12);
	camera.updateMatrixWorld(true);
	for (const volume of Object.values(volumes)) {
		volume.wind.set(value("#wind"), 0, value("#wind") * 0.3);
		volume.update(seconds, camera, { zoom, pixels: canvas.height });
	}
	wait -= seconds;
	if (shown === "lightning" && wait <= 0) {
		wait = 0.7;
		strikes++;
		const x = Math.sin(strikes * 2.4) * 18;
		bolt.strike(new Vector3(x, 46, -70), new Vector3(x * 0.6, 0, -70), strikes);
	}
	bolt.update(seconds);
	sky.intensity = 1.6 + bolt.light * 5;
	wake.update(seconds);
	renderer.render(scene, camera);
	find("#stats").textContent =
		`${renderer.info.render.calls} calls, ${renderer.info.render.triangles} triangles`;
});
