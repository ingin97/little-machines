export function setupFullscreen(button: HTMLButtonElement) {
  const icon = button.querySelector("span")!;
  const active = () => document.body.hasAttribute("data-game-fullscreen");
  const setMode = (enabled: boolean) => {
    document.body.toggleAttribute("data-game-fullscreen", enabled);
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
  const onFullscreenChange = () => {
    if (!document.fullscreenElement) setMode(false);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || !active()) return;
    event.preventDefault();
    if (!event.repeat) toggleView();
  };
  document.addEventListener("fullscreenchange", onFullscreenChange);
  window.addEventListener("keydown", onKeyDown, true);
  return () => {
    button.onclick = null;
    document.removeEventListener("fullscreenchange", onFullscreenChange);
    window.removeEventListener("keydown", onKeyDown, true);
  };
}
