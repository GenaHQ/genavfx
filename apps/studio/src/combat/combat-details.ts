import {
	attacks,
	baseAttack,
	type Combat,
	type Point,
	type Technique,
} from "@genavfx/combat";
import * as T from "three";
import * as fx from "../../../../packages/three/src/duel-spell-shaders";
import { fireball, pressure, streak, streakVertex } from "./combat-shaders";
import type { Sample } from "./effects";

export function combatDetails(scene: T.Scene) {
	const root = new T.Group();
	scene.add(root);
	const tint = { value: new T.Color() };
	const clockTime = { value: 0 },
		age = { value: 0 },
		kind = { value: 0 },
		width = { value: 0 };
	function layer(
		body: string,
		vertexShader = fx.billboard,
		geometry = new T.PlaneGeometry(2, 2),
		count = 0,
	) {
		const opacity = { value: 0 };
		const material = new T.ShaderMaterial({
			transparent: true,
			depthWrite: false,
			side: T.DoubleSide,
			forceSinglePass: true,
			blending: T.AdditiveBlending,
			uniforms: {
				tint,
				clockTime,
				age,
				opacity,
				kind,
				width,
				size: { value: 0.74 },
			},
			vertexShader,
			fragmentShader: `
    varying vec2 p;
    uniform float clockTime,age,opacity;
    uniform int kind;
    uniform vec3 tint;
    float stroke(float d,float w){
     float aa=max(.001,fwidth(d)*.65);
     return 1.-smoothstep(w-aa,w+aa,abs(d));
    }
    void emitLight(float light,float white){
     gl_FragColor=vec4(light*tint+vec3(white),opacity);
    }
    void main(){${body}}
   `,
		});
		const mesh = count
			? new T.InstancedMesh(geometry, material, count)
			: new T.Mesh(geometry, material);
		mesh.frustumCulled = false;
		root.add(mesh);
		return {
			mesh,
			show(point: Point, radius: number, power: number) {
				mesh.position.set(...point);
				mesh.scale.setScalar(radius);
				mesh.visible = power > 0.001;
				opacity.value = power;
			},
		};
	}
	const flare = layer(fx.flare);
	const orb = layer(fireball);
	const wings = [-1, 1].map((side) => {
		const beam = layer(streak, fx.streamVertex, new T.PlaneGeometry(2, 2, 48));
		const uniforms = beam.mesh.material.uniforms;
		Object.assign(uniforms, {
			source: { value: new T.Vector3() },
			target: { value: new T.Vector3() },
			startU: { value: 0 },
			endU: { value: 0 },
			bend: { value: 0 },
			width: { value: 0.135 },
		});
		return { beam, side, uniforms, flame: layer(fireball) };
	});
	const seal = layer(fx.seal, fx.surface);
	const shield = layer(
		fx.shield,
		fx.surface,
		new T.PlaneGeometry(2, 2, 28, 28),
	);
	const face = shield.mesh.geometry.attributes.position;
	for (let i = 0; i < face.count; i++)
		face.setZ(i, -0.23 * (face.getX(i) ** 2 + face.getY(i) ** 2));
	shield.mesh.rotation.y = -Math.PI / 2;
	shield.mesh.material.uniforms.tint = { value: new T.Color(0.18, 0.74, 1) };
	const strip = new T.PlaneGeometry(2, 2, 32);
	const tangent = new T.BufferAttribute(new Float32Array(66 * 3), 3);
	strip.setAttribute("tangentPath", tangent);
	const line = layer(streak, streakVertex, strip);
	const crystal = new T.Mesh(
		new T.OctahedronGeometry(),
		new T.MeshPhongMaterial({
			color: 0xb6faff,
			emissive: 0x1767aa,
			specular: 0xffffff,
			flatShading: true,
		}),
	);
	root.add(crystal);
	const shock = layer(pressure, fx.surface);
	shock.mesh.rotation.x = -Math.PI / 2;
	const contacts = Array.from({ length: 3 }, () => ({
		wave: layer(fx.shock, fx.surface),
		flash: layer(fx.flare),
		burst: layer(fx.spark, fx.sparkVertex, undefined, 48),
	}));
	function path(samples: Sample[], power: number) {
		if (samples.length < 2) return;
		const positions = strip.attributes.position;
		const uv = strip.attributes.uv;
		for (const [i, sample] of samples.entries()) {
			const before = samples[Math.max(0, i - 1)].tip;
			const after = samples[Math.min(samples.length - 1, i + 1)].tip;
			for (const j of [i, i + 33]) {
				positions.setXYZ(j, ...sample.tip);
				tangent.setXYZ(
					j,
					after[0] - before[0],
					after[1] - before[1],
					after[2] - before[2],
				);
				uv.setX(j, i / (samples.length - 1));
			}
		}
		positions.needsUpdate = tangent.needsUpdate = uv.needsUpdate = true;
		strip.setDrawRange(0, (samples.length - 1) * 6);
		line.show([0, 0, 0], 1, power);
	}
	function draw(
		move: Technique,
		clip: Combat,
		t: number,
		origin: Point,
		color: T.Color,
	) {
		for (const child of root.children) child.visible = false;
		const hit = clip.impacts[0];
		const elapsed = t - hit.time;
		const u = T.MathUtils.clamp(elapsed / 0.78, 0, 1);
		clockTime.value = t;
		age.value = u;
		tint.value.copy(color).convertLinearToSRGB();
		const attack = baseAttack(move);
		kind.value = attacks.indexOf(attack);
		width.value = [0.29, 0.22, 0.39, 0.21, 0.31, 0.29][kind.value];
		const solar = attack === "Solar Furnace";
		const hammer = attack === "Meteor Hammer";
		const ranged = kind.value >= 3;
		if (hit.blocked) {
			shield.show(
				[1.32, 1.25, 0],
				1.24,
				0.52 + (elapsed >= 0 ? 0.32 * Math.exp(-elapsed * 7) : 0),
			);
		}
		if (elapsed < 0 && t > 0.45) {
			const projectile = clip.projectile(t);
			const power = T.MathUtils.smoothstep(t, 0.45, 1.2);
			const point = projectile ?? origin;
			flare.show(point, (hammer ? 0.9 : 0.63) * power, 0.77 * power);
			if (solar) orb.show(point, 0.5 * power, 0.88 * power);
			if (ranged || hammer) {
				seal.mesh.rotation.y = -1.16;
				seal.show(
					origin,
					0.49 * power,
					power * (1 - T.MathUtils.smoothstep(t, 1.25, 1.66)) * 0.83,
				);
			}
			if (projectile && (move === "Ember Volley" || move === "Storm Lance")) {
				const start = clip.projectile(1.25);
				const v = (t - 1.25) / (hit.time - 1.25);
				const volley = move === "Ember Volley";
				if (volley) orb.show(point, 0.24, 1);
				else width.value = 0.47;
				if (start)
					for (const { beam, side, uniforms, flame } of wings) {
						const bend = side * (volley ? 0.59 : 0.24);
						uniforms.source.value.set(...start);
						uniforms.target.value.set(...hit.point);
						uniforms.bend.value = bend;
						uniforms.startU.value = Math.max(0, v - (volley ? 0.55 : 1));
						uniforms.endU.value = v;
						beam.show(start, 1, T.MathUtils.smoothstep(v, 0, 0.12));
						if (volley)
							flame.show(
								[point[0], point[1] + bend * Math.sin(v * Math.PI), point[2]],
								0.22,
								1,
							);
					}
			}
			if (projectile && move === "Frost Needle") {
				crystal.visible = true;
				crystal.position.set(...point);
				crystal.scale.set(0.33, 0.079, 0.079);
				const launch = clip.projectile(1.25);
				if (launch) {
					const direction = new T.Vector3(...hit.point)
						.sub(new T.Vector3(...launch))
						.normalize();
					crystal.quaternion.setFromUnitVectors(
						new T.Vector3(1, 0, 0),
						direction,
					);
					crystal.rotateX(t * 8);
				}
			}
		}
		if (elapsed < 0 || u >= 1) return;
		if (hit.blocked) tint.value.setRGB(0.18, 0.74, 1);
		const ground = !hit.blocked && (solar || hammer);
		if (ground) {
			shock.show(
				[hit.point[0], 0.021, hit.point[2]],
				0.25 + Math.sqrt(u) * (solar ? 3.3 : 2.25),
				(1 - u) ** 1.5,
			);
		}
		for (const [i, event] of clip.impacts.entries()) {
			const { wave, flash, burst } = contacts[i];
			const [x, y, z] = event.point;
			flash.show(event.point, 1.4, Math.exp(-u * 9));
			wave.mesh.rotation.set(ground ? -Math.PI / 2 : 0, ground ? 0 : -1.22, 0);
			wave.show(
				[x, ground ? 0.035 : y, z],
				0.22 + (ground ? 1.55 : 0.99) * Math.sqrt(u),
				0.82 * (1 - u) ** 2,
			);
			burst.mesh.rotation.set(
				ground ? -Math.PI / 2 : 0,
				ground ? 0 : -Math.PI / 2,
				0,
			);
			burst.show(event.point, 1, (1 - u) * 0.94);
		}
	}
	function dispose() {
		root.removeFromParent();
		for (const child of root.children) {
			if (child instanceof T.Mesh) {
				child.geometry.dispose();
				child.material.dispose();
				if (child instanceof T.InstancedMesh) child.dispose();
			}
		}
	}
	return { draw, path, dispose };
}
