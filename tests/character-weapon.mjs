import assert from "node:assert/strict";
import { PNG } from "pngjs";

// A weapon without a skeleton: two crossed quads one unit tall. It glows magenta
// so that its pixels can be counted whatever the lighting.
function bladeModel() {
	const corners = [
		[-0.05, 0, 0, 0.05, 0, 0, 0.05, 1, 0, -0.05, 0, 0, 0.05, 1, 0, -0.05, 1, 0],
		[0, 0, -0.05, 0, 0, 0.05, 0, 1, 0.05, 0, 0, -0.05, 0, 1, 0.05, 0, 1, -0.05],
	].flat();
	const data = Buffer.alloc(corners.length * 4);
	corners.forEach((value, i) => {
		data.writeFloatLE(value, i * 4);
	});
	return {
		asset: { version: "2.0" },
		scene: 0,
		scenes: [{ nodes: [0] }],
		nodes: [{ name: "Blade", mesh: 0 }],
		meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }] }],
		materials: [
			{
				pbrMetallicRoughness: { baseColorFactor: [0, 0, 0, 1] },
				emissiveFactor: [1, 0, 1],
				doubleSided: true,
			},
		],
		buffers: [
			{
				byteLength: data.length,
				uri: `data:application/octet-stream;base64,${data.toString("base64")}`,
			},
		],
		bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: data.length }],
		accessors: [
			{
				bufferView: 0,
				componentType: 5126,
				count: 12,
				type: "VEC3",
				min: [-0.05, 0, -0.05],
				max: [0.05, 1, 0.05],
			},
		],
	};
}
const file = (name, model) => ({
	name,
	buffer: Buffer.from(JSON.stringify(model)),
	mimeType: "application/octet-stream",
});
/** The generated weapon as an upload. */
export const bladeFile = () => file("blade.gltf", bladeModel());
const sliders = [
	"weapon-size",
	"grip-x",
	"grip-y",
	"grip-z",
	"turn-x",
	"turn-y",
	"turn-z",
];
const length = (v) => Math.hypot(v.x, v.y);
const degreesBetween = (a, b) =>
	(Math.acos((a.x * b.x + a.y * b.y) / (length(a) * length(b))) * 180) /
	Math.PI;

/**
 * Check the Weapon section, starting and ending on the sample character.
 * `effectAt(anchor, other, time)` gives the screen centre of the effect at
 * `anchor`. `rigged` is a character whose only hand is the right one.
 */
