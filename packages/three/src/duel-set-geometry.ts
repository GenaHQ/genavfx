import * as THREE from "three";

// Bake static set pieces into one indexed mesh per material.
export class Masonry {
	private positions: number[] = [];
	private colors: number[] = [];
	private indices: number[] = [];
	private seed = 142;
	random() {
		this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
		return this.seed / 4294967296;
	}

	add(
		shape: THREE.BufferGeometry,
		tint: number,
		x: number,
		y: number,
		z: number,
		brightness = 1,
	) {
		const base = this.positions.length / 3;
		const color = new THREE.Color(tint).multiplyScalar(brightness);
		const p = shape.getAttribute("position");
		for (let i = 0; i < p.count; i++) {
			this.positions.push(x + p.getX(i), y + p.getY(i), z + p.getZ(i));
			this.colors.push(color.r, color.g, color.b);
		}
		const faces = shape.index;
		for (let i = 0; i < (faces?.count ?? p.count); i++)
			this.indices.push(base + (faces?.getX(i) ?? i));
		shape.dispose();
	}

	box(
		tint: number,
		x: number,
		y: number,
		z: number,
		w: number,
		h: number,
		d: number,
		angle = 0,
		brightness = 1,
	) {
		this.add(
			new THREE.BoxGeometry(w, h, d).rotateZ(angle),
			tint,
			x,
			y,
			z,
			brightness,
		);
	}

	column(
		tint: number,
		x: number,
		y: number,
		z: number,
		r: number,
		h: number,
		top = r,
	) {
		this.add(new THREE.CylinderGeometry(top, r, h, 12), tint, x, y, z);
	}

	mesh(glow: boolean) {
		const geometry = new THREE.BufferGeometry();
		geometry.setAttribute(
			"position",
			new THREE.Float32BufferAttribute(this.positions, 3),
		);
		geometry.setAttribute(
			"color",
			new THREE.Float32BufferAttribute(this.colors, 3),
		);
		geometry.setIndex(this.indices);
		geometry.computeVertexNormals();
		const material = glow
			? new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })
			: new THREE.MeshPhongMaterial({
					vertexColors: true,
					specular: 0x13151f,
					shininess: 26,
				});
		return new THREE.Mesh(geometry, material);
	}
}
