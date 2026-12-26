import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { expectNoAxeViolations } from '../testing/axe';
import {
  DIALOG_DARK,
  DIALOG_LIGHT,
  panel,
  resetEnvironment,
  settle,
  setup,
  wait,
} from '../testing/dialog-env';
import { emulateMedia, forcedColors, paintedRing } from '../testing/forced-colors';
import { centreOf, touchDrag, touchEmulation, wheel } from '../testing/input';
import { frames, reachable, scaledTokens, stubVisualViewport } from '../testing/short-screen';
import { CK_DIALOG_IMPORTS, CkDialog, CkDialogConfig } from './index';

@Component({
  imports: [CK_DIALOG_IMPORTS],
  template: `
    <h2 ckDialogTitle>Delete every workout recorded since the first of January?</h2>
    <p ckDialogDescription>
      The sets, the notes and the records of those workouts go with them. It cannot be undone.
    </p>
    <ck-dialog-body>
      <p class="text">Exports you made before stay where they are. Charts are calculated again.</p>
      <p class="text">Plans and exercises are not touched by this.</p>
      <p class="text">Your account stays as it is.</p>
      <input class="field" aria-label="Confirmation" />
    </ck-dialog-body>
    <ck-dialog-actions>
      <button type="button" class="keep" ckDialogClose>Keep them</button>
      <button type="button" class="export" ckDialogClose>Export first</button>
      <button type="button" class="delete" ckDialogClose>Delete</button>
    </ck-dialog-actions>
  `,
})
class Full {}

@Component({
  imports: [CK_DIALOG_IMPORTS],
  template: `
    <h2 ckDialogTitle>Release notes</h2>
    @for (line of lines; track line) {
      <p class="text" style="margin: 0">Line {{ line }} of a long text without a body.</p>
    }
    <ck-dialog-actions
      ><button type="button" class="ok" ckDialogClose>Ok</button></ck-dialog-actions
    >
  `,
})
class NoBody {
  readonly lines = Array.from({ length: 60 }, (_, index) => index);
}

@Component({
  imports: [CK_DIALOG_IMPORTS],
  template: `
    <h2 ckDialogTitle>Terms of use for the training data you share with us</h2>
    <ck-dialog-body>
      @for (clause of clauses; track clause) {
        <p>Clause {{ clause }}. The text of the terms runs over several lines on a phone.</p>
      }
    </ck-dialog-body>
    <ck-dialog-actions>
      <!-- As tall as a ckButton at 200 % text. -->
      <button type="button" class="accept" style="min-block-size: 80px" ckDialogClose>
        Accept
      </button>
    </ck-dialog-actions>
  `,
})
class Terms {
  readonly clauses = Array.from({ length: 12 }, (_, index) => index + 1);
}

@Component({
  imports: [CK_DIALOG_IMPORTS],
  template: `
    <h2 ckDialogTitle>Release notes</h2>
    @for (line of lines; track line) {
      <p style="margin: 0">Line {{ line }} of a long text without a body.</p>
    }
    <ck-dialog-actions>
      <button type="button" class="ok" ckDialogInitialFocus ckDialogClose>Ok</button>
    </ck-dialog-actions>
  `,
})
class Marked {
  readonly lines = Array.from({ length: 60 }, (_, index) => index);
}

@Component({
  imports: [CK_DIALOG_IMPORTS],
  template: `
    <h2 ckDialogTitle>Release notes</h2>
    <button type="button" class="top">Copy</button>
    @for (line of lines; track line) {
      <p style="margin: 0">Line {{ line }} of a long text without a body.</p>
    }
  `,
})
class TopControl {
  readonly lines = Array.from({ length: 60 }, (_, index) => index);
}

interface Size {
  readonly width: number;
  readonly height: number;
  readonly scale?: number;
  readonly visual?: number;
  readonly tokens?: Record<string, string>;
}

const CASES: (Size & { name: string })[] = [
  { name: '390x400 with 200 % text', width: 390, height: 400, scale: 2 },
  { name: '320x256', width: 320, height: 256 },
  { name: '390x844 at 200 % with a keyboard', width: 390, height: 844, scale: 2, visual: 510 },
];

