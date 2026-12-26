import { page, userEvent } from 'vitest/browser';
import {
  ROW_MENU,
  cleanUp,
  fakeMedia,
  items,
  menu,
  mount,
  press,
  settle,
  trigger,
  wait,
} from '../testing/menu-host';

describe('CkMenuTrigger keys', () => {
  afterEach(async () => {
    cleanUp();
    await page.viewport(800, 600);
  });

  async function render(template = ROW_MENU()) {
    const mounted = mount(template);
    await settle(mounted.fixture);
    const button = trigger(mounted.root);
    button.focus();
    return { ...mounted, button };
  }

  it.each(['ArrowDown', 'ArrowUp'])('does nothing on %s while aria-disabled', async (key) => {
    const { fixture, button } = await render();
    button.setAttribute('aria-disabled', 'true');
    press(button, key);
    await settle(fixture);
    expect(menu()).toBeNull();
  });

  it('does not open a loading button by arrow key', async () => {
    const { fixture, button } = await render(ROW_MENU('[loading]="true"'));
    press(button, 'ArrowDown');
    await settle(fixture);
    expect(menu()).toBeNull();
  });

  it.each(['Enter', ' '])('does not open again on a repeated %j', async (key) => {
    const { button } = await render();
    expect(press(button, key, { repeat: true }).defaultPrevented).toBe(true);
  });

  it.each(['Enter', ' '])('does not activate an item on a repeated %j', async (key) => {
    const { fixture, host, button } = await render();
    press(button, 'ArrowDown');
    await settle(fixture);
    const [first] = items();
    expect(press(first, key, { repeat: true }).defaultPrevented).toBe(true);
    expect(menu()).not.toBeNull();
    expect(host.calls).toEqual([]);
    press(first, 'ArrowDown', { repeat: true });
    expect(document.activeElement).toBe(items()[1]);
  });

  it.each([
    ['{Enter}', false],
    [' ', false],
    ['{ArrowDown}', false],
    ['{ArrowUp}', false],
    ['{Enter}', true],
  ])('scrolls the button into view and stays open (%j, sheet %s)', async (key, sheet) => {
    await page.viewport(400, 400);
    fakeMedia(sheet);
    const { fixture, button } = await render(
      `<div style="block-size: 900px"></div>${ROW_MENU()}<div style="block-size: 900px"></div>`,
    );
    window.scrollTo(0, 0);
    await userEvent.keyboard(key);
    await settle(fixture);
    await wait(150);
    await settle(fixture);
    expect(menu()).not.toBeNull();
    const box = button.getBoundingClientRect();
    expect(box.top).toBeGreaterThanOrEqual(0);
    expect(box.bottom).toBeLessThanOrEqual(window.innerHeight);
    window.scrollTo(0, 0);
  });
});

describe('CkMenu name', () => {
  afterEach(() => cleanUp());

  async function open(sheet: boolean) {
    fakeMedia(sheet);
    const mounted = mount(ROW_MENU());
    await settle(mounted.fixture);
    trigger(mounted.root).click();
    await settle(mounted.fixture);
    return mounted;
  }

  it('is an aria-label from the trigger in a sheet', async () => {
    await open(true);
    expect(menu()!.getAttribute('aria-label')).toBe('Actions for Sweet Spot');
    expect(menu()!.hasAttribute('aria-labelledby')).toBe(false);
  });

  it('is aria-labelledby in a popover', async () => {
    const { root } = await open(false);
    expect(menu()!.getAttribute('aria-labelledby')).toBe(trigger(root).id);
    expect(menu()!.hasAttribute('aria-label')).toBe(false);
  });
});
