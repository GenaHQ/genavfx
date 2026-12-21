import * as T from "three";

export function createSpell(color: number) {
	const root = new T.Group();
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = 128;
	const ctx = canvas.getContext("2d");
	if (!ctx) throw Error("Canvas 2D unavailable");
	const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
	for (const [i, a] of [1, 0.44, 0.17, 0.06, 0].entries())
		glow.addColorStop(i / 4, `rgba(255,255,255,${a})`);
	ctx.fillStyle = glow;
	ctx.fillRect(0, 0, 128, 128);
	const map = new T.CanvasTexture(canvas);
	const additive = {
		blending: T.AdditiveBlending,
		transparent: true,
		depthWrite: false,
	};
	const material = new T.SpriteMaterial({ ...additive, map, color });
	const core = new T.Sprite(
		new T.SpriteMaterial({ ...additive, map, color: 0xfff8e4 }),
	);
	const aura = new T.Sprite(material);
	const light = new T.PointLight(color, 6, 5);
	const head = new T.Group();
	head.add(core, aura, light);
	const trail = Array.from({ length: 34 }, () => new T.Sprite(material));
	const ward = new T.Group();
	for (let i = 0; i < 3; i++) {
		const ring = new T.Mesh(
			new T.TorusGeometry(1 - i * 0.14, 0.014, 6, i === 1 ? 6 : 64),
			new T.MeshBasicMaterial({ ...additive, color }),
		);
		ring.rotation.y = Math.PI / 2;
		ward.add(ring);
	}
	const dome = new T.Mesh(
		new T.IcosahedronGeometry(1, 1),
		new T.MeshBasicMaterial({
			...additive,
			color,
			wireframe: true,
			opacity: 0.32,
		}),
	);
	dome.scale.x = 0.31;
	ward.add(dome);
	const sparks = Array.from({ length: 40 }, () => new T.Sprite(material));
	root.add(head, ward, ...sparks, ...trail);
	const point = new T.Vector3();
	function draw(
		from: T.Vector3,
		to: T.Vector3,
		t: number,
		arc: number,
		beam: boolean,
		guard: number,
	) {
		const u = T.MathUtils.clamp((t - 0.24) / 0.42, 0, 1);
		const age = Math.max(0, (t - 0.66) / 0.34);
		const charge = T.MathUtils.smoothstep(t, 0, 0.24);
		const pulse =
			charge * (1 - age) * (1 + 2 * Math.exp(-Math.abs(t - 0.66) * 24));
		function path(v: number) {
			point.lerpVectors(from, to, v);
			point.y += Math.sin(v * Math.PI) * arc;
			point.z += Math.sin(v * Math.PI * 2) * arc * 0.22;
			return point;
		}
		head.position.copy(path(u));
		aura.scale.setScalar(pulse * 2.1);
		core.scale.setScalar(pulse * 0.7);
		light.intensity = pulse * 7;
		trail.forEach((sprite, i) => {
			const d = i / trail.length;
			sprite.position.copy(path(Math.max(0, u - d * (beam ? 1 : 0.48))));
			sprite.scale.setScalar(
				pulse * (beam ? 0.5 : 0.36) * (1 - d * 0.85) * Math.min(1, u * 4),
			);
		});
		ward.position.copy(to);
		ward.rotation.x = t * 3;
		ward.scale.setScalar(guard);
		ward.visible = guard > 0.01;
		sparks.forEach((sprite, i) => {
			const angle = i * 2.4;
			const r = (0.45 + (i % 9) * 0.21) * Math.sqrt(age);
			sprite.position.copy(to);
			sprite.position.x += Math.cos(angle) * r;
			sprite.position.y += Math.sin(angle) * r - age * age * 0.8;
			sprite.position.z += Math.sin(i * 4) * r;
			sprite.scale.setScalar(age > 0 ? 0.24 * (1 - age) : 0);
		});
	}
	return { root, draw, dispose: () => map.dispose() };
}
