import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import {
  DIALOG_LIGHT,
  drawerPanel,
  resetEnvironment,
  settle,
  setup,
  wait,
} from '../testing/drawer-env';
import { frames, reachable, scaledTokens } from '../testing/short-screen';
import { CK_DRAWER_IMPORTS, CkDrawer, CkDrawerMode } from './index';

@Component({
  imports: [CK_DRAWER_IMPORTS],
  template: `
    <h2 ckDialogTitle>Devices of this training plan and their calibration</h2>
    <p ckDialogDescription>Bike, treadmill and the rowing machine in the cellar.</p>
    <ck-dialog-body>
      <p class="text">Pick the ones you use. Their values are read when a workout starts.</p>
      <p class="text">A device that is off is skipped without an error.</p>
    </ck-dialog-body>
    <ck-dialog-actions>
      <button type="button" class="cancel" ckDialogClose>Cancel</button>
      <button type="button" class="save" ckDialogClose="saved">Save</button>
    </ck-dialog-actions>
  `,
})
class Devices {}

@Component({
  imports: [CK_DRAWER_IMPORTS],
  template: `
    <h2 ckDialogTitle>Release notes</h2>
    @for (line of lines; track line) {
      <p style="margin: 0">Line {{ line }} of a long text without a body.</p>
    }
    <ck-dialog-actions
      ><button type="button" class="ok" ckDialogClose>Ok</button></ck-dialog-actions
    >
  `,
})
class Notes {
  readonly lines = Array.from({ length: 60 }, (_, index) => index);
}

describe('CkDrawer on a short screen', () => {
  afterEach(async () => {
    TestBed.resetTestingModule();
    await wait(0);
    resetEnvironment();
    await page.viewport(800, 600);
  });

  const sizes = [
    { width: 390, height: 400, scale: 2 },
    { width: 320, height: 256, scale: 1 },
  ];

  for (const mode of ['side', 'sheet'] as CkDrawerMode[]) {
    it(`opens long content without a body at the top (${mode}), with the content focused`, async () => {
      setup();
      await page.viewport(1280, 800);
      TestBed.inject(CkDrawer).open(Notes, { mode });
      await settle();
      await frames();
      await wait(50);
      const content = drawerPanel()!.querySelector<HTMLElement>('.ck-dialog__content')!;
      expect(document.activeElement).toBe(content);
      expect(content.scrollTop).toBe(0);
    });

    for (const size of sizes) {
      it(`reaches everything in a ${mode} drawer at ${size.width}x${size.height}`, async () => {
        setup(scaledTokens(DIALOG_LIGHT, size.scale));
        await page.viewport(size.width, size.height);
        TestBed.inject(CkDrawer).open(Devices, { mode });
        await settle();
        await frames();
        const element = drawerPanel()!;
        for (const selector of [
          '.ck-dialog__title',
          '.ck-dialog__description',
          '.text',
          '.cancel',
          '.save',
          '.ck-dialog__close',
        ]) {
          const target = element.querySelector<HTMLElement>(selector)!;
          expect(reachable(target, element, size.height), selector).toBe(true);
        }
      });
    }
  }
});
