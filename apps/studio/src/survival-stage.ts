import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { survivalArena } from "./survival-arena";
import { damageLabels, type Hit } from "./survival-damage";
import { survivalEffects } from "./survival-effects";
import { createHero } from "./survival-hero";

export interface Frame {
	x: number;
	z: number;
	dx: number;
	dz: number;
	moving: boolean;
	time: number;
	hp: number;
	maxHp: number;
	speed: number;
	damage: number;
	totalDamage: number;
	hits: Hit[];
	interval: number;
	wave: number;
	kills: number;
	xp: number;
	needed: number;
	level: number;
	dash: number;
	dodgeCd: number;
	hurt: number;
	ultimateCd: number;
	attack: number;
	phase: number;
	normal: number;
	ultimate: number;
	origin: number[];
	target: number[];
	rank: number;
	power: number;
	enemies: { x: number; z: number; kind: number; hurt: number }[];
	choices: number[];
	state: "playing" | "upgrade" | "defeat" | "victory";
}

export function survivalStage(
	canvas: HTMLCanvasElement,
	layer: HTMLDivElement,
) {
	const labels = damageLabels(layer);
	const renderer = new T.WebGLRenderer({
		canvas,
		antialias: true,
	});
	renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
	const scene = new T.Scene(),
		camera = new T.PerspectiveCamera(43, 1, 0.1, 150);
	const world = survivalArena(scene),
		fx = survivalEffects(scene);
	const room = new RoomEnvironment();
	const pmrem = new T.PMREMGenerator(renderer);
	const env = pmrem.fromScene(room, 0.04, 0.1, 100, { size: 64 });
	room.dispose();
	pmrem.dispose();
	scene.environment = env.texture;
	scene.environmentIntensity = 0.58;
	const shadow = new T.Mesh(
		new T.PlaneGeometry(2.26, 1.46).rotateX(-Math.PI / 2),
		new T.ShaderMaterial({
			transparent: true,
			depthWrite: false,
			vertexShader:
				"varying vec2 p; void main(){p=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
			fragmentShader:
				"varying vec2 p;void main(){gl_FragColor=vec4(.01,.008,.025,.74*(1.-smoothstep(0.,1.,length(p))));}",
		}),
	);
	shadow.position.set(-0.12, 0.014, 0);
	const roster = new Map<number, ReturnType<typeof createHero>>();
	let active: ReturnType<typeof createHero> | undefined;
	const from = new T.Vector3(),
		to = new T.Vector3(),
		tip = new T.Vector3();
	let lastX = 0,
		lastZ = 0,
		forward = 1,
		lateral = 0;
	let prevPhase = 0,
		prevAttack = -1,
		prepared = -1;
	const fit = () => {
		const w = canvas.clientWidth,
			h = canvas.clientHeight;
		if (!w || !h) return;
		renderer.setSize(w, h, false);
		camera.aspect = w / h;
		camera.updateProjectionMatrix();
	};
	const observer = new ResizeObserver(fit);
	observer.observe(canvas);
	fit();
	return {
		draw(f: Frame, menu: boolean, time: number, hero: number) {
			// Switch meshes in the same frame, without resetting the drawing buffer.
			let model = roster.get(hero);
			if (!model) {
				model = createHero(scene, hero);
				roster.set(hero, model);
			}
			if (active !== model) {
				if (active) active.root.visible = false;
				model.root.visible = true;
				model.root.add(shadow);
				active = model;
			}
			if (prepared !== f.ultimate) {
				// Sculpt and compile in the lobby, so the first cast does not stall the run.
				prepared = f.ultimate;
				if (fx.prepare(prepared)) renderer.compile(scene, camera);
			}
			const t = menu ? time : f.time;
			world(t, f.enemies, f.x, f.z);
			model.root.position.set(f.x, 0, f.z);
			model.root.rotation.y = menu
				? -1.18 + 0.13 * Math.sin(t * 0.67)
				: -Math.atan2(f.dz, f.dx);
			const vx = f.x - lastX,
				vz = f.z - lastZ,
				speed = Math.hypot(vx, vz);
			if (speed > 0.0001) {
				forward = (vx * f.dx + vz * f.dz) / speed;
				lateral = (vz * f.dx - vx * f.dz) / speed;
			}
			lastX = f.x;
			lastZ = f.z;
			model.pose(
				t,
				f.moving,
				f.dash,
				f.hurt,
				f.attack,
				f.phase,
				forward,
				lateral,
			);
			// Sweeps stay attached until contact. Missiles detach on release.
			const release =
				f.attack === 0 || f.attack === 6 || f.attack === 7 || f.attack === 9
					? 0.68
					: 0.42;
			if (f.phase <= release || prevPhase < release || f.attack !== prevAttack)
				model.tip.getWorldPosition(tip);
			prevPhase = f.phase;
			prevAttack = f.attack;
			from.set(f.origin[0], 0, f.origin[1]);
			to.set(f.target[0], 0, f.target[1]);
			fx(
				f.attack,
				f.phase,
				from,
				to,
				tip,
				(f.attack >= 12 ? f.power : f.rank) >= 3,
			);
			if (menu) {
				const compact = canvas.clientWidth < 760;
				const distance = compact
					? Math.max(7, 4.2 / camera.aspect)
					: Math.max(
							hero === 1 || hero === 2 ? 5.32 : 4.95,
							6.1 / camera.aspect,
						);
				camera.position.set(0.6, 1.84, distance);
				camera.lookAt(0, 1.24, 0);
			} else {
				const scale = Math.max(1, Math.min(1.52, 1 / camera.aspect));
				camera.position.set(f.x, 15 * scale, f.z + 10.4 * scale);
				camera.lookAt(f.x, 0.6, f.z);
			}
			renderer.render(scene, camera);
			labels(f.hits, f.time, camera);
		},
		dispose() {
			observer.disconnect();
			layer.replaceChildren();
			env.dispose();
			const materials = new Set<T.Material>();
			scene.traverse((obj) => {
				if (obj instanceof T.InstancedMesh) obj.dispose();
				if (
					obj instanceof T.Mesh ||
					obj instanceof T.Line ||
					obj instanceof T.Points ||
					obj instanceof T.Sprite
				) {
					if (!(obj instanceof T.Sprite)) obj.geometry.dispose();
					for (const m of [obj.material].flat()) materials.add(m);
				}
			});
			for (const m of materials) {
				for (const v of Object.values(m))
					if (v instanceof T.Texture) v.dispose();
				m.dispose();
			}
			renderer.dispose();
		},
	};
}
