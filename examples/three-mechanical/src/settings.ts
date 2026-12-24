// Values of the selected effect, and the form that edits them.
import { $, make } from "./dom";

export type Value = number | string | boolean;
export type Values = Record<string, Value>;
export type Setting = {
	key: string;
	label: string;
	/** The effect reads the value every frame, so a change does not start it again. */
	live?: boolean;
} & (
	| { kind: "range"; value: number; min: number; max: number; step: number }
	| { kind: "choice"; value: string; options: readonly string[] }
	| { kind: "color"; value: string }
	| { kind: "switch"; value: boolean }
);

export const range = (
	key: string,
	label: string,
	value: number,
	min: number,
	max: number,
	step = 0.05,
	live = false,
): Setting => ({ kind: "range", key, label, value, min, max, step, live });
export const toggle = (
	key: string,
	label: string,
	value = false,
	live = false,
): Setting => ({ kind: "switch", key, label, value, live });
export const choice = (
	key: string,
	label: string,
	options: readonly string[],
): Setting => ({ kind: "choice", key, label, options, value: options[0] });
export const color = (key: string, label: string, value: string): Setting => ({
	kind: "color",
	key,
	label,
	value,
});

export function showSettings(
	settings: readonly Setting[],
	values: Values,
	change: (setting: Setting) => void,
) {
	$("settings").replaceChildren(
		...settings.map((setting) => {
			const { key, label, kind } = setting;
			if (kind === "choice") {
				const select = make("select");
				select.append(...setting.options.map((name) => new Option(name, name)));
				select.value = String(values[key]);
				select.dataset.setting = key;
				select.onchange = () => {
					values[key] = select.value;
					change(setting);
				};
				return make("label", { className: "slider" }, label, select);
			}
			const input = make("input", {
				type: kind === "switch" ? "checkbox" : kind,
			});
			const output = make("output");
			const show = () => {
				if (kind === "range")
					output.value = String(Number(Number(values[key]).toFixed(2)));
			};
			if (kind === "switch") input.checked = Boolean(values[key]);
			else {
				if (kind === "range") {
					input.min = String(setting.min);
					input.max = String(setting.max);
					input.step = String(setting.step);
				}
				input.value = String(values[key]);
			}
			input.dataset.setting = key;
			input.oninput = () => {
				values[key] =
					kind === "switch"
						? input.checked
						: kind === "range"
							? input.valueAsNumber
							: input.value;
				show();
				change(setting);
			};
			show();
			return kind === "switch"
				? make("label", {}, input, ` ${label}`)
				: make("label", { className: "slider" }, label, input, output);
		}),
	);
}
