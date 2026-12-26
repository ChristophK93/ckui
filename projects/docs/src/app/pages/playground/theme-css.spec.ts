import { TestBed } from '@angular/core/testing';
import { cdp, userEvent } from 'vitest/browser';
import themesCss from '../../../../../core/styles/themes.css' with { loader: 'text' };
import { resolveToken } from '../../../../../core/testing/contrast';
import { resetTestTheme, setTestTheme, settleAnimations } from '../../testing/theme-env';
import { mergedTokens, themeCss } from './theme-css';
import { EMPTY_DRAFT, SHARED_TOKENS, ThemeDraft, ThemeMode } from './theme-draft';
import { ThemePreview } from './theme-preview/theme-preview';

const DRAFT: ThemeDraft = {
  shared: {
    '--ck-radius-sm': '1px',
    '--ck-radius-md': '13px',
    '--ck-font-sans': "'Fira Sans', serif",
    '--ck-focus-ring-width': '4px',
    '--ck-focus-ring-offset': '5px',
  },
  light: {
    '--ck-color-bg': '#fdf6e3',
    '--ck-color-fg': '#112233',
    '--ck-color-primary': 'rgb(10, 100, 20)',
    '--ck-color-control': '#eeeedd',
    '--ck-color-border': '#aa0000',
    '--ck-color-focus-ring': '#ff00ff',
  },
  dark: {
    '--ck-color-bg': '#001018',
    '--ck-color-fg': '#ddeeff',
    '--ck-color-primary': 'rgb(120, 230, 140)',
    '--ck-color-control': '#223344',
    '--ck-color-border': '#ffaa00',
    '--ck-color-focus-ring': '#00ffcc',
  },
};

/** Read from the file itself, so a token the library adds is checked without a list to update. */
const THEME_TOKENS = [...new Set(themesCss.match(/--ck-[\w-]+(?=:)/g))];
const ALL_TOKENS = [...THEME_TOKENS, ...SHARED_TOKENS.map(({ token }) => token)];

const STYLED: readonly [string, readonly string[]][] = [
  ['.ck-button--primary', ['backgroundColor', 'color', 'borderTopLeftRadius', 'fontFamily']],
  ['.ck-button--secondary', ['backgroundColor', 'color', 'borderTopColor']],
  ['.ck-button--danger', ['backgroundColor', 'color']],
  ['.ck-field__box', ['backgroundColor', 'borderTopColor', 'borderTopLeftRadius', 'color']],
  ['.ck-field__label', ['color', 'fontFamily']],
  ['.ck-checkbox__box', ['backgroundColor', 'borderTopColor', 'borderTopLeftRadius']],
  ['.ck-checkbox__input:checked + .ck-checkbox__box', ['backgroundColor', 'color']],
];

function styles(root: HTMLElement): Record<string, string> {
  const found: Record<string, string> = {};
  for (const [selector, properties] of STYLED) {
    const element = root.querySelector(selector);
    expect(element, selector).not.toBeNull();
    const computed = getComputedStyle(element!);
    for (const property of properties) {
      found[`${selector} ${property}`] = computed[property as keyof CSSStyleDeclaration] as string;
    }
  }
  return found;
}

async function focusRing(root: HTMLElement): Promise<string[]> {
  const button = root.querySelector<HTMLElement>('.ck-button--primary')!;
  document.querySelector<HTMLElement>('#before')!.focus();
  await userEvent.tab();
  expect(document.activeElement).toBe(button);
  await settleAnimations();
  const { outlineStyle, outlineColor, outlineWidth, outlineOffset } = getComputedStyle(button);
  button.blur();
  return [outlineStyle, outlineColor, outlineWidth, outlineOffset];
}

/** Whitespace and quote style aside: the build rewrites both in the library stylesheet. */
const sameText = (value: string): string => value.replace(/\s+/g, ' ').replaceAll('"', "'");

const tokens = (element: Element): Record<string, string> =>
  Object.fromEntries(ALL_TOKENS.map((token) => [token, sameText(resolveToken(element, token))]));

async function emulateScheme(scheme: ThemeMode | null): Promise<void> {
  // The provider adds `send` to the session type at runtime only.
  const session = cdp() as unknown as { send(method: string, params: unknown): Promise<unknown> };
  await session.send('Emulation.setEmulatedMedia', {
    features: scheme ? [{ name: 'prefers-color-scheme', value: scheme }] : [],
  });
}

