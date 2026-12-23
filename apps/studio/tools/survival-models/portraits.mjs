// Render transparent busts from the same armor and lighting as the lobby.
import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import model from "../../src/astral-guard.glb?inline&url";
import { armor, loadArmor } from "../../src/survival-hero-armor";

async function render() {
	await loadArmor(model);
	const size = 192;
	const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
	renderer.setSize(size, size);
	const atlas = document.createElement("canvas");
	atlas.width = 6 * size;
	atlas.height = size;
	const ctx = atlas.getContext("2d");
	const scene = new T.Scene();
	const camera = new T.OrthographicCamera(-0.55, 0.55, 0.55, -0.55, 0.1, 12);
	camera.position.set(0, 1.03, 4);
	camera.lookAt(0, 0.79, 0);
	const room = new RoomEnvironment();
	const pmrem = new T.PMREMGenerator(renderer);
	const env = pmrem.fromScene(room, 0.04, 0.1, 100, { size: 64 });
	scene.environment = env.texture;
	scene.environmentIntensity = 0.53;
	const key = new T.DirectionalLight(0xffecd1, 2.2);
	key.position.set(-3, 5, 5);
	const rim = new T.DirectionalLight(0x89e8ff, 4.3);
	rim.position.set(2, 4, -5);
	scene.add(key, rim, new T.HemisphereLight(0xfff9ed, 0x8874bb, 1.25));
	for (let i = 0; i < 6; i++) {
		const root = new T.Group();
		scene.add(root);
		const body = armor(root, i);
		for (const side of [-1, 1])
			body.shoulder(side).position.set(0, 0.52, 0.32 * body.width * side);
		root.rotation.y = -1.04;
		body.head.rotation.y = -0.16;
		body.accents(0, 0, 0, 0, 0);
		camera.zoom = [0.89, 0.92, 0.94, 1.03, 0.81, 0.84][i];
		camera.updateProjectionMatrix();
		renderer.render(scene, camera);
		ctx.drawImage(renderer.domElement, i * size, 0);
		scene.remove(root);
	}
	return atlas.toDataURL("image/webp", 0.96);
}
window.portraits = render();
