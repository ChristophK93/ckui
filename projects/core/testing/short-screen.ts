/** The given tokens with every length multiplied, as a larger default text size does to `rem`. */
export function scaledTokens(
  tokens: Record<string, string>,
  factor: number,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(tokens).map(([name, value]) => [
      name,
      /^--ck-(space|control|font-size|target)/.test(name)
        ? value.replace(/(\d+(?:\.\d+)?)px/g, (_, amount) => `${Number(amount) * factor}px`)
        : value,
    ]),
  );
}

export const frames = async (count = 4): Promise<void> => {
  for (let index = 0; index < count; index++) {
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
  }
};

/**
 * True when the element can be brought onto the screen and hit: inside its panel and the window,
 * and on top near its upper edge.
 */
export function reachable(element: HTMLElement, panel: HTMLElement, height: number): boolean {
  // Something taller than the panel is read from its top.
  const tall = element.getBoundingClientRect().height > panel.getBoundingClientRect().height / 2;
  element.scrollIntoView({ block: tall ? 'start' : 'nearest' });
  const box = element.getBoundingClientRect();
  const outer = panel.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + Math.min(box.height, 20) / 2;
  return (
    y >= outer.top - 1 &&
    y <= Math.min(outer.bottom, height) &&
    element.contains(document.elementFromPoint(x, y))
  );
}

/** Stubs the visual viewport, shorter than the window as under a soft keyboard. */
export function stubVisualViewport(height: number): { resize(next: number): void; undo(): void } {
  const original = Object.getOwnPropertyDescriptor(window, 'visualViewport');
  const viewport = Object.assign(new EventTarget(), {
    height,
    width: window.innerWidth,
    offsetTop: 0,
    offsetLeft: 0,
  });
  Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport });
  return {
    resize(next) {
      viewport.height = next;
      viewport.dispatchEvent(new Event('resize'));
    },
    undo() {
      if (original) {
        Object.defineProperty(window, 'visualViewport', original);
      } else {
        delete (window as { visualViewport?: unknown }).visualViewport;
      }
    },
  };
}
