import { UniversalCamera } from "@babylonjs/core/Cameras/universalCamera.js";
import { Engine } from "@babylonjs/core/Engines/engine.js";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { Scene } from "@babylonjs/core/scene.js";
import { clamp } from "../driveInput";
import { createControls } from "../racing/controls";
import { matchingCrates, nextIsland } from "./islands";
import { createScenery } from "./scenery";
import { createTiltSteering } from "./tilt";
import "./ship.css";

const deckHeight = 2.97;
const quayHeight = 2.44;
const dockSpeed = 4;
const maxSpeed = 14;
const berthRadius = 12;
const quayClearance = 32;
const quayFarEdge = 61;
const pickupX = 14;
const dropX = 18;

function angleDifference(to: number, from: number) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

function smooth(fraction: number) {
  const t = clamp(fraction, 0, 1);
  return t * t * (3 - 2 * t);
}

function setupFullscreen() {
  const button = document.querySelector<HTMLButtonElement>("#ship-fullscreen")!;
  const icon = button.querySelector("span")!;
  const active = () => document.body.hasAttribute("data-ship-fullscreen");
  const setMode = (enabled: boolean) => {
    document.body.toggleAttribute("data-ship-fullscreen", enabled);
    const label = enabled ? "Avslutt fullskjerm" : "Fullskjerm";
    button.setAttribute("aria-label", label);
    button.title = label;
    icon.textContent = enabled ? "×" : "⛶";
  };

  async function toggle() {
    if (active()) {
      if (document.fullscreenElement === document.documentElement) {
        await document.exitFullscreen();
      }
      setMode(false);
    } else {
      setMode(true);
      if (document.fullscreenEnabled) await document.documentElement.requestFullscreen();
    }
  }

  // Keep the clear view when the browser refuses native fullscreen.
  const toggleView = () => void toggle().catch(() => {});
  button.hidden = false;
  button.onclick = toggleView;
  document.addEventListener("fullscreenchange", () => {
    if (!document.fullscreenElement) setMode(false);
  });
  window.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !active()) return;
    event.preventDefault();
    if (!event.repeat) toggleView();
  }, { capture: true });
}

