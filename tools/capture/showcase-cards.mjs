// Draw the captions and the closing card of the demo video as PNG files.
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";

const [WIDTH, HEIGHT] = [1920, 1080];
/** The colors of the "ink and flame" skin of the Studio. */
const STYLE = `
*{box-sizing:border-box;margin:0}
body{width:${WIDTH}px;height:${HEIGHT}px;color:#eef2f8;overflow:hidden;
	font:600 34px/1.25 "Segoe UI",system-ui,sans-serif}
.caption{position:absolute;left:64px;bottom:64px;display:flex;gap:18px;align-items:baseline;
	padding:16px 28px 18px;border-radius:12px;border-left:8px solid #ff5a00;
	background:rgba(5,9,20,.78)}
.caption b{font-weight:800;color:#ff7a2e}
.title{position:absolute;left:64px;bottom:64px;display:flex;gap:28px;align-items:center;
	padding:22px 40px 22px 22px;border-radius:20px;background:rgba(5,9,20,.82)}
.title img{width:168px;height:168px;border-radius:14px}
.title h1{font-size:60px;font-weight:800;letter-spacing:-.5px}
.title p{color:#9fb0c8}
.end{display:grid;place-content:center;justify-items:center;gap:14px;height:100%;background:var(--ink)}
.end img{width:500px;height:500px}
.end h1{font-size:54px;font-weight:800}
.end .link{font-size:50px;font-weight:800;color:#ff7a2e}
.end p{color:#9fb0c8}`;

const asText = (text) =>
	text.replace(
		/[&<>]/g,
		(c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c],
	);

/**
 * `captions` maps a file name to `[workspace, what it shows]`. Writes them to `folder`
 * with `title.png` for the opening and `end.png` for the closing card, and returns nothing.
 */
export async function drawCards(folder, captions, { tagline, links, facts }) {
	const logo = `data:image/webp;base64,${(await readFile("docs/media/logo.webp")).toString("base64")}`;
	const browser = await chromium.launch({
		channel: process.env.CI ? undefined : "chrome",
	});
	try {
		const page = await browser.newPage({
			viewport: { width: WIDTH, height: HEIGHT },
		});
		const draw = async (name, body, transparent = true) => {
			await page.setContent(`<style>${STYLE}</style>${body}`);
			await page.evaluate(() =>
				Promise.all([...document.images].map((image) => image.decode())),
			);
			await page.screenshot({
				path: `${folder}/${name}.png`,
				omitBackground: transparent,
			});
		};
		for (const [name, [workspace, shows]] of Object.entries(captions))
			await draw(
				name,
				`<div class="caption"><b>${asText(workspace)}</b><span>${asText(shows)}</span></div>`,
			);
		await draw(
			"title",
			`<div class="title"><img src="${logo}"><div><h1>${asText(tagline)}</h1><p>${asText(facts)}</p></div></div>`,
		);
		// The logo is opaque. Its corner gives the color of the card around it.
		await page.setContent(`<img src="${logo}">`);
		const ink = await page.locator("img").evaluate(async (image) => {
			await image.decode();
			const canvas = new OffscreenCanvas(1, 1);
			const context = canvas.getContext("2d");
			context.drawImage(image, 0, 0);
			const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
			return `rgb(${r},${g},${b})`;
		});
		await draw(
			"end",
			`<div class="end" style="--ink:${ink}"><img src="${logo}"><h1>${asText(tagline)}</h1>${links
				.map((link) => `<div class="link">${asText(link)}</div>`)
				.join("")}<p>${asText(facts)}</p></div>`,
			false,
		);
	} finally {
		await browser.close();
	}
}
