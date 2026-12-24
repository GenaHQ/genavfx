// Controls that several workspaces share: the play button of every deck and the
// button that reads a model file.
import { Pause, Play } from "lucide-react";
import type { ReactNode } from "react";

export function PlayButton({
	id,
	playing,
	disabled,
	toggle,
}: {
	id?: string;
	playing: boolean;
	disabled?: boolean;
	toggle: () => void;
}) {
	const label = playing ? "Pause" : "Play";
	return (
		<button
			type="button"
			id={id}
			className="play"
			title={label}
			aria-label={label}
			disabled={disabled}
			onClick={toggle}
		>
			{playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
		</button>
	);
}

/** A button over an invisible file input. The same file can be chosen twice. */
export function ModelFile({
	id,
	hidden,
	read,
	children,
}: {
	id: string;
	hidden?: boolean;
	read: (file: File) => void;
	children: ReactNode;
}) {
	return (
		<label className="file" hidden={hidden}>
			{children}
			<input
				id={id}
				type="file"
				accept=".glb,.gltf"
				onChange={(e) => {
					const file = e.target.files?.[0];
					e.target.value = "";
					if (file) read(file);
				}}
			/>
		</label>
	);
}