export function start() {
  const canvas = document.querySelector<HTMLCanvasElement>("#game")!;
  document.body.dataset.mode = "ship";
  canvas.setAttribute("aria-label", "Containerskip på havet");
  document.title = "Containerskip";
  document.querySelector("h1")!.textContent = "Containerskip";
  document.querySelector<HTMLElement>("#park-mode")!.hidden = false;
  document.querySelector<HTMLElement>("#ship-hud")!.hidden = false;
  document.querySelector<HTMLElement>("#driving-help")!.hidden = true;
  document.querySelector<HTMLElement>("#ship-help")!.hidden = false;
  document.querySelector<HTMLElement>("#ship-throttle-setting")!.hidden = false;
  document.querySelector("#reset")!.textContent = "Sett skipet tilbake";
  document.querySelector('[data-key="arrowup"]')!.setAttribute("aria-label", "Seil framover");
  const bearing = document.querySelector<HTMLElement>("#ship-bearing")!;
  const destination = document.querySelector("#ship-destination")!;
  const distanceText = document.querySelector("#ship-distance")!;
  const message = document.querySelector("#ship-message")!;
  const scoreText = document.querySelector("#ship-score")!;
  const cargoBadge = document.querySelector<HTMLElement>("#ship-cargo-badge")!;
  const autoThrottleButton = document.querySelector<HTMLButtonElement>("#ship-auto-throttle")!;
  const autoThrottleLabel = autoThrottleButton.querySelector("span")!;
  const autoThrottleCheckbox = document.querySelector<HTMLInputElement>("#ship-throttle-checkbox")!;
  const tiltSteering = createTiltSteering();
  let autoThrottle = true;
  function setAutoThrottle(enabled: boolean) {
    autoThrottle = enabled;
    autoThrottleButton.setAttribute("aria-pressed", String(enabled));
    autoThrottleLabel.textContent = enabled ? "på" : "av";
    autoThrottleCheckbox.checked = enabled;
  }
  setAutoThrottle(true);
  autoThrottleButton.onclick = () => setAutoThrottle(!autoThrottle);
  autoThrottleCheckbox.onchange = () => setAutoThrottle(autoThrottleCheckbox.checked);

  const engine = new Engine(canvas, true);
  engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 1.5));
  const scene = new Scene(engine);
  const light = new HemisphericLight("ocean daylight", new Vector3(-.45, 1, -.3), scene);
  light.intensity = 1.22;
  const camera = new UniversalCamera("ship chase", new Vector3(0, 23, -25), scene);
  camera.minZ = .5;
  camera.maxZ = 600;
  const { ship, cargo, ports, container, wake } = createScenery(scene);
  type Harbor = (typeof ports)[number];
  let target = ports[0];
  let score = 0;
  let previousPort: Harbor | undefined;
  let speed = 0;
  let time = 0;
  let docking: { port: Harbor; elapsed: number; origin: Vector3; heading: number } | undefined;
  const cameraAim = new Vector3();

  function distanceTo(port: Harbor) {
    const { position } = ship;
    return Math.hypot(port.island.x - position.x, port.island.z - position.z);
  }

  function bearingTo(port: Harbor) {
    return Math.atan2(port.island.x - ship.position.x, port.island.z - ship.position.z);
  }

  function reset() {
    if (docking) {
      const { port } = docking;
      port.cranes.forEach((crane, index) => {
        cargo[index].root.parent = ship;
        cargo[index].root.position.set(0, deckHeight, crane.bay);
        crane.outgoing.root.parent = port.root;
        crane.outgoing.root.position.set(pickupX, quayHeight, crane.bay);
        crane.move(pickupX, 9.6);
      });
      docking = undefined;
    }
    previousPort = undefined;
    speed = 0;
    ship.position.set(0, 0, 0);
    ship.rotation.set(0, bearingTo(target), 0);
  }
  const controls = createControls(reset);
  reset();
  setupFullscreen();
  for (const port of ports) for (const crane of port.cranes) crane.move(pickupX, 9.6);
  const resize = () => {
    engine.resize();
    camera.fov = engine.getAspectRatio(camera) < .8 ? 1.1 : .87;
  };
  resize();
  window.addEventListener("resize", resize);

  function finishDelivery(port: Harbor) {
    const bonus = matchingCrates(port.island, cargo.map((crate) => crate.destination));
    port.cranes.forEach((crane, index) => {
      crane.delivered = cargo[index];
      crane.delivered.root.position.set(dropX, quayHeight, crane.bay);
      cargo[index] = crane.outgoing;
      cargo[index].root.parent = ship;
      cargo[index].root.position.set(0, deckHeight, crane.bay);
      crane.outgoing = container(nextIsland(port.island), port.root, pickupX, quayHeight, crane.bay);
      crane.move(pickupX, 9.6);
    });
    score += 1 + bonus;
    scoreText.textContent = bonus ? `Poeng: ${score} (+${bonus} bonus!)` : `Poeng: ${score} (ingen bonus)`;
    docking = undefined;
    previousPort = port;
    target = ports.find((entry) => entry.island === cargo[0].destination)!;
  }

  function transfer(port: Harbor, elapsed: number) {
    const unloading = elapsed < 5;
    const t = unloading ? elapsed : elapsed - 5;
    port.cranes.forEach((crane, index) => {
      const box = (unloading ? cargo[index] : crane.outgoing).root;
      const fromX = unloading ? 0 : pickupX;
      const toX = unloading ? dropX : 0;
      const fromY = unloading ? deckHeight : quayHeight;
      const toY = unloading ? quayHeight : deckHeight;
      if (t < 1) {
        const restX = unloading ? pickupX : dropX;
        crane.move(restX + (fromX - restX) * smooth(t * 2), 9.6 + (fromY + .87 - 9.6) * smooth(t * 2 - 1));
        return;
      }
      if (box.parent === ship) {
        box.parent = port.root;
        box.position.set(0, deckHeight, crane.bay);
      }
      const x = fromX + (toX - fromX) * smooth((t - 1.7) / 1.65);
      const y = t < 1.7
        ? fromY + (8 - fromY) * smooth((t - 1) / .7)
        : 8 + (toY - 8) * smooth((t - 3.35) / .9);
      box.position.set(x, y, crane.bay);
      const retreat = unloading ? 0 : smooth((t - 4.6) / .4);
      const hookY = y + .87 + (9.6 - toY - .87) * smooth((t - 4.25) / .35);
      crane.move(x + (pickupX - x) * retreat, hookY);
    });
  }

  function blocked(x: number, z: number) {
    return ports.some((port) => {
      const local = port.toLocal(x, z);
      return Math.abs(local.z) < quayClearance && local.x > 4 && local.x < quayFarEdge;
    });
  }

  function nearestBerthDistance() {
    let distance = Infinity;
    for (const port of ports) {
      if (port !== previousPort) distance = Math.min(distance, distanceTo(port));
    }
    return distance;
  }

  function setText(node: Element, value: string) {
    if (node.textContent !== value) node.textContent = value;
  }

  engine.runRenderLoop(() => {
    const dt = Math.min(engine.getDeltaTime() / 1000, .05);
    const input = controls.read(tiltSteering());
    const position = ship.position;
    if (!controls.paused()) {
      time += dt;
      if (docking) {
        const { port } = docking;
        docking.elapsed += dt;
        const blend = smooth(docking.elapsed / 1.7);
        position.x = docking.origin.x + (port.island.x - docking.origin.x) * blend;
        position.z = docking.origin.z + (port.island.z - docking.origin.z) * blend;
        position.y = 0;
        ship.rotation.y = docking.heading + angleDifference(port.island.heading, docking.heading) * blend;
        ship.rotation.z = 0;
        if (docking.elapsed >= 11.7) finishDelivery(port);
        else if (docking.elapsed >= 1.7) transfer(port, docking.elapsed - 1.7);
      } else {
        if (input.parking) {
          speed = 0;
        } else if (autoThrottle && input.brake <= .08) {
          const cruisingSpeed = clamp((nearestBerthDistance() - 5) * .65, 2.2, 8);
          speed += clamp(cruisingSpeed - speed, -7 * dt, 2.6 * dt);
        } else {
          const throttle = autoThrottle ? 0 : input.accelerator;
          speed = clamp(speed + (throttle * 5.5 - input.brake * 10 - .75 - speed * .16) * dt, 0, maxSpeed);
        }
        ship.rotation.y += input.steer * dt * (.83 + speed * .012);
        ship.rotation.z = -.09 * input.steer + Math.sin(time * 1.8) * .022;
        position.y = Math.sin(time * 1.65) * .085;
        const nextX = clamp(position.x + Math.sin(ship.rotation.y) * speed * dt, -145, 145);
        const nextZ = clamp(position.z + Math.cos(ship.rotation.y) * speed * dt, -145, 145);
        if (!blocked(nextX, position.z)) position.x = nextX;
        if (!blocked(position.x, nextZ)) position.z = nextZ;
        if (previousPort && distanceTo(previousPort) >= berthRadius + 5) previousPort = undefined;
        if (speed <= dockSpeed) {
          const port = ports.find((entry) => entry !== previousPort && distanceTo(entry) < berthRadius);
          if (port) {
            for (const crane of port.cranes) {
              crane.delivered?.root.dispose();
              crane.delivered = undefined;
            }
            docking = { port, elapsed: 0, origin: position.clone(), heading: ship.rotation.y };
            speed = 0;
          }
        }
      }
    }
    const harbor = docking?.port ?? target;
    const heading = ship.rotation.y;
    const forwardX = Math.sin(heading);
    const forwardZ = Math.cos(heading);
    camera.position.set(position.x - forwardX * 25, 23, position.z - forwardZ * 25);
    cameraAim.set(position.x + forwardX * 8, 2, position.z + forwardZ * 8);
    camera.setTarget(cameraAim);
    for (const { trail, side, i } of wake) {
      trail.setEnabled(speed > 1);
      const along = 8 + (i + time * 4) % 8 * 1.8;
      const across = side * (1.2 + along * .21);
      trail.position.x = position.x - Math.sin(heading) * along + Math.cos(heading) * across;
      trail.position.z = position.z - Math.cos(heading) * along - Math.sin(heading) * across;
      trail.rotation.y = heading + side * .38;
    }
    for (const entry of ports) {
      entry.marker.setEnabled(entry !== previousPort && !docking);
      entry.marker.visibility = entry === target ? .68 : .34;
    }
    const course = angleDifference(bearingTo(target), heading);
    bearing.style.transform = docking ? "" : `rotate(${course}rad)`;
    bearing.hidden = Boolean(docking);
    setText(destination, harbor.island.name);
    setText(cargoBadge, cargo[0].destination.symbol);
    cargoBadge.style.backgroundColor = cargo[0].destination.color;
    const remaining = distanceTo(target);
    setText(distanceText, docking ? "Ved kaia" : `${Math.round(remaining)} m · ${Math.round(speed * 1.94)} knop`);
    const direction = Math.abs(course) < .24 ? "Seil rett fram." : Math.abs(course) > 2.7 ? "Snu skipet." : course > 0 ? "Sving til høyre." : "Sving til venstre.";
    setText(message, docking
      ? docking.elapsed < 1.7 ? "Legger til ved kaia …" : docking.elapsed < 6.7 ? "Kranene løfter av containerne." : "Kranene laster nye containere."
      : autoThrottle && nearestBerthDistance() < 17 ? "Bremser inn mot kaia."
      : !autoThrottle && nearestBerthDistance() < 29 ? "Brems ved det fargede feltet for å legge til." : direction);
    scene.render();
  });
}
