import "./racing.css";

const ship = new URLSearchParams(location.search).get("mode") === "ship";
const mode = ship ? import("../ship/main") : import("./main");

void mode.then(({ start }) => start()).catch((error: unknown) => {
  console.error(error);
  document.querySelector("#status")!.textContent = "Kunne ikke starte 3D-spillet. Prøv å laste siden på nytt.";
});
