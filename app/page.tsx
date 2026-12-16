"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { combinedPedals, firstGamepad, steeringDeadZone } from "./driveInput";
import { TractorGame3D } from "./TractorGame3D";
import { ConstructionGame3D } from "./ConstructionGame3D";
import { isVehicleMode, VEHICLES, vehicleConfig, type VehicleMode } from "./vehicleModes";
import { setupFullscreen } from "./gameFullscreen";
import { createModeMenu } from "./gameModes";
import { createTiltSteering } from "./tiltSteering";
import { bindCanvasTouch } from "./canvasTouch";
import { playUiSound, speakNorwegian, stopSpeech, unlockAudio } from "./gameAudio";

type Keys = { left: boolean; right: boolean; up: boolean; down: boolean };
const requestedMode = () => new URLSearchParams(location.search).get("mode");
const initialVehicle = () => {
  const requested = requestedMode();
  const saved = localStorage.getItem("little-machine-vehicle");
  return isVehicleMode(requested) ? requested : isVehicleMode(saved) ? saved : "tractor";
};

type WheelState = { id: string; steering: number; pedal: number } | null;

export default function Home() {
  const [wheel, setWheel] = useState<WheelState>(null);
  const [keys, setKeys] = useState<Keys>({ left: false, right: false, up: false, down: false });
  const [touchSteering, setTouchSteering] = useState({ left: false, right: false });
  const [autoDrive, setAutoDrive] = useState(() => localStorage.getItem("little-tractor-mode") !== "manual");
  const [mode, setMode] = useState(initialVehicle);
  const [menuOpen, setMenuOpen] = useState(() => !isVehicleMode(requestedMode()));
  const [soundEnabled, setSoundEnabled] = useState(() => localStorage.getItem("little-machine-sound") !== "off");
  const [pageVisible, setPageVisible] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tiltActive, setTiltActive] = useState(false);
  const [tiltSteer, setTiltSteer] = useState(0);
  const [touchForward, setTouchForward] = useState(false);
  const tiltSetting = useRef<HTMLDivElement>(null);
  const fullscreen = useRef<HTMLButtonElement>(null);
  const menuDialog = useRef<HTMLDialogElement>(null);
  const highlightMode = useRef<(current: string) => void>(null);
  const game = useRef<HTMLElement>(null);
  const settingsDialog = useRef<HTMLDialogElement>(null);
  const openSettings = useCallback(() => {
    const dialog = settingsDialog.current;
    if (!dialog || dialog.open) return;
    setKeys({ left: false, right: false, up: false, down: false });
    setTouchSteering({ left: false, right: false });
    stopSpeech();
    dialog.showModal();
    setSettingsOpen(true);
  }, []);

  useEffect(() => setupFullscreen(fullscreen.current!), []);

  useEffect(() => {
    const tilt = createTiltSteering(tiltSetting.current!, (active) => {
      setTouchSteering({ left: false, right: false });
      setTiltActive(active);
    }, setTiltSteer);
    return tilt.dispose;
  }, []);

  useEffect(() => {
    if (!tiltActive || autoDrive || settingsOpen || menuOpen) return;
    const canvas = game.current!.querySelector("canvas")!;
    const touch = bindCanvasTouch(canvas, () => "forward", (pedal) => setTouchForward(pedal === "forward"));
    return touch.dispose;
  }, [tiltActive, autoDrive, settingsOpen, menuOpen, mode]);

  useEffect(() => {
    const updateVisibility = () => setPageVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", updateVisibility);
    return () => document.removeEventListener("visibilitychange", updateVisibility);
  }, []);

  useEffect(() => {
    localStorage.setItem("little-tractor-mode", autoDrive ? "auto" : "manual");
  }, [autoDrive]);

  useEffect(() => {
    let frame = 0;
    const readWheel = () => {
      const pad = firstGamepad();
      setWheel(pad ? { id: pad.id, steering: pad.axes[0] ?? 0, pedal: pad.axes[1] ?? 0 } : null);
      frame = requestAnimationFrame(readWheel);
    };
    frame = requestAnimationFrame(readWheel);
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const update = (event: KeyboardEvent, pressed: boolean) => {
      const key = event.key.toLowerCase();
      if (["arrowleft", "arrowright", "arrowup", "arrowdown", "a", "d", "w", "s"].includes(key)) event.preventDefault();
      setKeys((current) => ({
        left: key === "arrowleft" || key === "a" ? pressed : current.left,
        right: key === "arrowright" || key === "d" ? pressed : current.right,
        up: key === "arrowup" || key === "w" ? pressed : current.up,
        down: key === "arrowdown" || key === "s" ? pressed : current.down,
      }));
    };
    const down = (event: KeyboardEvent) => {
      if (event.defaultPrevented || menuDialog.current?.open || settingsDialog.current?.open || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === "Escape" && !event.repeat) {
        event.preventDefault();
        openSettings();
        return;
      }
      update(event, true);
    };
    const up = (event: KeyboardEvent) => {
      if (!settingsDialog.current?.open) update(event, false);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, [openSettings]);

  const keyboardSteering = Number(keys.right) - Number(keys.left);
  const buttonSteering = Number(touchSteering.right) - Number(touchSteering.left);
  const steering = useMemo(() => {
    const raw = buttonSteering || wheel?.steering || keyboardSteering;
    return steeringDeadZone(raw) || tiltSteer;
  }, [wheel?.steering, keyboardSteering, buttonSteering, tiltSteer]);
  const { accelerator: pedalForward, brake: pedalReverse } = combinedPedals(wheel?.pedal ?? 0);

  const chooseVehicle = useCallback((vehicle: VehicleMode) => {
    unlockAudio();
    playUiSound("select", soundEnabled);
    const chosen = vehicleConfig(vehicle);
    speakNorwegian(`${chosen.name}. ${chosen.description}.`, soundEnabled);
    const url = new URL(location.href);
    url.searchParams.set("mode", vehicle);
    history.replaceState(history.state, "", url);
    setMode(vehicle);
    localStorage.setItem("little-machine-vehicle", vehicle);
    setMenuOpen(false);
  }, [soundEnabled]);

  useEffect(() => {
    highlightMode.current = createModeMenu(menuDialog.current!, chooseVehicle);
  }, [chooseVehicle]);
  useEffect(() => {
    const dialog = menuDialog.current!;
    highlightMode.current?.(mode);
    if (menuOpen && !dialog.open) dialog.showModal();
  }, [chooseVehicle, menuOpen, mode]);

  const openMenu = () => {
    stopSpeech();
    setKeys({ left: false, right: false, up: false, down: false });
    setTouchSteering({ left: false, right: false });
    setMenuOpen(true);
  };
  const toggleSound = () => {
    unlockAudio();
    setSoundEnabled((enabled) => {
      const next = !enabled;
      localStorage.setItem("little-machine-sound", next ? "on" : "off");
      if (next) playUiSound("select", true);
      else stopSpeech();
      return next;
    });
  };
  const currentVehicle = vehicleConfig(mode);
  const constructionVehicles = VEHICLES.filter((vehicle) => vehicle.scene === "construction");
  const audioActive = pageVisible && !menuOpen && !settingsOpen;
  const setTouchDirection = (direction: "left" | "right", pressed: boolean) => {
    setTouchSteering((current) => current[direction] === pressed ? current : { ...current, [direction]: pressed });
  };
  const touchButtonProps = (direction: "left" | "right") => ({
    onPointerDown: (event: React.PointerEvent<HTMLButtonElement>) => {
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      setTouchDirection(direction, true);
    },
    onPointerUp: () => setTouchDirection(direction, false),
    onPointerCancel: () => setTouchDirection(direction, false),
    onLostPointerCapture: () => setTouchDirection(direction, false),
  });

  const drivingKeys = touchForward ? { ...keys, up: true } : keys;
  const paused = settingsOpen || menuOpen;

  return <main className="fullscreenGame" ref={game}>
    {mode === "tractor"
      ? <TractorGame3D steering={steering} keys={drivingKeys} pedalForward={pedalForward} pedalReverse={pedalReverse} autoDrive={autoDrive} paused={paused} audioEnabled={soundEnabled} audioActive={audioActive} />
      : <ConstructionGame3D mode={mode} steering={steering} keys={drivingKeys} pedalForward={pedalForward} pedalReverse={pedalReverse} autoDrive={autoDrive} paused={paused} audioEnabled={soundEnabled} audioActive={audioActive} />}
    {!tiltActive && <div className="touchSteering" role="group" aria-label="Styring på mobil">
      <button type="button" className={touchSteering.left ? "pressed" : ""} aria-label="Styr til venstre" {...touchButtonProps("left")}><span aria-hidden="true">←</span></button>
      <button type="button" className={touchSteering.right ? "pressed" : ""} aria-label="Styr til høyre" {...touchButtonProps("right")}><span aria-hidden="true">→</span></button>
    </div>}
    <button type="button" className="vehicleMenuButton" onClick={openMenu} aria-haspopup="dialog" aria-label={`Spillmodus. Valgt maskin: ${currentVehicle.name}`}><span aria-hidden="true">{currentVehicle.icon}</span> Spillmodus</button>
    <button type="button" className="machineFullscreen" ref={fullscreen} aria-label="Fullskjerm" title="Fullskjerm"><span aria-hidden="true">⛶</span></button>
    {mode !== "tractor" && <div className="constructionTools" aria-label="Bytt byggeplassmaskin">
      {constructionVehicles.map((vehicle) => <button key={vehicle.id} className={vehicle.id === mode ? "active" : ""} onClick={() => chooseVehicle(vehicle.id)} aria-label={`Bytt til ${vehicle.name.toLowerCase()}`} aria-pressed={vehicle.id === mode} style={{ "--vehicle-color": vehicle.color } as React.CSSProperties}>
        <span aria-hidden="true">{vehicle.icon}</span><strong>{vehicle.name}</strong>
      </button>)}
    </div>}
    <div className="adultControls">
      <span className={wheel ? "wheelOnline" : ""}>{wheel ? "Ratt tilkoblet" : "WASD aktiv"}</span>
      <button onClick={() => setAutoDrive((value) => !value)} aria-label="Bytt kjøremåte">{autoDrive ? "Automatisk kjøring" : "Voksenstyrt kjøring"}</button>
      <button type="button" className="machineSettingsButton" onClick={openSettings} aria-label="Foreldreinnstillinger" aria-keyshortcuts="Escape" title="Foreldreinnstillinger (Esc)">⚙</button>
    </div>
    <button onClick={toggleSound} className="soundButton" aria-label={soundEnabled ? "Slå av lyd" : "Slå på lyd"} aria-pressed={!soundEnabled}><span aria-hidden="true">{soundEnabled ? "🔊" : "🔇"}</span> {soundEnabled ? "Lyd på" : "Lyd av"}</button>
    <dialog ref={settingsDialog} className="machineSettings" aria-labelledby="machine-settings-title" onClose={() => setSettingsOpen(false)}>
      <form method="dialog">
        <header>
          <h2 id="machine-settings-title">Foreldreinnstillinger</h2>
          <button value="close">Lukk</button>
        </header>
        <label><input type="checkbox" checked={autoDrive} onChange={(event) => setAutoDrive(event.currentTarget.checked)} /> Automatisk kjøring</label>
        <label><input type="checkbox" checked={soundEnabled} onChange={toggleSound} /> Spill lyd</label>
        <div ref={tiltSetting} hidden>
          <label><input type="checkbox" aria-describedby="machine-tilt-status" /> Styr ved å vippe mobilen</label>
          <p id="machine-tilt-status" role="status"></p>
          {tiltActive && !autoDrive && <p>Hold på spillflaten for å kjøre framover.</p>}
        </div>
        <p>Styr med ratt, piltaster eller WASD.</p>
      </form>
    </dialog>
    <dialog ref={menuDialog} onClose={() => setMenuOpen(false)} />
  </main>;
}
