// Draws particle documents at chosen moments, seen from a camera that keeps meters comparable.
import {
	AmbientLight,
	Color,
	CylinderGeometry,
	DirectionalLight,
	Mesh,
	MeshStandardMaterial,
	PerspectiveCamera,
	Scene,
	WebGLRenderer,
} from "three";
import {
	createParticleStage,
	type ParticleDocument,
	type Triple,
} from "../../core/src";
import { ParticleView } from "../src/particles";

/** How to look at one effect. */
export interface Shot {
	document: ParticleDocument;
	/** Seconds after the start. */
	times: number[];
	/** Meters that fit into the height of a picture, and the height of its middle. */
	tall: number;
	middle: number;
	/** Height of the emitter above the ground. */
	above: number;
	/** Angle in radians by which the camera looks down. */
	down: number;
	backdrop: string;
	/** Wind of the stage. */
	wind: Triple;
	/** The emitter flies around at this speed in m/s. */
	speed: number;
	colors?: string[];
	strength?: number;
}

const tile = [440, 380] as const;

/** One row per shot, one column per moment. Returns a JPEG data URL and the most particles of each shot. */
export async function sheet(shots: Shot[]) {
	const stage = await createParticleStage();
	const renderer = new WebGLRenderer({ antialias: true });
	renderer.setSize(...tile);
	const view = new ParticleView();
	const camera = new PerspectiveCamera(30, tile[0] / tile[1], 0.1, 400);
	const sun = new DirectionalLight("#fff3e0", 2.4);
	sun.position.set(-3, 6, 5);
	const floor = new Mesh(
		new CylinderGeometry(1, 1, 0.02, 48),
		new MeshStandardMaterial({ roughness: 0.9 }),
	);
	const scene = new Scene();
	scene.add(new AmbientLight("#dcecff", 1.4), sun, floor, view.object);
	const picture = document.createElement("canvas");
	picture.width = tile[0] * Math.max(...shots.map((s) => s.times.length));
	picture.height = tile[1] * shots.length;
	const pen = picture.getContext("2d") as CanvasRenderingContext2D;
	pen.font = "600 14px system-ui";
	const most: number[] = [];
	for (const [row, shot] of shots.entries()) {
		const night = new Color(shot.backdrop).getHSL({ h: 0, s: 0, l: 0 }).l < 0.4;
		scene.background = new Color(shot.backdrop);
		floor.material.color.set(night ? "#3a4058" : "#d9c08c");
		floor.scale.set(shot.tall * 0.62, 1, shot.tall * 0.62);
		floor.position.y = -0.02;
		const far = shot.tall / 2 / Math.tan((15 * Math.PI) / 180);
		camera.position.set(
			0,
			shot.middle + far * Math.sin(shot.down),
			far * Math.cos(shot.down),
		);
		camera.lookAt(0, shot.middle, 0);
		stage.clear();
		stage.setWind(shot.wind);
		const place = (time: number): Triple => {
			const radius = shot.tall * 0.3;
			const angle = (time * shot.speed) / radius;
			return shot.speed
				? [
						radius * Math.sin(angle),
						shot.above + 0.25 * radius * Math.sin(2 * angle),
						radius * Math.cos(angle) * 0.5,
					]
				: [0, shot.above, 0];
		};
		const effect = stage.play(shot.document, {
			position: place(0),
			seed: 11,
			colors: shot.colors,
			strength: shot.strength,
		});
		let time = 0;
		let peak = 0;
		for (const [column, until] of shot.times.entries()) {
			while (time < until - 1e-4) {
				time += 1 / 60;
				effect.place(place(time));
				stage.update(1 / 60);
				peak = Math.max(peak, stage.getStatistics().particles);
			}
			view.update(stage);
			renderer.render(scene, camera);
			const at = [column * tile[0], row * tile[1]] as const;
			pen.drawImage(renderer.domElement, ...at);
			pen.fillStyle = "#000a";
			pen.fillRect(at[0], at[1], 250, 22);
			pen.fillStyle = "#fff";
			const alive = stage.getStatistics().particles;
			pen.fillText(
				`${shot.document.id}  ${until.toFixed(2)} s  ${alive}`,
				at[0] + 7,
				at[1] + 16,
			);
		}
		most.push(peak);
	}
	const gl = renderer.getContext();
	const info = gl.getExtension("WEBGL_debug_renderer_info");
	const card = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "";
	const url = picture.toDataURL("image/jpeg", 0.86);
	view.dispose();
	floor.geometry.dispose();
	floor.material.dispose();
	renderer.dispose();
	stage.dispose();
	return { url, most, card: String(card) };
}
