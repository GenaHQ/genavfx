// Vite entry: the styles of every workspace, then the workspace for the URL.
import "./workspace-styles";
import { start } from "./workspace-router";

void start(document.getElementById("root") as HTMLElement);
