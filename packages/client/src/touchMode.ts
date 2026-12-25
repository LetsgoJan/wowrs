/**
 * Whether the player plays with fingers (a phone): then the interface has buttons instead of keys and leaves room for the
 * thumbs (see On a touch screen in docs/DESIGN.md). What is drawn on the canvas reads it here, the page has the class "touch".
 */
export const touchMode = { on: false };

/** Follows what the player uses: a finger turns it on, the mouse off again. A device with only a touch screen begins with it on. */
export function watchTouchMode(onChange: (on: boolean) => void): void {
  const set = (on: boolean) => {
    if (on === touchMode.on) return;
    touchMode.on = on;
    document.body.classList.toggle("touch", on);
    onChange(on);
  };
  window.addEventListener("pointerdown", (e) => set(e.pointerType === "touch"), { capture: true });
  set(window.matchMedia("(hover: none) and (pointer: coarse)").matches);
}
