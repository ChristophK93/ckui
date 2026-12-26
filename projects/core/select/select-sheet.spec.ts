import { TestBed } from '@angular/core/testing';
import { CK_DEFAULT_LABELS, CK_LABELS } from '@ckui/core';
import { page, userEvent } from 'vitest/browser';
import { expectNoAxeViolations } from '../testing/axe';
import {
  SELECT_LIGHT,
  cleanUp,
  fakeMedia,
  listbox,
  mount,
  popup,
  searchInput,
  settle,
  triggerOf,
} from '../testing/select-host';

const COUNTRIES = (attributes = '') => `<button type="button" id="before">Before</button>
<ck-select aria-label="Country" ${attributes} [(value)]="value" (valueChange)="emitted.push($event)">
  @for (name of countries(); track name) { <ck-option [value]="name">{{ name }}</ck-option> }
</ck-select>`;

/** A sheet means a coarse pointer, so its tokens are the coarse ones. */
const COARSE = { ...SELECT_LIGHT, '--ck-control-height-md': '44px', '--ck-target-min': '44px' };

const cancel = (): HTMLButtonElement | null =>
  document.querySelector<HTMLButtonElement>('.ck-select-popup__cancel');

describe('CkSelect sheet Cancel row', () => {
  afterEach(async () => {
    cleanUp();
    await page.viewport(800, 600);
  });

  async function open(template = COUNTRIES(), sheet = true) {
    fakeMedia(sheet);
    const mounted = mount(template, (host) => host.value.set('Brazil'), undefined, COARSE);
    await settle(mounted.fixture);
    const trigger = triggerOf(mounted.root);
    trigger.focus();
    await userEvent.keyboard('{Enter}');
    await settle(mounted.fixture);
    return { ...mounted, trigger };
  }

  it('is a button named by the cancel label, outside the listbox', async () => {
    await open();
    expect(cancel()!.textContent!.trim()).toBe('Cancel');
    expect(cancel()!.type).toBe('button');
    expect(listbox()!.contains(cancel())).toBe(false);
    expect(popup()!.contains(cancel())).toBe(true);
    await expectNoAxeViolations(document.body);
  });

  it('takes the label from the labels token', async () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: CK_LABELS, useValue: () => ({ ...CK_DEFAULT_LABELS, cancel: 'Abbrechen' }) },
      ],
    });
    await open();
    expect(cancel()!.textContent!.trim()).toBe('Abbrechen');
  });

  it('does not exist in the popover', async () => {
    await open(COUNTRIES(), false);
    expect(popup()).not.toBeNull();
    expect(cancel()).toBeNull();
  });

  it.each([
    ['the list', ''],
    ['the search field', 'filter'],
  ])('is reached with Tab from %s and closes without a change', async (_name, attributes) => {
    const { fixture, host, trigger } = await open(COUNTRIES(attributes));
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.tab();
    await settle(fixture);
    expect(popup()).not.toBeNull();
    expect(document.activeElement).toBe(cancel());
    await userEvent.keyboard('{Enter}');
    await settle(fixture);
    expect(popup()).toBeNull();
    expect(host.value()).toBe('Brazil');
    expect(host.emitted).toEqual([]);
    expect(document.activeElement).toBe(trigger);
  });

  it('keeps Tab inside the sheet, also backwards', async () => {
    const { fixture } = await open();
    await userEvent.tab({ shift: true });
    await settle(fixture);
    expect(document.activeElement).toBe(cancel());
    await userEvent.tab();
    expect(document.activeElement).toBe(listbox());
  });

  it('closes on a click and returns focus to the button', async () => {
    const { fixture, host, trigger } = await open();
    await userEvent.click(cancel()!);
    await settle(fixture);
    expect(popup()).toBeNull();
    expect(host.value()).toBe('Brazil');
    expect(document.activeElement).toBe(trigger);
  });

  it.each(['', 'filter'])(
    'stays in view and at least 44px high while the list scrolls (%s)',
    async (attributes) => {
      await page.viewport(360, 400);
      await open(COUNTRIES(attributes));
      const box = () => cancel()!.getBoundingClientRect();
      expect(box().height).toBeGreaterThanOrEqual(44);
      expect(box().bottom).toBeLessThanOrEqual(window.innerHeight + 0.5);
      const list = listbox()!;
      expect(list.scrollHeight).toBeGreaterThan(list.clientHeight);
      const before = box().top;
      list.scrollTop = list.scrollHeight;
      expect(box().top).toBe(before);
      expect(list.getBoundingClientRect().bottom).toBeLessThanOrEqual(box().top + 0.5);
      const hit = document.elementFromPoint(box().left + 4, box().top + box().height / 2);
      expect(hit).toBe(cancel());
      if (attributes) {
        expect(searchInput()!.getBoundingClientRect().top).toBeGreaterThanOrEqual(0);
      }
    },
  );
});
