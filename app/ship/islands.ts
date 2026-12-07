export const islands = [
  { name: "Solvika", symbol: "☀", color: "#f6c451", accent: "#df8b34", x: 0, z: 90, heading: -Math.PI / 2 },
  { name: "Revøya", symbol: "✚", color: "#ff9b78", accent: "#ba5743", x: 64, z: 64, heading: -Math.PI / 4 },
  { name: "Skogøya", symbol: "▲", color: "#76d49a", accent: "#39916b", x: 90, z: 0, heading: 0 },
  { name: "Fyrhavn", symbol: "◆", color: "#80bfff", accent: "#527cb4", x: 0, z: -90, heading: Math.PI / 2 },
  { name: "Fossøya", symbol: "≋", color: "#7bddd8", accent: "#398b92", x: -64, z: -64, heading: Math.PI * 3 / 4 },
  { name: "Bærøya", symbol: "●", color: "#f3a2cc", accent: "#ba5c88", x: -90, z: 0, heading: Math.PI },
];

export type Island = (typeof islands)[number];

export function nextIsland(island: Island) {
  return islands[(islands.indexOf(island) + 1) % islands.length];
}

export function matchingCrates(delivery: Island, destinations: readonly Island[]) {
  return destinations.filter((destination) => destination === delivery).length;
}
