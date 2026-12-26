import { userEvent } from 'vitest/browser';
import {
  emulateMedia,
  forcedColors,
  paintedBackgrounds,
  systemColor,
} from '../testing/forced-colors';
import {
  cancelButton,
  cleanUp,
  fakeMedia,
  items,
  mount,
  settle,
  trigger,
} from '../testing/menu-host';

const MENU = `
  <button type="button" class="trigger" [ckMenuTrigger]="rows">Actions</button>
  <ng-template #rows>
    <ck-menu>
      <button ckMenuItem><svg ckMenuItemIcon viewBox="0 0 16 16" fill="currentColor"><path d="M0 0h16v16H0z" /></svg>Start <span style="color: rgb(200, 0, 0); background: rgb(230, 230, 230)">new</span></button>
      <button ckMenuItem tone="danger">Delete</button>
      <button ckMenuItem disabled>Copy <span class="soon" style="color: rgb(200, 0, 0)">soon</span></button>
    </ck-menu>
  </ng-template>
`;

describe('CkMenu focused row in forced colors', () => {
  afterEach(async () => {
    cleanUp();
    await emulateMedia([]);
  });

  async function open(scheme: string, sheet = false) {
    await forcedColors(scheme);
    fakeMedia(sheet);
    const mounted = mount(MENU);
    await settle(mounted.fixture);
    trigger(mounted.root).focus();
    await userEvent.keyboard('{Enter}');
    await settle(mounted.fixture);
    return mounted;
  }

  function expectHighlighted(element: HTMLElement): void {
    const style = getComputedStyle(element);
    expect(style.forcedColorAdjust).toBe('none');
    expect(style.backgroundColor).toBe(systemColor('Highlight'));
    expect(style.color).toBe(systemColor('HighlightText'));
    expect(style.backgroundImage).toBe('none');
    expect(getComputedStyle(element, '::before').backgroundColor).toBe(
      systemColor('HighlightText'),
    );
    for (const child of Array.from(element.querySelectorAll('span, svg'))) {
      expect(getComputedStyle(child).color).toBe(systemColor('HighlightText'));
      expect(getComputedStyle(child).backgroundColor).toBe('rgba(0, 0, 0, 0)');
    }
  }

  it.each(['light', 'dark'])('paints the focused items itself (%s)', async (scheme) => {
    await open(scheme);
    expectHighlighted(items()[0]);
    await userEvent.hover(items()[0]);
    expect(getComputedStyle(items()[0]).backgroundImage).toBe('none');
    await userEvent.keyboard('{ArrowDown}');
    expectHighlighted(items()[1]);
  });

  it.each(['light', 'dark'])('paints the focused Cancel row itself (%s)', async (scheme) => {
    await open(scheme, true);
    await userEvent.tab();
    expect(document.activeElement).toBe(cancelButton());
    expectHighlighted(cancelButton()!);
  });

  it.each(['light', 'dark'])(
    'shows a focused disabled item as disabled and focused (%s)',
    async (scheme) => {
      await open(scheme);
      await userEvent.keyboard('{End}');
      const disabled = items()[2];
      expect(document.activeElement).toBe(disabled);
      const style = getComputedStyle(disabled);
      expect(style.forcedColorAdjust).toBe('none');
      expect(style.color).toBe(systemColor('GrayText'));
      expect(getComputedStyle(disabled.querySelector('.soon')!).color).toBe(
        systemColor('GrayText'),
      );
      expect(style.backgroundColor).toBe(systemColor('Canvas'));
      expect(style.outlineStyle).toBe('solid');
      expect(style.outlineColor).toBe(systemColor('Highlight'));
    },
  );

  it('paints the text on the highlight, with no backplate behind it', async () => {
    await open('light');
    await userEvent.keyboard('{ArrowDown}');
    const label = (item: Element) => item.querySelector('.ck-menu-item__label')!;
    const focused = await paintedBackgrounds(items()[1], label(items()[1]));
    const plain = await paintedBackgrounds(items()[2], label(items()[2]));
    expect(focused.row).not.toBe(plain.row);
    expect(focused.text).toBe(focused.row);
  });
});
