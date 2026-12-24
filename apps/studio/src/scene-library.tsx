import { duels } from "@genavfx/three/scenes";
import { Dice5, Layers, Play, Search, Star, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import army from "./previews/ArmyBattle.jpg?inline";
import altar from "./previews/AstralAltar.jpg?inline";
import celestial from "./previews/CelestialCourt.jpg?inline";
import cyber from "./previews/CyberArena.jpg?inline";
import dragon from "./previews/DragonBoss.jpg?inline";
import islands from "./previews/FloatingIslands.jpg?inline";
import lake from "./previews/FrozenLake.jpg?inline";
import hall from "./previews/Hall.jpg?inline";
import meadow from "./previews/Meadow.jpg?inline";
import samurai from "./previews/SamuraiDuel.jpg?inline";

const previews = [
	hall,
	meadow,
	samurai,
	dragon,
	islands,
	cyber,
	lake,
	army,
	celestial,
	altar,
];
const category = "Anime Duels";
const themes = [...new Set(duels.flatMap((scene) => scene.themes))];
const storageKey = "genavfx.scene-favorites";

function readFavorites(): string[] {
	try {
		const data = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
		return Array.isArray(data)
			? data.filter((name) => typeof name === "string")
			: [];
	} catch {
		return [];
	}
}

export function SceneLibrary({
	play,
	close,
}: {
	play: (index: number, act: number) => void;
	close: () => void;
}) {
	const dialog = useRef<HTMLDialogElement>(null);
	const [favorites, setFavorites] = useState(readFavorites);
	const [saved, setSaved] = useState(false);
	const [filter, setFilter] = useState("All scenes");
	const [search, setSearch] = useState("");
	useEffect(() => {
		const node = dialog.current;
		node?.showModal();
		return () => node?.close();
	}, []);

	function toggle(name: string) {
		const next = favorites.includes(name)
			? favorites.filter((item) => item !== name)
			: [...favorites, name];
		setFavorites(next);
		try {
			localStorage.setItem(storageKey, JSON.stringify(next));
		} catch {
			// File URL storage may be disabled.
		}
	}
	const results = duels
		.map((scene, index) => ({ scene, index }))
		.filter(
			({ scene }) =>
				(!saved || favorites.includes(scene.name)) &&
				(filter === "All scenes" ||
					filter === category ||
					scene.themes.includes(filter)) &&
				[category, scene.name, scene.setting, ...scene.themes, ...scene.acts]
					.join(" ")
					.toLowerCase()
					.includes(search.trim().toLowerCase()),
		);
	function random() {
		const pick = results[Math.floor(Math.random() * results.length)];
		if (pick) play(pick.index, 0);
	}

	return (
		<dialog
			ref={dialog}
			className="scene-library"
			aria-labelledby="scene-library-title"
			onCancel={close}
		>
			<h2 id="scene-library-title">
				<Layers />
				Scene library
				<button type="button" aria-label="Close scene library" onClick={close}>
					<X />
				</button>
			</h2>
			<div className="scene-query">
				<label>
					<Search />
					<input
						type="search"
						aria-label="Find a scene"
						placeholder="Find a scene"
						value={search}
						onChange={(event) => setSearch(event.target.value)}
					/>
				</label>
				<select
					aria-label="Scene theme"
					value={filter}
					onChange={(e) => setFilter(e.target.value)}
				>
					<option>All scenes</option>
					<optgroup label="Category">
						<option>{category}</option>
					</optgroup>
					<optgroup label="Theme">
						{themes.map((theme) => (
							<option key={theme} value={theme}>
								{theme} (
								{duels.filter((scene) => scene.themes.includes(theme)).length})
							</option>
						))}
					</optgroup>
				</select>
				<button
					type="button"
					aria-pressed={saved}
					onClick={() => setSaved(!saved)}
				>
					<Star />
					Saved
				</button>
				<button type="button" disabled={!results.length} onClick={random}>
					<Dice5 />
					Random
				</button>
			</div>
			<div className="scene-results">
				<b aria-live="polite">
					{results.length} / {duels.length} scenes
				</b>
				{!results.length && (
					<div className="scene-empty">
						No matching scenes
						<button
							type="button"
							onClick={() => {
								setFilter("All scenes");
								setSaved(false);
								setSearch("");
							}}
						>
							Show all scenes
						</button>
					</div>
				)}
				{results.map(({ scene, index }) => (
					<div className="scene-card" key={scene.name}>
						<div className="scene-cover">
							<img src={previews[index]} alt="" />
							<button
								type="button"
								aria-label={`Save ${scene.name}`}
								aria-pressed={favorites.includes(scene.name)}
								onClick={() => toggle(scene.name)}
							>
								<Star />
							</button>
							<b>
								{category} · {scene.duration.toFixed(1)}s
							</b>
						</div>
						<h3>{scene.name}</h3>
						<div>
							{scene.setting} · {scene.shots} shots
						</div>
						<p>{scene.themes.join(" · ")}</p>
						<div className="scene-start">
							<button
								type="button"
								className="primary"
								onClick={() => play(index, 0)}
							>
								<Play fill="currentColor" />
								Play
							</button>
							<select
								aria-label={`${scene.name} acts`}
								value=""
								onChange={(event) => play(index, Number(event.target.value))}
							>
								<option value="" disabled>
									{scene.acts.length} acts
								</option>
								{scene.acts.map((act, i) => {
									const title = `${i + 1}. ${act}`;
									return (
										<option key={title} value={i}>
											{title}
										</option>
									);
								})}
							</select>
						</div>
					</div>
				))}
			</div>
		</dialog>
	);
}
