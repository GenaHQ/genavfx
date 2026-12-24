import type { Runtime } from "@genavfx/core";
import { Combat } from "../combat/combat";

export { prepare } from "./armor-model";
// Each of the three targets draws its effect with a runtime of its own.
export const runtimes = 3;
export function show(runtimes: Runtime[]) {
	return <Combat runtimes={runtimes} />;
}
