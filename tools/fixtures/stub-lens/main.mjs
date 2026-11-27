import { start } from "./stub.mjs";

start().catch((e) => { document.getElementById("now").textContent = "This story could not be loaded."; throw e; });
