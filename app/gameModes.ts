import { VEHICLES, type VehicleMode } from "./vehicleModes";
import "./game-modes.css";

const groups = [
  { title: "Gård og byggeplass", modes: VEHICLES.map(({ id, name, icon }) => ({ id, name, icon, href: `./?mode=${id}` })) },
  { title: "Kjøreparken", modes: [
    { id: "summer", name: "Sommerparken", icon: "☀️", href: "./racing.html?season=summer" },
    { id: "christmas", name: "Juleparken", icon: "🎄", href: "./racing.html" },
    { id: "meadow", name: "Engsprint", icon: "🏁", href: "./racing.html?mode=sprint" },
    { id: "ridge", name: "Bergsprint", icon: "⛰️", href: "./racing.html?mode=sprint&track=ridge" },
  ] },
  { title: "På havet", modes: [
    { id: "ship", name: "Containerskip", icon: "🚢", href: "./racing.html?mode=ship" },
  ] },
];

export function createModeMenu(dialog: HTMLDialogElement, chooseVehicle?: (mode: VehicleMode) => void) {
  const input = new URLSearchParams(location.search).get("input");
  const heading = document.createElement("h2");
  heading.id = "game-modes-title";
  heading.textContent = "Velg spillmodus";
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "Lukk";
  close.onclick = () => dialog.close();
  const header = document.createElement("header");
  header.append(heading, close);

  const links = new Map<string, HTMLAnchorElement>();
  const nav = document.createElement("nav");
  nav.setAttribute("aria-label", "Alle spillmoduser");
  for (const group of groups) {
    const title = document.createElement("h3");
    title.textContent = group.title;
    const list = document.createElement("ul");
    for (const mode of group.modes) {
      const url = new URL(mode.href, location.href);
      if (input && url.pathname.endsWith("/racing.html")) url.searchParams.set("input", input);
      const link = document.createElement("a");
      link.href = url.href;
      const icon = document.createElement("span");
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = mode.icon;
      link.append(icon, mode.name);
      const vehicle = VEHICLES.find(({ id }) => id === mode.id);
      if (vehicle && chooseVehicle) {
        link.onclick = (event) => {
          if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          chooseVehicle(vehicle.id);
          dialog.close();
        };
      }
      links.set(mode.id, link);
      const item = document.createElement("li");
      item.append(link);
      list.append(item);
    }
    nav.append(title, list);
  }
  dialog.classList.add("gameModeMenu");
  dialog.setAttribute("aria-labelledby", heading.id);
  dialog.replaceChildren(header, nav);
  return (current: string) => {
    for (const [id, link] of links) {
      if (id === current) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
  };
}
