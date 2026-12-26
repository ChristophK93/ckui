import type { ThemeMode, TokenValues } from './theme-draft';

/** Replaces every `var(--x)` with the value of `--x`, so the result stands on its own. */
export function substituteVars(value: string, tokens: TokenValues, depth = 0): string {
  return value.replace(/var\((--[\w-]+)\)/g, (match, name: string) =>
    depth < 5 && tokens[name] ? substituteVars(tokens[name], tokens, depth + 1) : match,
  );
}

export interface Resolved {
  /** Computed colour of every colour token. */
  readonly colors: TokenValues;
  /** The pixel size of every length token. */
  readonly pixels: Readonly<Record<string, number>>;
  readonly rootPixels: number;
}

/**
 * Resolves tokens with the browser, on a probe that carries them itself. Nothing depends on the
 * preview having rendered or on a stylesheet having loaded.
 */
export function resolveTokens(
  document: Document,
  mode: ThemeMode,
  tokens: TokenValues,
  colorTokens: readonly string[],
  lengthTokens: readonly string[],
): Resolved {
  const probe = document.createElement('span');
  probe.style.display = 'none';
  // Under forced colors the computed value would be the system colour, not the theme's.
  probe.style.setProperty('forced-color-adjust', 'none');
  probe.style.colorScheme = mode;
  for (const [name, value] of Object.entries(tokens)) {
    probe.style.setProperty(name, value);
  }
  document.body.appendChild(probe);
  const computed = document.defaultView!.getComputedStyle(probe);
  const pixelsOf = (value: string): number => {
    probe.style.outlineStyle = 'solid';
    probe.style.outlineOffset = value;
    return Number.parseFloat(computed.outlineOffset) || 0;
  };
  const colors = Object.fromEntries(
    colorTokens.map((token) => {
      probe.style.color = `var(${token})`;
      return [token, computed.color];
    }),
  );
  const pixels = Object.fromEntries(
    lengthTokens.map((token) => [token, pixelsOf(`var(${token})`)]),
  );
  const rootPixels = pixelsOf('1rem');
  probe.remove();
  return { colors, pixels, rootPixels };
}

let context: CanvasRenderingContext2D | null = null;

/** The opaque sRGB hex of a computed colour, the only form a native colour input takes. */
export function toHex(color: string): string {
  context ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (!context) {
    return '#000000';
  }
  context.clearRect(0, 0, 1, 1);
  context.fillStyle = '#000000';
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
  return `#${[red, green, blue].map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}
