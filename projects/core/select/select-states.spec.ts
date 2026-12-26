import { userEvent } from 'vitest/browser';
import {
  KINDS,
  cleanUp,
  fakeMedia,
  listbox,
  mount,
  popup,
  searchInput,
  settle,
  triggerOf,
  wait,
} from '../testing/select-host';

const state = (trigger: HTMLElement) => [
  trigger.getAttribute('aria-invalid'),
  trigger.getAttribute('aria-required'),
];

const BINDINGS = [
  ['Reactive Forms', '[formControl]="group.controls.kind"'],
  ['ngModel', 'required [(ngModel)]="model"'],
  ['Signal Forms', '[formField]="signalForm.kind"'],
] as const;

describe('CkSelect outside ck-field', () => {
  afterEach(() => cleanUp());

  async function render(template: string) {
    const mounted = mount(template);
    await settle(mounted.fixture);
    await wait(0);
    await settle(mounted.fixture);
    return { ...mounted, trigger: triggerOf(mounted.root) };
  }

  it.each(BINDINGS)('exposes required, and invalid once touched (%s)', async (_name, binding) => {
    const { fixture, trigger } = await render(
      `<ck-select aria-label="Target" ${binding}>${KINDS}</ck-select><button type="button">Next</button>`,
    );
    expect(state(trigger)).toEqual([null, 'true']);
    trigger.focus();
    await userEvent.tab();
    await wait(0);
    await settle(fixture);
    expect(state(trigger)).toEqual(['true', 'true']);
    trigger.focus();
    await userEvent.keyboard('{ArrowDown}{Enter}');
    await settle(fixture);
    expect(state(trigger)).toEqual([null, 'true']);
  });

  it.each([
    [
      'Reactive Forms',
      `<form [formGroup]="group"><ck-select aria-label="T" formControlName="kind">${KINDS}</ck-select></form>`,
    ],
    [
      'ngModel',
      `<form><ck-select aria-label="T" name="kind" required [(ngModel)]="model">${KINDS}</ck-select></form>`,
    ],
  ])('exposes invalid after a submit of its form (%s)', async (_name, template) => {
    const { fixture, root, trigger } = await render(template);
    expect(state(trigger)[0]).toBeNull();
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await settle(fixture);
    expect(state(trigger)[0]).toBe('true');
  });

  it('exposes invalid after a Signal Forms submit', async () => {
    const { fixture, host, trigger } = await render(
      `<ck-select aria-label="T" [formField]="signalForm.kind">${KINDS}</ck-select>`,
    );
    host.submitSignalForm();
    await settle(fixture);
    expect(state(trigger)).toEqual(['true', 'true']);
  });

  it('has neither attribute without a forms API', async () => {
    const { fixture, trigger } = await render(
      `<ck-select aria-label="T" [(value)]="value">${KINDS}</ck-select><button type="button">Next</button>`,
    );
    trigger.focus();
    await userEvent.tab();
    await wait(0);
    await settle(fixture);
    expect(state(trigger)).toEqual([null, null]);
  });

  it('leaves the field in charge inside a ck-field', async () => {
    const { fixture, trigger } = await render(
      `<ck-field [invalid]="false"><label>T</label><ck-select required [(ngModel)]="model">${KINDS}</ck-select></ck-field><button type="button">Next</button>`,
    );
    trigger.focus();
    await userEvent.tab();
    await wait(0);
    await settle(fixture);
    expect(state(trigger)).toEqual([null, 'true']);
  });
});

describe('CkSelect touched', () => {
  afterEach(() => cleanUp());

  const CONTROL = '[formControl]="group.controls.kind"';

  async function render(template: string, sheet = false) {
    fakeMedia(sheet);
    const mounted = mount(template);
    await settle(mounted.fixture);
    const control = mounted.host.group.controls.kind;
    return { ...mounted, control, trigger: triggerOf(mounted.root) };
  }

  it.each([
    [
      'the field label',
      `<ck-field><label>Target</label><ck-select ${CONTROL}>${KINDS}</ck-select></ck-field>`,
    ],
    [
      'a wrapping label',
      `<label><span>Target</span> <ck-select ${CONTROL}>${KINDS}</ck-select></label>`,
    ],
  ])('is not set by clicking %s of the focused select', async (_name, template) => {
    // Padding, so the label floating over the field's border is inside the viewport.
    const { fixture, root, trigger, control } = await render(
      `<div style="padding: 40px">${template}</div>`,
    );
    trigger.focus();
    await settle(fixture);
    const label = root.querySelector('label')!;
    await userEvent.click(label.querySelector('span:not([aria-hidden])') ?? label, {
      position: { x: 2, y: 2 },
    });
    await wait(20);
    await settle(fixture);
    expect(control.touched).toBe(false);
  });

  it('is not set by tapping beside the sheet, and is set once focus leaves', async () => {
    const { fixture, trigger, control } = await render(
      `<ck-select aria-label="T" ${CONTROL}>${KINDS}</ck-select><button type="button">Next</button>`,
      true,
    );
    await userEvent.click(trigger);
    await settle(fixture);
    expect(document.activeElement).toBe(listbox());
    await userEvent.click(document.querySelector('.ck-overlay-backdrop')!, {
      position: { x: 5, y: 5 },
    });
    await wait(20);
    await settle(fixture);
    expect(popup()).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(control.touched).toBe(false);
    await userEvent.tab();
    await wait(20);
    expect(control.touched).toBe(true);
  });

  it.each(['', 'filter'])(
    'is set by a press on plain content outside the popover (%s)',
    async (attributes) => {
      const { fixture, root, trigger, control } = await render(
        `<p style="block-size: 40px">Elsewhere</p><ck-select aria-label="T" ${attributes} ${CONTROL}>${KINDS}</ck-select>`,
      );
      await userEvent.click(trigger);
      await settle(fixture);
      if (attributes) {
        expect(document.activeElement).toBe(searchInput());
      }
      await userEvent.click(root.querySelector('p')!);
      await wait(20);
      await settle(fixture);
      expect(control.touched).toBe(true);
    },
  );
});
