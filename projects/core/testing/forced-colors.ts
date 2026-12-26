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

/** The most common colour of an image area, as `r,g,b`. */
function dominantColor(image: HTMLImageElement, area: DOMRect, scale: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(area.width * scale));
  canvas.height = Math.max(1, Math.floor(area.height * scale));
  const context = canvas.getContext('2d')!;
  context.drawImage(image, -area.left * scale, -area.top * scale);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const counts = new Map<string, number>();
  for (let index = 0; index < data.length; index += 4) {
    const color = `${data[index]},${data[index + 1]},${data[index + 2]}`;
    counts.set(color, (counts.get(color) ?? 0) + 1);
  }
  return [...counts].sort((first, second) => second[1] - first[1])[0][0];
}

/**
 * The colour painted on the two pixels inside an element's inline-start edge, where an inset focus
 * ring sits, and the colour a little further in.
 */
export async function paintedRing(element: Element): Promise<[ring: string, surface: string]> {
  const box = element.getBoundingClientRect();
  const shot = await page.screenshot({ element, save: false });
  const image = new Image();
  image.src = `data:image/png;base64,${shot}`;
  await image.decode();
  const scale = image.width / box.width;
  const strip = (left: number): string =>
    dominantColor(image, new DOMRect(left, box.height / 4, 2, box.height / 2), scale);
  return [strip(0), strip(5)];
}

/**
 * The colours really painted behind an element's text and on the row around it. They differ when a
 * backplate sits behind the text. Compared with each other, not with a computed system colour, which
 * a platform may paint differently.
 */
export async function paintedBackgrounds(
  row: Element,
  textElement: Element,
): Promise<{ text: string; row: string }> {
  const range = document.createRange();
  range.selectNodeContents(textElement);
  const text = range.getBoundingClientRect();
  const box = row.getBoundingClientRect();
  const shot = await page.screenshot({ element: row, save: false });
  const image = new Image();
  image.src = `data:image/png;base64,${shot}`;
  await image.decode();
  const scale = image.width / box.width;
  const left = text.left - box.left;
  const end = text.right - box.left;
  return {
    text: dominantColor(
      image,
      new DOMRect(left, text.top - box.top, text.width, text.height),
      scale,
    ),
    // Beside the text, clear of the row's edges.
    row: dominantColor(
      image,
      new DOMRect(end + 4, box.height / 4, Math.max(1, box.width - end - 8), box.height / 2),
      scale,
    ),
  };
}
