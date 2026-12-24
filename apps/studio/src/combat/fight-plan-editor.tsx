// The Fight Plans editor: load or save a plan, pick both heroes, edit the
// selected attack and order all of them.
import { useEffect, useRef, useState } from "react";
import { heroes } from "../hero-roster";
import { moves, responseLabel, sides, techniqueLabel } from "./cinema-director";
import { elementLabel } from "./element-types";
import { FightStepFields } from "./fight-step-fields";
import { samplePlans } from "./sample-plans";
import { type FightPlans, samplePrefix, savedPrefix } from "./use-fight-plans";

export function FightPlanEditor({
	plans,
	playing,
	directed,
}: {
	plans: FightPlans;
	/** The attack on stage. */
	playing: number;
	/** Called after a choice of the Cinema Director changes. */
	directed: () => void;
}) {
	const { steps, selected } = plans;
	const step = steps[selected];
	return (
		<div id="plan-editor" hidden={!plans.open}>
			<PlanLibrary plans={plans} />
			<h2>Heroes</h2>
			{sides.map((side, i) => (
				<label className="hero-field" key={side}>
					<span
						aria-hidden="true"
						style={{ backgroundPositionX: `${plans.cast[i] * 20}%, center` }}
					/>
					{side}
					<select
						id={`${side.toLowerCase()}-hero`}
						value={plans.cast[i]}
						onChange={(e) => plans.setHero(i, Number(e.target.value))}
					>
						{heroes.map(([title], id) => (
							<option key={title} value={id}>
								{title}
							</option>
						))}
					</select>
				</label>
			))}
			{step && (
				<>
					<h2 id="step-title">{`Attack ${selected + 1} / ${steps.length}`}</h2>
					<FightStepFields
						step={step}
						change={plans.change}
						directed={directed}
					/>
				</>
			)}
			<h2>Attack order</h2>
			<div className="plan-row">
				<button type="button" id="add-step" onClick={plans.add}>
					+ Add attack
				</button>
				<button
					type="button"
					id="up-step"
					aria-label="Move up"
					title="Move up"
					disabled={!selected}
					onClick={() => plans.move(selected, selected - 1)}
				>
					↑
				</button>
				<button
					type="button"
					id="down-step"
					aria-label="Move down"
					title="Move down"
					disabled={selected >= steps.length - 1}
					onClick={() => plans.move(selected, selected + 1)}
				>
					↓
				</button>
				<button
					type="button"
					id="remove-step"
					aria-label="Remove attack"
					title="Remove attack"
					disabled={steps.length < 2}
					onClick={plans.remove}
				>
					×
				</button>
			</div>
			<AttackOrder plans={plans} playing={playing} />
		</div>
	);
}

function PlanLibrary({ plans }: { plans: FightPlans }) {
	return (
		<>
			<h2>Fight Plans</h2>
			<div className="plan-row">
				<select
					id="plan-library"
					aria-label="Fight Plans"
					value={plans.choice}
					onChange={(e) => plans.choose(e.target.value)}
				>
					<option value="">Fight Plans</option>
					<optgroup label="Fight Plans">
						{Object.keys(samplePlans).map((title) => (
							<option key={title} value={samplePrefix + title}>
								{title}
							</option>
						))}
					</optgroup>
					<optgroup label="Saved plans">
						{plans.saved.map((title) => (
							<option key={title} value={savedPrefix + title}>
								{title}
							</option>
						))}
					</optgroup>
				</select>
				<button
					type="button"
					id="load-plan"
					disabled={!plans.choice}
					onClick={plans.load}
				>
					Load
				</button>
			</div>
			<div className="plan-row">
				<input
					id="plan-name"
					aria-label="Plan name"
					placeholder="Plan name"
					value={plans.name}
					onChange={(e) => plans.rename(e.target.value)}
				/>
				<button
					type="button"
					id="save-plan"
					disabled={!plans.canSave}
					onClick={plans.save}
				>
					{plans.replaces ? "Update" : "Save"}
				</button>
			</div>
			<output id="plan-status">{plans.status}</output>
		</>
	);
}

/** The attacks of the plan. Drag one onto another to take its place. */
function AttackOrder({
	plans: { beats, selected, select, move },
	playing,
}: {
	plans: FightPlans;
	playing: number;
}) {
	const list = useRef<HTMLDivElement>(null);
	const dragged = useRef(-1);
	const [over, setOver] = useState(-1);
	// biome-ignore lint/correctness/useExhaustiveDependencies: a new plan moves the rows.
	useEffect(() => {
		// Scroll the list only. scrollIntoView would also scroll the panel.
		const box = list.current;
		const row = box?.children[selected] as HTMLElement | undefined;
		if (!box || !row) return;
		const offset =
			row.getBoundingClientRect().top - box.getBoundingClientRect().top;
		if (offset < 0) box.scrollTop += offset;
		else if (offset + row.offsetHeight > box.clientHeight)
			box.scrollTop += offset + row.offsetHeight - box.clientHeight;
	}, [beats, selected]);
	return (
		// biome-ignore lint/a11y/useSemanticElements: a list of buttons, not form fields.
		<div id="sequence" role="group" aria-label="Attack order" ref={list}>
			{beats.map((beat, i) => (
				<button
					type="button"
					key={beat.index}
					draggable
					data-side={beat.attacker}
					aria-pressed={i === selected}
					className={
						[i === playing && "playing", i === over && "drop"]
							.filter(Boolean)
							.join(" ") || undefined
					}
					onClick={() => select(i)}
					onDragStart={(e) => {
						dragged.current = i;
						e.dataTransfer.setData("text/plain", String(i));
					}}
					onDragOver={(e) => {
						if (dragged.current < 0) return;
						e.preventDefault();
						setOver(i);
					}}
					onDragLeave={() => setOver(-1)}
					onDragEnd={() => {
						dragged.current = -1;
						setOver(-1);
					}}
					onDrop={(e) => {
						e.preventDefault();
						setOver(-1);
						move(dragged.current, i);
						dragged.current = -1;
					}}
				>
					<span>{i + 1}</span>
					<div>
						{techniqueLabel(beat)}
						<small>
							{[
								sides[beat.attacker],
								beat.action ? moves[beat.action] : beat.dash ? "Dash" : "Step",
								beat.counter && "Counter",
								responseLabel(beat),
								beat.element && elementLabel(beat.element),
							]
								.filter(Boolean)
								.join(" · ")}
						</small>
					</div>
				</button>
			))}
		</div>
	);
}