export async function verifyWeapon(
	page,
	{ effectAt, list, noError, sampleAnchors, rigged },
) {
	const grip = page.locator("#grip");
	const slide = (id, value) =>
		page.locator(`#${id}`).evaluate((el, value) => {
			el.value = value;
			el.dispatchEvent(new Event("input", { bubbles: true }));
		}, value);
	const equip = async () => {
		await page.locator("#weapon").setInputFiles(bladeFile());
		await page.locator("#unequip").waitFor();
		await noError();
	};
	const rejected = async (name, model, message) => {
		await page.locator(`#${name}`).setInputFiles(file("broken.gltf", model));
		await page.waitForFunction((source) => {
			const notice = document.querySelector("#notice");
			return !notice.hidden && new RegExp(source).test(notice.textContent);
		}, message.source);
	};
	// The effect moves to a foot first, so only the weapon can be magenta.
	const glow = async () => {
		await page.locator("#anchor").selectOption("Left foot");
		const { data } = PNG.sync.read(await page.locator("canvas").screenshot());
		let count = 0;
		for (let i = 0; i < data.length; i += 4)
			if (data[i] > 200 && data[i + 1] < 90 && data[i + 2] > 200) count++;
		return count;
	};
	// Screen offset from a hand to the weapon tip, and where the tip is.
	const reach = async (hand) => {
		const from = await effectAt(hand, "Left foot", 0);
		const tip = await effectAt("Weapon tip", "Left foot", 0);
		return { x: tip.x - from.x, y: tip.y - from.y, tip };
	};

	assert.equal(await grip.isVisible(), false);
	assert((await glow()) < 20, "Nothing is magenta before a weapon is held");

	await equip();
	assert.deepEqual(await list("anchor"), [...sampleAnchors, "Weapon tip"]);
	assert.equal(await page.locator("#anchor").inputValue(), "Weapon tip");
	assert.equal(await page.locator("#bone").innerText(), "blade.gltf");
	assert.deepEqual(await list("hand"), ["Right hand", "Left hand"]);
	const values = [];
	for (const id of sliders)
		values.push(await page.locator(`#${id}`).inputValue());
	assert.deepEqual(values, ["0.9", "0", "-0.8", "0", "0", "0", "0"]);
	assert((await glow()) > 1000, "The weapon is drawn");
	// A new weapon waits for a swing. The checks below need the effect all the time.
	assert.equal(await page.locator("#trigger").inputValue(), "On swing");
	await page.locator("#trigger").selectOption("Always");

	// The tip is the end of the weapon that is farthest from the held point.
	const rest = await reach("Right hand");
	assert(length(rest) > 120, "The tip is away from the hand");
	// The weapon hangs down, so a longer one would reach below the ground.
	await slide("weapon-size", 0.45);
	const halved = length(await reach("Right hand")) / length(rest);
	assert(halved > 0.4 && halved < 0.6, `Size halves the reach (${halved})`);
	await slide("weapon-size", 0.9);
	await slide("turn-z", 90);
	const swing = degreesBetween(rest, await reach("Right hand"));
	assert(swing > 45 && swing < 135, `Turn swings the weapon (${swing})`);
	await slide("turn-z", 0);
	await slide("grip-y", 0.8);
	const flip = degreesBetween(rest, await reach("Right hand"));
	assert(flip > 135, `Holding the other end flips the tip (${flip})`);
	await slide("grip-y", -0.8);

	// The hands hang on either side of the body and the weapon points down.
	await page.locator("#hand").selectOption("Left hand");
	const left = await reach("Left hand");
	assert(left.tip.x > rest.tip.x + 40, "The left hand holds it on the right");
	await page.screenshot({ path: "test-results/character/weapon.png" });
	// The clothes hide part of the weapon in this hand.
	const held = await glow();
	assert(held > 300, `The weapon is drawn in the left hand (${held} pixels)`);
	await page.locator("#anchor").selectOption("Weapon tip");

	// Rejected files leave the held weapon in place.
	const external = bladeModel();
	external.buffers[0].uri = "external.bin";
	const empty = {
		asset: { version: "2.0" },
		scene: 0,
		scenes: [{ nodes: [0] }],
		nodes: [{ name: "Empty" }],
	};
	await rejected("weapon", external, /self-contained/);
	await rejected("weapon", empty, /no measurable size/);
	assert.equal(await page.locator("#bone").innerText(), "blade.gltf");
	assert.equal(await glow(), held, "The weapon is still drawn as before");

	await page.locator("#unequip").click();
	await noError();
	assert.equal(await grip.isVisible(), false);
	assert.deepEqual(await list("anchor"), sampleAnchors);
	assert((await glow()) < 20, "The weapon is gone");

	// The weapon moves to the next character's hand and leaves with the last hand.
	await equip();
	await page.locator("#hand").selectOption("Left hand");
	await page.locator("#model").setInputFiles(file("hero.gltf", rigged));
	await page.locator("#reset").waitFor();
	await noError();
	assert.deepEqual(await list("hand"), ["Right hand"]);
	assert.deepEqual(await list("anchor"), [
		"Right hand",
		"Head",
		"Chest",
		"Hips",
		"Left foot",
		"Weapon tip",
	]);
	assert((await glow()) > 1000, "The weapon is drawn on the new character");
	const handless = structuredClone(rigged);
	handless.nodes[5].name = "mixamorig:RightForeArm";
	await page.locator("#model").setInputFiles(file("handless.gltf", handless));
	await page.waitForFunction(() => document.querySelector("#grip").hidden);
	await noError();
	assert.deepEqual(await list("anchor"), [
		"Head",
		"Chest",
		"Hips",
		"Left foot",
	]);
	await rejected("weapon", bladeModel(), /no hand bone/);
	assert.equal(await grip.isVisible(), false);

	await page.locator("#reset").click();
	await page.locator("#reset").waitFor({ state: "hidden" });
	await noError();
	assert.deepEqual(await list("anchor"), sampleAnchors);
}
