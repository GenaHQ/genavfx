// The fields of one attack in a fight plan, with its camera work.
import {
	actions,
	attacks,
	elements,
	type FightStep,
	shots,
	type Technique,
	techniques,
	ultimateSkills,
} from "@genavfx/combat";
import { CommitInput } from "../commit-input";
import {
	angles,
	directed as withDirection,
	moves,
	responses,
	sides,
} from "./cinema-director";
import { elementLabel } from "./element-types";

const all = techniques();
const groups = [
	{ label: "Base attacks", moves: all.slice(0, attacks.length) },
	{
		label: "Variants",
		moves: all.slice(attacks.length, -ultimateSkills.length),
	},
	{ label: "Ultimate Skills", moves: [...ultimateSkills] },
];
const speeds = [0.25, 0.5, 1, 1.5, 2];
/** In the menu a clash of ultimates counts as a response of its own. */
const ultimateClash = "ultimate";
type Change = (change: Partial<FightStep>) => void;

export function FightStepFields({
	step,
	change,
	directed,
}: {
	step: FightStep;
	change: Change;
	directed: () => void;
}) {
	const opponent = sides[1 - step.attacker];
	const isUltimate = ultimateSkills.some((name) => name === step.attack);
	return (
		<div id="step-fields">
			<label>
				Attacker
				<select
					id="fighter"
					value={step.attacker}
					onChange={(e) => change({ attacker: e.target.value === "0" ? 0 : 1 })}
				>
					{sides.map((side, i) => (
						<option key={side} value={i}>
							{side}
						</option>
					))}
				</select>
			</label>
			<label>
				Attack
				<select
					id="technique"
					value={step.attack}
					onChange={(e) => change({ attack: e.target.value as Technique })}
				>
					{groups.map(({ label, moves }, i) => (
						<optgroup key={label} label={label}>
							{moves.map((name) => (
								<option
									key={name}
									disabled={!!step.opposingUltimate && i < groups.length - 1}
								>
									{name}
								</option>
							))}
						</optgroup>
					))}
				</select>
			</label>
			<label>
				Element
				<select
					id="element"
					value={step.element ?? ""}
					onChange={(e) =>
						change({
							element: (e.target.value || undefined) as FightStep["element"],
						})
					}
				>
					<option value="">None</option>
					{elements.map((key) => (
						<option key={key} value={key}>
							{elementLabel(key)}
						</option>
					))}
				</select>
			</label>
			<label>
				Approach
				<select
					id="approach"
					value={step.dash ? "Dash" : "Step"}
					onChange={(e) => change({ dash: e.target.value === "Dash" })}
				>
					<option>Dash</option>
					<option>Step</option>
				</select>
			</label>
			<label>
				Action
				<select
					id="action"
					value={step.action ?? ""}
					onChange={(e) =>
						change({
							action: (e.target.value || undefined) as FightStep["action"],
						})
					}
				>
					<option value="">Attack</option>
					{actions.map((key) => (
						<option key={key} value={key}>
							{moves[key]}
						</option>
					))}
				</select>
			</label>
			<label>
				<span id="response-label">{`${opponent} response`}</span>
				<select
					id="response"
					value={step.opposingUltimate ? ultimateClash : step.outcome}
					onChange={(e) =>
						change(
							e.target.value === ultimateClash
								? {
										outcome: "clash",
										opposingUltimate:
											ultimateSkills[step.attack === ultimateSkills[0] ? 1 : 0],
									}
								: {
										outcome: e.target.value as FightStep["outcome"],
										opposingUltimate: undefined,
									},
						)
					}
				>
					<option value="hit">{responses.hit}</option>
					<option value="dodge">{responses.dodge}</option>
					<option value="guard">{responses.guard}</option>
					<option value="parry">{responses.parry}</option>
					<option value="clash">{responses.clash}</option>
					<option
						value={ultimateClash}
						id="ultimate-response"
						disabled={!isUltimate}
					>
						Ultimate Clash
					</option>
					<option value="break">{responses.break}</option>
				</select>
			</label>
			<label id="opponent-field" hidden={!step.opposingUltimate}>
				<span id="opponent-label">{`${opponent} ultimate`}</span>
				<select
					id="opposing-ultimate"
					value={step.opposingUltimate ?? ultimateSkills[0]}
					onChange={(e) =>
						change({
							opposingUltimate: e.target.value as FightStep["opposingUltimate"],
						})
					}
				>
					{ultimateSkills.map((name) => (
						<option key={name}>{name}</option>
					))}
				</select>
			</label>
			<label>
				Afterimage
				<input
					type="checkbox"
					id="afterimage"
					checked={step.afterimage ?? true}
					onChange={(e) => change({ afterimage: e.target.checked })}
				/>
			</label>
			<CinemaDirector
				step={step}
				change={(next) => {
					change(next);
					directed();
				}}
			/>
		</div>
	);
}

function CinemaDirector({ step, change }: { step: FightStep; change: Change }) {
	const { camera, speed, shake, depth } = withDirection(step);
	return (
		<details id="director">
			<summary>Cinema Director</summary>
			<label>
				Camera
				<select
					id="shot"
					value={camera}
					onChange={(e) =>
						change({ camera: e.target.value as FightStep["camera"] })
					}
				>
					{shots.map((key) => (
						<option key={key} value={key}>
							{angles[key]}
						</option>
					))}
				</select>
			</label>
			<label>
				Speed
				<select
					id="shot-speed"
					value={speed}
					onChange={(e) => change({ speed: Number(e.target.value) })}
				>
					{/* A loaded plan may use a speed that is not on the list. */}
					{(speeds.includes(speed) ? speeds : [...speeds, speed]).map((x) => (
						<option key={x} value={x}>{`${x}×`}</option>
					))}
				</select>
			</label>
			<label htmlFor="shot-shake">
				Shake
				<CommitInput
					id="shot-shake"
					type="range"
					min={0}
					max={2}
					step={0.1}
					value={shake}
					commit={(input) => change({ shake: input.valueAsNumber })}
				/>
			</label>
			<label htmlFor="shot-depth">
				Depth of field
				<CommitInput
					id="shot-depth"
					type="range"
					min={0}
					max={1}
					step={0.05}
					value={depth}
					commit={(input) => change({ depth: input.valueAsNumber })}
				/>
			</label>
		</details>
	);
}
