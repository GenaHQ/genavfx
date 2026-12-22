import {
	BowArrow,
	ChevronRight,
	Flame,
	Hammer,
	Heart,
	MoveRight,
	Orbit,
	Pause,
	Shield,
	Sword,
	Swords,
	Wind,
	Zap,
} from "lucide-react";
import { useState } from "react";
import { techniques, ultimateSkills } from "../../../packages/combat/src";
import { useSurvival } from "./survival-session";
import { WorkspaceNav } from "./workspace-nav";
import "./survival.css";

const heroes = [
	["Dawn Knight", "Sword", Sword, 0],
	["Sky Lancer", "Spear", MoveRight, 2],
	["Ember Titan", "Hammer", Hammer, 8],
	["Frost Ranger", "Bow", BowArrow, 5],
	["Storm Sage", "Staff", Zap, 10],
	["Tide Mystic", "Orb", Orbit, 9],
] as const;
const attacks = techniques();
const clock = (t: number) =>
	[Math.floor(t / 60), Math.floor(t % 60)]
		.map((n) => String(n).padStart(2, "0"))
		.join(":");
export function Survival() {
	const [hero, setHero] = useState(0),
		[basic, setBasic] = useState(0),
		[ult, setUlt] = useState(0);
	const {
		canvas,
		frame: f,
		menu,
		paused,
		actions,
	} = useSurvival(hero, basic, ult);
	const act = actions.current;
	const [name, weapon] = heroes[hero];
	const over = f?.state === "victory" || f?.state === "defeat";
	const upgrades = [
		[
			attacks[basic],
			f?.rank === 2
				? "Evolve · wider strike and more damage"
				: "Rank II · +36% damage",
		],
		[
			ultimateSkills[ult],
			f?.power === 2
				? "Evolve · wider area and 6s cooldown"
				: "Rank II · +36% damage",
		],
		["Second wind", "+20 max HP · recover 45 HP"],
		["Fleet foot", "+0.55 m/s movement"],
		["Rapid strikes", "12% shorter attack interval"],
		["Battle focus", "+4 base damage"],
	];
	function hold(key: string) {
		return {
			onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
				e.currentTarget.setPointerCapture(e.pointerId);
				act.input(key, true);
			},
			onLostPointerCapture: () => act.input(key, false),
		};
	}
	return (
		<main className="survival">
			<canvas ref={canvas} aria-label="Survival arena" />
			<div className="sv-nav">
				<WorkspaceNav current="Survival" />
			</div>
			{f &&
				(menu ? (
					<div className="sv-lobby">
						<section className="sv-roster">
							<div className="sv-kicker">GenaVFX / Arena</div>
							<h1>Survival</h1>
							<p>Clear six waves at the Astral Shrine.</p>
							<div className="sv-heroes">
								{heroes.map(([title, gear, Icon, spell], i) => (
									<button
										type="button"
										key={title}
										aria-pressed={hero === i}
										onClick={() => {
											setHero(i);
											setBasic(i);
											setUlt(spell);
										}}
									>
										<Icon />
										<span>
											{title}
											<small>{gear}</small>
										</span>
									</button>
								))}
							</div>
						</section>
						<section className="sv-kit">
							<div className="sv-kicker">{weapon} · Loadout</div>
							<h2>{name}</h2>
							<div className="sv-stats">
								<span>
									<Heart />
									{f.maxHp} HP
								</span>
								<span>
									<Swords />
									{f.damage} DMG
								</span>
								<span>
									<Wind />
									{f.speed.toFixed(1)} m/s
								</span>
							</div>
							<label>
								Auto attack
								<select
									value={basic}
									onChange={(e) => setBasic(+e.target.value)}
								>
									{attacks.slice(0, 12).map((a, i) => (
										<option key={a} value={i}>
											{a}
										</option>
									))}
								</select>
							</label>
							<label>
								Ultimate · Q
								<select value={ult} onChange={(e) => setUlt(+e.target.value)}>
									{ultimateSkills.map((a, i) => (
										<option key={a} value={i}>
											{a}
										</option>
									))}
								</select>
							</label>
							<p>
								WASD move · Space dodge · Q ultimate
								<br />
								Esc pause · 1–3 choose upgrade
							</p>
							<button type="button" className="sv-primary" onClick={act.start}>
								Begin run <ChevronRight />
							</button>
						</section>
					</div>
				) : (
					<>
						<section className="sv-hud">
							<div>
								<strong>{name}</strong>
								<span>
									{f.hp} / {f.maxHp} HP
								</span>
							</div>
							<progress aria-label="Health" value={f.hp} max={f.maxHp} />
							<div>
								Level {f.level}
								<span>
									{f.xp} / {f.needed} XP
								</span>
							</div>
							<progress aria-label="Experience" value={f.xp} max={f.needed} />
						</section>
						<div className="sv-score">
							<b>Wave {f.wave} / 6</b>
							{clock(f.time)} · {f.kills} kills
							<button type="button" aria-label="Pause" onClick={act.pause}>
								<Pause />
							</button>
						</div>
						<div className="sv-pad">
							{["KeyW", "KeyA", "KeyS", "KeyD"].map((k) => (
								<button type="button" key={k} {...hold(k)}>
									{k.slice(-1)}
								</button>
							))}
						</div>
						<section className="sv-bar">
							<span>
								<Sword />
								{attacks[basic]} · {f.rank === 3 ? "Evolved" : f.rank}
							</span>
							<button type="button" {...hold("Space")} disabled={f.dodgeCd > 0}>
								<Shield />{" "}
								{f.dodgeCd > 0 ? `${f.dodgeCd.toFixed(1)}s` : "Space · Dodge"}
							</button>
							<button
								type="button"
								{...hold("KeyQ")}
								disabled={f.ultimateCd > 0}
							>
								<Flame />Q · {ultimateSkills[ult]} ·{" "}
								{f.ultimateCd > 0
									? `${f.ultimateCd.toFixed(1)}s`
									: f.power === 3
										? "Evolved"
										: f.power}
							</button>
						</section>
						{(paused || over || f.state === "upgrade") && (
							<div className="sv-mask">
								<section
									className="sv-modal"
									role="dialog"
									aria-label="Run status"
								>
									<div className="sv-kicker">
										Wave {f.wave} / 6 · {clock(f.time)} · {f.kills} kills
									</div>
									<h2>
										{paused
											? "Paused"
											: f.state === "upgrade"
												? `Level ${f.level}`
												: f.state === "victory"
													? "Victory"
													: "Defeat"}
									</h2>
									{f.state === "upgrade" ? (
										<>
											<p>Choose one upgrade. Rank III evolves a skill.</p>
											{f.choices.map((id, i) => (
												<button
													type="button"
													key={id}
													onClick={() => act.choose(i)}
												>
													{i + 1}
													<span>
														{upgrades[id][0]}
														<small>{upgrades[id][1]}</small>
													</span>
												</button>
											))}
										</>
									) : (
										<>
											<button
												type="button"
												className="sv-primary"
												onClick={paused ? act.pause : act.start}
											>
												{paused ? "Resume" : "Play again"}
											</button>
											<button type="button" onClick={act.back}>
												Choose hero
											</button>
										</>
									)}
								</section>
							</div>
						)}
					</>
				))}
		</main>
	);
}
