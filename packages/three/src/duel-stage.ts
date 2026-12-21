import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { type Action, action } from "./duel-action";
import { director } from "./duel-camera";
import { createDuelMage } from "./duel-mage";
import { createDuelSet } from "./duel-sets";
import { createSpell } from "./duel-spell";

export function createDuelStage(canvas: HTMLCanvasElement, index: number) {
	const renderer = new T.WebGLRenderer({
		canvas,
		antialias: true,
		preserveDrawingBuffer: true,
	});
	renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
	const scene = new T.Scene();
	const camera = new T.PerspectiveCamera(43, 1, 0.05, 180);
	const controls = new OrbitControls(camera, canvas);
	controls.minDistance = 2;
	controls.maxDistance = 15;
	controls.maxPolarAngle = Math.PI * 0.51;
	controls.target.set(0, 1.4, 0);
	const fog = new T.FogExp2(index ? 0xffbc78 : 0x374663, index ? 0.022 : 0.034);
	scene.background = new T.Color(fog.color);
	scene.add(createDuelSet(index === 1));
	const colors = [0x56dfff, 0xff681d];
	const cast = [createDuelMage(colors[0], -1), createDuelMage(colors[1], 1)];
	const spells = colors.map(createSpell);
	const shadows = cast.map(() => {
		const shadow = new T.Mesh(
			new T.PlaneGeometry(2.4, 1.7),
			new T.ShaderMaterial({
				vertexShader:
					"varying vec2 xy; void main(){xy=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
				fragmentShader:
					"varying vec2 xy; uniform float strength;void main(){gl_FragColor=vec4(.02,.01,.06,strength*(1.-smoothstep(.0,1.,length(xy))));}",
				uniforms: { strength: { value: 0.6 } },
				transparent: true,
				depthWrite: false,
			}),
		);
		shadow.rotation.x = -Math.PI / 2;
		scene.add(shadow);
		return shadow;
	});
	for (const mage of cast) scene.add(mage.root);
	for (const spell of spells) scene.add(spell.root);
	const positions = cast.map((m) => m.root.position);
	const origin = new T.Vector3(),
		end = new T.Vector3();
	const direct = director(camera, index);
	function pose(frame: Action, at: number) {
		const states = positions.map((p, i) => frame.place(i, p));
		const yaw = -Math.atan2(
			positions[1].z - positions[0].z,
			positions[1].x - positions[0].x,
		);
		for (const [i, m] of cast.entries()) {
			const a = states[i];
			m.root.rotation.y = yaw;
			m.pose(at, a.cast, a.hit, a.guard, a.windup, a.air, a.stride);
		}
	}
	const target = new T.Vector3();
	let dirty = true;
	const invalidate = () => {
		dirty = true;
	};
	controls.addEventListener("change", invalidate);
	let previousTime = -1,
		previousCinema = false,
		previousMist = false,
		previousZoom = 1;
	function fit() {
		camera.aspect = canvas.clientWidth / canvas.clientHeight;
		renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
		// Widen the vertical field on phones so the camera stays inside the set.
		camera.zoom = Math.min(1, camera.aspect / 1.32);
		camera.updateProjectionMatrix();
		invalidate();
	}
	const resize = new ResizeObserver(fit);
	resize.observe(canvas);
	function reset() {
		invalidate();
		camera.position.set(0, 2.3, 12);
		controls.target.set(0, 1.5, 0);
		controls.update();
	}
	reset();
	fit();
	function render(time: number, cinema: boolean, mist: boolean, zoom: number) {
		if (
			!dirty &&
			time === previousTime &&
			cinema === previousCinema &&
			mist === previousMist &&
			zoom === previousZoom
		)
			return;
		previousTime = time;
		previousCinema = cinema;
		previousMist = mist;
		previousZoom = zoom;
		scene.fog = mist ? fog : null;
		const frame = action(index, time);
		const { attacker, clash, t, arc, guard, block, finale, launch, impact } =
			frame;
		// A detached bolt must not be dragged by the caster's follow-through.
		if (!clash && t > 0.24) {
			pose(action(index, launch), launch);
			cast[attacker].tip.getWorldPosition(origin);
		}
		pose(frame, time);
		for (const [i, p] of positions.entries()) {
			shadows[i].position.set(p.x, 0.018, p.z);
			shadows[i].material.uniforms.strength.value = 0.68 / (1 + p.y * 1.55);
		}
		const victim = 1 - attacker;
		if (clash) {
			target.lerpVectors(positions[0], positions[1], 0.5);
			target.y += 1.42;
			target.x += 0.52 * Math.sin(time * 4) * Math.sin(Math.PI * t);
		} else {
			// Lead a moving defender, then keep the ward attached as they recoil.
			if (t < 0.66 && !block) action(index, impact).place(victim, target);
			else target.copy(positions[victim]);
			target.y += 1.18;
			// The contact point lies between the two actors, even on diagonal approaches.
			const dx = positions[attacker].x - target.x,
				dz = positions[attacker].z - target.z;
			const fraction =
				(block ? 1.08 : 0.12) / Math.max(1.08, Math.hypot(dx, dz));
			target.x += dx * fraction;
			target.z += dz * fraction;
		}
		for (const [i, s] of spells.entries()) {
			s.root.visible = clash || i === attacker;
			if (!s.root.visible) continue;
			const from =
				clash || t <= 0.24
					? cast[i].tip.getWorldPosition(i === attacker ? origin : end)
					: origin;
			s.draw(from, target, t, arc, clash, guard, time, finale);
		}
		controls.enabled = !cinema;
		if (cinema) direct(frame, positions, origin, target, time, zoom);
		else controls.update();
		renderer.render(scene, camera);
		dirty = false;
	}
	function dispose() {
		resize.disconnect();
		controls.removeEventListener("change", invalidate);
		controls.dispose();
		const materials = new Set<T.Material>();
		scene.traverse((o) => {
			if (o instanceof T.Mesh || o instanceof T.Sprite) {
				if (o instanceof T.Mesh) o.geometry.dispose();
				for (const m of [o.material].flat()) materials.add(m);
			}
		});
		for (const m of materials) m.dispose();
		for (const s of spells) s.dispose();
		renderer.dispose();
	}
	return {
		render,
		reset,
		dispose,
		zoomBy: (factor: number) => {
			invalidate();
			camera.position
				.sub(controls.target)
				.multiplyScalar(factor)
				.add(controls.target);
		},
	};
}
