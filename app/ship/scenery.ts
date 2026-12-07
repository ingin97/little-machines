import { Color3, Color4 } from "@babylonjs/core/Maths/math.color.js";
import "@babylonjs/core/Meshes/instancedMesh.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import { islands, nextIsland, type Island } from "./islands";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Scene } from "@babylonjs/core/scene.js";

const bays = [-3.6, 3.6];

export function createScenery(scene: Scene) {
  const paints = new Map<string, StandardMaterial>();
  function paint(hex: string) {
    const existing = paints.get(hex);
    if (existing) return existing;
    const material = new StandardMaterial(hex, scene);
    material.diffuseColor = Color3.FromHexString(hex);
    material.specularColor.set(.06, .08, .1);
    paints.set(hex, material);
    return material;
  }

  function box(color: string, x: number, y: number, z: number, width: number, height: number, depth: number, parent?: TransformNode) {
    const mesh = MeshBuilder.CreateBox("ship-box", { width, height, depth }, scene);
    mesh.parent = parent ?? null;
    mesh.position.set(x, y, z);
    mesh.material = paint(color);
    return mesh;
  }

  function cylinder(color: string, x: number, y: number, z: number, top: number, bottom: number, height: number, parent?: TransformNode, tessellation = 16) {
    const mesh = MeshBuilder.CreateCylinder("ship-cylinder", { diameterTop: top, diameterBottom: bottom, height, tessellation }, scene);
    mesh.parent = parent ?? null;
    mesh.position.set(x, y, z);
    mesh.material = paint(color);
    return mesh;
  }

  const badges = new Map<Island, StandardMaterial>();
  function badge(island: Island, parent: TransformNode, x: number, y: number, z: number, size: number) {
    let material = badges.get(island);
    if (!material) {
      const texture = new DynamicTexture(island.name, 128, scene, true);
      const context = texture.getContext();
      context.fillStyle = island.color;
      context.fillRect(0, 0, 128, 128);
      context.strokeStyle = "#173747";
      context.lineWidth = 8;
      context.strokeRect(4, 4, 120, 120);
      context.fillStyle = "#173747";
      context.font = "bold 86px system-ui, sans-serif";
      const symbolWidth = context.measureText(island.symbol).width;
      context.fillText(island.symbol, (128 - symbolWidth) / 2, 94);
      texture.update();
      material = new StandardMaterial(island.name, scene);
      material.emissiveTexture = texture;
      material.disableLighting = true;
      material.backFaceCulling = false;
      badges.set(island, material);
    }
    const panel = MeshBuilder.CreatePlane("island-badge", { size }, scene);
    panel.parent = parent;
    panel.position.set(x, y, z);
    panel.material = material;
    return panel;
  }

  function container(destination: Island, parent: TransformNode, x: number, y: number, z: number) {
    const root = new TransformNode("container", scene);
    root.parent = parent;
    root.position.set(x, y, z);
    box(destination.color, 0, 0, 0, 2.45, 1.48, 4.7, root);
    for (const side of [-1, 1]) {
      for (let rib = -2; rib <= 2; rib++) {
        box(destination.accent, side * 1.24, 0, rib * .8, .09, 1.34, .1, root);
      }
      badge(destination, root, side * 1.31, 0, 0, 1.12).rotation.y = -side * Math.PI / 2;
    }
    badge(destination, root, 0, .75, 0, 1.5).rotation.x = Math.PI / 2;
    return { root, destination };
  }

  scene.clearColor = Color4.FromHexString("#B1DFF3FF");
  scene.fogMode = 3;
  scene.fogColor = Color3.FromHexString("#B1DFF3");
  scene.fogStart = 95;
  scene.fogEnd = 305;
  box("#258da6", 0, -.75, 0, 1000, 1.5, 1000);
  // Reuse one mesh for the foam flecks across the sailing area.
  const ripple = box("#59b4bf", 0, .013, 0, 1, .012, 1);
  for (let i = 0; i < 360; i++) {
    const fleck = ripple.createInstance("water-fleck");
    fleck.position.set((i * 91.37) % 355 - 177.5, .013, (i * 53.13) % 320 - 160);
    fleck.scaling.set(1.2 + i % 6 * .53, 1, .1 + i % 4 * .06);
    fleck.rotation.y = .15;
  }
  ripple.position.y = -1;

  const ship = new TransformNode("container-ship", scene);
  const hull = cylinder("#ad463c", 0, .45, 0, 2, 1.62, 1.85, ship, 8);
  hull.scaling.set(3.35, 1, 11.1);
  const side = cylinder("#17384c", 0, 1.55, 0, 2, 1.96, 1.2, ship, 8);
  side.scaling.copyFrom(hull.scaling);
  const deck = cylinder("#627f82", 0, 2.17, 0, 1.91, 1.91, .15, ship, 8);
  deck.scaling.copyFrom(hull.scaling);
  box("#f5f0d9", 0, 3.45, -6.9, 4.55, 2.48, 2.98, ship);
  box("#294d5e", 0, 4.43, -6.65, 4.6, .61, 3.03, ship);
  box("#f5f0d9", 0, 4.88, -6.65, 4.88, .3, 3.24, ship);
  box("#dc6942", 0, 5.2, -8, 1.16, 1.28, .9, ship);
  box("#17384c", 0, 5.85, -8, 1.2, .25, .96, ship);
  cylinder("#f7e5ae", 0, 3.25, 8.3, .16, .24, 2, ship);
  box("#f7e5ae", 0, 3.65, 8.3, 1.55, .13, .14, ship);

  for (const island of islands) {
    const channel = new TransformNode("approach-buoys", scene);
    channel.rotation.y = Math.atan2(island.x, island.z);
    for (const z of [47, 66]) for (const x of [-9, 9]) {
      const color = x < 0 ? "#e55c47" : "#77d3a0";
      cylinder(color, x, .24, z, .86, 1.35, .55, channel);
      cylinder(color, x, .86, z, .26, .45, 1.2, channel);
      cylinder("#fff1bb", x, 1.5, z, .42, .42, .24, channel);
    }
  }

  function tree(root: TransformNode, x: number, z: number, height: number, color = "#447d6f") {
    cylinder("#825c46", x, 3.6, z, .24, .38, 1.4, root, 6);
    cylinder(color, x, 4 + height / 2, z, 0, height * .7, height, root, 7);
  }

  function cabin(root: TransformNode, x: number, y: number, z: number, color: string) {
    box(color, x, y + 1.3, z, 4.3, 2.6, 4.8, root);
    for (const side of [-1, 1]) {
      const roof = box("#654d51", x + side * 1.12, y + 3.02, z, 2.56, .22, 5.2, root);
      roof.rotation.z = -side * .35;
      box("#cdeaf0", x - 2.17, y + 1.55, z + side * 1.05, .06, .75, .82, root);
    }
    box("#5c4c52", x - 2.18, y + .78, z, .08, 1.56, .75, root);
  }

  function lighthouse(root: TransformNode, accent: string, tall: boolean) {
    const towerHeight = tall ? 10 : 6;
    const top = 1.7 + towerHeight;
    cylinder("#faf2d8", 21, 1.7 + towerHeight / 2, 20, 2.2, 3.3, towerHeight, root);
    for (const fraction of tall ? [.29, .65] : [.53]) {
      cylinder(accent, 21, 1.7 + fraction * towerHeight, 20, 3.35 - fraction, 3.55 - fraction, 1.2, root);
    }
    cylinder("#3d5158", 21, top, 20, 3.05, 2.75, .32, root);
    cylinder("#fcdb80", 21, top + .65, 20, 1.8, 1.8, 1.15, root);
    cylinder(accent, 21, top + 1.68, 20, 0, 3.1, 1.6, root);
  }

  function islandLandmarks(island: Island, root: TransformNode) {
    switch (island.name) {
      case "Solvika":
        lighthouse(root, island.accent, false);
        cabin(root, 37, 3, 13, "#fff2c4");
        cabin(root, 43, 3, 19, "#efb773");
        break;
      case "Revøya":
        for (const [x, z, height] of [[42, 2, 7], [47, 10, 10], [46, 18, 6], [38, 20, 4]]) {
          const rock = cylinder("#93857d", x, 3 + height / 2, z, height * .32, height * .94, height, root, 6);
          rock.rotation.z = .15;
        }
        cabin(root, 27, 1.7, 17, island.color);
        box("#fff2dc", 24.73, 3.65, 17, .12, .36, 1.05, root);
        box("#fff2dc", 24.73, 3.65, 17, .12, 1.05, .36, root);
        break;
      case "Skogøya":
        for (let i = 0; i < 13; i++) {
          tree(root, 41 + (i * 4.3) % 10, i * 3.1 - 12, 4.8 + i % 4, i % 2 ? "#316d55" : "#4a8862");
        }
        cabin(root, 34, 3, 11, "#d09d65");
        for (let i = 0; i < 4; i++) {
          const log = cylinder("#9d7049", 29 + i * .8, 2.25, 7, .68, .73, 3.5, root, 9);
          log.rotation.x = Math.PI / 2;
        }
        break;
      case "Fyrhavn":
        lighthouse(root, island.accent, true);
        for (let i = 0; i < 6; i++) {
          const rock = cylinder("#8e9faa", 43 + (i % 3) * 4, 3.7, i * 4.1 - 3, 3, 5, 2.6 + i % 3, root, 6);
          rock.rotation.z = -.2;
        }
        cabin(root, 37, 3, 15, "#d6e4e4");
        break;
      case "Fossøya": {
        cylinder("#65867f", 42, 6.2, 8, 11, 23, 10, root, 7);
        cylinder("#72a185", 43, 11.35, 8, 10, 12, .42, root, 7);
        // The long faces of the falls follow the steep side of the hill into the pool.
        box("#57bfd0", 33.6, 7.25, 8, .19, 9.8, 2.4, root).rotation.z = -.5;
        box("#d4fcf3", 33.36, 7.25, 8.35, .2, 9.75, .42, root).rotation.z = -.5;
        const pool = cylinder("#64c6cd", 29.8, 3.08, 8, 5.4, 5.4, .12, root, 12);
        pool.scaling.z = 1.45;
        for (const z of [-2, 16, 22]) tree(root, 49, z, 4.5);
        break;
      }
      case "Bærøya":
        for (const [x, z] of [[34, 7], [40, 13], [34, 20]]) cabin(root, x, 3, z, "#f5cad8");
        for (let i = 0; i < 7; i++) {
          const x = 43 + (i % 2) * 3;
          const z = 2 + i * 3.1;
          cylinder("#609967", x, 3.45, z, 1.3, 2.4, 1.1, root, 7);
          cylinder("#cc5d8e", x + .24, 4.08, z, .42, .55, .36, root, 6);
        }
        break;
    }
  }

  function harbor(island: Island) {
    const { name, x, z, heading, color, accent } = island;
    const root = new TransformNode(name, scene);
    root.position.set(x, 0, z);
    root.rotation.y = heading;
    const islandCos = Math.cos(heading);
    const islandSin = Math.sin(heading);
    box("#536670", 27.5, .43, 0, 40, 2.25, 52, root);
    box("#aab8b6", 27.5, 1.56, 0, 40, .26, 52, root);
    box(color, 7.7, 1.72, 0, .4, .12, 52, root);
    box(accent, 34, 4.6, -13, 14, 6, 13, root);
    box("#e9e3cf", 34, 7.7, -13, 14.8, .4, 13.8, root);
    for (let i = -4; i <= 4; i++) {
      box("#304950", 7.6, 1.22, i * 5.5, .56, 1.15, .92, root);
    }

    const land = cylinder("#719a78", 41, .75, 4, 31, 35, 4.5, root, 9);
    land.scaling.z = 1.9;
    islandLandmarks(island, root);
    box("#455967", 26.95, 3.72, -13, .16, 3.9, 4.7, root);
    for (const z of [-17, -9]) {
      box("#d0edf0", 26.92, 5.02, z, .14, 1.32, 1.7, root);
    }
    for (let i = 0; i < 6; i++) {
      box("#647982", 26.85, 2.2 + i * .53, -13, .08, .055, 4.75, root);
    }
    for (const z of [-23, 23]) {
      cylinder("#39505c", 11.4, 4, z, .17, .28, 4.6, root, 8);
      box("#39505c", 10.96, 6.17, z, 1.15, .18, .24, root);
      box("#fff0ad", 10.45, 6.02, z, .6, .18, .45, root);
      cylinder("#49565e", 8.55, 1.95, z, .54, .46, .57, root, 8);
    }

    for (const signZ of [-16, 16]) {
      box("#39505c", 10, 4.1, signZ, .4, 5.1, .58, root);
      box(accent, 10, 6.45, signZ, .5, 4.1, 4.1, root);
      badge(island, root, 9.72, 6.45, signZ, 3.7).rotation.y = Math.PI / 2;
    }

    const marker = cylinder(color, 0, .06, 0, 1.5, 1.5, .09, root);
    marker.scaling.set(3.3, 1, 12);
    marker.visibility = .52;

    const cranes = bays.map((bay) => {
      for (const legZ of [bay - 2.8, bay + 2.8]) {
        box("#384950", 11.1, 2, legZ, 2.4, .62, 1.7, root);
        box(color, 11.1, 6.45, legZ, 1, 9.5, .82, root);
      }
      box(color, 8, 11.1, bay, 21.5, .66, .95, root);
      box(color, 11.1, 10.75, bay, .94, .52, 6.4, root);
      const trolley = box("#394b54", 11, 10.58, bay, 1.28, .53, 1.35, root);
      const cable = box("#354852", 11, 8, bay, .08, 1, .08, root);
      const spreader = box("#394b54", 11, 9.6, bay, 2.1, .28, 2.8, root);
      const outgoing = container(nextIsland(island), root, 14, 2.44, bay);
      function move(x: number, y: number) {
        trolley.position.x = cable.position.x = spreader.position.x = x;
        spreader.position.y = y;
        cable.scaling.y = 10.35 - y;
        cable.position.y = (10.35 + y) / 2;
      }
      return { bay, outgoing, delivered: undefined as ReturnType<typeof container> | undefined, move };
    });
    function toLocal(worldX: number, worldZ: number) {
      const dx = worldX - x;
      const dz = worldZ - z;
      return { x: dx * islandCos - dz * islandSin, z: dx * islandSin + dz * islandCos };
    }
    return { island, root, cranes, marker, toLocal };
  }

  const ports = islands.map(harbor);
  const cargo = bays.map((bay) => container(islands[0], ship, 0, 2.97, bay));
  const wake = [-1, 1].flatMap((side) => Array.from({ length: 8 }, (_, i) => {
    const trail = box("#89d2d6", 0, .031, 0, 1.7, .015, .35);
    return { trail, side, i };
  }));
  return { ship, cargo, ports, container, wake };
}
