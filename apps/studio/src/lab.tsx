import {
	Composition,
	type DocumentVFX,
	kinds,
	type Layer,
	makeLayer,
} from "@genavfx/core";
import { LabRenderer } from "@genavfx/three";
import {
	Box,
	BoxSelect,
	Download,
	Grid3X3,
	Layers,
	Pause,
	Play,
	Plus,
	RotateCcw,
	SlidersHorizontal,
	Trash2,
	Upload,
	X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { showcases } from "./showcases";
import { WorkspaceNav } from "./workspace-nav";
import "./lab.css";

type View = {
	grid: boolean;
	wireframe: boolean;
	bounds: boolean;
	background: string;
	copies: number;
};
function duration(doc: DocumentVFX) {
	return Math.max(...doc.layers.map((l) => l.delay + l.duration));
}

function layerKey(layers: Layer[], i: number) {
	const kind = layers[i].kind;
	return `${kind}-${layers.slice(0, i).filter((other) => other.kind === kind).length}`;
}

function bandStyle(layer: Layer, total: number) {
	return {
		marginLeft: `${(100 * layer.delay) / total}%`,
		width: `${(100 * layer.duration) / total}%`,
		background: `linear-gradient(to right,${layer.color},${layer.endColor})`,
	};
}

function Preview({
	doc,
	view,
	report,
	revision,
}: {
	revision: number;
	doc: DocumentVFX;
	view: View;
	report: (error: string) => void;
}) {
	const canvas = useRef<HTMLCanvasElement>(null);
	const timeline = useRef<HTMLInputElement>(null);
	const cursor = useRef<HTMLDivElement>(null);
	const readout = useRef<HTMLSpanElement>(null);
	const stats = useRef<HTMLDivElement>(null);
	const [playing, setPlaying] = useState(
		() => !matchMedia("(prefers-reduced-motion: reduce)").matches,
	);
	const clock = useRef({
		playing,
		view,
		revision,
		end: duration(doc),
		time: playing ? 0 : duration(doc) * 0.3,
	});
	const active = useRef<Composition | null>(null);
	const end = duration(doc);
	useEffect(() => {
		clock.current.view = view;
		clock.current.playing = playing;
	}, [view, playing]);
	useEffect(() => {
		try {
			const composition = new Composition(JSON.stringify(doc));
			active.current = composition;
			const state = clock.current;
			state.end = duration(doc);
			state.time =
				state.revision === revision
					? Math.min(state.time, state.end)
					: state.playing
						? 0
						: state.end * 0.3;
			state.revision = revision;
			return () => {
				active.current = null;
				composition.free();
			};
		} catch (error) {
			report(String(error));
		}
	}, [doc, report, revision]);
	useEffect(() => {
		const element = canvas.current;
		if (!element) return;
		let renderer: LabRenderer;
		try {
			renderer = new LabRenderer(element);
		} catch (error) {
			report(String(error));
			return;
		}
		let frame = 0,
			last = performance.now(),
			sample = last,
			frames = 0;
		function draw(now: number) {
			const state = clock.current;
			const dt = Math.max(0, now - last);
			last = now;
			if (
				active.current &&
				timeline.current &&
				readout.current &&
				stats.current
			) {
				if (state.playing) state.time = (state.time + dt / 1000) % state.end;
				timeline.current.value = String(state.time);
				if (cursor.current)
					cursor.current.style.left = `${(100 * state.time) / state.end}%`;
				readout.current.textContent = state.time.toFixed(2);
				try {
					const result = renderer.render(
						active.current.seek(state.time),
						state.time,
						state.view,
					);
					frames++;
					if (now - sample >= 350) {
						stats.current.textContent = `Particles ${result.particles}   Draw calls ${result.calls}   Frame ${((now - sample) / frames).toFixed(1)} ms   Buffers ≈ ${(result.bytes / 1048576).toFixed(2)} MiB`;
						frames = 0;
						sample = now;
					}
				} catch (error) {
					active.current = null;
					report(String(error));
				}
			}
			frame = requestAnimationFrame(draw);
		}
		frame = requestAnimationFrame(draw);
		return () => {
			cancelAnimationFrame(frame);
			renderer.dispose();
		};
	}, [report]);
	return (
		<div className="lab-stage">
			<div className="lab-frame">
				<canvas ref={canvas} aria-label={doc.name} />
				<div
					className="lab-metrics"
					ref={stats}
					title="Estimated geometry, instance and render target memory"
				/>
			</div>
			<div className="lab-timeline">
				<div className="lab-row lab-transport">
					<button
						type="button"
						className="play"
						aria-label={playing ? "Pause" : "Play"}
						onClick={() => setPlaying(!playing)}
					>
						{playing ? <Pause /> : <Play />}
					</button>
					<button
						type="button"
						title="Restart"
						aria-label="Restart"
						onClick={() => {
							clock.current.time = 0;
							setPlaying(true);
						}}
					>
						<RotateCcw />
					</button>
					<code>
						<span className="lab-time" ref={readout} /> / {end.toFixed(2)} s
					</code>
					<h2 title={doc.name}>{doc.name}</h2>
				</div>
				<div className="lab-track-scroll">
					<div className="lab-tracks">
						<div className="lab-scale">
							{[0, 1, 2, 3, 4, 5, 6, 7, 8].map((tick) => (
								<code key={tick}>{((end * tick) / 8).toFixed(2)}</code>
							))}
						</div>
						{doc.layers.map((layer, index) => (
							<div className="lab-band" key={layerKey(doc.layers, index)}>
								<span>{layer.kind}</span>
								<i style={bandStyle(layer, end)} />
							</div>
						))}
						<div className="lab-scrub">
							<div ref={cursor} className="lab-cursor" />
							<input
								type="range"
								ref={timeline}
								aria-label="Time"
								min={0}
								max={end}
								step="any"
								onInput={(e) => {
									setPlaying(false);
									clock.current.time = e.currentTarget.valueAsNumber;
								}}
							/>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}

function Properties({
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
			<input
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
			<h2>
				<SlidersHorizontal />
				{layer.kind}
			</h2>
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

export function Lab() {
	const [doc, setDoc] = useState<DocumentVFX>(showcases[0]);
	const [revision, bump] = useState(0);
	const [index, select] = useState(0);
	const [kind, pick] = useState<Layer["kind"]>(kinds[0]);
	const [error, report] = useState("");
	const [view, setView] = useState<View>({
		grid: true,
		wireframe: false,
		bounds: false,
		background: "#111f27",
		copies: 1,
	});
	const file = useRef<HTMLInputElement>(null);
	const pending = useRef(0);
	const { layers } = doc;
	function open(next: DocumentVFX) {
		pending.current++;
		setDoc(next);
		select(0);
		bump((n) => n + 1);
		report("");
	}
	async function load(input: File) {
		const ticket = ++pending.current;
		try {
			if (input.size > 65536) throw new Error("Composition exceeds 64 KiB");
			const source = await input.text();
			if (ticket !== pending.current) return;
			const parsed = new Composition(source);
			try {
				open(JSON.parse(parsed.serialize()));
			} finally {
				parsed.free();
			}
		} catch (err) {
			if (ticket === pending.current) report(String(err));
		}
	}
	function save() {
		try {
			const data = new Composition(JSON.stringify(doc));
			try {
				const a = document.createElement("a");
				a.href = URL.createObjectURL(
					new Blob([data.serialize()], { type: "application/json" }),
				);
				a.download = `${doc.name}.json`;
				a.click();
				setTimeout(() => URL.revokeObjectURL(a.href), 1000);
			} finally {
				data.free();
			}
		} catch (err) {
			report(String(err));
		}
	}
	const total = duration(doc);
	return (
		<main className="lab">
			<header>
				<WorkspaceNav current="Lab" />
				<div className="grow" />
				<input
					ref={file}
					hidden
					type="file"
					accept=".json"
					onChange={(e) => {
						const f = e.target.files?.[0];
						if (f) void load(f);
						e.target.value = "";
					}}
				/>
				<div className="lab-row lab-files">
					<button
						type="button"
						className="secondary"
						onClick={() => file.current?.click()}
					>
						<Upload />
						Load
					</button>
					<button type="button" className="primary" onClick={save}>
						<Download />
						Save
					</button>
				</div>
			</header>
			<aside>
				<div className="lab-fields">
					<label>
						Showcase
						<select
							aria-label="Showcase"
							value={showcases.includes(doc) ? doc.name : ""}
							onChange={(e) => {
								const next = showcases.find((s) => s.name === e.target.value);
								if (next) open(next);
							}}
						>
							<option disabled value="">
								Showcase
							</option>
							{showcases.map((s) => (
								<option key={s.name}>{s.name}</option>
							))}
						</select>
					</label>
					<label>
						Test alone
						<select
							aria-label="Primitive"
							value={layers.length === 1 ? layers[0].kind : ""}
							onChange={(e) => {
								const chosen = e.target.value as Layer["kind"];
								pick(chosen);
								open({ version: 1, name: chosen, layers: [makeLayer(chosen)] });
							}}
						>
							<option disabled value="">
								Primitive
							</option>
							{kinds.map((k) => (
								<option key={k}>{k}</option>
							))}
						</select>
					</label>
				</div>
				<h2>
					<Layers />
					Layers<small>{layers.length} / 64</small>
				</h2>
				<div className="lab-list">
					{layers.map((l, i) => (
						<button
							type="button"
							key={layerKey(layers, i)}
							aria-pressed={index === i}
							onClick={() => select(i)}
						>
							<code>{String(i + 1).padStart(2, "0")}</code>
							{l.kind}
							<span>
								<i style={bandStyle(l, total)} />
							</span>
						</button>
					))}
				</div>
				<div className="lab-fields">
					<select
						aria-label="Layer type"
						value={kind}
						onChange={(e) => pick(e.target.value as Layer["kind"])}
					>
						{kinds.map((k) => (
							<option key={k}>{k}</option>
						))}
					</select>
					<div className="lab-row">
						<button
							type="button"
							className="secondary"
							disabled={layers.length >= 64}
							onClick={() => {
								setDoc({ ...doc, layers: [...layers, makeLayer(kind)] });
								select(layers.length);
							}}
						>
							<Plus />
							Add layer
						</button>
						<button
							type="button"
							disabled={layers.length === 1}
							onClick={() => {
								setDoc({
									...doc,
									layers: layers.filter((_, i) => i !== index),
								});
								select(Math.max(0, index - 1));
								bump((n) => n + 1);
							}}
						>
							<Trash2 />
							Remove
						</button>
					</div>
				</div>
			</aside>
			<div className="lab-center">
				<div className="lab-row lab-toolbar">
					<button
						type="button"
						title="Grid"
						aria-pressed={view.grid}
						onClick={() => setView({ ...view, grid: !view.grid })}
					>
						<Grid3X3 />
						Grid
					</button>
					<label>
						Background
						<input
							aria-label="Background"
							type="color"
							value={view.background}
							onChange={(e) => setView({ ...view, background: e.target.value })}
						/>
					</label>
					<button
						type="button"
						aria-pressed={view.wireframe}
						onClick={() => setView({ ...view, wireframe: !view.wireframe })}
					>
						<Box /> Wireframe
					</button>
					<button
						type="button"
						aria-pressed={view.bounds}
						onClick={() => setView({ ...view, bounds: !view.bounds })}
					>
						<BoxSelect /> Bounds
					</button>
				</div>
				<Preview revision={revision} doc={doc} view={view} report={report} />
				<div className="lab-help">
					Drag to orbit · Right-drag to pan · Scroll to zoom
				</div>
			</div>
			<aside className="lab-inspector">
				<Properties
					key={`${revision}-${index}`}
					layer={layers[index]}
					edit={(changes) =>
						setDoc({
							...doc,
							layers: layers.map((l, i) =>
								i === index ? { ...l, ...changes } : l,
							),
						})
					}
				/>
			</aside>
			{error && (
				<div role="alert">
					{error}
					<button type="button" aria-label="Dismiss" onClick={() => report("")}>
						<X />
					</button>
				</div>
			)}
		</main>
	);
}
