import { cdp } from 'vitest/browser';

/** Real input through the browser's own pipeline, for what synthetic events cannot show. */
interface Session {
  send(method: string, params: unknown): Promise<unknown>;
}

const send = (method: string, params: unknown): Promise<unknown> =>
  (cdp() as unknown as Session).send(method, params);

const KEYS = {
  Enter: { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' },
  Space: { key: ' ', code: 'Space', windowsVirtualKeyCode: 32, text: ' ' },
  Escape: { key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, text: '' },
} as const;

export type HeldKey = keyof typeof KEYS;

/** `repeat` is what a key held down sends after its first keydown. */
export async function keyDown(name: HeldKey, repeat = false): Promise<void> {
  const { text, ...key } = KEYS[name];
  await send('Input.dispatchKeyEvent', {
    type: text ? 'keyDown' : 'rawKeyDown',
    ...key,
    ...(text ? { text } : {}),
    autoRepeat: repeat,
  });
}

export async function keyUp(name: HeldKey): Promise<void> {
  const { key, code, windowsVirtualKeyCode } = KEYS[name];
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode });
}

export async function touchEmulation(enabled: boolean): Promise<void> {
  await send('Emulation.setTouchEmulationEnabled', { enabled, maxTouchPoints: 1 });
}

export interface Point {
  readonly x: number;
  readonly y: number;
}

export const centreOf = (element: Element): Point => {
  const box = element.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
};

/** One finger down at `from`, moved in steps to `to` and lifted. */
export async function touchDrag(from: Point, to: Point, steps = 8): Promise<void> {
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
  for (let step = 1; step <= steps; step++) {
    const point = {
      x: from.x + ((to.x - from.x) * step) / steps,
      y: from.y + ((to.y - from.y) * step) / steps,
    };
    await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] });
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

export async function wheel(at: Point, deltaY: number): Promise<void> {
  await send('Input.dispatchMouseEvent', { type: 'mouseWheel', ...at, deltaX: 0, deltaY });
}
