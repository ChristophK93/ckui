import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { cdp, page, userEvent } from 'vitest/browser';
import { expectNoAxeViolations } from '../../../../../core/testing/axe';
import { resolveToken } from '../../../../../core/testing/contrast';
import {
  breakStorage,
  resetTestTheme,
  setTestTheme,
  settleAnimations,
} from '../../testing/theme-env';
import { COPIED, COPY_BLOCKED } from './css-export/css-export';
import { DRAFT_STORAGE_KEY } from './draft.store';
import { Playground } from './playground';

describe('Playground', () => {
  let fixture: ComponentFixture<Playground>;
  let element: HTMLElement;

  async function render(): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [Playground],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(Playground);
    element = fixture.nativeElement;
    document.body.appendChild(element);
    await fixture.whenStable();
  }

  beforeEach(() => setTestTheme('light'));

  afterEach(() => {
    // Blocked storage is restored first, so the cleanup below can reach it.
    vi.restoreAllMocks();
    document.getSelection()?.removeAllRanges();
    TestBed.resetTestingModule();
    document.body.replaceChildren();
    localStorage.removeItem(DRAFT_STORAGE_KEY);
    resetTestTheme();
  });

  const query = <T extends Element = HTMLElement>(selector: string): T => {
    const found = element.querySelector<T>(selector);
    expect(found, selector).not.toBeNull();
    return found!;
  };
  const field = (token: string) => query<HTMLInputElement>(`[id="${token}"]`);
  const row = (token: string) => field(token).closest<HTMLElement>('docs-color-row')!;
  const surface = () => query('docs-theme-preview .surface');
  const preview = (token: string) => resolveToken(surface(), token);
  const code = () => query('docs-css-export pre code').textContent!;
  const summary = () => query('docs-contrast-report .summary').textContent!.trim();
  const button = (name: string, root: ParentNode = element) =>
    Array.from(root.querySelectorAll('button')).find(
      (candidate) =>
        (candidate.getAttribute('aria-label') ?? candidate.textContent!.trim()) === name,
    )!;
  const stored = () => JSON.parse(localStorage.getItem(DRAFT_STORAGE_KEY) ?? 'null');

  async function enter(input: HTMLInputElement, value: string): Promise<void> {
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  async function press(name: string, root: ParentNode = element): Promise<void> {
    button(name, root).click();
    await fixture.whenStable();
  }

  async function mode(name: 'Light' | 'Dark'): Promise<void> {
    const segment = Array.from(element.querySelectorAll<HTMLElement>('.toolbar ck-segment')).find(
      (candidate) => candidate.textContent!.trim() === name,
    )!;
    await userEvent.click(segment);
    await fixture.whenStable();
  }

  it('starts on the library values with nothing to reset', async () => {
    await render();
    expect(query('h1').textContent).toBe('Playground');
    expect(field('--ck-color-bg').value).toBe('oklch(0.985 0.003 260)');
    expect(field('--ck-color-backdrop').value).toBe(
      'color-mix(in oklch, oklch(0.21 0.025 260) 50%, transparent)',
    );
    expect(element.querySelectorAll('.controls button[aria-label^="Reset "]')).toHaveLength(0);
    expect(summary()).toBe('73 pairs, 0 below target');
    expect(element.querySelector('.failures')).toBeNull();
    expect(element.querySelectorAll('docs-contrast-report tbody tr')).toHaveLength(73);
    expect(stored()).toBeNull();
  });

  it('still measures the theme under forced colors', async () => {
    // The provider adds `send` to the session type at runtime only.
    const session = cdp() as unknown as { send(method: string, params: unknown): Promise<unknown> };
    const emulate = (value: string) =>
      session.send('Emulation.setEmulatedMedia', {
        features: [{ name: 'forced-colors', value }],
      });
    try {
      await emulate('active');
      await render();
      expect(window.matchMedia('(forced-colors: active)').matches).toBe(true);
      expect(summary()).toBe('73 pairs, 0 below target');
      expect(row('--ck-color-surface').querySelector<HTMLInputElement>('.picker')!.value).toBe(
        '#ffffff',
      );
    } finally {
      await emulate('');
    }
  });

  it('starts on the theme the visitor sees', async () => {
    setTestTheme('dark');
    await render();
    expect(surface().getAttribute('data-ck-theme')).toBe('dark');
    expect(field('--ck-color-bg').value).toBe('oklch(0.145 0.02 260)');
  });

  it('shows a typed colour in preview, picker, export and storage, and leaves the page alone', async () => {
    await render();
    const pageBackground = getComputedStyle(document.documentElement).backgroundColor;
    await enter(field('--ck-color-bg'), 'rgb(255, 0, 0)');
    expect(preview('--ck-color-bg')).toBe('rgb(255, 0, 0)');
    expect(getComputedStyle(surface()).backgroundColor).toBe('rgb(255, 0, 0)');
    expect(row('--ck-color-bg').querySelector<HTMLInputElement>('.picker')!.value).toBe('#ff0000');
    expect(code()).toContain('--ck-color-bg: rgb(255, 0, 0);');
    expect(stored()).toEqual({
      shared: {},
      light: { '--ck-color-bg': 'rgb(255, 0, 0)' },
      dark: {},
    });
    expect(getComputedStyle(document.documentElement).backgroundColor).toBe(pageBackground);
  });

  it('keeps the text as typed, spaces and all', async () => {
    await render();
    await enter(field('--ck-color-bg'), ' RED ');
    expect(field('--ck-color-bg').value).toBe(' RED ');
    expect(preview('--ck-color-bg')).toBe('RED');
    await enter(field('--ck-color-bg'), 'oklch(0.6 0.1 200)');
    expect(field('--ck-color-bg').value).toBe('oklch(0.6 0.1 200)');
  });

  it('writes the text from the picker', async () => {
    await render();
    const picker = row('--ck-color-primary').querySelector<HTMLInputElement>('.picker')!;
    await enter(picker, '#123456');
    expect(field('--ck-color-primary').value).toBe('#123456');
    expect(preview('--ck-color-primary')).toBe('#123456');
  });

  it('keeps the last valid value while an entry is invalid and says so on the field', async () => {
    await render();
    await enter(field('--ck-color-bg'), '#00ff00');
    for (const bad of ['', '#00ff0', 'red; color: blue', 'var(--ck-red-50)', 'url(a.png)']) {
      await enter(field('--ck-color-bg'), bad);
      expect(field('--ck-color-bg').value).toBe(bad);
      expect(field('--ck-color-bg').getAttribute('aria-invalid')).toBe('true');
      expect(row('--ck-color-bg').querySelector<HTMLElement>('ck-error')!.hidden).toBe(false);
      expect(preview('--ck-color-bg')).toBe('#00ff00');
      expect(code()).toContain('--ck-color-bg: #00ff00;');
      expect(stored().light['--ck-color-bg']).toBe('#00ff00');
    }
    await enter(field('--ck-color-bg'), 'blue');
    expect(field('--ck-color-bg').getAttribute('aria-invalid')).not.toBe('true');
    expect(preview('--ck-color-bg')).toBe('blue');
  });

  it('edits light and dark apart and drops a rejected entry on switching', async () => {
    await render();
    await enter(field('--ck-color-warning'), '#111111');
    await enter(field('--ck-color-primary'), 'nonsense');
    await mode('Dark');
    expect(surface().getAttribute('data-ck-theme')).toBe('dark');
    expect(field('--ck-color-warning').value).toBe('oklch(0.828 0.189 84)');
    expect(field('--ck-color-primary').value).toBe('oklch(0.68 0.17 273)');
    await enter(field('--ck-color-warning'), '#222222');
    await mode('Light');
    expect(field('--ck-color-warning').value).toBe('#111111');
    expect(stored().light).toEqual({ '--ck-color-warning': '#111111' });
    expect(stored().dark).toEqual({ '--ck-color-warning': '#222222' });
  });

  it('resets one token and moves focus to its field', async () => {
    await render();
    await enter(field('--ck-color-bg'), 'red');
    await enter(field('--ck-color-fg'), 'white');
    button('Reset Page background').focus();
    await press('Reset Page background');
    expect(field('--ck-color-bg').value).toBe('oklch(0.985 0.003 260)');
    expect(document.activeElement).toBe(field('--ck-color-bg'));
    expect(button('Reset Page background')).toBeUndefined();
    expect(stored().light).toEqual({ '--ck-color-fg': 'white' });
    await press('Reset Text');
    expect(stored()).toBeNull();
  });

  it('resets everything and offers undo', async () => {
    await render();
    await enter(field('--ck-color-bg'), 'red');
    await enter(field('--ck-color-fg'), 'broken');
    await press('Reset all');
    expect(stored()).toBeNull();
    expect(field('--ck-color-bg').value).toBe('oklch(0.985 0.003 260)');
    expect(field('--ck-color-fg').value).toBe('oklch(0.21 0.025 260)');
    await expect.poll(() => button('Undo', document.body)).toBeDefined();
    await userEvent.click(button('Undo', document.body));
    await fixture.whenStable();
    expect(field('--ck-color-bg').value).toBe('red');
    expect(stored().light).toEqual({ '--ck-color-bg': 'red' });
  });

  it('offers no undo when there was nothing to clear, but drops a rejected entry', async () => {
    await render();
    await enter(field('--ck-color-fg'), 'broken');
    await press('Reset all');
    expect(field('--ck-color-fg').value).toBe('oklch(0.21 0.025 260)');
    expect(button('Undo', document.body)).toBeUndefined();
  });

  it('changes radius, focus ring and font for both themes', async () => {
    await render();
    const radius = () =>
      getComputedStyle(surface().querySelector('.ck-button')!).borderTopLeftRadius;
    for (const details of Array.from(element.querySelectorAll('details'))) {
      details.open = true;
    }
    const thumb = query('[data-token="--ck-radius-md"] [role="slider"]');
    thumb.focus();
    await userEvent.keyboard('{End}');
    await fixture.whenStable();
    expect(radius()).toBe('32px');
    expect(code()).toContain('--ck-radius-md: 2rem;');

    const control = query('[data-token="--ck-control-radius"] [role="slider"]');
    expect(control.getAttribute('aria-valuenow')).toBe('2');
    control.focus();
    await userEvent.keyboard('{Home}');
    await fixture.whenStable();
    expect(radius()).toBe('0px');
    expect(code()).toContain('--ck-control-radius: 0rem;');

    await enter(field('playground-font'), "'Fira Sans', serif");
    await enter(field('playground-font'), '"unclosed');
    await mode('Dark');
    expect(radius()).toBe('0px');
    expect(preview('--ck-font-sans')).toBe("'Fira Sans', serif");
    await press('Reset Control radius');
    expect(radius()).toBe('32px');
    expect(document.activeElement).toBe(control);
  });

  it('restores a stored draft and drops what is hostile in it', async () => {
    localStorage.setItem(
      DRAFT_STORAGE_KEY,
      JSON.stringify({
        light: {
          '--ck-color-bg': 'rgb(1, 2, 3)',
          '--ck-color-fg': 'red;}*{display:none}',
          '--evil': 'red',
        },
        shared: { '--ck-font-sans': '"</style><script>alert(1)</script>' },
      }),
    );
    await render();
    expect(field('--ck-color-bg').value).toBe('rgb(1, 2, 3)');
    expect(field('--ck-color-fg').value).toBe('oklch(0.21 0.025 260)');
    expect(code()).not.toContain('display:none');
    expect(code()).not.toContain('evil');
    expect(code()).not.toContain('script');
  });

  it('ignores malformed storage', async () => {
    localStorage.setItem(DRAFT_STORAGE_KEY, '{"light":');
    await render();
    expect(field('--ck-color-bg').value).toBe('oklch(0.985 0.003 260)');
  });

  it('works with blocked storage', async () => {
    breakStorage();
    await render();
    await enter(field('--ck-color-bg'), 'red');
    expect(preview('--ck-color-bg')).toBe('red');
    await press('Reset all');
    expect(field('--ck-color-bg').value).toBe('oklch(0.985 0.003 260)');
  });

  it('copies the CSS and announces it, until the CSS changes again', async () => {
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    await render();
    await enter(field('--ck-color-bg'), 'red');
    await press('Copy CSS');
    expect(write).toHaveBeenCalledWith(code());
    const status = query('docs-css-export [role="status"]');
    expect(status.textContent).toBe(COPIED);
    await enter(field('--ck-color-bg'), 'blue');
    expect(status.textContent).toBe('');
  });

  it.each(['rejecting', 'missing'])('selects the CSS when the clipboard is %s', async (state) => {
    const own = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    if (state === 'missing') {
      Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    } else {
      vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(
        new DOMException('blocked', 'NotAllowedError'),
      );
    }
    try {
      await render();
      await press('Copy CSS');
      await expect
        .poll(() => query('docs-css-export [role="status"]').textContent)
        .toBe(COPY_BLOCKED);
      // A selection leaves out the last line break.
      expect(document.getSelection()!.toString().trimEnd()).toBe(code().trimEnd());
      expect(document.activeElement).toBe(query('docs-css-export pre'));
    } finally {
      if (own) {
        Object.defineProperty(navigator, 'clipboard', own);
      } else {
        delete (navigator as unknown as Record<string, unknown>)['clipboard'];
      }
    }
  });

  it('lists failing pairs with both tokens and ratios, and still exports', async () => {
    await render();
    await enter(field('--ck-color-fg'), 'transparent');
    const failures = Array.from(element.querySelectorAll('.failures li'), (item) =>
      item.textContent!.replace(/\s+/g, ' ').trim(),
    );
    expect(failures.length).toBeGreaterThan(5);
    expect(failures).toContain('--ck-color-fg on --ck-color-bg : 1.00, needs 4.5');
    expect(summary()).toBe(`73 pairs, ${failures.length} below target`);
    const failed = Array.from(element.querySelectorAll('tbody .result')).filter(
      (cell) => cell.textContent!.trim() === 'Fail',
    );
    expect(failed).toHaveLength(failures.length);
    expect(failed[0].querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    expect(code()).toContain('--ck-color-fg: transparent;');
    expect(button('Copy CSS').disabled).toBe(false);
  });

  it('measures translucent colours over what is behind them', async () => {
    await render();
    await enter(field('--ck-color-bg'), 'transparent');
    await enter(field('--ck-color-fg'), 'rgb(0 0 0 / 50%)');
    const cells = element.querySelectorAll('docs-contrast-report tbody tr')[0].children;
    const ratio = Number(cells[2].textContent);
    // Half black on the white canvas behind a see-through page.
    expect(ratio).toBeGreaterThan(3.8);
    expect(ratio).toBeLessThan(4.2);
  });

  it('announces the summary once after the edits stop, never on load', async () => {
    await render();
    const status = query('docs-contrast-report [role="status"]');
    const heard: string[] = [];
    const observer = new MutationObserver(() => heard.push(status.textContent!));
    observer.observe(status, { childList: true, characterData: true, subtree: true });
    await new Promise((resolve) => setTimeout(resolve, 900));
    expect(heard).toEqual([]);
    for (const value of ['#777', '#888', '#999', 'transparent']) {
      await enter(field('--ck-color-fg'), value);
    }
    expect(status.textContent).toBe('');
    await expect.poll(() => status.textContent, { timeout: 3000 }).toContain('below target');
    observer.disconnect();
    expect(heard).toHaveLength(1);
    expect(heard[0]).toBe(`Light theme: ${summary()}`);
    expect(element.querySelector('[role="status"] [role="status"], [role="status"] output')).toBe(
      null,
    );
  });

  const contrastLink = () => query<HTMLButtonElement>('.controls .contrast-link');
  const linkText = () => contrastLink().textContent!.trim();

  it('sums up the contrast above the groups, without announcing it', async () => {
    await render();
    expect(linkText()).toBe('Contrast: all 73 pairs pass');
    expect(contrastLink().closest('[role="status"], [aria-live]')).toBeNull();
    const passing = contrastLink().querySelector('path')!.getAttribute('d');
    await enter(field('--ck-color-fg'), 'transparent');
    const failed = element.querySelectorAll('.failures li').length;
    expect(failed).toBeGreaterThan(0);
    expect(linkText()).toBe(`Contrast: ${failed} of 73 pairs below target`);
    expect(contrastLink().querySelector('path')!.getAttribute('d')).not.toBe(passing);
    await press('Reset Text');
    expect(linkText()).toBe('Contrast: all 73 pairs pass');
  });

  it.each([
    ['smooth', 'no-preference'],
    ['auto', 'reduce'],
  ])('moves to the Contrast heading, scrolling %s', async (behavior, motion) => {
    // The provider adds `send` to the session type at runtime only.
    const session = cdp() as unknown as { send(method: string, params: unknown): Promise<unknown> };
    const emulate = (value: string) =>
      session.send('Emulation.setEmulatedMedia', {
        features: [{ name: 'prefers-reduced-motion', value }],
      });
    const scroll = vi.spyOn(HTMLElement.prototype, 'scrollIntoView');
    const location = window.location.href;
    try {
      await emulate(motion);
      await render();
      await userEvent.click(contrastLink());
      expect(document.activeElement).toBe(query('#contrast'));
      expect(scroll).toHaveBeenCalledWith({ block: 'start', behavior });
      expect(window.location.href).toBe(location);
    } finally {
      await emulate('');
    }
  });

  it('keeps the summary in view on desktop without ever covering a focused control', async () => {
    const original = { width: window.innerWidth, height: window.innerHeight };
    try {
      await page.viewport(1280, 800);
      await render();
      for (const details of Array.from(element.querySelectorAll('details'))) {
        details.open = true;
      }
      const head = query('.controls-head');
      field('--ck-color-warning-fg').focus();
      expect(head.getBoundingClientRect().top).toBeCloseTo(0, 0);
      // Backwards through the groups: each step brings a control up towards the sticky head.
      for (let step = 0; step < 60; step++) {
        await userEvent.tab({ shift: true });
        const focused = document.activeElement as HTMLElement;
        if (head.contains(focused)) {
          break;
        }
        const box = focused.getBoundingClientRect();
        expect(box.top, focused.outerHTML.slice(0, 120)).toBeGreaterThanOrEqual(
          head.getBoundingClientRect().bottom,
        );
        const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        expect(head.contains(hit)).toBe(false);
      }
    } finally {
      window.scrollTo(0, 0);
      await page.viewport(original.width, original.height);
    }
  });

  it('does not pin the toolbar at 390px', async () => {
    const original = { width: window.innerWidth, height: window.innerHeight };
    try {
      await page.viewport(390, 800);
      await render();
      expect(getComputedStyle(query('.controls-head')).position).toBe('static');
    } finally {
      await page.viewport(original.width, original.height);
    }
  });

  it.each(['light', 'dark'] as const)('has no axe violations in the %s theme', async (theme) => {
    setTestTheme(theme);
    await render();
    await enter(field('--ck-color-bg'), 'nonsense');
    for (const details of Array.from(element.querySelectorAll('details'))) {
      details.open = true;
    }
    await settleAnimations();
    await expectNoAxeViolations(element);
  });

  it('does not scroll the page sideways at 390px and keeps the preview below the controls', async () => {
    const original = { width: window.innerWidth, height: window.innerHeight };
    try {
      await page.viewport(390, 800);
      await render();
      await enter(field('playground-font'), `'${'Very Long Font Name '.repeat(10)}', serif`);
      await enter(field('--ck-color-fg'), 'transparent');
      for (const details of Array.from(element.querySelectorAll('details'))) {
        details.open = true;
      }
      await settleAnimations();
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
      expect(query('.preview-column').getBoundingClientRect().top).toBeGreaterThanOrEqual(
        query('.controls').getBoundingClientRect().bottom,
      );
    } finally {
      await page.viewport(original.width, original.height);
    }
  });

  it('puts controls and a sticky preview side by side on desktop', async () => {
    const original = { width: window.innerWidth, height: window.innerHeight };
    try {
      await page.viewport(1280, 800);
      await render();
      const column = query('.preview-column');
      expect(column.getBoundingClientRect().left).toBeGreaterThanOrEqual(
        query('.controls').getBoundingClientRect().right,
      );
      expect(getComputedStyle(column).position).toBe('sticky');
    } finally {
      await page.viewport(original.width, original.height);
    }
  });
});
