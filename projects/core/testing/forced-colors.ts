import { cdp, page } from 'vitest/browser';

interface Session {
  send(method: string, params: unknown): Promise<unknown>;
}

export async function emulateMedia(features: { name: string; value: string }[]): Promise<void> {
  await (cdp() as unknown as Session).send('Emulation.setEmulatedMedia', { features });
}

export const forcedColors = (scheme = 'light'): Promise<void> =>
  emulateMedia([
    { name: 'forced-colors', value: 'active' },
    { name: 'prefers-color-scheme', value: scheme },
  ]);

/** The computed colour of a CSS colour keyword (a system colour included) under the current emulation. */
export function systemColor(value: string): string {
  const probe = document.createElement('div');
  probe.style.color = value;
  document.body.appendChild(probe);
  const resolved = getComputedStyle(probe).color;
  probe.remove();
  return resolved;
}

const channels = (color: string): number[] => color.match(/\d+/g)!.slice(0, 3).map(Number);

/**
 * The share of screen pixels inside the element's text box that have the given colour: what is
 * really painted, backplates included.
 */
export async function paintedShare(element: Element, color: string): Promise<number> {
  const range = document.createRange();
  range.selectNodeContents(element);
  const text = range.getBoundingClientRect();
  const box = element.getBoundingClientRect();
  const shot = await page.screenshot({ element, save: false });
  const image = new Image();
  image.src = `data:image/png;base64,${shot}`;
  await image.decode();
  const scale = image.width / box.width;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(text.width * scale));
  canvas.height = Math.max(1, Math.floor(text.height * scale));
  const context = canvas.getContext('2d')!;
  context.drawImage(image, -(text.left - box.left) * scale, -(text.top - box.top) * scale);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const wanted = channels(color);
  let hits = 0;
  for (let index = 0; index < data.length; index += 4) {
    if (wanted.every((channel, offset) => Math.abs(data[index + offset] - channel) < 40)) {
      hits += 1;
    }
  }
  return hits / (data.length / 4);
}
