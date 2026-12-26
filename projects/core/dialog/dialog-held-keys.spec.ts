import { Component, inject, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CK_SELECT_IMPORTS } from '@ckui/core/select';
import { CK_TOOLTIP_IMPORTS } from '@ckui/core/tooltip';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { panels, resetEnvironment, settle, setup, wait } from '../testing/dialog-env';
import { HeldKey, keyDown, keyUp } from '../testing/input';
import { CK_DIALOG_IMPORTS, CkDialog } from './index';

@Component({
  imports: [CK_DIALOG_IMPORTS],
  template: `
    <h2 ckDialogTitle>Delete?</h2>
    <ck-dialog-actions>
      <button type="button" class="confirm" ckDialogClose="yes">Delete</button>
    </ck-dialog-actions>
  `,
})
class Confirm {}

@Component({ template: `<button type="button" class="open" (click)="open()">Open</button>` })
class Opener {
  private readonly dialog = inject(CkDialog);
  readonly results = signal<unknown[]>([]);

  open(): void {
    void this.dialog
      .open(Confirm, { mode: 'modal' })
      .closed.then((result) => this.results.update((results) => [...results, result]));
  }
}

@Component({
  imports: [CK_DIALOG_IMPORTS, CK_SELECT_IMPORTS, CK_TOOLTIP_IMPORTS],
  template: `
    <h2 ckDialogTitle>Settings</h2>
    <button type="button" class="hint" ckTooltip="More about it">About</button>
    <ck-select aria-label="Unit">
      <ck-option value="kg">kg</ck-option>
      <ck-option value="lb">lb</ck-option>
    </ck-select>
  `,
})
class Controls {}

describe('held keys and dialogs', () => {
  beforeEach(async () => {
    setup();
    await page.viewport(1280, 800);
  });

  afterEach(async () => {
    TestBed.resetTestingModule();
    await wait(0);
    resetEnvironment();
    await page.viewport(800, 600);
  });

  async function hold(key: HeldKey, repeats = 4): Promise<void> {
    for (let index = 0; index < repeats; index++) {
      await keyDown(key, true);
      await wait(30);
    }
  }

  for (const key of ['Enter', 'Space'] as const) {
    it(`never activates anything inside with the ${key} that opened the dialog`, async () => {
      const fixture = TestBed.createComponent(Opener);
      document.body.append(fixture.nativeElement);
      await settle();
      const button = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.open')!;
      button.focus();
      // Enter clicks on keydown, Space on keyup: open by click and keep the key held.
      if (key === 'Enter') {
        await keyDown(key);
      } else {
        button.click();
      }
      await settle();
      await wait(50);
      expect(document.activeElement!.classList.contains('confirm')).toBe(true);
      await hold(key);
      await keyUp(key);
      await settle();
      expect(panels()).toHaveLength(1);
      expect(fixture.componentInstance.results()).toEqual([]);

      await keyDown(key);
      await keyUp(key);
      await wait(50);
      await settle();
      expect(panels()).toHaveLength(0);
      expect(fixture.componentInstance.results()).toEqual(['yes']);
    });
  }

  it('closes one layer per press of a held Escape', async () => {
    const dialog = TestBed.inject(CkDialog);
    dialog.open(Confirm, { mode: 'modal' });
    await settle();
    dialog.open(Confirm, { mode: 'modal' });
    await settle();
    await keyDown('Escape');
    await hold('Escape');
    await keyUp('Escape');
    await settle();
    expect(panels()).toHaveLength(1);
    await keyDown('Escape');
    await keyUp('Escape');
    await settle();
    expect(panels()).toHaveLength(0);
  });

  it('leaves the dialog open when a held Escape hid a tooltip in it', async () => {
    TestBed.inject(CkDialog).open(Controls, { mode: 'modal' });
    await settle();
    const hint = document.querySelector<HTMLElement>('.hint')!;
    hint.blur();
    hint.focus({ focusVisible: true } as FocusOptions);
    await wait(50);
    expect(document.querySelector('.ck-tooltip:popover-open')).not.toBeNull();
    await keyDown('Escape');
    await hold('Escape');
    await keyUp('Escape');
    await settle();
    expect(document.querySelector('.ck-tooltip:popover-open')).toBeNull();
    expect(panels()).toHaveLength(1);
  });

  it('leaves the dialog open when a held Escape closed a select in it', async () => {
    TestBed.inject(CkDialog).open(Controls, { mode: 'modal' });
    await settle();
    const trigger = document.querySelector<HTMLElement>('.ck-select__trigger')!;
    trigger.focus();
    trigger.click();
    await settle();
    expect(document.querySelector('[role="listbox"]')).not.toBeNull();
    await keyDown('Escape');
    await hold('Escape');
    await keyUp('Escape');
    await wait(300);
    await settle();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(panels()).toHaveLength(1);
  });
});
