import { Color3, Color4 } from "@babylonjs/core/Maths/math.color.js";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight.js";
import { Engine } from "@babylonjs/core/Engines/engine.js";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight.js";
import { Scene } from "@babylonjs/core/scene.js";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import RAPIER from "@dimforge/rapier3d-compat";
import { createRacingAudio } from "./audio";
import { createDrivingParticles } from "./particles";
import { createChaseCamera } from "./camera";
import { createLocalMultiplayer } from "./localMultiplayer";
import { createControls } from "./controls";
import { createVehicle, sprintHandling, sprintTopSpeed, stepTime } from "./vehicle";
import { createWorld, spawn } from "./world";
import { createSprintCourse } from "./sprintCourse";
import { createSprint } from "./sprint";
import "./racing.css";

async function start() {
  const canvas = document.querySelector<HTMLCanvasElement>("#game")!;
  const params = new URLSearchParams(location.search);
  const racing = params.get("mode") === "sprint";
  const christmas = !racing && params.get("season") !== "summer";
  await RAPIER.init();
  const engine = new Engine(canvas, true);
  // A visible wheel player keeps driving when the keyboard window has focus.
  engine.renderEvenInBackground = true;
  const preferredScale = 1 / Math.min(window.devicePixelRatio || 1, 1.35);
  engine.setHardwareScalingLevel(preferredScale);
  let qualitySamples = 0;
  let totalFrameTime = 0;
  const scene = new Scene(engine);
  const sky = christmas ? "#abbad8" : "#A6E0EB";
  scene.clearColor = christmas ? new Color4(0, 0, 0, 0) : Color4.FromHexString(sky + "FF");
  scene.fogMode = Scene.FOGMODE_LINEAR;
  scene.fogColor = Color3.FromHexString(sky);
  scene.fogStart = 93;
  scene.fogEnd = 272;

  const ambient = new HemisphericLight("sky", new Vector3(0, 1, 0), scene);
  ambient.intensity = christmas ? .95 : .84;
  ambient.groundColor = Color3.FromHexString(christmas ? "#a0acd1" : "#B4BC93");
  const sun = new DirectionalLight("sun", new Vector3(-.45, -1, .36), scene);
  sun.intensity = christmas ? .78 : 1.18;
  if (christmas) sun.diffuse = Color3.FromHexString("#ffe2c4");
  sun.shadowFrustumSize = 44;
  sun.shadowMinZ = 1;
  sun.shadowMaxZ = 95;
  const shadows = new ShadowGenerator(1024, sun);
  shadows.usePercentageCloserFiltering = true;
  shadows.bias = .001;
  shadows.normalBias = .07;

  const physics = new RAPIER.World({ x: 0, y: -16, z: 0 });
  physics.timestep = stepTime;
  const ridge = params.get("track") === "ridge";
  const course = racing ? createSprintCourse(scene, physics, ridge) : undefined;
  const reducedMotion = christmas && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const playground = racing ? undefined : createWorld(scene, physics, shadows, christmas, reducedMotion);
  const holiday = playground?.holiday;
  const startingLane = course?.spawn ?? (params.get("input") === "keyboard" ? { ...spawn, x: -3.35 } : spawn);
  const car = createVehicle(scene, physics, shadows, startingLane, playground?.padAt ?? (() => -1),
    racing ? sprintHandling : undefined, christmas);
  const sprint = course && createSprint(scene, course, car);
  const controls = createControls(sprint?.reset ?? car.reset, racing);
  if (racing) {
    document.body.dataset.mode = "sprint";
    document.title = "Tidkjøring · Kjøreparken";
    document.querySelector("h1")!.textContent = "Tidkjøring";
    document.querySelector("canvas")!.setAttribute("aria-label", "Tidkjøring");
    document.querySelector<HTMLElement>("#sprint-hud")!.hidden = false;
    document.querySelector<HTMLButtonElement>("#sprint-retry")!.hidden = false;
    document.querySelector<HTMLButtonElement>("#sprint-retry")!.onclick = sprint!.reset;
    document.querySelector<HTMLAnchorElement>("#sprint-mode")!.hidden = true;
    const parkLink = document.querySelector<HTMLAnchorElement>("#park-mode")!;
    for (const link of document.querySelectorAll<HTMLAnchorElement>("[data-track]")) {
      const trackParams = new URLSearchParams(params);
      if (link.dataset.track === "ridge") trackParams.set("track", "ridge");
      else trackParams.delete("track");
      link.href = `?${trackParams}`;
      if ((link.dataset.track === "ridge") === ridge) link.setAttribute("aria-current", "page");
    }
    params.delete("mode");
    params.delete("track");
    parkLink.href = params.size ? `?${params}` : "./racing.html";
    parkLink.hidden = false;
  } else {
    const sprintParams = new URLSearchParams(params);
    sprintParams.set("mode", "sprint");
    document.querySelector<HTMLAnchorElement>("#sprint-mode")!.href = `?${sprintParams}`;
    const seasonLink = document.querySelector<HTMLAnchorElement>("#park-season")!;
    const seasonParams = new URLSearchParams(params);
    if (christmas) seasonParams.set("season", "summer");
    else seasonParams.delete("season");
    seasonLink.href = seasonParams.size ? `?${seasonParams}` : "./racing.html";
    seasonLink.textContent = christmas ? "Bytt til sommerparken" : "Bytt til juleparken";
    seasonLink.hidden = false;
  }
  const giftStatus = document.querySelector<HTMLElement>("#gift-status")!;
  const giftHint = document.querySelector<HTMLElement>("#gift-hint")!;
  const giftReplay = document.querySelector<HTMLButtonElement>("#gift-replay")!;
  function updateGiftHunt() {
    const { found, total, hint } = holiday!.progress();
    giftStatus.textContent = hint ? `Julegaver ${found} av ${total}` : `Alle ${total} julegavene er funnet!`;
    giftHint.textContent = hint ?? "Julestjerna lyser! God jul!";
    giftReplay.hidden = !!hint;
    return !hint;
  }
  if (holiday) {
    document.body.dataset.mode = "christmas";
    document.title = "Jul i Kjøreparken";
    document.querySelector("h1")!.textContent = "Jul i Kjøreparken";
    canvas.setAttribute("aria-label", "Jul i Kjøreparken");
    document.querySelector<HTMLElement>("#gift-hunt")!.hidden = false;
    updateGiftHunt();
    giftReplay.onclick = () => {
      holiday.reset();
      car.reset();
      updateGiftHunt();
      canvas.focus();
    };
  }
  const raceSettings = { ...controls.settings, speed: sprintTopSpeed, automatic: false, gentle: false, reverse: false, recovery: false };
  const offRoadSettings = { ...raceSettings, speed: 10 };
  const audio = createRacingAudio();
  audio.update(controls.settings.sound, true, 0, true, 0);
  const particles = createDrivingParticles(scene, christmas);
  const contacts = new RAPIER.EventQueue(true);
  let impact = 0;
  const collectImpact = (event: RAPIER.TempContactForceEvent) => {
    if (car.ownsCollider(event.collider1()) || car.ownsCollider(event.collider2())) {
      impact = Math.max(impact, Math.min(1, (event.totalForceMagnitude() - 2800) / 8500));
    }
  };
  const chase = createChaseCamera(scene, physics, car, startingLane, christmas ? 1.62 : undefined);
  function resize() {
    engine.resize();
    if (christmas) chase.camera.fov = engine.getAspectRatio(chase.camera) < .8 ? 1.17 : .93;
  }
  resize();
  let accumulator = 0;
  chase.update(0);
  const localPlayers = !racing ? createLocalMultiplayer(scene, () => {
    const point = car.root.position;
    const rotation = car.root.rotationQuaternion!;
    return {
      position: [point.x, point.y, point.z],
      rotation: [rotation.x, rotation.y, rotation.z, rotation.w],
      look: controls.settings.car,
      speed: controls.paused() ? 0 : car.wheelSpeed(),
      steering: car.steering(),
      reset: car.revision(),
    };
  }, document.querySelector("#local-players")!, christmas) : undefined;
  window.addEventListener("pagehide", () => localPlayers?.disconnect());
  window.addEventListener("pageshow", () => localPlayers?.reconnect());
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) audio.update(controls.settings.sound, false, 0, true, 0);
  });
  engine.runRenderLoop(() => {
    if (document.hidden) {
      accumulator = 0;
      return;
    }
    const rawFrameTime = engine.getDeltaTime();
    const dt = Math.min(rawFrameTime / 1000, .075);
    const input = controls.read();
    const active = !controls.paused();
    impact = 0;
    let scored = false;
    let collected = false;
    let giftFound = false;
    let knocked = false;
    if (!active) {
      accumulator = 0;
    } else {
      accumulator += dt;
      while (accumulator >= stepTime) {
        if (!sprint || sprint.beforeStep()) {
          car.step(input, course ? (course.isGrass(car.position()) ? offRoadSettings : raceSettings) : controls.settings);
          physics.step(contacts);
          sprint?.afterStep();
          if (playground) {
            scored = playground.checkGoals(stepTime, car.root.position) || scored;
            const feedback = playground.stepStuntToys(stepTime, car.position());
            collected ||= feedback.collected;
            knocked ||= feedback.knocked;
            giftFound = (holiday?.step(car.position()) ?? false) || giftFound;
          }
          contacts.drainContactForceEvents(collectImpact);
          impact = Math.max(impact, car.takeLanding());
        }
        accumulator -= stepTime;
      }
      const renderScale = engine.getHardwareScalingLevel();
      if (renderScale < 1.5 && rawFrameTime > 0 && rawFrameTime < 150) {
        totalFrameTime += rawFrameTime;
        if (++qualitySamples === 120) {
          if (totalFrameTime / qualitySamples > 23) {
            engine.setHardwareScalingLevel(Math.min(1.5, renderScale * 1.15));
          }
          qualitySamples = totalFrameTime = 0;
        }
      }
    }
    car.setLook(controls.settings.car);
    car.sync(active && (!sprint || sprint.driving()) ? accumulator / stepTime : 1, dt);
    const speed = car.speed();
    const grounded = car.grounded();
    const boost = car.boost();
    playground?.sync(car.root.position, boost, active ? dt : 0);
    audio.update(controls.settings.sound, active, sprint && !sprint.driving() ? 0 : speed, grounded, boost);
    sprint?.draw(active ? accumulator / stepTime : 1);
    if (active && (!sprint || sprint.driving())) {
      audio.impact(impact);
      if (scored) audio.goalChime();
      if (collected) audio.starChime();
      if (giftFound) audio.giftChime(updateGiftHunt());
      if (knocked) audio.bowlingChime();
      particles.update(dt, car.root.position, car.root.rotationQuaternion!, speed, grounded, boost, impact,
        (course ?? playground)!.isGrass(car.root.position));
    }
    localPlayers?.update(dt);
    chase.update(dt);
    holiday?.update(active ? dt : 0, chase.camera.position);
    sun.position.set(car.root.position.x + 18, 42, car.root.position.z - 16);
    scene.render();
  });
  window.addEventListener("resize", resize);
}

void start().catch((error: unknown) => {
  console.error(error);
  document.querySelector("#status")!.textContent = "Kunne ikke starte 3D-spillet. Prøv å laste siden på nytt.";
});
