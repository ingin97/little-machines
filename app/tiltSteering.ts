import { clamp } from "./driveInput";

export function createTiltSteering(setting: HTMLElement, onActiveChange: (active: boolean) => void, onSteer?: (steer: number) => void) {
  const checkbox = setting.querySelector("input")!;
  const status = setting.querySelector("[role=status]")!;
  const orientation = window.DeviceOrientationEvent as (typeof DeviceOrientationEvent & {
    requestPermission?: () => Promise<"granted" | "denied">;
  }) | undefined;
  const screenAngle = () => window.screen.orientation?.angle ?? window.orientation ?? 0;
  const radians = Math.PI / 180;
  let active = false;
  let disposed = false;
  let center: number | undefined;
  let angle = screenAngle();
  let steer = 0;
  let sensorTimeout: number | undefined;

  if (!orientation || !window.matchMedia("(any-pointer: coarse)").matches) {
    return { active: () => false, read: () => 0, dispose: () => {} };
  }
  setting.hidden = false;

  function setSteer(value: number) {
    if (steer === value) return;
    steer = value;
    onSteer?.(value);
  }

  function readOrientation(event: DeviceOrientationEvent) {
    if (event.beta == null || event.gamma == null || document.hidden) return;
    window.clearTimeout(sensorTimeout);
    if (!active) {
      active = true;
      onActiveChange(true);
    }
    const nextAngle = screenAngle();
    if (nextAngle !== angle) {
      angle = nextAngle;
      center = undefined;
    }
    // Project gravity onto the screen's horizontal axis in either orientation.
    const x = Math.cos(event.beta * radians) * Math.sin(event.gamma * radians);
    const y = Math.sin(event.beta * radians);
    const roll = Math.asin(clamp(x * Math.cos(angle * radians) - y * Math.sin(angle * radians), -1, 1)) / radians;
    center ??= roll;
    const offset = roll - center;
    setSteer(Math.sign(offset) * clamp((Math.abs(offset) - 4) / 22, 0, 1));
    const instructions = "Vipp mot venstre eller høyre. Slå av og på for å sentrere på nytt.";
    if (status.textContent !== instructions) status.textContent = instructions;
  }

  function clearSensor() {
    window.removeEventListener("deviceorientation", readOrientation);
    window.clearTimeout(sensorTimeout);
  }

  function resetSteering() {
    center = undefined;
    setSteer(0);
  }

  function disable(message = "") {
    clearSensor();
    active = false;
    onActiveChange(false);
    resetSteering();
    checkbox.checked = false;
    status.textContent = message;
  }

  checkbox.onchange = async () => {
    if (!checkbox.checked) {
      disable();
      return;
    }
    checkbox.disabled = true;
    try {
      const permission = await (orientation.requestPermission?.() ?? "granted");
      if (disposed) return;
      if (permission !== "granted") {
        disable("Nettleseren ga ikke tilgang til bevegelsessensoren.");
        return;
      }
      status.textContent = "Hold mobilen i stillingen du vil kjøre rett fram med.";
      window.addEventListener("deviceorientation", readOrientation);
      sensorTimeout = window.setTimeout(() => disable("Fant ingen bevegelsessensor. Du kan styre med knappene."), 3000);
    } catch {
      if (!disposed) disable("Kunne ikke åpne bevegelsessensoren.");
    } finally {
      if (!disposed) checkbox.disabled = false;
    }
  };

  document.addEventListener("visibilitychange", resetSteering);
  window.screen.orientation?.addEventListener("change", resetSteering);
  return {
    active: () => active,
    read: () => active && angle === screenAngle() ? steer : 0,
    dispose() {
      disposed = true;
      clearSensor();
      checkbox.onchange = null;
      checkbox.disabled = false;
      document.removeEventListener("visibilitychange", resetSteering);
      window.screen.orientation?.removeEventListener("change", resetSteering);
    },
  };
}
