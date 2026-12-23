import { type Camera, Vector3 } from "three";

export interface Hit {
	x: number;
	z: number;
	amount: number;
	kind: "normal" | "ultimate" | "received";
	time: number;
}

// Reuse labels across hits. Replay the simulation clock so pausing also freezes the text.
export function damageLabels(layer: HTMLDivElement) {
	const point = new Vector3();
	const reduced = matchMedia("(prefers-reduced-motion: reduce)");
	const pool: { node: HTMLSpanElement; x: number; y: number }[] = [];
	return (hits: Hit[], time: number, camera: Camera) => {
		if (!hits.length) {
			for (const slot of pool) if (!slot.node.hidden) slot.node.hidden = true;
			return;
		}
		const width = layer.clientWidth,
			height = layer.clientHeight;
		let used = 0;
		for (const hit of hits) {
			const incoming = hit.kind === "received";
			point.set(hit.x, incoming ? 2.45 : 1.65, hit.z).project(camera);
			if (
				Math.abs(point.x) > 1 ||
				Math.abs(point.y) > 1 ||
				Math.abs(point.z) > 1
			)
				continue;
			const age = time - hit.time;
			const x = Math.min(width - 25, Math.max(25, ((1 + point.x) * width) / 2));
			let y = ((1 - point.y) * height) / 2 - (reduced.matches ? 0 : age * 55);
			// Separate simultaneous area hits in screen space, including narrow portrait views.
			for (let i = 0; i < used; i++) {
				const prev = pool[i];
				if (Math.abs(x - prev.x) < 46 && Math.abs(y - prev.y) < 29) {
					y = prev.y - 29;
					i = -1;
				}
			}
			const slot = pool[used] ?? {
				node: layer.appendChild(document.createElement("span")),
				x,
				y,
			};
			pool[used++] = slot;
			slot.x = x;
			slot.y = y;
			const { node } = slot;
			node.hidden = false;
			if (node.dataset.kind !== hit.kind) node.dataset.kind = hit.kind;
			const value = (incoming ? "−" : "") + hit.amount;
			if (node.textContent !== value) node.textContent = value;
			node.style.opacity = String(Math.min(1, Math.max(0, (0.85 - age) * 3.6)));
			const scale = reduced.matches ? 1 : 1 + 0.25 * Math.max(0, 1 - age * 5);
			node.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%) scale(${scale})`;
		}
		for (let i = used; i < pool.length; i++) pool[i].node.hidden = true;
	};
}
