import { setupFullscreen } from "../gameFullscreen";
import { createModeMenu } from "../gameModes";
import "./racing.css";

const params = new URLSearchParams(location.search);
const ship = params.get("mode") === "ship";
const current = ship ? "ship" : params.get("mode") === "sprint" ? params.get("track") === "ridge" ? "ridge" : "meadow"
  : params.get("season") === "summer" ? "summer" : "christmas";
const menu = document.querySelector<HTMLDialogElement>("#mode-menu")!;
createModeMenu(menu)(current);
document.querySelector<HTMLButtonElement>("#mode-menu-button")!.onclick = () => menu.showModal();

const mode = ship ? import("../ship/main") : import("./main");
void mode.then(async ({ start }) => {
  await start();
  setupFullscreen(document.querySelector<HTMLButtonElement>("#game-fullscreen")!);
}).catch((error: unknown) => {
  console.error(error);
  document.querySelector("#status")!.textContent = "Kunne ikke starte 3D-spillet. Prøv å laste siden på nytt.";
});
