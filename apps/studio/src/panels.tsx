import { type Effect, presets } from "@genavfx/core";
import {
	Dices,
	Library,
	Minus,
	PanelBottomClose,
	PanelRightClose,
	Play,
	Plus,
	RotateCcw,
	Search,
	SlidersHorizontal,
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import {
	library as effects,
	isLayered,
	isSummon,
	type LibraryEffect,
	tags,
} from "./library-effects";
import { PerformanceDashboard } from "./performance-dashboard";

// The effect filmstrip: one header row of filters, then a row of thumbnails
// that scrolls sideways. `children` joins the header row.
export function LibraryPanel({
	current,
	close,
	images,
	select,
	children,
}: {
	current: LibraryEffect;
	close: () => void;
	images: Record<string, string>;
	select: (e: LibraryEffect) => void;
	children?: ReactNode;
}) {
	const [filter, setFilter] = useState("");
	const [category, setCategory] = useState("");
	const strip = useRef<HTMLDivElement>(null);
	const matches = effects
		.filter((e) => !category || e.category === category)
		.filter((e) =>
			`${e.name} ${e.category} ${tags(e).join(" ")}`
				.toLowerCase()
				.includes(filter.toLowerCase()),
		);
	// Random and undo can pick an effect that is scrolled out of the strip. The
	// effect that the page opens with does not scroll it, so that it starts at
	// the first ones.
	const selected = current.id;
	const shown = useRef(selected);
	useEffect(() => {
		if (shown.current === selected) return;
		shown.current = selected;
		strip.current
			?.querySelector(`[data-effect="${CSS.escape(selected)}"]`)
			?.scrollIntoView({ block: "nearest", inline: "nearest" });
	}, [selected]);
	return (
		<aside id="effects-panel" className="frame-tray catalog-library">
			<div className="catalog-library-head">
				<h2>
					<Library />
					Effects
					<small>
						{matches.length} / {effects.length}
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
					<option value="">All categories</option>
					{[...new Set(effects.map((e) => e.category))].map((c) => (
						<option value={c} key={c}>
							{c}
						</option>
					))}
				</select>
				{children}
				<button type="button" title="Hide effects" onClick={close}>
					<PanelBottomClose />
				</button>
			</div>
			{!matches.length && (
				<div className="catalog-empty">
					No matching effects
					<button
						type="button"
						onClick={() => {
							setFilter("");
							setCategory("");
						}}
					>
						Show all effects
					</button>
				</div>
			)}
			<div
				className="library"
				ref={strip}
				// A mouse wheel turns vertically, the strip runs sideways.
				onWheel={(e) => {
					if (!e.shiftKey && Math.abs(e.deltaY) > Math.abs(e.deltaX))
						e.currentTarget.scrollLeft += e.deltaY;
				}}
			>
				{matches.map((effect) => (
					<button
						type="button"
						key={effect.id}
						data-effect={effect.id}
						aria-pressed={effect.id === current.id}
						onClick={() => select(effect)}
					>
						<img src={images[effect.id]} alt="" />
						<span>
							{effect.name}
							<small>
								{effect.category} · {Number(effect.duration.toFixed(2))}s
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
				disabled={isSummon(effect)}
				value={effect.seed}
				change={(seed) => edit({ ...effect, seed })}
			/>
			<button
				type="button"
				title="Randomize seed"
				disabled={isSummon(effect)}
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
	disabled,
	change,
}: {
	name: string;
	value: number;
	min: number;
	max: number;
	step: number;
	disabled?: boolean;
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
			disabled={disabled}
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
	effect: LibraryEffect;
	edit: (effect: LibraryEffect) => void;
	double: boolean;
	toggle: () => void;
};
export function Inspector({
	effect,
	edit,
	double,
	toggle,
	close,
}: Props & { close: () => void }) {
	return (
		<aside id="tuning-panel" className="frame-panel inspector">
			<h2 className="frame-panel-head">
				<SlidersHorizontal />
				Inspector
				<button type="button" title="Hide inspector" onClick={close}>
					<PanelRightClose />
				</button>
			</h2>
			<section>
				<h1>{effect.name}</h1>
				<span>{effect.category}</span>
			</section>
			{isLayered(effect) && <Properties effect={effect} edit={edit} />}
			<PerformanceDashboard>
				<button
					type="button"
					className="secondary"
					disabled={isSummon(effect)}
					onClick={toggle}
				>
					{double ? <Minus /> : <Plus />}
					{double ? "Remove" : "Add"} instance
				</button>
			</PerformanceDashboard>
		</aside>
	);
}

/** Parameters of a layered effect. A particle effect has them per emitter, in its document. */
function Properties({
	effect,
	edit,
}: {
	effect: Effect;
	edit: (effect: Effect) => void;
}) {
	const base = presets.find((p) => p.id === effect.id);
	return (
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
	);
}
