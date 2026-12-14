/** Small helpers to build the windows. Text always goes in as text, never as HTML. */

export function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", ...content: (Node | string)[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.append(...content);
  return el;
}

export function button(className: string, text: string, onClick: () => void): HTMLButtonElement {
  const el = element("button", className, text);
  el.type = "button";
  el.addEventListener("click", onClick);
  return el;
}
