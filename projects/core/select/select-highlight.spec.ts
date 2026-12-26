import { page, userEvent } from 'vitest/browser';
import { emulateMedia, forcedColors, systemColor } from '../testing/forced-colors';
import {
  KINDS,
  activeOption,
  cleanUp,
  fakeMedia,
  listbox,
  mount,
  optionsOf,
  popup,
  press,
  searchInput,
  settle,
  triggerOf,
  wait,
} from '../testing/select-host';

const SELECT = (attributes = '') =>
  `<ck-select aria-label="Target" ${attributes} [(value)]="value" (valueChange)="emitted.push($event)">${KINDS}</ck-select>`;

const ring = (element: Element) => {
  const style = getComputedStyle(element);
  return style.outlineStyle === 'none' ? 'none' : style.outlineColor;
};
const RING = 'rgb(0, 0, 255)';

describe('CkSelect keyboard highlight', () => {
  afterEach(async () => {
    cleanUp();
    await emulateMedia([]);
  });

  async function render(template = SELECT(), sheet = false) {
    fakeMedia(sheet);
    const mounted = mount(template);
    await settle(mounted.fixture);
    return { ...mounted, trigger: triggerOf(mounted.root) };
  }

  async function byKey(template?: string, sheet = false) {
    const mounted = await render(template, sheet);
    mounted.trigger.focus();
    await userEvent.keyboard('{Enter}');
    await settle(mounted.fixture);
    return mounted;
  }

  it.each([
    ['popover', '', false],
    ['filter', 'filter', false],
    ['sheet', '', true],
  ])('rings the active option, opened and moved by key (%s)', async (_name, attributes, sheet) => {
    const { fixture } = await byKey(SELECT(attributes), sheet);
    expect(ring(activeOption()!)).toBe(RING);
    await userEvent.keyboard('{ArrowDown}');
    await settle(fixture);
    expect(ring(activeOption()!)).toBe(RING);
    expect(parseFloat(getComputedStyle(activeOption()!).outlineOffset)).toBeLessThan(0);
    expect(optionsOf().filter((option) => ring(option) === RING)).toHaveLength(1);
  });

  it('shows only the fill when opened by a click, and the ring from the first key', async () => {
    const { fixture, trigger } = await render();
    await userEvent.click(trigger);
    await settle(fixture);
    expect(ring(activeOption()!)).toBe('none');
    await userEvent.keyboard('{ArrowDown}');
    await settle(fixture);
    expect(ring(activeOption()!)).toBe(RING);
  });

  it('drops the ring once the pointer moves over the list', async () => {
    const { fixture } = await byKey();
    await userEvent.hover(optionsOf()[2]);
    await settle(fixture);
    expect(ring(activeOption()!)).toBe('none');
    await userEvent.keyboard('{ArrowDown}');
    await settle(fixture);
    expect(ring(activeOption()!)).toBe(RING);
  });

  it('does not ring while the search field is only typed in', async () => {
    const { fixture, trigger } = await render(SELECT('filter'));
    await userEvent.click(trigger);
    await settle(fixture);
    await userEvent.fill(searchInput()!, 'a');
    await settle(fixture);
    expect(ring(activeOption()!)).toBe('none');
  });

  it('rings in a system colour that differs from the fill in forced colors', async () => {
    await forcedColors();
    await byKey();
    const style = getComputedStyle(activeOption()!);
    expect(style.outlineStyle).toBe('solid');
    expect(style.outlineColor).toBe(systemColor('HighlightText'));
    expect(style.outlineColor).not.toBe(style.backgroundColor);
  });
});

describe('CkSelect held keys and keyboard opening', () => {
  afterEach(async () => {
    cleanUp();
    await page.viewport(800, 600);
  });

  async function render(template = SELECT()) {
    const mounted = mount(template);
    await settle(mounted.fixture);
    const trigger = triggerOf(mounted.root);
    trigger.focus();
    return { ...mounted, trigger };
  }

  it.each(['Enter', ' '])('does not open on a repeated %j', async (key) => {
    const { fixture, trigger } = await render();
    const event = press(trigger, key, { repeat: true });
    await settle(fixture);
    expect(popup()).toBeNull();
    expect(event.defaultPrevented).toBe(true);
  });

  it.each(['Enter', ' '])('does not choose on a repeated %j, arrows still move', async (key) => {
    const { fixture, host, trigger } = await render();
    press(trigger, 'Enter');
    await settle(fixture);
    press(trigger, 'ArrowDown', { repeat: true });
    press(trigger, 'ArrowDown', { repeat: true });
    await settle(fixture);
    expect(activeOption()!.textContent!.trim()).toBe('Level');
    const event = press(trigger, key, { repeat: true });
    await settle(fixture);
    expect(event.defaultPrevented).toBe(true);
    expect(popup()).not.toBeNull();
    expect(host.emitted).toEqual([]);
  });

  it('keeps a held Enter from choosing in the focused list of a sheet', async () => {
    fakeMedia(true);
    const { fixture, host, trigger } = await render();
    press(trigger, 'Enter');
    await settle(fixture);
    press(trigger, 'ArrowDown');
    press(listbox()!, 'ArrowDown');
    press(listbox()!, 'Enter', { repeat: true });
    await settle(fixture);
    expect(popup()).not.toBeNull();
    expect(host.emitted).toEqual([]);
  });

  it.each(['{Enter}', ' ', '{ArrowDown}'])(
    'scrolls the button into view and stays open when opened off screen by %j',
    async (key) => {
      await page.viewport(400, 400);
      const { fixture, trigger } = await render(
        `<div style="block-size: 900px"></div>${SELECT()}<div style="block-size: 900px"></div>`,
      );
      window.scrollTo(0, 0);
      await userEvent.keyboard(key);
      await settle(fixture);
      await wait(150);
      await settle(fixture);
      expect(popup()).not.toBeNull();
      const box = trigger.getBoundingClientRect();
      expect(box.top).toBeGreaterThanOrEqual(0);
      expect(box.bottom).toBeLessThanOrEqual(window.innerHeight);
      window.scrollTo(0, 0);
    },
  );
});

describe('CkSelect name from a wrapping label', () => {
  afterEach(() => cleanUp());

  it.each([
    ['popover', false],
    ['sheet', true],
  ])('leaves out the select itself (%s)', async (_name, sheet) => {
    fakeMedia(sheet);
    const { fixture, root } = mount(
      `<label>Colour <ck-select filter [value]="'r'"><ck-option value="r">Red</ck-option></ck-select></label>`,
    );
    await settle(fixture);
    triggerOf(root).click();
    await settle(fixture);
    expect(listbox()!.getAttribute('aria-label')).toBe('Colour');
    expect(searchInput()!.getAttribute('aria-label')).toBe('Colour Search');
    if (sheet) {
      expect(document.querySelector('.ck-select-popup__title')!.textContent!.trim()).toBe('Colour');
      expect(document.querySelector('[role="dialog"]')!.getAttribute('aria-label')).toBe('Colour');
    }
  });
});
