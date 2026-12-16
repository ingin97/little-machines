import { clamp } from "../driveInput";

export function createTiltSteering() {
  const setting = document.querySelector<HTMLElement>("#ship-tilt-setting")!;
  const checkbox = document.querySelector<HTMLInputElement>("#ship-tilt-checkbox")!;
  const status = document.querySelector<HTMLElement>("#ship-tilt-status")!;
  const orientation = window.DeviceOrientationEvent as (typeof DeviceOrientationEvent & {
    requestPermission?: () => Promise<"granted" | "denied">;
  }) | undefined;
  const screenAngle = () => window.screen.orientation?.angle ?? window.orientation ?? 0;
  const radians = Math.PI / 180;
  let enabled = false;
  let center: number | undefined;
  let angle = screenAngle();
  let steer = 0;
  let sensorTimeout: number | undefined;

  if (!orientation || !window.matchMedia("(any-pointer: coarse)").matches) return () => 0;
  setting.hidden = false;
  const steeringButtons = document.querySelectorAll<HTMLButtonElement>(
    '.touch [data-key="arrowleft"], .touch [data-key="arrowright"]',
  );

  function setEnabled(active: boolean) {
    enabled = active;
    for (const button of steeringButtons) button.hidden = active;
  }

  function readOrientation(event: DeviceOrientationEvent) {
    if (event.beta == null || event.gamma == null || document.hidden) return;
    window.clearTimeout(sensorTimeout);
    if (!enabled) setEnabled(true);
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
    steer = Math.sign(offset) * clamp((Math.abs(offset) - 4) / 22, 0, 1);
    const instructions = "Vipp mot venstre eller høyre. Slå av og på for å sentrere på nytt.";
    if (status.textContent !== instructions) status.textContent = instructions;
  }

  function disable(message = "") {
    window.removeEventListener("deviceorientation", readOrientation);
    window.clearTimeout(sensorTimeout);
    setEnabled(false);
    center = undefined;
    steer = 0;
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
      if (orientation.requestPermission && await orientation.requestPermission() !== "granted") {
        disable("Nettleseren ga ikke tilgang til bevegelsessensoren.");
        return;
      }
      status.textContent = "Hold mobilen i stillingen du vil seile rett fram med.";
      window.addEventListener("deviceorientation", readOrientation);
      sensorTimeout = window.setTimeout(() => disable("Fant ingen bevegelsessensor. Du kan styre med knappene."), 3000);
    } catch {
      disable("Kunne ikke åpne bevegelsessensoren.");
    } finally {
      checkbox.disabled = false;
    }
  };

  document.addEventListener("visibilitychange", () => {
    center = undefined;
    steer = 0;
  });

  return () => enabled && angle === screenAngle() ? steer : 0;
}
