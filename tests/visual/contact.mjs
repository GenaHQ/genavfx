import { readFile, writeFile } from "node:fs/promises";
export async function contact(page, root, effects, native, time) {
	const engines = native ? ["three", "pixi", "wgpu"] : ["three", "pixi"];
	const images = [];
	for (const e of effects)
		for (const key of engines) {
			const png = await readFile(`${root}/${e.id}-${time}-${key}.png`);
			images.push(`data:image/png;base64,${png.toString("base64")}`);
		}
	const url = await page.evaluate(
		async ({ images, names, columns, time }) => {
			const sheet = document.createElement("canvas");
			sheet.width = columns * 392 + 24;
			sheet.height = names.length * 364 + 78;
			const ctx = sheet.getContext("2d");
			ctx.fillStyle = "#141923";
			ctx.fillRect(0, 0, sheet.width, sheet.height);
			ctx.font = "600 20px sans-serif";
			ctx.textAlign = "center";
			for (let i = 0; i < columns; i++) {
				ctx.fillStyle = "#a1dfff";
				ctx.fillText(["Three.js", "PixiJS", "wgpu"][i], 208 + i * 392, 40);
			}
			for (const [i, src] of images.entries()) {
				const x = 16 + (i % columns) * 392,
					y = 60 + Math.floor(i / columns) * 364;
				const image = new Image();
				image.src = src;
				await image.decode();
				ctx.fillStyle = "#070a10";
				ctx.fillRect(x, y, 384, 320);
				ctx.drawImage(image, x, y);
				ctx.fillStyle = "#e1e8ff";
				ctx.font = "16px sans-serif";
				ctx.fillText(
					`${names[Math.floor(i / columns)]}   ·   ${time} s`,
					x + 192,
					y + 346,
				);
			}
			return sheet.toDataURL();
		},
		{
			images,
			names: effects.map((e) => e.name),
			columns: engines.length,
			time,
		},
	);
	await writeFile(
		`${root}/contact.png`,
		Buffer.from(url.split(",")[1], "base64"),
	);
}
