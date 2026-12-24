// Inspector form for editing the properties of the selected Lab layer.
import type { Layer } from "@genavfx/core";
import { useEffect, useRef } from "react";

/** Number field that keeps what is typed until it is valid, and follows the
 * layer when a handle or an undo changes it. */
function NumberField({
	name,
	value,
	change,
	min,
	max,
	step = "any",
}: {
	name: string;
	value: number;
	change: (n: number) => void;
	min: number;
	max: number;
	step?: number | "any";
}) {
	const field = useRef<HTMLInputElement>(null);
	useEffect(() => {
		const input = field.current;
		if (input && input !== document.activeElement) input.value = String(value);
	}, [value]);
	return (
		<input
			ref={field}
			type="number"
			id={`lab-${name.replace(" ", "-")}`}
			aria-label={name}
			required
			defaultValue={value}
			{...{ min, max, step }}
			onChange={(e) => {
				if (e.target.validity.valid) change(e.target.valueAsNumber);
			}}
			onBlur={(e) => {
				e.target.value = String(value);
			}}
			onKeyDown={(e) => {
				if (e.key === "Enter") e.currentTarget.blur();
			}}
		/>
	);
}

export function Properties({
	layer,
	edit,
}: {
	layer: Layer;
	edit: (changes: Partial<Layer>) => void;
}) {
	function numeric(
		name: string,
		value: number,
		change: (n: number) => void,
		min: number,
		max: number,
		step: number | "any" = "any",
	) {
		return (
			<NumberField key={name} {...{ name, value, change, min, max, step }} />
		);
	}
	function choice(key: "motion" | "quality" | "curve", options: string[]) {
		return (
			<label key={key}>
				{key[0].toUpperCase() + key.slice(1)}
				<select
					aria-label={key}
					value={layer[key]}
					onChange={(e) => edit({ [key]: e.target.value })}
				>
					{options.map((o) => (
						<option key={o}>{o}</option>
					))}
				</select>
			</label>
		);
	}
	return (
		<div className="lab-properties">
			<div className="lab-fields">
				<div
					className="lab-gradient"
					style={{
						background: `linear-gradient(to right,${layer.color},${layer.endColor})`,
					}}
				/>
				{(["color", "endColor"] as const).map((key, i) => (
					<label key={key}>
						{i ? "End color" : "Color"}
						<span className="swatch">
							<input
								type="color"
								aria-label={i ? "End color" : "Color"}
								value={layer[key]}
								onChange={(e) => edit({ [key]: e.target.value })}
							/>
							{layer[key]}
						</span>
					</label>
				))}
				<label htmlFor="lab-Opacity">
					Opacity
					{numeric(
						"Opacity",
						layer.opacity,
						(opacity) => edit({ opacity }),
						0,
						1,
					)}
				</label>
				<label htmlFor="lab-Seed">
					Seed
					{numeric(
						"Seed",
						layer.seed,
						(seed) => edit({ seed }),
						0,
						4294967295,
						1,
					)}
				</label>
				<label htmlFor="lab-Count">
					Count
					{numeric("Count", layer.count, (count) => edit({ count }), 1, 512, 1)}
				</label>
				{choice("quality", ["low", "medium", "high", "ultra"])}
			</div>
			<div className="lab-fields">
				<label htmlFor="lab-Delay">
					Delay (s)
					{numeric("Delay", layer.delay, (delay) => edit({ delay }), 0, 60)}
				</label>
				<label htmlFor="lab-Duration">
					Duration (s)
					{numeric(
						"Duration",
						layer.duration,
						(duration) => edit({ duration }),
						0.01,
						60,
					)}
				</label>
				{choice("curve", ["linear", "easeIn", "easeOut", "smooth"])}
				{choice("motion", ["out", "in"])}
			</div>
			<div className="lab-fields">
				{(["position", "rotation", "scale"] as const).map((key) => (
					<div key={key}>
						{key}
						{key === "rotation" ? " (rad)" : ""}
						<div className="lab-row">
							{["X", "Y", "Z"].map((axis, i) => (
								<label key={axis} htmlFor={`lab-${key}-${axis}`}>
									{axis}
									{numeric(
										`${key} ${axis}`,
										layer[key][i],
										(n) => {
											const vector = [...layer[key]];
											vector[i] = n;
											edit({ [key]: vector });
										},
										key === "scale" ? 0.001 : -1000,
										1000,
									)}
								</label>
							))}
						</div>
					</div>
				))}
			</div>
		</div>
	);
}