describe('themeCss', () => {
  let style: HTMLStyleElement | undefined;

  afterEach(async () => {
    style?.remove();
    document.body.replaceChildren();
    resetTestTheme();
    await emulateScheme(null);
  });

  function preview(draft: ThemeDraft, mode: ThemeMode): HTMLElement {
    const before = document.createElement('button');
    before.id = 'before';
    const fixture = TestBed.createComponent(ThemePreview);
    fixture.componentRef.setInput('mode', mode);
    fixture.componentRef.setInput('tokens', mergedTokens(draft, mode));
    document.body.append(before, fixture.nativeElement);
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).querySelector('.surface')!;
  }

  function apply(css: string): void {
    style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);
  }

  function blocks(css: string): CSSStyleRule[] {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    return Array.from(sheet.cssRules).flatMap((rule) =>
      rule instanceof CSSMediaRule
        ? (Array.from(rule.cssRules) as CSSStyleRule[])
        : [rule as CSSStyleRule],
    );
  }

  it('writes the three blocks of the library, unlayered', () => {
    const css = themeCss(DRAFT);
    expect(css).not.toContain('@layer');
    expect(css).toContain('@media (prefers-color-scheme: dark)');
    expect(blocks(css).map((rule) => rule.selectorText)).toEqual([
      ':root, [data-ck-theme="light"]',
      ':root:not([data-ck-theme="light"])',
      '[data-ck-theme="dark"]',
    ]);
  });

  it('puts every theme token of themes.css into every block, and the shared ones first', () => {
    expect(THEME_TOKENS.length).toBeGreaterThan(35);
    const [light, osDark, dark] = blocks(themeCss(EMPTY_DRAFT));
    for (const rule of [light, osDark, dark]) {
      const missing = THEME_TOKENS.filter((token) => !rule.style.getPropertyValue(token));
      expect(missing, rule.selectorText).toEqual([]);
    }
    for (const { token } of SHARED_TOKENS) {
      expect(light.style.getPropertyValue(token), token).not.toBe('');
    }
    expect(light.style.getPropertyValue('--ck-control-radius')).toBe('var(--ck-radius-md)');
  });

  it('ignores keys a draft should not hold', () => {
    const draft = { ...EMPTY_DRAFT, light: { '--evil': 'red', '--ck-color-scheme-x': 'x' } };
    expect(themeCss(draft)).toBe(themeCss(EMPTY_DRAFT));
  });

  it('follows the medium radius with the control radius until that is changed', () => {
    const radius = (draft: ThemeDraft): string => {
      const surface = preview(draft, 'light');
      const value = getComputedStyle(surface.querySelector('.ck-button')!).borderTopLeftRadius;
      document.body.replaceChildren();
      return value;
    };
    expect(radius(DRAFT)).toBe('13px');
    const own = { ...DRAFT, shared: { ...DRAFT.shared, '--ck-control-radius': '3px' } };
    expect(radius(own)).toBe('3px');
    expect(themeCss(own)).toContain('--ck-control-radius: 3px;');
  });

  describe.each([
    { name: 'light', mode: 'light', attribute: 'light', scheme: null },
    { name: 'no attribute, OS light', mode: 'light', attribute: null, scheme: 'light' },
    { name: 'forced dark', mode: 'dark', attribute: 'dark', scheme: 'light' },
    { name: 'OS dark', mode: 'dark', attribute: null, scheme: 'dark' },
    { name: 'forced dark under OS dark', mode: 'dark', attribute: 'dark', scheme: 'dark' },
    { name: 'forced light under OS dark', mode: 'light', attribute: 'light', scheme: 'dark' },
  ] as const)('applied to a page: $name', ({ mode, attribute, scheme }) => {
    it.each([
      ['an edited draft', DRAFT],
      ['an empty draft', EMPTY_DRAFT],
    ])('gives what the preview shows for %s', async (_, draft) => {
      await emulateScheme(scheme);
      // The page's own theme is the opposite one while the preview is measured.
      setTestTheme(mode === 'light' ? 'dark' : 'light');
      const surface = preview(draft, mode);
      await settleAnimations();
      const expected = { tokens: tokens(surface), styles: styles(surface) };
      const ring = await focusRing(surface);

      // The same markup, now themed by the exported stylesheet alone.
      surface.removeAttribute('style');
      surface.removeAttribute('data-ck-theme');
      setTestTheme(attribute);
      apply(themeCss(draft));
      await settleAnimations();

      expect(tokens(surface)).toEqual(expected.tokens);
      expect(styles(surface)).toEqual(expected.styles);
      expect(await focusRing(surface)).toEqual(ring);
      expect(ring[0]).toBe('solid');
    });
  });

  it.each(['light', 'dark'] as const)(
    'reproduces the library values of the %s theme from an empty draft',
    (mode) => {
      setTestTheme(mode);
      const surface = preview(EMPTY_DRAFT, mode);
      const shipped = document.createElement('div');
      document.body.appendChild(shipped);
      const library = tokens(shipped);
      apply(themeCss(EMPTY_DRAFT));
      expect(tokens(shipped)).toEqual(library);
      expect(tokens(surface)).toEqual(library);
    },
  );
});
