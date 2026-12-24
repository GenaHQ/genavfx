import type { Demo } from "./demo";
import { contacts } from "./demo-contacts";
import { magnets } from "./demo-magnets";
import { nozzle } from "./demo-nozzle";
import { sockets } from "./demo-sockets";
import { wake } from "./demo-wake";

/** Every demo of the playground, in the order of the buttons. */
export const demos: Demo[] = [nozzle, sockets, contacts, wake, magnets];
