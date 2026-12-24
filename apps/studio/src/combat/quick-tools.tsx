// The quick tools of the panel: pick an attack, chain it into a combo, pair two
// elements and set up the training targets.
import {
	attacks,
	type Point,
	type Technique,
	techniques,
	ultimateSkills,
} from "@genavfx/combat";
import { type CSSProperties, Fragment } from "react";
import { CommitInput } from "../commit-input";
import { type Weapon, weapons } from "./armory";
import type { CombatSetup } from "./combat-setup";
import { techniquePreset } from "./effects";
import { pairFits, pairs } from "./element-pairs";

const all = techniques();
const groups = [
	{ moves: all.slice(0, attacks.length) },
	{
		heading: <h3>Variants</h3>,
		moves: all.slice(attacks.length, -ultimateSkills.length),
	},
	{
		heading: <h2>Ultimate Skills</h2>,
		moves: all.slice(-ultimateSkills.length),
	},
];

export function QuickTools({
	hidden,
	single,
	setup,
	change,
}: {
	hidden: boolean;
	/** Whether one attack is shown, which is when the training targets are. */
	single: boolean;
	setup: CombatSetup;
	change: (change: Partial<CombatSetup>, restart?: boolean) => void;
}) {
	function pick(attack: Technique) {
		change(
			{ attack, pair: pairFits(setup.pair, attack) ? setup.pair : "" },
			true,
		);
	}
	return (
		<div id="quick" hidden={hidden}>
			<h2>Base attacks</h2>
			<div id="attacks">
				{groups.map(({ heading, moves }) => (
					<Fragment key={moves[0]}>
						{heading}
						{moves.map((name) => (
							<button
								type="button"
								key={name}
								aria-pressed={name === setup.attack}
								style={
									{ "--color": techniquePreset(name).color } as CSSProperties
								}
								onClick={() => pick(name)}
							>
								{name}
							</button>
						))}
					</Fragment>
				))}
			</div>
			<h2 id="combo-title">Combo</h2>
			{/* biome-ignore lint/a11y/useSemanticElements: a row of buttons, not form fields. */}
			<div id="combo" role="group" aria-labelledby="combo-title">
				{[1, 2, 3, 4, 5, 6].map((length) => (
					<button
						type="button"
						key={length}
						aria-pressed={length === setup.length}
						onClick={() => change({ length }, true)}
					>
						{length}
					</button>
				))}
			</div>
			<label>
				Elements
				<select
					id="elements"
					value={setup.pair}
					onChange={(e) => change({ pair: e.target.value }, true)}
				>
					<option value="">None</option>
					{Object.keys(pairs).map((name) => (
						<option key={name} disabled={!pairFits(name, setup.attack)}>
							{name}
						</option>
					))}
				</select>
			</label>
			<div id="training" hidden={!single}>
				<Training setup={setup} change={change} />
			</div>
		</div>
	);
}

function Training({
	setup,
	change,
}: {
	setup: CombatSetup;
	change: (change: Partial<CombatSetup>) => void;
}) {
	return (
		<>
			<h2>Training dummy</h2>
			<label>
				Targets
				<select
					id="count"
					value={setup.count}
					onChange={(e) => change({ count: Number(e.target.value) })}
				>
					<option>1</option>
					<option>2</option>
					<option>3</option>
				</select>
			</label>
			<label>
				Shield
				<input
					type="checkbox"
					id="shield"
					checked={setup.shield}
					onChange={(e) => change({ shield: e.target.checked })}
				/>
			</label>
			<h2>Attachments</h2>
			<label>
				Weapon
				<select
					id="weapon"
					value={setup.weapon}
					onChange={(e) => change({ weapon: e.target.value as Weapon })}
				>
					{weapons.map((name) => (
						<option key={name}>{name}</option>
					))}
				</select>
			</label>
			<label>
				Origin
				<select
					id="origin"
					value={setup.origin}
					onChange={(e) =>
						change({ origin: e.target.value as CombatSetup["origin"] })
					}
				>
					<option value="tip">Weapon tip</option>
					<option value="hand">Hand</option>
				</select>
			</label>
			<div className="offsets" id="offsets">
				{["X", "Y", "Z"].map((axis, index) => (
					<label key={axis} htmlFor={`offset-${axis.toLowerCase()}`}>
						{axis}
						<CommitInput
							id={`offset-${axis.toLowerCase()}`}
							type="number"
							step={0.05}
							min={-1}
							max={1}
							value={setup.offset[index]}
							commit={(input) => {
								if (!input.validity.valid || !input.value) input.value = "0";
								const offset = [...setup.offset] as Point;
								offset[index] = input.valueAsNumber;
								change({ offset });
							}}
						/>
					</label>
				))}
			</div>
		</>
	);
}