describe('CkDialog on a short screen', () => {
  let undoViewport: (() => void) | null = null;

  afterEach(async () => {
    TestBed.resetTestingModule();
    await wait(0);
    resetEnvironment();
    undoViewport?.();
    undoViewport = null;
    await touchEmulation(false);
    await emulateMedia([]);
    await page.viewport(800, 600);
  });

  async function open(
    content: Parameters<CkDialog['open']>[0],
    config: CkDialogConfig,
    size: Size,
  ): Promise<HTMLElement> {
    setup(scaledTokens(size.tokens ?? DIALOG_LIGHT, size.scale ?? 1));
    await page.viewport(size.width, size.height);
    if (size.visual) {
      undoViewport = stubVisualViewport(size.visual).undo;
    }
    TestBed.inject(CkDialog).open(content, config);
    await settle();
    await frames();
    return panel()!;
  }

  const inPanel = <T extends HTMLElement = HTMLElement>(selector: string): T =>
    panel()!.querySelector<T>(selector)!;
  const scroller = () => inPanel('.ck-dialog__content');

  const variants: { name: string; config: CkDialogConfig }[] = [
    { name: 'dialog', config: { mode: 'modal' } },
    { name: 'alert dialog', config: { mode: 'modal', role: 'alertdialog' } },
    { name: 'sheet', config: { mode: 'sheet' } },
    { name: 'full-height sheet', config: { mode: 'sheet', fullHeight: true } },
  ];

  for (const size of CASES) {
    for (const variant of variants) {
      it(`reaches everything in a ${variant.name} at ${size.name}`, async () => {
        const element = await open(Full, variant.config, size);
        const height = size.visual ?? size.height;
        for (const selector of [
          '.ck-dialog__title',
          '.ck-dialog__description',
          '.text',
          '.field',
          '.keep',
          '.export',
          '.delete',
          '.ck-dialog__close',
        ]) {
          expect(reachable(inPanel(selector), element, height), selector).toBe(true);
        }
        inPanel('.delete').scrollIntoView({ block: 'nearest' });
        expect(reachable(inPanel('.ck-dialog__close'), element, height), 'close, scrolled').toBe(
          true,
        );
      });
    }
  }

  it('reaches long content without a body at 1280x800', async () => {
    const element = await open(NoBody, { mode: 'modal' }, { width: 1280, height: 800 });
    for (const selector of ['.ck-dialog__title', 'p:last-of-type', '.ok', '.ck-dialog__close']) {
      expect(reachable(inPanel(selector), element, 800), selector).toBe(true);
    }
  });

  it('is a tab stop with a focus ring only while it scrolls', async () => {
    await open(Full, { mode: 'modal' }, { width: 1280, height: 800 });
    expect(scroller().hasAttribute('tabindex')).toBe(false);
    expect(getComputedStyle(scroller()).overflowY).toBe('visible');
    await page.viewport(320, 256);
    await frames();
    expect(scroller().getAttribute('tabindex')).toBe('0');
    expect(getComputedStyle(scroller()).overflowY).toBe('auto');
    scroller().focus();
    await userEvent.keyboard('{Shift}');
    expect(getComputedStyle(scroller()).outlineStyle).toBe('solid');
    scroller().blur();
    await page.viewport(1280, 800);
    await frames();
    expect(scroller().hasAttribute('tabindex')).toBe(false);
    expect(getComputedStyle(scroller()).overflowY).toBe('visible');
  });

  it('keeps title and actions put, with only the body scrolling, while they leave it room', async () => {
    await open(Full, { mode: 'modal' }, { width: 390, height: 500 });
    const body = inPanel('.ck-dialog-body');
    expect(body.scrollHeight).toBeGreaterThan(body.clientHeight);
    expect(body.clientHeight).toBeGreaterThanOrEqual(72);
    expect(body.getAttribute('tabindex')).toBe('0');
    expect(scroller().hasAttribute('tabindex')).toBe(false);
  });

  it('keeps a focused field and button in sight when the keyboard takes room', async () => {
    const stub = stubVisualViewport(844);
    undoViewport = stub.undo;
    const element = await open(Full, { mode: 'sheet' }, { width: 390, height: 844, scale: 2 });
    for (const selector of ['.field', '.keep']) {
      stub.resize(844);
      await frames();
      inPanel(selector).focus();
      stub.resize(300);
      await frames();
      const box = inPanel(selector).getBoundingClientRect();
      expect(box.bottom, selector).toBeLessThanOrEqual(301);
      expect(box.top, selector).toBeGreaterThanOrEqual(element.getBoundingClientRect().top - 1);
      expect(document.activeElement, selector).toBe(inPanel(selector));
    }
  });

  it('never leaves a control reached by Tab hidden', async () => {
    await open(Full, { mode: 'modal' }, { width: 320, height: 256 });
    for (let step = 0; step < 8; step++) {
      await userEvent.tab();
      const active = document.activeElement as HTMLElement;
      if (active === scroller()) {
        continue;
      }
      const box = active.getBoundingClientRect();
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      expect(active.contains(hit), active.className).toBe(true);
    }
  });

  it('scrolls by wheel and by touch wherever the pointer is, the body included', async () => {
    await open(Full, { mode: 'sheet' }, { width: 390, height: 400, scale: 2 });
    const overBody = () => {
      scroller().scrollTop = inPanel('.ck-dialog-body').offsetTop;
      return scroller().scrollTop;
    };
    let before = overBody();
    await frames();
    await wheel(centreOf(scroller()), 120);
    await wait(300);
    expect(scroller().scrollTop).toBeGreaterThan(before);

    await touchEmulation(true);
    before = overBody();
    await frames();
    const from = centreOf(scroller());
    await touchDrag(from, { x: from.x, y: from.y - 100 });
    await wait(300);
    expect(scroller().scrollTop).toBeGreaterThan(before);
    expect(panel()).not.toBeNull();
  });

  it('still closes by a swipe on the grab area while the content scrolls', async () => {
    await open(Full, { mode: 'sheet' }, { width: 390, height: 400, scale: 2 });
    await touchEmulation(true);
    const from = centreOf(inPanel('.ck-overlay-grab'));
    await touchDrag(from, { x: from.x, y: from.y + 300 });
    await wait(100);
    await settle();
    expect(panel()).toBeNull();
  });

  describe('initial focus while the whole content scrolls', () => {
    const atTop: { name: string; content: typeof Terms | typeof NoBody; size: Size }[] = [
      { name: 'terms at 390x400 with 200 % text', content: Terms, size: CASES[0] },
      {
        name: 'long content without a body at 1280x800',
        content: NoBody,
        size: { width: 1280, height: 800 },
      },
    ];

    for (const { name, content, size } of atTop) {
      for (const mode of ['modal', 'sheet'] as const) {
        it(`opens ${name} (${mode}) at the top, with the content focused`, async () => {
          await open(content, { mode }, size);
          await wait(50);
          expect(document.activeElement).toBe(scroller());
          expect(scroller().scrollTop).toBe(0);
        });
      }
    }

    it('keeps the scroll position when the size changes while the content has focus', async () => {
      await open(NoBody, { mode: 'modal' }, { width: 1280, height: 800 });
      await wait(50);
      scroller().scrollTop = 200;
      await page.viewport(1280, 600);
      await frames();
      expect(document.activeElement).toBe(scroller());
      expect(scroller().scrollTop).toBe(200);
    });

    it('focuses and reveals an explicit initial focus at the bottom', async () => {
      await open(Marked, { mode: 'modal' }, { width: 1280, height: 800 });
      await wait(50);
      expect(document.activeElement).toBe(inPanel('.ok'));
      expect(inPanel('.ok').getBoundingClientRect().bottom).toBeLessThanOrEqual(800);
      expect(scroller().scrollTop).toBeGreaterThan(0);
    });

    it('focuses an automatic target that is visible at the top', async () => {
      await open(TopControl, { mode: 'modal' }, { width: 1280, height: 800 });
      await wait(50);
      expect(document.activeElement).toBe(inPanel('.top'));
      expect(scroller().scrollTop).toBe(0);
    });

    it('changes nothing while only the body scrolls', async () => {
      await open(Terms, { mode: 'modal' }, { width: 390, height: 844 });
      await wait(50);
      expect(document.activeElement).toBe(inPanel('.accept'));
    });
  });

  for (const [theme, tokens] of [
    ['light', DIALOG_LIGHT],
    ['dark', DIALOG_DARK],
  ] as const) {
    it(`has no axe violations while it scrolls, in the ${theme} theme`, async () => {
      const element = await open(Full, { mode: 'modal' }, { width: 320, height: 256, tokens });
      await expectNoAxeViolations(element);
    });
  }

  for (const scheme of ['light', 'dark']) {
    it(`draws a focus ring that shows against the panel in forced colors (${scheme})`, async () => {
      await forcedColors(scheme);
      await open(NoBody, { mode: 'modal' }, { width: 1280, height: 800 });
      await userEvent.keyboard('{Shift}');
      scroller().focus({ focusVisible: true } as FocusOptions);
      const [ring, surface] = await paintedRing(scroller());
      expect(ring).not.toBe(surface);
      scroller().blur();
      const [none, same] = await paintedRing(scroller());
      expect(none).toBe(same);
    });
  }
});
