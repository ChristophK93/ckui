import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CkOverlayHost } from '@ckui/core/internal/overlay';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { expectNoAxeViolations } from '../testing/axe';
import { emulateMedia, forcedColors, paintedRing } from '../testing/forced-colors';
import { centreOf, keyDown, keyUp, touchDrag, touchEmulation } from '../testing/input';
import { frames, scaledTokens } from '../testing/short-screen';
import {
  DARK_TOKENS,
  LIGHT_TOKENS,
  actionOf,
  configure,
  dismissOf,
  flush,
  resetEnvironment,
  setTokens,
  settle,
  spyOnAnnouncements,
  toastHost,
  toastItems,
} from '../testing/toast-env';
import { CkToast, CkToastConfig, CkToastDismissReason, provideCkToast } from './index';

@Component({ template: '<button type="button" class="sheet-button">Discard</button>' })
class SheetStub {}

const LONG =
  'The workout could not be saved to the server because the connection was lost. It stays on this device and is sent again as soon as there is a connection. Nothing you entered is gone, you can keep training.';

const wait = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));
const rect = (element: Element) => element.getBoundingClientRect();
const textOfItem = (item: HTMLElement) => item.querySelector<HTMLElement>('.ck-toast__text')!;

function hits(element: Element): boolean {
  const { x, y } = centreOf(element);
  return element.contains(document.elementFromPoint(x, y));
}

