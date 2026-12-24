import { expect, test } from "bun:test";
import { GlowPulse } from "../../packages/three/src/glow-pulse";

// The workspace root has no Three.js of its own.
const { BoxGeometry, Color, Group, Mesh, MeshStandardMaterial } = (await import(
	Bun.resolveSync("three", `${import.meta.dir}/../../packages/three/src`)
)) as typeof import("three");

test("a glow leaves shared materials alone and restores the originals", () => {
	const shared = new MeshStandardMaterial({ emissive: "#200000" });
	const geometry = new BoxGeometry();
	const lit = new Mesh(geometry, shared);
	const other = new Mesh(geometry, shared);
	const group = new Group().add(lit);
	const glow = new GlowPulse(group, {
		color: "#ffffff",
		intensity: 1,
		frequency: 1,
		duration: 2,
	});
	expect(glow.update(0.5)).toBe(true);
	expect(lit.material).not.toBe(shared);
	expect(lit.material.emissive.g).toBeCloseTo(1);
	expect(other.material).toBe(shared);
	expect(shared.emissive.equals(new Color("#200000"))).toBe(true);
	expect(glow.update(1.6)).toBe(false);
	expect(lit.material).toBe(shared);
	expect(glow.update(1)).toBe(false);
});

test("a material assigned by the host meanwhile is kept", () => {
	const mesh = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
	const glow = new GlowPulse(mesh);
	const next = new MeshStandardMaterial();
	mesh.material = next;
	glow.dispose();
	glow.dispose();
	expect(mesh.material).toBe(next);
});
