import * as T from "three";
import * as fx from "./element-burst-shaders";
import type { ElementHit, Reaction } from "./element-types";

type Burst = Reaction | "smoke";
const styles = {
	smoke: { duration: 3.9, color: 0xff5715, shader: fx.smoke, instances: 10 },
	steam: { duration: 1.9, color: 0xbdefff, shader: fx.steam, instances: 16 },
	chain: { duration: 1.14, color: 0x698cff, shader: fx.chain, instances: 3 },
	tornado: { duration: 2.1, color: 0xff510b, shader: fx.tornado, instances: 5 },
	shatter: {
		duration: 1.42,
		color: 0x70eaff,
		shader: fx.debris,
		instances: 48,
	},
	eclipse: {
		duration: 1.88,
		color: 0xb779ff,
		shader: fx.eclipse,
		instances: 1,
	},
	magma: { duration: 1.62, color: 0xff4312, shader: fx.debris, instances: 42 },
};

function geometry(kind: Burst) {
	switch (kind) {
		case "magma":
			return new T.IcosahedronGeometry();
		case "shatter":
			return new T.OctahedronGeometry();
		case "chain":
			return new T.PlaneGeometry(2, 2, 24);
		case "tornado":
			return new T.PlaneGeometry(2, 2, 92);
		default:
			return new T.PlaneGeometry(2, 2);
	}
}

function batch(scene: T.Scene, kind: Burst) {
	const { shader, instances } = styles[kind];
	const luminous = kind === "chain" || kind === "tornado";
	const uniforms = { t: { value: 0 }, destination: { value: new T.Vector3() } };
	const material = new T.ShaderMaterial({
		defines: kind === "magma" ? { MAGMA: 1 } : {},
		uniforms,
		vertexShader: `${fx.vertex}${shader.shape}gl_Position=projectionMatrix*eye;}`,
		fragmentShader: `${fx.fragment}${shader.shade}}`,
		transparent: true,
		depthWrite: false,
		blending: luminous ? T.AdditiveBlending : T.NormalBlending,
		side: luminous ? T.DoubleSide : T.FrontSide,
		forceSinglePass: true,
	});
	const mesh = new T.InstancedMesh(geometry(kind), material, instances);
	mesh.frustumCulled = false;
	scene.add(mesh);
	return { mesh, uniforms };
}

// Keep only a high-water mark of concurrent draws, including one per arc
// destination. All GPU resources stay attached for release(scene).
export function elementBursts(scene: T.Scene) {
	const light = new T.PointLight(0xffffff, 0, 5);
	scene.add(light);
	const pools = new Map<Burst, ReturnType<typeof batch>[]>();
	function draw(kind: Burst, hit: ElementHit, t: number, end?: T.Vector3) {
		let pool = pools.get(kind);
		if (!pool) {
			pool = [];
			pools.set(kind, pool);
		}
		let slot = pool.find((item) => !item.mesh.visible);
		if (!slot) {
			slot = batch(scene, kind);
			pool.push(slot);
		}
		const { mesh, uniforms } = slot;
		mesh.visible = true;
		mesh.position.fromArray(hit.point);
		if (kind === "magma" || kind === "tornado" || kind === "smoke")
			mesh.position.y = 0.05;
		uniforms.t.value = t;
		const offset = uniforms.destination.value;
		if (end) {
			offset.copy(end).sub(mesh.position);
			offset.y += 1.12;
		} else offset.setScalar(0);
	}
	return (
		hits: readonly ElementHit[],
		time: number,
		targets: readonly T.Vector3[],
	) => {
		for (const pool of pools.values())
			for (const slot of pool) slot.mesh.visible = false;
		light.intensity = 0;
		for (const hit of hits) {
			const kind =
				hit.reaction ?? (hit.element === "fire" ? "smoke" : undefined);
			if (!kind) continue;
			const { duration, color } = styles[kind];
			const t = (time - hit.time) / duration;
			if (t < 0 || t >= 1) continue;
			if (kind === "chain" && targets.length > 1) {
				for (let i = 0; i < targets.length; i++) {
					if (i !== hit.target) draw(kind, hit, t, targets[i]);
				}
			} else draw(kind, hit, t);
			// A single fixed light avoids shader recompilation on overlapping hits.
			const intensity =
				kind === "smoke"
					? 3 * (1 - t) ** 2
					: (9 + 17 * (1 - t) ** 6) * (1 - t) ** 2;
			if (intensity > light.intensity) {
				light.intensity = intensity;
				light.color.setHex(color);
				light.position.fromArray(hit.point);
				light.position.x -= 0.48 * hit.direction;
				light.position.z += 0.5;
			}
		}
	};
}