describe('CkToast when space is short', () => {
  let announce: ReturnType<typeof vi.fn>;

  afterEach(async () => {
    vi.useRealTimers();
    TestBed.resetTestingModule();
    resetEnvironment();
    await touchEmulation(false);
    await emulateMedia([]);
    await page.viewport(800, 600);
  });

  async function setup(width = 390, height = 844, scale = 1, config?: CkToastConfig) {
    await page.viewport(width, height);
    setTokens(scaledTokens(LIGHT_TOKENS, scale));
    configure(...(config ? [provideCkToast(config)] : []));
    announce = spyOnAnnouncements();
    return TestBed.inject(CkToast);
  }

  describe('swipe from the text', () => {
    for (const direction of [-1, 1]) {
      it(`dismisses with a touch swipe to the ${direction < 0 ? 'left' : 'right'}`, async () => {
        const toast = await setup();
        const ref = toast.show({ message: 'Saved to the device', duration: null });
        let reason: CkToastDismissReason | undefined;
        void ref.dismissed.then((value) => (reason = value));
        flush();
        await touchEmulation(true);
        const from = centreOf(textOfItem(toastItems()[0]));
        await touchDrag(from, { x: from.x + direction * 160, y: from.y });
        await wait(100);
        expect(reason).toBe('user');
      });
    }

    it('still scrolls a long text vertically', async () => {
      const toast = await setup(390, 400, 2);
      toast.show({ message: LONG, duration: null });
      flush();
      await frames();
      const text = textOfItem(toastItems()[0]);
      expect(text.scrollHeight).toBeGreaterThan(text.clientHeight);
      await touchEmulation(true);
      const from = centreOf(text);
      await touchDrag(from, { x: from.x, y: from.y - 60 });
      await wait(300);
      expect(text.scrollTop).toBeGreaterThan(0);
      expect(toastItems()).toHaveLength(1);
    });
  });

  describe('a text that scrolls', () => {
    it('is a tab stop with the focus ring only while it overflows', async () => {
      const toast = await setup();
      const ref = toast.show({ message: 'Short', duration: null });
      flush();
      await frames();
      const text = textOfItem(toastItems()[0]);
      expect(text.hasAttribute('tabindex')).toBe(false);
      ref.update({ message: LONG.repeat(3) });
      flush();
      await frames();
      expect(text.getAttribute('tabindex')).toBe('0');
      await userEvent.tab();
      expect(document.activeElement).toBe(text);
      expect(getComputedStyle(text).outlineStyle).toBe('solid');
      text.blur();
      ref.update({ message: 'Short again' });
      flush();
      await frames();
      expect(text.hasAttribute('tabindex')).toBe(false);
    });

    it('follows the size of the window and of the text', async () => {
      const toast = await setup(1280, 1200);
      toast.show({ message: LONG, duration: null });
      flush();
      await frames();
      const text = textOfItem(toastItems()[0]);
      expect(text.hasAttribute('tabindex')).toBe(false);
      await page.viewport(390, 300);
      await frames();
      expect(text.getAttribute('tabindex')).toBe('0');
      await page.viewport(1280, 1200);
      await frames();
      expect(text.hasAttribute('tabindex')).toBe(false);
      document.documentElement.style.setProperty('--ck-font-size-md', '80px');
      await frames();
      expect(text.getAttribute('tabindex')).toBe('0');
    });

    for (const [theme, tokens] of [
      ['light', LIGHT_TOKENS],
      ['dark', DARK_TOKENS],
    ] as const) {
      it(`has no axe violations with long toasts that scroll, in the ${theme} theme`, async () => {
        const toast = await setup();
        setTokens(tokens);
        for (const tone of ['neutral', 'success', 'danger'] as const) {
          toast.show({ message: LONG.repeat(3), tone, duration: null });
        }
        flush();
        await frames();
        expect(getComputedStyle(toastHost()!).overflowY).toBe('auto');
        await expectNoAxeViolations(toastHost()!);
      });
    }

    for (const scheme of ['light', 'dark']) {
      for (const tone of ['neutral', 'danger'] as const) {
        it(`draws a visible focus ring on a ${tone} toast in forced colors (${scheme})`, async () => {
          await forcedColors(scheme);
          const toast = await setup();
          toast.show({ message: LONG.repeat(3), tone, duration: null });
          flush();
          await frames();
          const text = textOfItem(toastItems()[0]);
          await userEvent.tab();
          expect(document.activeElement).toBe(text);
          const [ring, surface] = await paintedRing(text);
          expect(ring).not.toBe(surface);
          text.blur();
          const [none, same] = await paintedRing(text);
          expect(none).toBe(same);
        });
      }
    }
  });

  describe('a stack taller than the screen', () => {
    const cases = [
      { name: 'three long toasts at 390x844', height: 844, scale: 1, message: LONG.repeat(2) },
      { name: 'three toasts at 390x400 with 200 % text', height: 400, scale: 2, message: 'Saved' },
    ];

    for (const position of ['bottom', 'top'] as const) {
      for (const { name, height, scale, message } of cases) {
        it(`scrolls ${name}, at the ${position}`, async () => {
          const toast = await setup(390, height, scale, { position });
          for (const index of [1, 2, 3]) {
            toast.show({
              message: `${index} ${message}`,
              duration: null,
              action: { label: 'Retry', run: () => undefined },
            });
            flush();
            await frames();
          }
          const host = toastHost()!;
          expect(rect(host).height).toBeLessThanOrEqual(height);
          const newest = toastItems()[position === 'bottom' ? 2 : 0];
          expect(textOfItem(newest).textContent).toContain('3 ');
          expect(hits(dismissOf(newest)), 'newest in view').toBe(true);
          for (const item of toastItems()) {
            for (const button of [actionOf(item), dismissOf(item)]) {
              button.focus();
              expect(hits(button)).toBe(true);
              expect(rect(button).top).toBeGreaterThanOrEqual(0);
              expect(rect(button).bottom).toBeLessThanOrEqual(height);
            }
          }
        });
      }
    }

    it('lets clicks through its empty areas, and still swipes', async () => {
      const toast = await setup(1280, 400);
      const background = document.createElement('button');
      background.style.cssText = 'position: fixed; inset: 0; width: 100%; height: 100%';
      document.body.append(background);
      for (const index of [1, 2, 3]) {
        toast.show({ message: `${index} ${LONG}`, duration: null });
      }
      flush();
      await frames();
      const item = toastItems()[2];
      expect(document.elementFromPoint(100, rect(item).top + 10)).toBe(background);
      await touchEmulation(true);
      const from = centreOf(textOfItem(item));
      await touchDrag(from, { x: from.x + 250, y: from.y });
      await wait(100);
      await settle();
      expect(toastItems()).toHaveLength(2);
    });

    it('is left as it was while everything fits', async () => {
      const toast = await setup();
      toast.show({ message: 'Saved', duration: null });
      flush();
      await frames();
      expect(getComputedStyle(toastHost()!).overflowY).toBe('visible');
    });
  });

  describe('held Enter', () => {
    it('dismisses at most one toast, and a fresh press works at once', async () => {
      const toast = await setup();
      for (const index of [1, 2, 3]) {
        toast.show({ message: `${index}`, duration: null });
      }
      flush();
      dismissOf(toastItems()[0]).focus();
      await keyDown('Enter');
      for (let index = 0; index < 4; index++) {
        await keyDown('Enter', true);
      }
      await keyUp('Enter');
      await settle();
      expect(toastItems()).toHaveLength(2);
      await keyDown('Enter');
      await keyUp('Enter');
      await settle();
      expect(toastItems()).toHaveLength(1);
    });
  });

  describe('while a sheet is open', () => {
    const open = async (mode: 'sheet' | 'modal' | 'side') => {
      const handle = TestBed.inject(CkOverlayHost).open(SheetStub, { mode, ariaLabel: 'Sheet' });
      await handle.opened;
      await settle();
      await frames();
      return handle;
    };
    const atTop = () => rect(toastItems()[0]).top < 100;

    it('sits at the top and goes back when the last sheet closes', async () => {
      const toast = await setup();
      toast.show({ message: 'Saved', duration: null });
      flush();
      expect(atTop()).toBe(false);
      const first = await open('sheet');
      expect(atTop()).toBe(true);
      expect(rect(toastItems()[0]).top).toBeGreaterThanOrEqual(15);
      expect(hits(document.querySelector('.sheet-button')!)).toBe(true);
      const second = await open('sheet');
      await second.close();
      await settle();
      expect(atTop()).toBe(true);
      await first.close();
      await settle();
      expect(atTop()).toBe(false);
      expect(announce).toHaveBeenCalledTimes(1);
    });

    it('does not move for a centred dialog or a side panel', async () => {
      const toast = await setup(1280, 800);
      toast.show({ message: 'Saved', duration: null });
      flush();
      for (const mode of ['modal', 'side'] as const) {
        const handle = await open(mode);
        expect(rect(toastItems()[0]).bottom).toBeGreaterThan(700);
        await handle.close();
      }
    });

    it('keeps the newest nearest the top edge, for toasts shown before and after', async () => {
      const toast = await setup();
      toast.show({ message: 'first', duration: null });
      flush();
      await open('sheet');
      toast.show({ message: 'second', duration: null });
      flush();
      await frames();
      const [first, second] = toastItems();
      expect(rect(second).top).toBeLessThan(rect(first).top);
      expect(rect(second).top).toBeLessThan(100);
    });

    it('moves a focused toast without losing focus, restarting its timer or announcing again', async () => {
      const toast = await setup();
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
      let reason: CkToastDismissReason | undefined;
      const timed = toast.show({ message: 'Timed', duration: 5000 });
      void timed.dismissed.then((value) => (reason = value));
      toast.show({ message: 'Other', duration: null });
      flush();
      vi.advanceTimersByTime(4000);
      const button = dismissOf(toastItems()[1]);
      button.focus();
      const handle = TestBed.inject(CkOverlayHost).open(SheetStub, {
        mode: 'sheet',
        autoFocus: false,
        ariaLabel: 'Sheet',
      });
      flush();
      expect(toastHost()!.classList).toContain('ck-toast-host--top');
      expect(document.activeElement).toBe(button);
      expect(announce).toHaveBeenCalledTimes(2);
      vi.advanceTimersByTime(1000);
      await Promise.resolve();
      expect(reason).toBe('timeout');
      void handle.close();
    });

    it('jumps without an animation', async () => {
      const toast = await setup();
      toast.show({ message: 'Saved', duration: null });
      flush();
      await open('sheet');
      expect(toastItems()[0].getAnimations()).toHaveLength(0);
    });
  });
});
