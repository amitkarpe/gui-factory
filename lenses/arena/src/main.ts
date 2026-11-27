import { mount } from "svelte";
import "../../../blocks/player/player.css";
import "./theme.css";
import App from "./App.svelte";

mount(App, { target: document.getElementById("app")! });
