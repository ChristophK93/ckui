import { Location } from '@angular/common';
import { SpyLocation, provideLocationMocks } from '@angular/common/testing';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CK_DRAWER_IMPORTS, CkDrawer } from '@ckui/core/drawer';
import { CK_MENU_IMPORTS } from '@ckui/core/menu';
import { CK_SELECT_IMPORTS } from '@ckui/core/select';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { panels, resetEnvironment, settle, setup, wait } from '../testing/dialog-env';
import { CK_DIALOG_IMPORTS, CkDialog } from './index';

@Component({ imports: [CK_DIALOG_IMPORTS], template: `<h2 ckDialogTitle>Title</h2>` })
class Plain {}

@Component({
  imports: [CK_DIALOG_IMPORTS, CK_DRAWER_IMPORTS, CK_SELECT_IMPORTS, CK_MENU_IMPORTS],
  template: `
    <button type="button" class="opener">Open</button>
    <ck-dialog [(open)]="dialogOpen" (closed)="results.push($event)">
      <ng-template><h2 ckDialogTitle>Dialog</h2></ng-template>
    </ck-dialog>
    <ck-drawer [(open)]="drawerOpen" [dismissible]="false" (closed)="results.push($event)">
      <ng-template><h2 ckDialogTitle>Drawer</h2></ng-template>
    </ck-drawer>
    <ck-select aria-label="Unit"><ck-option value="kg">kg</ck-option></ck-select>
    <button type="button" class="menu-button" [ckMenuTrigger]="menu">Menu</button>
    <ng-template #menu
      ><ck-menu><button ckMenuItem>Entry</button></ck-menu></ng-template
    >
  `,
})
class Page {
  readonly dialogOpen = signal(false);
  readonly drawerOpen = signal(false);
  readonly results: unknown[] = [];
}

describe('browser Back and Forward', () => {
  let location: SpyLocation;

  beforeEach(async () => {
    setup();
    TestBed.configureTestingModule({ providers: [provideLocationMocks()] });
    await page.viewport(1280, 800);
    location = TestBed.inject(Location) as SpyLocation;
    location.go('/first');
    location.go('/second');
  });

  afterEach(async () => {
    TestBed.resetTestingModule();
    await wait(0);
    resetEnvironment();
    await page.viewport(800, 600);
  });

  const inert = () => document.querySelectorAll('[inert]').length;
  const locked = () => document.documentElement.classList.contains('cdk-global-scrollblock');

  it('closes dialogs and drawers opened by a service, without a result', async () => {
    const app = document.createElement('div');
    app.style.height = '3000px';
    document.body.append(app);
    const dialog = TestBed.inject(CkDialog).open(Plain, { mode: 'modal' });
    const drawer = TestBed.inject(CkDrawer).open(Plain, { mode: 'side', dismissible: false });
    await settle();
    expect(locked()).toBe(true);
    location.back();
    await settle();
    expect(panels()).toHaveLength(0);
    expect(document.querySelector('.ck-drawer-panel')).toBeNull();
    await expect(dialog.closed).resolves.toBeUndefined();
    await expect(drawer.closed).resolves.toBeUndefined();
    expect(inert()).toBe(0);
    expect(locked()).toBe(false);
  });

  it('sets [(open)] back to false, with the opener gone and also going forward', async () => {
    const fixture = TestBed.createComponent(Page);
    document.body.append(fixture.nativeElement);
    const host = fixture.nativeElement as HTMLElement;
    location.back();
    const component = fixture.componentInstance;
    const opener = host.querySelector<HTMLElement>('.opener')!;
    opener.focus();
    component.dialogOpen.set(true);
    component.drawerOpen.set(true);
    await settle();
    await wait(0);
    expect(panels()).toHaveLength(1);
    opener.remove();
    const error = vi.spyOn(console, 'error');
    location.forward();
    await settle();
    await wait(0);
    expect(component.dialogOpen()).toBe(false);
    expect(component.drawerOpen()).toBe(false);
    expect(component.results).toEqual([undefined, undefined]);
    expect(inert()).toBe(0);
    expect(error).not.toHaveBeenCalled();
  });

  it('closes an open select list and an open menu', async () => {
    const fixture = TestBed.createComponent(Page);
    document.body.append(fixture.nativeElement);
    const host = fixture.nativeElement as HTMLElement;
    await settle();
    for (const selector of ['.ck-select__trigger', '.menu-button']) {
      const trigger = host.querySelector<HTMLElement>(selector)!;
      trigger.click();
      await settle();
      expect(trigger.getAttribute('aria-expanded'), selector).toBe('true');
      location.back();
      await settle();
      await wait(0);
      expect(trigger.getAttribute('aria-expanded'), selector).toBe('false');
      location.forward();
    }
  });

  it('keeps a dialog open when the app navigates', async () => {
    TestBed.inject(CkDialog).open(Plain, { mode: 'modal' });
    await settle();
    location.go('/third');
    location.replaceState('/fourth');
    await settle();
    expect(panels()).toHaveLength(1);
  });

  it('stops listening once nothing is open and when the app is destroyed', async () => {
    const unsubscribed = vi.fn();
    const subscribe = location.subscribe.bind(location);
    vi.spyOn(location, 'subscribe').mockImplementation((...args) => {
      const subscription = subscribe(...args);
      const unsubscribe = subscription.unsubscribe.bind(subscription);
      subscription.unsubscribe = () => {
        unsubscribed();
        unsubscribe();
      };
      return subscription;
    });
    const ref = TestBed.inject(CkDialog).open(Plain, { mode: 'modal' });
    await settle();
    ref.close();
    await ref.closed;
    expect(unsubscribed).toHaveBeenCalledTimes(1);
    TestBed.inject(CkDialog).open(Plain, { mode: 'modal' });
    await settle();
    TestBed.resetTestingModule();
    expect(unsubscribed).toHaveBeenCalledTimes(2);
  });
});
