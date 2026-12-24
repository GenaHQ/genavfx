// Studio preview canvas with drag-and-drop import and camera controls.
import {
	Camera,
	Crosshair,
	Maximize,
	Minimize,
	Minus,
	Plus,
} from "lucide-react";
import type { RefObject } from "react";
import { download } from "./download-file";
import type { LibraryEffect } from "./library-effects";
import type { Player } from "./player";

export function StudioViewport({
	effect,
	canvas,
	player,
	load,
	focus,
	setFocus,
}: {
	effect: LibraryEffect;
	canvas: RefObject<HTMLCanvasElement | null>;
	player: RefObject<Player | null>;
	load: (input: File) => Promise<void>;
	focus: boolean;
	setFocus: (focus: boolean) => void;
}) {
	return (
		<div
			className="viewport"
			role="application"
			aria-label="Preview"
			onDragOver={(e) => e.preventDefault()}
			onDrop={(e) => {
				e.preventDefault();
				const f = e.dataTransfer.files[0];
				if (f) void load(f);
			}}
		>
			<canvas ref={canvas} aria-label={effect.name} />
			<nav className="frame-stage-tools">
				<button
					type="button"
					title="Zoom out"
					onClick={() => player.current?.preview.zoomBy(1 / 1.2)}
				>
					<Minus />
				</button>
				<button
					type="button"
					title="Reset camera"
					onClick={() => player.current?.preview.resetView()}
				>
					<Crosshair />
				</button>
				<button
					type="button"
					title="Zoom in"
					onClick={() => player.current?.preview.zoomBy(1.2)}
				>
					<Plus />
				</button>
				<button
					type="button"
					title="Screenshot"
					onClick={() => {
						player.current?.draw(0);
						if (canvas.current)
							download(`${effect.id}.png`, canvas.current.toDataURL());
					}}
				>
					<Camera />
				</button>
				<button
					type="button"
					title={focus ? "Exit fullscreen preview" : "Fullscreen preview"}
					onClick={() => setFocus(!focus)}
				>
					{focus ? <Minimize /> : <Maximize />}
				</button>
			</nav>
		</div>
	);
}
