import { createParticleStage, type ParticleDocument } from "@genavfx/core";
import { ParticleView } from "@genavfx/three/particles";
import { createDocumentPanel, readable, report } from "./document-panel";
import { $, input, select } from "./dom";
import { type CameraView, createHostScene } from "./host-scene";
import { createInspector } from "./inspector";
import { createPerformanceMeter } from "./performance-meter";
import { createPresetList } from "./preset-list";
import { budget, createPresetPlayer, value } from "./preset-player";
import { createShowcase } from "./showcase";
import { usageExample } from "./usage-example";

// 1. The stage simulates in WebAssembly and the view draws its streams in the host scene.
const host = createHostScene(
	document.querySelector("canvas") as HTMLCanvasElement,
);
const { renderer, scene, camera } = host;
const stage = await createParticleStage();
const view = new ParticleView({ castShadow: true });
scene.add(view.object);

// 2. What can play: one effect on the platform, or the showcase.
const player = createPresetPlayer(stage, host.pivot);
const showcase = createShowcase(scene, stage, (caption) => {
	$("caption").textContent = caption;
});
let mode: "presets" | "showcase" = "presets";
let paused = false;

// 3. The browser and the editors of the current document.
const list = createPresetList(player.documents, choose);
const panel = createDocumentPanel((document) => {
	player.store(document);
	choose(document.id);
});
const inspector = createInspector(
	$("inspector"),
	(draft) => {
		try {
			player.store(draft);
		} catch (error) {
			return readable(error);
		}
		panel.show(draft);
		player.touch();
		refreshUsage();
	},
	() => {
		player.restore();
		choose(player.selected);
	},
	report,
);
function refreshUsage() {
	panel.showUsage(usageExample(player.usage(background())));
}
function choose(id: string) {
	player.select(id);
	const document = player.documents.get(id) as ParticleDocument;
	list.refresh(id);
	panel.show(document);
	inspector.show(document, player.resettable);
	report();
	refreshUsage();
}

// 4. Playback and scene controls.
function pause(next: boolean) {
	paused = next;
	$("pause").textContent = paused ? "Resume" : "Pause";
}
$("play").onclick = () => {
	pause(false);
	player.play();
};
$("restart").onclick = () => {
	pause(false);
	if (mode === "showcase") showcase.start();
	else player.restart();
};
$("pause").onclick = () => pause(!paused);
for (const action of ["stop", "clear"] as const)
	$(action).onclick = () => {
		input("loop").checked = false;
		player[action]();
		refreshUsage();
	};
$("turn").onclick = player.turn;
for (const button of document.querySelectorAll<HTMLElement>("[data-camera]"))
	button.onclick = () => host.look(button.dataset.camera as CameraView);

const background = () =>
	select("backdrop").value === "custom"
		? input("backdrop-color").value
		: select("backdrop").value;
select("backdrop").oninput = input("backdrop-color").oninput = () => {
	input("backdrop-color").hidden = select("backdrop").value !== "custom";
	host.backdrop.set(background());
	refreshUsage();
};
select("quality").onchange = () => {
	const [density, limit] = budget();
	stage.setBudget(density, limit);
	if (mode === "presets") player.touch();
	refreshUsage();
};
const showSeed = () => {
	input("seed").readOnly = !input("fixed-seed").checked;
};
showSeed();
for (const id of ["speed", "strength", "scale"]) {
	const show = () => {
		(input(id).nextElementSibling as HTMLOutputElement).value =
			value(id).toFixed(1);
	};
	input(id).addEventListener("input", show);
	show();
}
for (const id of ["strength", "scale", "tinted", "tint", "fixed-seed", "seed"])
	input(id).addEventListener("input", () => {
		showSeed();
		player.touch();
		refreshUsage();
	});
input("speed").addEventListener("input", refreshUsage);
input("loop").addEventListener("input", refreshUsage);

function setMode(next: typeof mode) {
	if (next === mode) return;
	mode = next;
	document.body.dataset.mode = mode;
	for (const name of ["presets", "showcase"])
		$(`mode-${name}`).setAttribute("aria-pressed", String(name === mode));
	const showing = mode === "showcase";
	$("caption").hidden = !showing;
	host.pivot.visible = !showing;
	pause(false);
	if (showing) {
		player.clear();
		showcase.start();
	} else {
		showcase.stop();
		player.play();
	}
	host.resize();
	// The room needs space above the controls, which are below the canvas on a phone.
	const roomDistance = innerWidth > 860 ? 11.5 : 9.2;
	host.focus(showing ? 0 : 0.5, showing ? roomDistance : 7.6);
}
$("mode-presets").onclick = () => setMode("presets");
$("mode-showcase").onclick = () => setMode("showcase");
choose(player.selected);

// 5. Every frame: advance the stage, copy the streams, render.
const measure = createPerformanceMeter($("stats"));
let previous = performance.now();
renderer.setAnimationLoop((now) => {
	const dt = paused ? 0 : Math.min(0.1, Math.max(0, now - previous) / 1000);
	previous = now;
	const from = performance.now();
	stage.timeScale = value("speed");
	if (mode === "showcase") showcase.update(dt);
	else player.update(dt, now);
	view.update(stage);
	host.orbit.update();
	renderer.render(scene, camera);
	measure(performance.now() - from, stage, renderer);
});

// 6. Stop the loop first, then free Wasm and GPU resources.
addEventListener("pagehide", () => {
	renderer.setAnimationLoop(null);
	stage.dispose();
	view.dispose();
	showcase.dispose();
	host.dispose();
});
