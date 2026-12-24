import assert from "node:assert/strict";
import { PNG } from "pngjs";

// OrbitControls maps one canvas height of horizontal travel to a full turn.
export async function verifyOrbit(page, name) {
	const canvas = page.locator("canvas").first();
	const box = await canvas.boundingBox();
	const { width, height } = await canvas.evaluate((c) => ({
		width: c.clientWidth,
		height: c.clientHeight,
	}));
	const read = async () =>
		PNG.sync.read(await canvas.screenshot({ animations: "disabled" })).data;
	// The canvas screenshot includes its HTML controls. Start and end on the
	// same patch of arena so hover highlights cannot count as camera drift.
	const x = Math.floor(box.x + width / 3),
		y = Math.floor(box.y + height / 2);
	await page.mouse.move(x, y);
	const start = await read();
	const difference = async () => {
		const frame = await read();
		let sum = 0;
		for (let i = 0; i < frame.length; i += 4)
			sum +=
				Math.abs(frame[i] - start[i]) +
				Math.abs(frame[i + 1] - start[i + 1]) +
				Math.abs(frame[i + 2] - start[i + 2]);
		return sum;
	};
	let moved = 0;
	for (let i = 1; i <= 4; i++) {
		const next = Math.round((height * i) / 4);

		await page.mouse.move(x, y);
		await page.mouse.down();
		await page.mouse.move(x + next - moved, y, { steps: 3 });
		await page.mouse.up();
		await page.mouse.move(x, y);
		moved = next;
		if (i === 2)
			await page.screenshot({ path: `test-results/${name}-reverse.png` });
		const diff = await difference();
		console.log(name, 90 * i, diff);
		if (i < 4) assert(diff > 50000);
		else assert(diff < 50000);
	}
}
