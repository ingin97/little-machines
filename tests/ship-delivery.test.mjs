import assert from "node:assert/strict";
import test from "node:test";
import { islands, matchingCrates, nextIsland } from "../app/ship/islands.ts";

test("bare containere med riktig øy gir bonus", () => {
  const [solvika, skogoya] = islands;
  assert.equal(matchingCrates(solvika, [solvika, solvika]), 2);
  assert.equal(matchingCrates(solvika, [solvika, skogoya]), 1);
  assert.equal(matchingCrates(solvika, [skogoya, skogoya]), 0);
});

test("forsendelsene går til alle havnene før ruta starter på nytt", () => {
  let destination = islands[0];
  const visited = new Set();
  for (let stop = 0; stop < islands.length; stop++) {
    visited.add(destination);
    destination = nextIsland(destination);
  }
  assert.equal(visited.size, islands.length);
  assert.equal(destination, islands[0]);
});
