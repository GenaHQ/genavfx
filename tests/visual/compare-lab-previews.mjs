import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { PNG } from "pngjs";

const dir = "test-results/quality";
const views = ["front", "side", "high"];
const files = {};
for (const view of views) {
	const pair = await Promise.all(
		["before", "after"].map((stage) => readFile(`${dir}/${stage}/${view}.png`)),
	);
	const [before, after] = pair.map((data) => PNG.sync.read(data));
	assert.equal(before.width, after.width);
	assert.equal(before.height, after.height);
	const sheet = new PNG({ width: before.width, height: before.height * 2 });
	for (let i = 0; i < 5; i++)
		for (const [j, source] of [before, after].entries()) {
			PNG.bitblt(source, sheet, 0, i * 332, 1800, 332, 0, (i * 2 + j) * 332);
		}
	await writeFile(`${dir}/${view}-pairs.png`, PNG.sync.write(sheet));
	files[view] = pair.map((data) => data.toString("base64"));
}
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>GenaVFX · Showcase comparison</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#090c14;color:#eef6ff;font:15px system-ui}main{max-width:1280px;margin:auto;padding:1.1vw 3vw}header,nav,section{display:flex;align-items:center;gap:14px;flex-wrap:wrap}header{justify-content:space-between}h1{margin:8px 0;font-size:clamp(21px,3vw,34px);letter-spacing:-.035em}b{color:#89e4ff}select,button{background:#182131;border:1px solid #30465f;color:inherit;padding:10px 16px;border-radius:7px;font:inherit}button{cursor:pointer}button[aria-pressed=true]{color:#98edff;background:#143844;border-color:#5edbff}figure{margin:0;flex:1;min-width:min(300px,100%)}canvas{display:block;width:100%;max-height:calc(100dvh - 275px);object-fit:contain;background:#080b16;border-radius:10px}figcaption{margin:6px 0 8px;color:#bfcce2}section{margin-bottom:18px}nav{margin:10px 0}output{margin-left:auto;color:#8ce3ff}small{color:#a5b1cc}
</style><main><header><h1><b>GenaVFX</b> · Showcase comparison</h1>
<select aria-label="Showcase"><option>Solar Rupture</option><option>Glacial Judgment</option><option>Tempest Fang</option><option>Astral Singularity</option><option>Celestial Rebirth</option></select></header>
<nav aria-label="Camera"><button>Front</button><button>Side</button><button>High</button></nav>
<section><figure><figcaption>Before</figcaption><canvas width="360" height="302"></canvas></figure>
<figure><figcaption>After</figcaption><canvas width="360" height="302"></canvas></figure></section>
<nav aria-label="Time"><button>10%</button><button>30%</button><button>50%</button><button>70%</button><button>90%</button><output></output></nav>
<small>Five seconds per effect · Same camera and time on both sides · Chrome WebGL2</small></main>
<script>
const sheets=Object.values(${JSON.stringify(files)}).map(pair=>pair.map(src=>{const im=new Image();im.src="data:image/png;base64,"+src;return im}))
const select=document.querySelector("select"), buttons=[...document.querySelectorAll("button")]
let angle=0,step=2,revision=0
async function update(){
 const ticket=++revision
 const pair=sheets[angle]
 await Promise.all(pair.map(im=>im.decode()))
 if(ticket!==revision)return
 buttons.forEach((b,i)=>b.setAttribute("aria-pressed",String(i===angle||i===step+3)))
 document.querySelectorAll("canvas").forEach((c,i)=>c.getContext("2d").drawImage(pair[i],step*360,select.selectedIndex*332,360,302,0,0,360,302))
 document.querySelector("output").textContent=(step+.5)+" s"
}
buttons.forEach((b,i)=>b.onclick=()=>{if(i<3)angle=i;else step=i-3;update()})
select.onchange=update
update()
</script></html>`;
await writeFile(`${dir}/comparison.html`, html);
