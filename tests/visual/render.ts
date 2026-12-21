import { createRuntime, type Effect } from "../../packages/core/src";
import { createPreview } from "../../packages/pixi/src";
import { Preview } from "../../packages/three/src";

export async function frames(effects: Effect[], times: number[]) {
	const runtime = await createRuntime();
	const canvas = () =>
		Object.assign(document.createElement("canvas"), {
			width: 384,
			height: 320,
		});
	const a = canvas(),
		b = canvas();
	const three = new Preview(a);
	const pixi = await createPreview(b);
	const output = [];
	try {
		for (const e of effects) {
			const def = runtime.compileEffect(e);
			const id = runtime.spawnEffect(def);
			for (const t of times) {
				runtime.seek(t);
				// Frame a 7.5 by 6.25 world window through both 6 by 5 preview cameras.
				const data = runtime.getRenderPackets().slice();
				for (let i = 0; i < data.length; i += 10) {
					for (let c = 0; c < 4; c++) data[i + c] *= 0.8;
				}
				if (!data.every(Number.isFinite)) throw Error("Non-finite packet");
				three.render(data);
				pixi.render(data);
				output.push({ id: e.id, t, three: a.toDataURL(), pixi: b.toDataURL() });
			}
			runtime.destroyEffect(id);
			runtime.releaseEffect(def);
			runtime.updateRuntime(0);
			pixi.render(runtime.getRenderPackets());
			const probe = canvas().getContext("2d");
			probe?.drawImage(b, 0, 0);
			if (probe?.getImageData(0, 0, 384, 320).data.some((x) => x !== 0))
				throw Error("Stale Pixi frame");
		}
		return output;
	} finally {
		pixi.dispose();
		three.dispose();
		runtime.disposeRuntime();
	}
}
