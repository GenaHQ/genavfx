import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { PNG } from "pngjs";
import { verifySwing } from "./character-swing.mjs";
import { verifyWeapon } from "./character-weapon.mjs";
import { patient } from "./ci-timeout.mjs";
import { verifyOrbit } from "./orbit.mjs";

// A rigged glTF with Mixamo-style names: one triangle skinned to the hips and a
// clip that turns the upper spine a quarter turn, lifting the right hand.
function riggedModel() {
	const data = Buffer.alloc(136);
	[-0.3, 0, 0, 0.3, 0, 0, 0, 1.8, 0].forEach((v, i) => {
		data.writeFloatLE(v, i * 4);
	});
	for (let i = 0; i < 3; i++) data.writeFloatLE(1, 48 + i * 16);
	data.writeFloatLE(1, 100);
	[0, 0, 0, 1, 0, 0, -Math.SQRT1_2, Math.SQRT1_2].forEach((v, i) => {
		data.writeFloatLE(v, 104 + i * 4);
	});
	const float = 5126;
	return {
		asset: { version: "2.0" },
		scene: 0,
		scenes: [{ nodes: [0, 7] }],
		nodes: [
			{ name: "Armature", children: [1] },
			{ name: "mixamorig:Hips", translation: [0, 1, 0], children: [2, 4] },
			{ name: "mixamorig:Spine2", translation: [0, 0.4, 0], children: [3, 5] },
			{ name: "mixamorig:Head", translation: [0, 0.3, 0] },
			{ name: "mixamorig:LeftFoot", translation: [0.1, -0.95, 0] },
			{ name: "mixamorig:RightHand", translation: [-0.6, 0, 0], children: [6] },
			{ name: "mixamorig:RightHandIndex1", translation: [-0.05, 0, 0] },
			{ name: "Body", mesh: 0, skin: 0 },
		],
		skins: [{ joints: [1, 2, 3, 4, 5, 6] }],
		meshes: [
			{
				primitives: [
					{ attributes: { POSITION: 0, JOINTS_0: 1, WEIGHTS_0: 2 } },
				],
			},
		],
		animations: [
			{
				name: "Wave",
				channels: [{ sampler: 0, target: { node: 2, path: "rotation" } }],
				samplers: [{ input: 3, output: 4, interpolation: "LINEAR" }],
			},
		],
		buffers: [
			{
				byteLength: data.length,
				uri: `data:application/octet-stream;base64,${data.toString("base64")}`,
			},
		],
		bufferViews: [
			{ buffer: 0, byteOffset: 0, byteLength: 36 },
			{ buffer: 0, byteOffset: 36, byteLength: 12 },
			{ buffer: 0, byteOffset: 48, byteLength: 48 },
			{ buffer: 0, byteOffset: 96, byteLength: 8 },
			{ buffer: 0, byteOffset: 104, byteLength: 32 },
		],
		accessors: [
			{
				bufferView: 0,
				componentType: float,
				count: 3,
				type: "VEC3",
				min: [-0.3, 0, 0],
				max: [0.3, 1.8, 0],
			},
			{ bufferView: 1, componentType: 5121, count: 3, type: "VEC4" },
			{ bufferView: 2, componentType: float, count: 3, type: "VEC4" },
			{
				bufferView: 3,
				componentType: float,
				count: 2,
				type: "SCALAR",
				min: [0],
				max: [1],
			},
			{ bufferView: 4, componentType: float, count: 2, type: "VEC4" },
		],
	};
}
const encode = (model) => {
	const text = JSON.stringify(model);
	return Buffer.from(text.padEnd(Math.ceil(text.length / 4) * 4));
};
const container = (json) =>
	Buffer.concat([
		Buffer.from(
			new Uint32Array([
				0x46546c67,
				2,
				json.length + 20,
				json.length,
				0x4e4f534a,
			]).buffer,
		),
		json,
	]);

