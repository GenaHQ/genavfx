import { type ComponentProps, useEffect, useRef } from "react";

/** An input that reports its value once it settles: when a slider is released
 * or a typed number is confirmed. React's own `onChange` fires on every step,
 * which is too often for a change that rebuilds the scene. */
export function CommitInput({
	value,
	commit,
	...props
}: Omit<ComponentProps<"input">, "value" | "defaultValue" | "ref"> & {
	value: number;
	commit: (input: HTMLInputElement) => void;
}) {
	const input = useRef<HTMLInputElement>(null);
	const latest = useRef(commit);
	useEffect(() => {
		latest.current = commit;
	});
	useEffect(() => {
		const node = input.current;
		if (!node) return;
		const settle = () => latest.current(node);
		node.addEventListener("change", settle);
		return () => node.removeEventListener("change", settle);
	}, []);
	useEffect(() => {
		if (input.current) input.current.value = String(value);
	}, [value]);
	return <input ref={input} defaultValue={value} {...props} />;
}
