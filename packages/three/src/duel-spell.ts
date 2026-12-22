import * as T from "three";
import * as fx from "./duel-spell-shaders";

/**
 * Build one mage's reusable spell: bolt, casting seal, ward, impact ring, sparks and light.
 * @param color Tint as a hex number.
 * @returns The `root` group, `draw` and `dispose`. Draw takes world-space endpoints, volley progress `t`, arc height in
 * world units, whether it is a beam, guard strength from 0 to 1, the time in seconds and whether to enlarge it for the finale.
 * Travel starts at `t` = 0.24 and lands at 0.66. Dispose frees only the spark instances. The caller disposes geometries and materials.
 */
export function createSpell(color: number) {
	const root = new T.Group();
	const uniforms = {
		tint: { value: new T.Color(color).convertLinearToSRGB() },
		clockTime: { value: 0 },
		age: { value: 0 },
		beam: { value: 0 },
		size: { value: 1 },
		source: { value: new T.Vector3() },
		target: { value: new T.Vector3() },
		startU: { value: 0 },
		endU: { value: 0 },
		bend: { value: 0 },
		width: { value: 0 },
	};
	function layer(
		fragment: string,
		vertexShader = fx.surface,
		segments = 1,
		instances = 0,
	) {
		const strength = { value: 1 };
		const material = new T.ShaderMaterial({
			transparent: true,
			depthWrite: false,
			side: T.DoubleSide,
			forceSinglePass: true,
			blending: T.AdditiveBlending,
			uniforms: { ...uniforms, strength },
			vertexShader,
			fragmentShader: `
    varying vec2 p;
    uniform vec3 tint;
    uniform float strength, age, clockTime, beam;
    float stroke(float d,float w){
     float aa=max(.001,fwidth(d)*.65);
     return 1.-smoothstep(w-aa,w+aa,abs(d));
    }
    void emitLight(float light,float white){
     gl_FragColor=vec4(tint*light+vec3(white),strength);
    }
    void main(){${fragment}}
   `,
		});
		const geometry = new T.PlaneGeometry(
			2,
			2,
			segments,
			segments === 80 ? 1 : segments,
		);
		const mesh = instances
			? new T.InstancedMesh(geometry, material, instances)
			: new T.Mesh(geometry, material);
		mesh.frustumCulled = false;
		root.add(mesh);
		return {
			mesh,
			show(position: T.Vector3, radius: number, opacity: number) {
				mesh.visible = opacity > 0.004 && radius > 0.001;
				mesh.position.copy(position);
				mesh.scale.setScalar(radius);
				strength.value = opacity;
			},
		};
	}
	const head = layer(fx.flare, fx.billboard);
	const glyph = layer(fx.seal);
	const ward = layer(fx.shield, fx.surface, 32);
	const ring = layer(fx.shock, fx.billboard);
	const sparks = layer(fx.spark, fx.sparkVertex, 1, 84);
	const trail = layer(fx.stream, fx.streamVertex, 80);
	// Curve the barrier back from its contact point so its edge reads in profile.
	const vertices = ward.mesh.geometry.attributes.position;
	for (let i = 0; i < vertices.count; i++) {
		vertices.setZ(i, -0.37 * (vertices.getX(i) ** 2 + vertices.getY(i) ** 2));
	}
	const light = new T.PointLight(color, 0, 5);
	root.add(light);
	const forward = new T.Vector3(0, 0, 1);
	const direction = new T.Vector3();
	const point = new T.Vector3();
	function draw(
		from: T.Vector3,
		to: T.Vector3,
		t: number,
		arc: number,
		beam: boolean,
		guard: number,
		time = 0,
		finale = false,
	) {
		const { clamp, smoothstep } = T.MathUtils;
		const u = clamp((t - 0.24) / 0.42, 0, 1);
		const age = clamp((t - 0.66) / 0.34, 0, 1);
		const charge = smoothstep(t, 0, 0.24);
		const fade = 1 - smoothstep(age, 0, 1);
		const flash = Math.exp(-Math.abs(t - 0.66) * 38);
		const size = finale ? 1.38 : 1;
		const power = charge * fade;
		uniforms.clockTime.value = time;
		uniforms.age.value = age;
		uniforms.size.value = size;
		uniforms.beam.value = Number(beam);
		uniforms.source.value.copy(from);
		uniforms.target.value.copy(to);
		uniforms.bend.value = arc;
		uniforms.endU.value = u;
		uniforms.startU.value = beam ? 0 : Math.max(0, u - 0.57 + age * 1.45);
		uniforms.width.value =
			(beam ? 0.42 : 0.33) * size * (1 + 0.09 * Math.sin(time * 19));
		const length = u - uniforms.startU.value;
		trail.show(from, 1, power * smoothstep(length, 0, 0.055));
		point.lerpVectors(from, to, u);
		point.y += Math.sin(Math.PI * u) * arc;
		head.show(
			point,
			size * (0.45 + charge * 0.46 + flash * 0.87 + Number(beam) * 0.23),
			power,
		);
		light.position.copy(point);
		light.intensity = power * size * (3.7 + flash * 5);
		direction.subVectors(from, to).normalize();
		ward.mesh.quaternion.setFromUnitVectors(forward, direction);
		sparks.mesh.quaternion.copy(ward.mesh.quaternion);
		glyph.mesh.quaternion.copy(ward.mesh.quaternion);
		glyph.mesh.rotateY(0.34);
		const hold = beam ? fade : 1 - smoothstep(t, 0.24, 0.49);
		glyph.show(from, (0.23 + 0.52 * charge) * size, charge * hold);
		ward.show(to, guard * (1.2 + 0.08 * flash), guard * 0.86);
		ring.show(
			to,
			(0.14 + 2.15 * Math.sqrt(age)) * size,
			age > 0 ? fade * (beam ? 0.52 : 1) : 0,
		);
		sparks.show(to, 1, age > 0 ? fade : 0);
	}
	return { root, draw };
}
