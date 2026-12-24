import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { group } from "../../../examples/three-combat/src/stage";

// Plate, fabric, edging and light. Use the same colors on both sides of the mantle.
const colors = [
	[0xffbb46, 0x9d182c, 0xffedab, 0xfff18a],
	[0x309ac1, 0x14326d, 0x97e9f8, 0x46ffff],
	[0x683441, 0x9b2018, 0xff8a31, 0xff5320],
	[0xbceafa, 0x2663a4, 0xeaffff, 0x84efff],
	[0x8446d0, 0x31255e, 0xc79dff, 0xe1a6ff],
	[0x1eab96, 0x105268, 0xffcd65, 0x74ffe5],
];

let library: T.Group;
export async function loadArmor(model: string | ArrayBuffer) {
	const loader = new GLTFLoader();
	const asset =
		typeof model === "string"
			? await loader.loadAsync(model)
			: await loader.parseAsync(model, "");
	library = asset.scene;
}
function metal(color: number, metalness = 0.58, roughness = 0.31) {
	return new T.MeshStandardMaterial({
		color,
		metalness,
		roughness,
		side: T.DoubleSide,
	});
}
export function armor(root: T.Group, hero: number) {
	const [base, cloth, edge, light] = colors[hero];
	const plate = metal(base),
		trim = metal(edge, 0.68, 0.23),
		dark = metal(0x171628, 0.26, 0.52);
	const glow = new T.MeshBasicMaterial({ color: light, side: T.DoubleSide });
	const fabric = metal(cloth, 0.04, 0.81),
		steel = metal(0x43506a);
	const materials = new Map<string, T.Material>(
		Object.entries({ plate, edge: trim, light: glow, dark, steel, fabric }),
	);
	function part(parent: T.Object3D, name: string) {
		const node = library.getObjectByName(name)?.clone();
		if (!node) throw Error(`Missing armor mesh ${name}`);
		node.traverse((m) => {
			if (m instanceof T.Mesh) {
				const mat = materials.get(m.material.name);
				if (!mat) throw Error(`Unknown armor material ${m.material.name}`);
				m.material = mat;
			}
		});
		parent.add(node);
		return node;
	}
	const titan = hero === 2;
	const width = titan ? 1.26 : hero >= 3 ? 0.91 : 1;
	const spine = group(root),
		head = group(spine, 0, 0.902);
	part(spine, "cuirass").scale.z = width;
	part(head, "visor");
	part(head, ["plume", "wings", "horns", "hood", "hat", "coronet"][hero]);
	if (hero === 3) {
		const quiver = part(spine, "quiver");
		quiver.position.set(-0.33, 0.245, -0.108);
		quiver.rotation.x = -0.51;
	}
	const mantle = part(spine, "mantle");
	mantle.position.set(-0.228, 0.602, 0);
	mantle.scale.set(1, hero >= 4 ? 1.33 : hero === 0 ? 1.12 : 0.754, width);
	const halo = group(spine, -0.342, 0.932);
	if (hero === 5) part(halo, "nimbus");
	if (hero >= 4) {
		part(spine, "robes");
		part(spine, "stole");
	}
	if (hero === 3) part(spine, "scarf");
	function shoulder(side: number) {
		const node = part(root, "shoulder");
		node.scale.setScalar(titan ? 1.32 : hero >= 3 ? 0.77 : 0.95);
		if (hero === 1 || hero === 2)
			part(node, hero === 1 ? "flight" : "spikes").scale.z = side;
		return node;
	}
	const original = glow.color.clone(),
		white = new T.Color(0xffffff);
	function accents(
		t: number,
		run: number,
		dash: number,
		hurt: number,
		wind: number,
	) {
		mantle.rotation.set(
			0.073 * Math.sin(t * 4),
			0.12 * Math.sin(t * 3.2),
			-0.29 - 0.61 * run - 0.36 * dash - 0.28 * wind + 0.067 * Math.sin(t * 4),
		);
		halo.rotation.x = t * 0.64;
		glow.color.copy(original).lerp(white, hurt);
		for (const mat of [plate, trim, fabric, dark, steel])
			mat.emissive.setRGB(hurt * 0.85, hurt * 0.093, hurt * 0.025);
	}
	return {
		spine,
		head,
		width,
		shoulder,
		plate,
		dark,
		trim,
		glow,
		part,
		accents,
	};
}
