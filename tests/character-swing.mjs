import assert from "node:assert/strict";
import { PNG } from "pngjs";
import { bladeFile } from "./character-weapon.mjs";

/**
 * Check the Trigger controls on the sample character, whose Cast clip raises
 * the right arm once and lowers it again. Starts and ends with the effect
 * playing all the time, the Idle clip and no weapon.
 */
export async function verifySwing(page, { noError }) {
	const value = (id) => page.locator(`#${id}`).inputValue();
	const choose = (id, option) => page.locator(`#${id}`).selectOption(option);
	const slide = (id, number) =>
		page.locator(`#${id}`).evaluate((el, number) => {
			el.value = number;
			el.dispatchEvent(new Event("input"));
		}, number);
	const shot = async () =>
		PNG.sync.read(await page.locator("canvas").screenshot());
	// The panel lies over the right of the canvas and its sliders move, so only
	// the pixels to its left are compared.
	const edge = Math.floor(
		(await page.locator("aside").boundingBox()).x -
			(await page.locator("canvas").boundingBox()).x,
	);
	// Pixels that `lit` brightens over `dark`, and their centre.
	const gain = (dark, lit) => {
		let count = 0,
			y = 0;
		for (let i = 0; i < lit.data.length; i += 4) {
			if ((i / 4) % lit.width >= edge) continue;
			const more =
				lit.data[i] +
				lit.data[i + 1] +
				lit.data[i + 2] -
				dark.data[i] -
				dark.data[i + 1] -
				dark.data[i + 2];
			if (more < 45) continue;
			count++;
			y += Math.floor(i / 4 / lit.width);
		}
		return { count, y: y / count, height: lit.height };
	};
	// What the effect adds at `time` when a swing needs `speed` units a second.
	// The comparison frame uses a speed that nothing in these clips reaches.
	const effect = async (time, speed) => {
		await slide("swing-speed", 8);
		await slide("time", time);
		const dark = await shot();
		await slide("swing-speed", speed);
		return gain(dark, await shot());
	};
	const shown = async (time, speed, why) => {
		const found = await effect(time, speed);
		assert(found.count > 150, `${why} (${found.count} pixels)`);
		return found;
	};
	const hidden = async (time, speed, why) => {
		const { count } = await effect(time, speed);
		assert(count < 20, `${why} (${count} pixels)`);
	};

	const before = await value("effect");
	assert.deepEqual(await page.locator("#trigger option").allInnerTexts(), [
		"Always",
		"On swing",
	]);
	assert.equal(await value("trigger"), "Always");
	assert.equal(await value("swing-speed"), "3");
	assert.equal(await page.locator("#swing").isVisible(), false);

	// One pass of Piercing Thrust lasts 0.9 s, well inside the 2.4 s clip.
	await choose("effect", "Piercing Thrust");
	await choose("anchor", "Right hand");
	await slide("time", 0.5);
	const always = await shot();
	await choose("trigger", "On swing");
	assert.equal(await page.locator("#swing").isVisible(), true);
	await slide("swing-speed", 0.5);
	await slide("time", 0.5);
	assert(
		gain(await shot(), always).count > 150,
		"A hand at rest shows the effect only when it plays all the time",
	);

	// The bare hand peaks below 3 units a second and passes 2 only on the way up.
	await choose("clip", "Cast");
	await hidden(0.9, 3, "The hand never swings at the starting speed");
	await shown(0.9, 2, "A slower speed catches the raised hand");
	await hidden(0.2, 2, "No effect before the swing");
	await hidden(1.8, 2, "No effect once its pass is over");

	// A held weapon waits for a swing, and its tip moves faster than the hand.
	await page.locator("#weapon").setInputFiles(bladeFile());
	await page.locator("#unequip").waitFor();
	await noError();
	assert.equal(await value("trigger"), "On swing");
	assert.equal(await value("anchor"), "Weapon tip");
	assert.equal(await value("clip"), "Cast");
	await hidden(0.2, 3, "No effect before the weapon swings");
	const early = await shown(0.6, 3, "The swing starts the effect at the tip");
	await page.screenshot({ path: "test-results/character/swing.png" });
	const late = await shown(1.3, 3, "The effect lasts for its pass");
	assert(
		late.y < early.y - late.height * 0.05,
		"The effect rises with the weapon during its pass",
	);
	await hidden(1.8, 3, "Lowering the arm is too slow to count");
	await shown(1.8, 2, "A slower speed also counts the way down");
	// The scan follows the grip: the other hand does not move in this clip.
	await choose("hand", "Left hand");
	await hidden(0.6, 3, "A weapon in the resting hand never swings");
	// The page keeps the chosen hand for the next weapon.
	await choose("hand", "Right hand");

	await page.locator("#unequip").click();
	await noError();
	await slide("swing-speed", 3);
	await choose("trigger", "Always");
	assert.equal(await page.locator("#swing").isVisible(), false);
	await choose("clip", "Idle");
	await choose("effect", before);
}
