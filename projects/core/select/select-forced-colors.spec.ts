import { userEvent } from 'vitest/browser';
import {
  emulateMedia,
  forcedColors,
  paintedBackgrounds,
  systemColor,
} from '../testing/forced-colors';
import { activeOption, cleanUp, mount, press, settle, triggerOf } from '../testing/select-host';

const RICH = `<ck-select aria-label="Session" [(value)]="value">
  <ck-option value="a"><span class="name" style="color: rgb(200, 0, 0)">Sweet spot</span>
    <span class="meta" style="color: rgb(100, 100, 100); background: rgb(230, 230, 230)">60 min</span></ck-option>
  <ck-option value="b"><span class="name" style="color: rgb(200, 0, 0)">Zone two</span></ck-option>
</ck-select>`;

describe('CkSelect highlighted option in forced colors', () => {
  afterEach(async () => {
    cleanUp();
    await emulateMedia([]);
  });

  async function highlighted(scheme: string) {
    await forcedColors(scheme);
    const mounted = mount(RICH);
    await settle(mounted.fixture);
    const trigger = triggerOf(mounted.root);
    trigger.focus();
    await userEvent.keyboard('{Enter}');
    await settle(mounted.fixture);
    return { ...mounted, trigger };
  }

  it.each(['light', 'dark'])(
    'is not forced any more and paints every colour itself, consumer children too (%s)',
    async (scheme) => {
      await highlighted(scheme);
      const active = activeOption()!;
      const style = getComputedStyle(active);
      expect(style.forcedColorAdjust).toBe('none');
      expect(style.backgroundColor).toBe(systemColor('Highlight'));
      expect(style.color).toBe(systemColor('HighlightText'));
      expect(style.backgroundImage).toBe('none');
      for (const child of Array.from(active.querySelectorAll('span, ck-icon, svg'))) {
        expect(getComputedStyle(child).color).toBe(systemColor('HighlightText'));
        expect(getComputedStyle(child).backgroundColor).toBe('rgba(0, 0, 0, 0)');
      }
    },
  );

  it('keeps the fill and no hover overlay while the pointer is over it', async () => {
    await highlighted('light');
    const active = activeOption()!;
    await userEvent.hover(active);
    expect(getComputedStyle(active).backgroundImage).toBe('none');
    expect(getComputedStyle(active).backgroundColor).toBe(systemColor('Highlight'));
  });

  it('paints the text on the highlight, with no backplate behind it', async () => {
    const { fixture, trigger } = await highlighted('light');
    press(trigger, 'ArrowDown');
    await settle(fixture);
    const active = activeOption()!;
    const plain = document.querySelector('.ck-option:not(.ck-option--active)')!;
    const name = (option: Element) => option.querySelector('.name')!;
    const highlight = await paintedBackgrounds(active, name(active));
    expect(highlight.row).not.toBe((await paintedBackgrounds(plain, name(plain))).row);
    expect(highlight.text).toBe(highlight.row);
  });
});
