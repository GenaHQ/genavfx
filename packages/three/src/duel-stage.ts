import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createDuelMage } from "./duel-mage";
import { cue, duels } from "./duel-script";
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
	const tips = [new T.Vector3(), new T.Vector3()];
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
		const { act, phase, cut, cuts, local } = cue(index, time);
		const last = duels[index].acts.length - 1;
		const clash = act >= last - 1 || (!index && act === 4);
		const volley = index ? [1, 4, 9].includes(act) : [5, 9].includes(act);
		const t = volley ? (phase * 2) % 1 : phase;
		const attacker = (act + index) % 2;
		const block = act % 3 !== 1 && !clash;
		const air =
			T.MathUtils.smoothstep(act + phase, 2, 3) *
			(1 - T.MathUtils.smoothstep(act + phase, 5, 6));
		const close = index
			? T.MathUtils.smoothstep(act + phase, 5, 6) *
				(1 - T.MathUtils.smoothstep(act + phase, 7, 9))
			: 0;
		const distance = 4 - close * 1.95;
		const power = Math.sin(t * Math.PI);
		const hit = t < 0.66 ? 0 : Math.sin(((t - 0.66) * Math.PI) / 0.34);
		const guard = block
			? T.MathUtils.smoothstep(t, 0.3, 0.58) *
				(1 - T.MathUtils.smoothstep(t, 0.75, 1))
			: 0;
		for (const [i, mage] of cast.entries()) {
			const active = clash || i === attacker;
			const recoil = active ? 0 : hit;
			mage.root.position.set(
				(i ? 1 : -1) *
					(distance + 0.55 * recoil - 0.28 * power * Number(active)),
				air * (1.9 + Math.sin(time * 1.65 + i * 3) * 0.75),
				0,
			);
			shadows[i].position.set(mage.root.position.x, 0.018, 0);
			shadows[i].material.uniforms.strength.value = 0.68 - 0.48 * air;
			mage.pose(
				time,
				active ? power : 0,
				recoil * (block ? 0.4 : 1),
				active ? 0 : guard,
			);
			mage.tip.getWorldPosition(tips[i]);
		}
		target.copy(cast[1 - attacker].root.position);
		target.y += 1.18;
		target.x += (attacker ? 1 : -1) * (block ? 0.94 : 0.15);
		if (clash) target.set(0.42 * Math.sin(time * 4) * power, 1.55 + 2 * air, 0);
		for (const [i, s] of spells.entries()) {
			s.root.visible = clash || i === attacker;
			if (s.root.visible)
				s.draw(
					tips[i],
					target,
					t,
					clash ? 0 : volley ? 0.38 : (act % 3) * 0.65,
					clash,
					guard,
				);
		}
		controls.enabled = !cinema;
		if (cinema) {
			const side = attacker ? 1 : -1;
			const focus = cut === 0 ? cast[attacker].root.position : target;
			const wide =
				clash || (cut === 1 && cuts === 3) || (act === 0 && cut === 0);
			const aim = wide ? 0 : focus.x * 0.78;
			const height = wide ? 1.5 + air * 1.8 : focus.y + (cut === 0 ? 1.25 : 0);
			const angle = wide
				? 0.24 * Math.sin(time * 0.74)
				: side * (cut === 0 ? 0.66 : -0.54) + local * 0.26;
			const r = Math.min(
				14,
				((wide ? 11 : 5.2) * (1.07 - 0.12 * local)) / zoom,
			);
			camera.position.set(
				aim + Math.sin(angle) * r,
				height + (act % 3 === 2 ? 0.44 : 0.13) * r,
				Math.cos(angle) * r,
			);
			camera.lookAt(aim, height, 0);
		} else controls.update();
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
