// The Weapon section of the panel: import a prop, choose the hand that holds it
// and fit its size, held point and rotation.
import { ModelFile } from "../playback-controls";
import type { CharacterEngine } from "./character-engine";
import type { Triple } from "./weapon-grip";
import type { WeaponState } from "./weapon-holder";

type Engine = () => CharacterEngine | null;
const axes = ["x", "y", "z"] as const;
const vectors = [
	{ key: "point", id: "grip", label: "Grip", limit: 1, step: 0.01 },
	{ key: "turn", id: "turn", label: "Turn", limit: 180, step: 1 },
] as const;

export function WeaponPanel({
	weapon,
	engine,
}: {
	weapon?: WeaponState;
	engine: Engine;
}) {
	return (
		<>
			<h2>Weapon</h2>
			<ModelFile id="weapon" read={(file) => void engine()?.importWeapon(file)}>
				Import weapon GLB / glTF
			</ModelFile>
			<div id="grip" hidden={!weapon}>
				{weapon && <GripFields weapon={weapon} engine={engine} />}
			</div>
		</>
	);
}

function GripFields({
	weapon: { hands, hand, grip },
	engine,
}: {
	weapon: WeaponState;
	engine: Engine;
}) {
	return (
		<>
			<button
				type="button"
				id="unequip"
				onClick={() => engine()?.removeWeapon()}
			>
				Remove weapon
			</button>
			<label>
				Hand
				<select
					id="hand"
					value={hand}
					onChange={(e) => engine()?.holdWeapon(e.target.value)}
				>
					{hands.map((name) => (
						<option key={name}>{name}</option>
					))}
				</select>
			</label>
			<label>
				Size
				<input
					type="range"
					id="weapon-size"
					min={0.2}
					max={2.4}
					step={0.01}
					value={grip.size}
					onInput={(e) =>
						engine()?.fitWeapon({
							...grip,
							size: e.currentTarget.valueAsNumber,
						})
					}
				/>
			</label>
			{vectors.map(({ key, id, label, limit, step }) =>
				axes.map((axis, index) => (
					<label key={`${id}-${axis}`}>
						{label} {axis.toUpperCase()}
						<input
							type="range"
							id={`${id}-${axis}`}
							min={-limit}
							max={limit}
							step={step}
							value={grip[key][index]}
							onInput={(e) => {
								const vector: Triple = [...grip[key]];
								vector[index] = e.currentTarget.valueAsNumber;
								engine()?.fitWeapon({ ...grip, [key]: vector });
							}}
						/>
					</label>
				)),
			)}
		</>
	);
}
