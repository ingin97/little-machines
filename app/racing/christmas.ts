import "@babylonjs/core/Meshes/instancedMesh.js";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder.js";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder.js";
import { CreateIcoSphere } from "@babylonjs/core/Meshes/Builders/icoSphereBuilder.js";
import { CreateTorus } from "@babylonjs/core/Meshes/Builders/torusBuilder.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import type { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { Scene } from "@babylonjs/core/scene.js";
import RAPIER from "@dimforge/rapier3d-compat";
import { createStarMesh } from "./star.ts";
import { paint } from "./surfaces.ts";

const stops = [
  { x: 0, y: 1.25, z: 9, hint: "Kjør gjennom gaven ved juleporten." },
  { x: -64, y: 1.25, z: 0, hint: "Ta til venstre i startkrysset og kjør gjennom tunnelen." },
  { x: -99, y: 1.25, z: 10, hint: "Fortsett forbi tunnelen. Gaven er på bowlingbanen til høyre." },
  { x: 0, y: 7.75, z: 53, hint: "Kjør opp på brua fra øst eller vest." },
  { x: 221, y: 10.68, z: 9, hint: "Følg de blå skiltene østover til toppen av åsen." },
];

export function createChristmasPark(scene: Scene, physics: RAPIER.World, scenery: Mesh[], reducedMotion: boolean) {
  const red = paint(scene, "#c42540");
  const green = paint(scene, "#14604d");
  const pine = paint(scene, "#214f4d");
  const bark = paint(scene, "#71474c");
  const snow = paint(scene, "#eaf7ff");
  const coal = paint(scene, "#263352");
  const carrot = paint(scene, "#fc8b47");
  const gold = paint(scene, "#ffce6c");
  const lights = ["#ffbe60", "#ff5472", "#67e5cc", "#fff3c9"].map((color) => {
    const material = paint(scene, color);
    material.disableLighting = true;
    material.emissiveColor.copyFrom(material.diffuseColor);
    return material;
  });

  function place(mesh: Mesh, x: number, y: number, z: number, material: StandardMaterial, parent?: TransformNode) {
    mesh.position.set(x, y, z);
    mesh.material = material;
    if (parent) mesh.parent = parent;
    else scenery.push(mesh);
    return mesh;
  }

  function block(name: string, x: number, y: number, z: number, width: number, height: number, depth: number,
    material: StandardMaterial, parent?: TransformNode) {
    return place(CreateBox(name, { width, height, depth }, scene), x, y, z, material, parent);
  }

  function ball(name: string, x: number, y: number, z: number, radius: number, material: StandardMaterial) {
    return place(CreateIcoSphere(name, { radius, subdivisions: 1 }, scene), x, y, z, material);
  }

  function cone(name: string, x: number, y: number, z: number, diameter: number, height: number, material: StandardMaterial) {
    return place(CreateCylinder(name, { height, diameterBottom: diameter, diameterTop: 0, tessellation: 12 }, scene),
      x, y, z, material);
  }

  function tree(x: number, z: number, scale: number, decorated = false) {
    block("fir trunk", x, scale, z, scale * .85, scale * 2, scale * .85, bark);
    for (let tier = 0; tier < 3; tier++) {
      const diameter = (5.4 - tier * 1.17) * scale;
      const y = (2.61 + tier * 1.58) * scale;
      cone("fir boughs", x, y, z, diameter, 3.6 * scale, tier % 2 ? pine : green);
      cone("snowy fir tips", x, y + .55 * scale, z, diameter * .75, 2.63 * scale, snow);
      if (!decorated) continue;
      for (let i = 0; i < 12; i++) {
        const angle = (i + tier * .37) * Math.PI / 6;
        const radius = diameter * (.42 - i % 3 * .035);
        ball("tree bauble", x + radius * Math.cos(angle), y - scale * (1.4 - i % 3 * .25),
          z + radius * Math.sin(angle), .23 * scale, lights[(i + tier) % lights.length]);
      }
    }
  }

  function collider(x: number, z: number, radius: number, height: number) {
    physics.createCollider(RAPIER.ColliderDesc.cylinder(height / 2, radius).setTranslation(x, height / 2, z));
  }

  const treeX = 13.85;
  const treeZ = 25.2;
  tree(treeX, treeZ, 1.47, true);
  collider(treeX, treeZ, 2.35, 10);
  const topperMaterial = paint(scene, "#ffcc67");
  topperMaterial.disableLighting = true;
  topperMaterial.emissiveColor.set(.92, .58, .19);
  const topper = createStarMesh(scene, "Christmas tree topper");
  topper.position.set(treeX, 11.95, treeZ);
  topper.material = topperMaterial;
  scenery.push(topper);

  for (const [x, z, scale] of [[-12, 17, .94], [10.8, -15, .72], [-16, -19, .92], [-18, 18, .72],
    [19, 29, .81], [10.9, 30, .68], [-62, 9, 1.1], [-66, 13, .91], [18, 59, .97], [23, 61, 1.04],
    [-99, 20, 1.1], [-106, 21, .77], [-102, 24, .94], [92, 10, .95], [94, 13, 1.05], [98, 10, .76]]) {
    tree(x, z, scale);
    collider(x, z, .55 * scale, 4 * scale);
  }

  for (const [x, z, scale] of [[-10.3, 7.5, 1], [-65, -10.5, .9], [9.7, 43, .86], [-95, 2.6, .8], [83, -9.5, .94]]) {
    ball("snowman base", x, .98 * scale, z, 1.18 * scale, snow);
    ball("snowman middle", x, 2.3 * scale, z, .88 * scale, snow);
    ball("snowman head", x, 3.43 * scale, z, .66 * scale, snow);
    block("snowman hat brim", x, 3.94 * scale, z, 1.55 * scale, .14 * scale, 1.49 * scale, coal);
    block("snowman hat", x, 4.25 * scale, z, .96 * scale, .56 * scale, .96 * scale, coal);
    block("snowman hat band", x, 4.02 * scale, z, scale, .15 * scale, scale, red);
    const scarf = place(CreateTorus("snowman scarf", { diameter: 1.2 * scale, thickness: .22 * scale, tessellation: 14 }, scene),
      x, 2.99 * scale, z, red);
    scarf.scaling.z = 1.07;
    block("scarf tail", x + .42 * scale, 2.64 * scale, z - .55 * scale, .29 * scale, .70 * scale, .17 * scale, red).rotation.z = .23;
    for (const side of [-1, 1]) ball("coal eye", x + side * .22 * scale, 3.53 * scale, z - .55 * scale, .105 * scale, coal);
    cone("carrot nose", x, 3.36 * scale, z - .68 * scale, .29 * scale, .57 * scale, carrot).rotation.x = -Math.PI / 2;
    for (const y of [2, 2.35, 2.68]) ball("coal button", x, y * scale, z - .79 * scale, .11 * scale, coal);
    collider(x, z, 1.03 * scale, 3.7 * scale);
  }

  // Leave each gateway's existing driving clearance open.
  for (const x of [-7.6, 7.6]) {
    for (let i = 0; i < 5; i++) block("candy cane stripe", x, 1.45 + i * .84, 13, 1.32, .35, 1.44, snow);
  }
  for (const face of [-1, 1]) {
    const wreath = place(CreateTorus("gateway wreath", { diameter: 2.12, thickness: .48, tessellation: 22 }, scene),
      0, 6.1, 13 + face * .96, green);
    wreath.rotation.x = Math.PI / 2;
    for (let i = 0; i < 9; i++) {
      const angle = i * Math.PI * 2 / 9;
      ball("wreath berry", Math.cos(angle) * .98, 6.1 + Math.sin(angle) * .98, wreath.position.z + face * .26, .13, lights[1]);
    }
    block("wreath bow", 0, 5.25, wreath.position.z + face * .28, .72, .40, .21, red).rotation.z = .15;
  }
  for (let i = 0; i < 20; i++) {
    const along = -10.45 + i * 1.1;
    const light = lights[i % lights.length];
    for (const side of [-1, 1]) {
      ball("bridge lights", along, 7.16, 53 + side * 5.8, .19, light);
      ball("tunnel lights", -43 + side * 12.39, 5.88, along * .65, .22, light);
      ball("summit lights", -151 + along, 17.29, 57 + side * .47, .22, light);
    }
    if (i < 16) {
      for (const face of [-1, 1]) {
        const x = (i - 7.5) * 1.01;
        ball("gate lights", x, 6.42 - .58 * (1 - (x / 8) ** 2), 13 + face * .82, .18, light);
      }
    }
  }
  for (const x of [-55.37, -30.63]) {
    for (const z of [-7.25, 7.25]) {
      for (let i = 0; i < 5; i++) block("tunnel candy cane stripe", x, 1.55 + i * .75, z, .08, .32, 1.14, snow);
    }
  }
  for (const z of [18, 25, 32, 39, 46]) {
    for (const side of [-1, 1]) {
      const x = side * 7.85;
      block("lantern post", x, .76, z, .22, 1.52, .22, pine);
      block("lantern glass", x, 1.56, z, .51, .55, .51, lights[0]);
      cone("lantern cap", x, 1.92, z, .91, .35, green);
    }
  }

  function parcel(parent: TransformNode | undefined, x: number, y: number, z: number, color: StandardMaterial, ribbon = gold) {
    block("gift box", x, y, z, 1.29, 1.06, 1.15, color, parent);
    block("gift lid", x, y + .51, z, 1.39, .24, 1.25, color, parent);
    block("gift ribbon", x, y + .10, z, .24, 1.12, 1.27, ribbon, parent);
    block("gift ribbon", x, y + .10, z, 1.41, 1.12, .24, ribbon, parent);
    for (const side of [-1, 1]) {
      const loop = place(CreateTorus("gift bow loop", { diameter: .37, thickness: .075, tessellation: 12 }, scene),
        x + side * .19, y + .72, z, ribbon, parent);
      loop.rotation.set(Math.PI / 2, 0, side * .65);
    }
  }
  parcel(undefined, treeX - 2.6, .54, treeZ - 1.6, red);
  parcel(undefined, treeX + 2, .54, treeZ - 2.1, pine);
  parcel(undefined, treeX + 2.5, .54, treeZ + 1.45, red);

  const presents = stops.map((stop, i) => {
    const root = new TransformNode("collectible Christmas gift", scene);
    root.position.set(stop.x, stop.y, stop.z);
    parcel(root, 0, 0, 0, i % 2 ? green : red, lights[0]);
    const marker = createStarMesh(scene, "gift marker");
    marker.material = lights[3];
    marker.scaling.setAll(.42);
    marker.position.y = 1.63;
    marker.parent = root;
    return { ...stop, root, found: false };
  });

  const flakes = reducedMotion ? undefined : createSnowfall(scene);
  const celebration = reducedMotion ? undefined : createGiftSparkles(scene, lights);
  let found = 0;
  let time = 0;
  function step(car: { x: number; y: number; z: number }) {
    const present = presents.find((gift) => !gift.found && Math.abs(gift.y - car.y) < 1.55
      && Math.hypot(gift.x - car.x, gift.z - car.z) < 2.55);
    if (!present) return false;
    present.found = true;
    present.root.setEnabled(false);
    found++;
    const complete = found === presents.length;
    if (complete) topperMaterial.emissiveColor.set(1, .94, .57);
    celebration?.start(present, complete);
    return true;
  }

  function update(dt: number, camera: Vector3) {
    time += dt;
    for (const [i, { root, y, found }] of presents.entries()) {
      if (found) continue;
      root.position.y = y + (reducedMotion ? 0 : Math.sin(time * 2.45 + i) * .18);
      root.rotation.y = (reducedMotion ? 0 : time * .71) + i * .6;
    }
    flakes?.(dt, camera);
    celebration?.update(dt);
  }

  function reset() {
    found = 0;
    celebration?.clear();
    for (const gift of presents) {
      gift.found = false;
      gift.root.setEnabled(true);
    }
    topperMaterial.emissiveColor.set(.92, .58, .19);
  }

  return {
    step, update, reset,
    progress() {
      const next = presents.find((gift) => !gift.found);
      return { found, total: presents.length, hint: next?.hint };
    },
    shadowMaterials: [green, pine, bark, snow],
  };
}

