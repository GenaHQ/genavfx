import {
	ChevronRight,
	ChevronUp,
	Heart,
	Pause,
	Swords,
	Wind,
} from "lucide-react";
import { useState } from "react";
import { techniques, ultimateSkills } from "../../../packages/combat/src";
import { useSurvival } from "./survival-session";
import { SkillBadge } from "./survival-skill-badge";
import { WorkspaceNav } from "./workspace-nav";
import "./survival.css";
import "./survival-metal.css";
import "./survival-roster.css";
import "./survival-skills.css";

import { heroes } from "./hero-roster";

const attacks = techniques().slice(0, 12);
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
		hitLayer,
		frame: f,
		menu,
		paused,
		actions,
	} = useSurvival(hero, basic, ult);
	const act = actions.current;
	const [name, weapon] = heroes[hero];
	const special = attacks.length + ult;
	const badges = [
		basic,
		special,
		"health",
		"speed",
		"interval",
		"damage",
	] as const;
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
			<div
				className="sv-hits"
				hidden={menu || over}
				aria-hidden="true"
				ref={hitLayer}
			/>
			<div className="sv-nav">
				<WorkspaceNav current="Survival" />
			</div>
			{f &&
				(menu ? (
					<details open className="sv-selection">
						<summary>
							<ChevronUp aria-hidden="true" /> Loadout
						</summary>
						<div className="sv-lobby">
							<section className="sv-roster">
								<div className="sv-kicker">GenaVFX / Arena</div>
								<h1>Survival</h1>
								<p>Clear six waves at the Astral Shrine.</p>
								<div className="sv-heroes">
									{heroes.map(([title, gear, spell], i) => (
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
											<span
												aria-hidden="true"
												className="sv-portrait"
												style={{ backgroundPositionX: `${i * 20}%` }}
											/>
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
									<span className="sv-picker">
										<SkillBadge skill={basic} />
										<select
											value={basic}
											onChange={(e) => setBasic(+e.target.value)}
										>
											{attacks.map((a, i) => (
												<option key={a} value={i}>
													{a}
												</option>
											))}
										</select>
									</span>
								</label>
								<label>
									Ultimate · Q
									<span className="sv-picker">
										<SkillBadge skill={special} />
										<select
											value={ult}
											onChange={(e) => setUlt(+e.target.value)}
										>
											{ultimateSkills.map((a, i) => (
												<option key={a} value={i}>
													{a}
												</option>
											))}
										</select>
									</span>
								</label>
								<p className="sv-shortcuts">
									<kbd>WASD</kbd> move · <kbd>Space</kbd> dodge · <kbd>Q</kbd>{" "}
									ultimate
									<br />
									<kbd>Esc</kbd> pause · <kbd>1–3</kbd> choose upgrade
								</p>
								<button
									type="button"
									className="sv-primary"
									onClick={act.start}
								>
									Begin run <ChevronRight />
								</button>
							</section>
						</div>
					</details>
				) : (
					<>
						<section className="sv-hud">
							<span
								className="sv-portrait"
								aria-hidden="true"
								style={{ backgroundPositionX: `${hero * 20}%` }}
							/>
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
							<div className="sv-total">
								Damage dealt <strong>{f.totalDamage}</strong>
							</div>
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
								<SkillBadge skill={basic} />
								{attacks[basic]} · {f.rank === 3 ? "Evolved" : f.rank}
							</span>
							<button type="button" {...hold("Space")} disabled={f.dodgeCd > 0}>
								<SkillBadge skill="dodge" />{" "}
								{f.dodgeCd > 0 ? `${f.dodgeCd.toFixed(1)}s` : "Space · Dodge"}
							</button>
							<button
								type="button"
								{...hold("KeyQ")}
								disabled={f.ultimateCd > 0}
							>
								<SkillBadge skill={special} />Q · {ultimateSkills[ult]} ·{" "}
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
									{over && (
										<p className="sv-total">
											Damage dealt <strong>{f.totalDamage}</strong>
										</p>
									)}
									{f.state === "upgrade" ? (
										<>
											<p>Choose one upgrade. Rank III evolves a skill.</p>
											{f.choices.map((id, i) => (
												<button
													type="button"
													className="sv-choice"
													key={id}
													onClick={() => act.choose(i)}
												>
													<kbd>{i + 1}</kbd>
													<SkillBadge skill={badges[id]} />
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
