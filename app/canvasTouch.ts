type TouchPedal = "forward" | "brake";

export function bindCanvasTouch(canvas: HTMLCanvasElement, getPedal: (fraction: number) => TouchPedal | undefined, onChange: (pedal?: TouchPedal) => void) {
  let pointer: number | undefined;
  const start = (event: PointerEvent) => {
    if (event.pointerType !== "touch" || pointer !== undefined) return;
    const bounds = canvas.getBoundingClientRect();
    const pedal = getPedal((event.clientX - bounds.left) / bounds.width);
    if (!pedal) return;
    canvas.setPointerCapture(event.pointerId);
    pointer = event.pointerId;
    onChange(pedal);
  };
  const clear = () => {
    if (pointer === undefined) return;
    const previous = pointer;
    pointer = undefined;
    if (canvas.hasPointerCapture(previous)) canvas.releasePointerCapture(previous);
    onChange();
  };
  const release = (event: PointerEvent) => {
    if (event.pointerId === pointer) clear();
  };
  canvas.addEventListener("pointerdown", start);
  canvas.addEventListener("lostpointercapture", release);
  window.addEventListener("blur", clear);
  document.addEventListener("visibilitychange", clear);
  return {
    clear,
    dispose() {
      clear();
      canvas.removeEventListener("pointerdown", start);
      canvas.removeEventListener("lostpointercapture", release);
      window.removeEventListener("blur", clear);
      document.removeEventListener("visibilitychange", clear);
    },
  };
}