function createSnowfall(scene: Scene) {
  const source = CreateIcoSphere("snowflake source", { radius: 1, subdivisions: 1 }, scene);
  const material = paint(scene, "#f2faff");
  material.disableLighting = true;
  material.emissiveColor.copyFrom(material.diffuseColor);
  source.material = material;
  source.isVisible = false;
  const flakes = Array.from({ length: 88 }, (_, i) => {
    const mesh = source.createInstance("snowflake");
    mesh.scaling.setAll(.027 + (i % 6) * .009);
    return { mesh, x: Math.random() * 42 - 21, y: Math.random() * 22 - 8, z: Math.random() * 42 - 21 };
  });
  return (dt: number, camera: Vector3) => {
    for (const [i, flake] of flakes.entries()) {
      flake.y -= dt * (1.3 + i % 7 * .23);
      flake.x += dt * .42;
      if (flake.y < -8) flake.y += 22;
      if (flake.x > 21) flake.x -= 42;
      flake.mesh.position.set(camera.x + flake.x, camera.y + flake.y, camera.z + flake.z);
      flake.mesh.setEnabled(flake.x ** 2 + flake.y ** 2 + flake.z ** 2 > 3.24);
    }
  };
}

function createGiftSparkles(scene: Scene, lights: StandardMaterial[]) {
  const pieces = Array.from({ length: 24 }, (_, i) => {
    const mesh = CreateBox("gift sparkle", { size: .17 }, scene);
    mesh.material = lights[i % lights.length];
    mesh.setEnabled(false);
    return mesh;
  });
  let origin = { x: 0, y: 0, z: 0 };
  let duration = 1;
  let elapsed = 0;
  let count = 0;
  function clear() {
    for (const mesh of pieces) mesh.setEnabled(false);
    count = 0;
  }
  function update(dt: number) {
    if (!count) return;
    elapsed += dt;
    if (elapsed >= duration) {
      clear();
      return;
    }
    for (let i = 0; i < count; i++) {
      const angle = i * 2.39996;
      const travel = elapsed * (1.2 + (i % 5) * .64);
      const mesh = pieces[i];
      mesh.position.set(origin.x + Math.sin(angle) * travel, origin.y + 4.6 * elapsed - 3.1 * elapsed ** 2,
        origin.z + Math.cos(angle) * travel);
      mesh.rotation.set(angle, elapsed * 5, elapsed * 4);
      mesh.scaling.setAll(Math.min(1, (duration - elapsed) * 4));
    }
  }
  return {
    clear, update,
    start(at: typeof origin, complete: boolean) {
      clear();
      origin = at;
      duration = complete ? 1.45 : .82;
      elapsed = 0;
      count = complete ? pieces.length : 12;
      for (let i = 0; i < count; i++) pieces[i].setEnabled(true);
      update(0);
    },
  };
}
