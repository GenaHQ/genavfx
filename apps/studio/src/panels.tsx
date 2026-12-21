import { type Effect, presets } from "@genavfx/core";
import {
	Dices,
	Library,
	Minus,
	Play,
	Plus,
	RotateCcw,
	Search,
	SlidersHorizontal,
} from "lucide-react";
import { useState } from "react";
import { PerformanceDashboard } from "./performance-dashboard";

export function LibraryPanel({
	current,
	images,
	select,
}: {
	current: Effect;
	images: Record<string, string>;
	select: (e: Effect) => void;
}) {
	const [filter, setFilter] = useState("");
	const [category, setCategory] = useState("");
	const matches = presets
		.filter((e) => !category || e.category === category)
		.filter((e) =>
			`${e.name} ${e.category} ${e.metadata?.tags.join(" ") ?? ""}`
				.toLowerCase()
				.includes(filter.toLowerCase()),
		);
	return (
		<aside className="catalog-library">
			<h2>
				<Library />
				Effects
				<small>
					{matches.length} / {presets.length}
				</small>
			</h2>
			<label className="search">
				<Search />
				<input
					type="search"
					placeholder="Search effects"
					aria-label="Search effects"
					value={filter}
					onChange={(e) => setFilter(e.target.value)}
				/>
			</label>
			<select
				aria-label="Category"
				value={category}
				onChange={(e) => setCategory(e.target.value)}
			>
				<option value="">All</option>
				{[...new Set(presets.map((p) => p.category))].map((c) => (
					<option value={c} key={c}>
						{c}
					</option>
				))}
			</select>
			<div className="library">
				{matches.map((effect) => (
					<button
						type="button"
						key={effect.id}
						aria-pressed={effect.id === current.id}
						onClick={() => select(effect)}
					>
						<img src={images[effect.id]} alt="" />
						<span>
							{effect.name}
							<small>
								{effect.category} · {effect.duration}s
							</small>
						</span>
						<Play fill="currentColor" />
					</button>
				))}
			</div>
		</aside>
	);
}

export function SeedControl({ effect, edit }: Pick<Props, "effect" | "edit">) {
	return (
		<div className="row">
			Seed{" "}
			<Numeric
				name="Seed"
				min={0}
				max={4294967295}
				step={1}
				value={effect.seed}
				change={(seed) => edit({ ...effect, seed })}
			/>
			<button
				type="button"
				title="Randomize seed"
				onClick={() =>
					edit({
						...effect,
						seed: crypto.getRandomValues(new Uint32Array(1))[0],
					})
				}
			>
				<Dices /> Roll
			</button>
		</div>
	);
}
function Numeric({
	name,
	value,
	min,
	max,
	step,
	change,
}: {
	name: string;
	value: number;
	min: number;
	max: number;
	step: number;
	change: (n: number) => void;
}) {
	return (
		<input
			type="number"
			key={value}
			aria-label={name}
			min={min}
			max={max}
			step={step}
			defaultValue={value}
			onKeyDown={(e) => {
				if (e.key === "Enter") e.currentTarget.blur();
			}}
			onBlur={(e) => {
				const input = e.target;
				if (input.value !== "" && input.validity.valid)
					change(input.valueAsNumber);
				else input.value = String(value);
			}}
		/>
	);
}

type Props = {
	effect: Effect;
	edit: (effect: Effect) => void;
	double: boolean;
	toggle: () => void;
};
export function Inspector({ effect, edit, double, toggle }: Props) {
	const base = presets.find((p) => p.id === effect.id);
	return (
		<aside className="inspector">
			<h2>
				<SlidersHorizontal />
				Inspector
			</h2>
			<section>
				<h1>{effect.name}</h1>
				<span>{effect.category}</span>
			</section>
			<section>
				<h3>
					Properties
					{base && (
						<button
							type="button"
							title="Reset properties"
							onClick={() => edit(base)}
						>
							<RotateCcw />
						</button>
					)}
				</h3>
				<label>
					Color{" "}
					<span className="swatch">
						<input
							type="color"
							aria-label="Color"
							value={effect.color}
							onChange={(e) => edit({ ...effect, color: e.target.value })}
						/>
						{effect.color.toUpperCase()}
					</span>
				</label>
				{(["Intensity", "Emission"] as const).map((name) => {
					const intensity = name === "Intensity";
					const key = intensity ? "intensity" : "emission";
					const min = intensity ? 0 : 1,
						max = intensity ? 3 : 2000,
						step = intensity ? 0.01 : 1,
						value = effect[key];
					const change = (n: number) => edit({ ...effect, [key]: n });
					return (
						<div key={key}>
							<div className="row">
								{name}
								<Numeric
									{...{ name: `${name} value`, value, min, max, step, change }}
								/>
							</div>
							<input
								aria-label={name}
								type="range"
								{...{ min, max, step, value }}
								onChange={(e) => change(e.target.valueAsNumber)}
							/>
						</div>
					);
				})}
			</section>
			<PerformanceDashboard>
				<button type="button" className="secondary" onClick={toggle}>
					{double ? <Minus /> : <Plus />}
					{double ? "Remove" : "Add"} instance
				</button>
			</PerformanceDashboard>
		</aside>
	);
}