const sampleAnchors = [
	"Right hand",
	"Left hand",
	"Head",
	"Chest",
	"Hips",
	"Right foot",
	"Left foot",
];
const sampleClips = ["Idle", "Cast", "Slash", "Walk"];
const browser = await chromium.launch({
	channel: process.env.CI ? undefined : "chrome",
	args: ["--enable-unsafe-swiftshader"],
});
try {
	const page = await browser.newPage({
		viewport: { width: 1280, height: 800 },
	});
	page.setDefaultTimeout(patient(12000));
	const errors = [];
	page.on("console", (m) => {
		if (m.type() === "error") {
			console.error(m.text());
			errors.push(m.text());
		}
	});
	page.on("pageerror", (e) => {
		console.error(e);
		errors.push(String(e));
	});
	await mkdir("test-results/character", { recursive: true });
	await page.goto(
		new URL("../apps/studio/dist/GenaVFX-Character.html", import.meta.url).href,
	);
	await page.waitForFunction(
		() =>
			document.querySelector("#bone")?.textContent ||
			document.querySelector("#notice")?.hidden === false,
	);
	const noError = async () =>
		assert.equal(
			await page.locator("#notice").isVisible(),
			false,
			await page.locator("#notice").innerText(),
		);
	await noError();
	const list = (id) => page.locator(`#${id} option`).allInnerTexts();
	assert.deepEqual(await list("anchor"), sampleAnchors);
	assert.deepEqual(await list("clip"), sampleClips);
	assert.equal((await list("effect")).length, 30);
	assert.equal(await page.locator("#effect").inputValue(), "Ember Arc");
	assert.equal(await page.locator("#bone").innerText(), "mixamorigRightHand");

	// Scrubbing pauses, so every capture below is a pure function of its inputs.
	const frame = async (anchor, time) => {
		await page.locator("#anchor").selectOption(anchor);
		await page.locator("#time").evaluate((el, time) => {
			el.value = time;
			el.dispatchEvent(new Event("input", { bubbles: true }));
		}, time);
		return PNG.sync.read(await page.locator("canvas").screenshot());
	};
	// The additive effect is the only thing that differs between two anchors at
	// one time. Return the centre of the pixels it brightens at `anchor`.
	const effectAt = async (anchor, other, time) => {
		const dark = await frame(other, time);
		const lit = await frame(anchor, time);
		let count = 0,
			x = 0,
			y = 0;
		for (let i = 0; i < lit.data.length; i += 4) {
			const gain =
				lit.data[i] +
				lit.data[i + 1] +
				lit.data[i + 2] -
				dark.data[i] -
				dark.data[i + 1] -
				dark.data[i + 2];
			if (gain < 45) continue;
			count++;
			x += (i / 4) % lit.width;
			y += Math.floor(i / 4 / lit.width);
		}
		assert(count > 150, `${anchor} effect is not visible (${count} pixels)`);
		return { x: x / count, y: y / count, height: lit.height };
	};

	const head = await effectAt("Head", "Left foot", 0.6);
	const foot = await effectAt("Left foot", "Head", 0.6);
	assert(head.y < foot.y - head.height * 0.25, "Head is above the foot");
	// The character faces the camera, so its right hand is on the viewer's left.
	const right = await effectAt("Right hand", "Left hand", 0.6);
	const left = await effectAt("Left hand", "Right hand", 0.6);
	assert(right.x < left.x - 40, "Right hand is left of the left hand");
	await page.screenshot({ path: "test-results/character/sample.png" });

	// Cast swings the right arm up from the knee. The effect travels with it.
	await page.locator("#clip").selectOption("Cast");
	const lowered = await effectAt("Right hand", "Left foot", 1);
	const raised = await effectAt("Right hand", "Left foot", 1.2);
	assert(raised.y < lowered.y - raised.height * 0.05, "Effect follows the arm");
	// The capture shows the arm at full reach. The README images use it.
	await frame("Right hand", 2.6);
	await page.screenshot({ path: "test-results/character/cast.png" });

	await page.locator("#effect").selectOption("Frost Needle");
	assert.equal(await page.locator("#play").getAttribute("aria-label"), "Play");
	await verifyOrbit(page, "character/orbit");

	const model = riggedModel();
	for (const [name, buffer] of [
		["hero.gltf", encode(model)],
		["hero.glb", container(encode(model))],
	]) {
		await page
			.locator("#model")
			.setInputFiles({ name, buffer, mimeType: "application/octet-stream" });
		await page.locator("#reset").waitFor();
		await noError();
		assert.deepEqual(await list("anchor"), [
			"Right hand",
			"Head",
			"Chest",
			"Hips",
			"Left foot",
		]);
		assert.deepEqual(await list("clip"), ["Wave"]);
		const names = [];
		for (const anchor of await list("anchor")) {
			await page.locator("#anchor").selectOption(anchor);
			names.push(await page.locator("#bone").innerText());
		}
		assert.deepEqual(names, [
			"mixamorigRightHand",
			"mixamorigHead",
			"mixamorigSpine2",
			"mixamorigHips",
			"mixamorigLeftFoot",
		]);
		// The file's own clip lifts the hand above the shoulder.
		const before = await effectAt("Right hand", "Left foot", 0);
		const after = await effectAt("Right hand", "Left foot", 1);
		assert(after.y < before.y - after.height * 0.05, "Effect follows the clip");
		if (name === "hero.glb")
			await page.screenshot({ path: "test-results/character/imported.png" });

		// Rejected files leave the current character in place.
		const unrigged = structuredClone(model);
		delete unrigged.skins;
		delete unrigged.animations;
		delete unrigged.nodes[7].skin;
		const external = structuredClone(model);
		external.buffers[0].uri = "external.bin";
		for (const [broken, message] of [
			[unrigged, /no skeleton/],
			[external, /self-contained/],
		]) {
			await page.locator("#model").setInputFiles({
				name: "broken.gltf",
				buffer: Buffer.from(JSON.stringify(broken)),
				mimeType: "application/octet-stream",
			});
			await page.locator("#notice").waitFor();
			assert.match(await page.locator("#notice").innerText(), message);
			assert.deepEqual(await list("clip"), ["Wave"]);
		}
		// A file may give two clips one name. The list shows it once and drops it
		// with the model.
		const twins = structuredClone(model);
		twins.animations[0].name = "mixamo.com";
		twins.animations.push(twins.animations[0]);
		await page.locator("#model").setInputFiles({
			name: "twins.gltf",
			buffer: Buffer.from(JSON.stringify(twins)),
			mimeType: "application/octet-stream",
		});
		await page
			.locator("#clip option", { hasText: "mixamo.com" })
			.first()
			.waitFor({ state: "attached" });
		assert.deepEqual(await list("clip"), ["mixamo.com"]);
		// The bundled file is parsed again, so the page swaps back a moment later.
		await page.locator("#reset").click();
		await page.locator("#reset").waitFor({ state: "hidden" });
		await noError();
		assert.deepEqual(await list("anchor"), sampleAnchors);
		assert.deepEqual(await list("clip"), sampleClips);
	}
	await verifySwing(page, { noError });
	await verifyWeapon(page, {
		effectAt,
		list,
		noError,
		sampleAnchors,
		rigged: riggedModel(),
	});
	assert.deepEqual(errors, []);
} finally {
	await browser.close();
}
