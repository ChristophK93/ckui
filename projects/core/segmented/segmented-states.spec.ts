import { TestBed } from '@angular/core/testing';
import { userEvent } from 'vitest/browser';
import { expectNoAxeViolations } from '../testing/axe';
import { emulateMedia, forcedColors, systemColor } from '../testing/forced-colors';
import { mount, query, segmentsOf, settle } from '../testing/segmented-host';

const group = (attributes: string) =>
  `<ck-segmented aria-label="View" ${attributes}><ck-segment value="a">Day</ck-segment><ck-segment value="b">Week</ck-segment></ck-segmented>`;
const NEXT = '<button type="button">Next</button>';

const state = (root: HTMLElement) => {
  const track = query(root, 'ck-segmented');
  return [track.getAttribute('aria-invalid'), track.getAttribute('aria-required')];
};

const wait = () => new Promise((resolve) => setTimeout(resolve, 20));

async function render(template: string) {
  const mounted = mount(template);
  await settle(mounted.fixture);
  await wait();
  await settle(mounted.fixture);
  return mounted;
}

describe('CkSegmented invalid and required', () => {
  afterEach(async () => {
    document.body.replaceChildren();
    TestBed.resetTestingModule();
    await emulateMedia([]);
  });

  it.each([
    ['Reactive Forms', '[formControl]="group.controls.view"'],
    ['ngModel', 'required [ngModel]="null"'],
    ['Signal Forms', '[formField]="requiredForm.choice"'],
  ])('exposes required, and invalid once touched (%s)', async (_name, binding) => {
    const { fixture, root } = await render(`${group(binding)}${NEXT}`);
    expect(state(root)).toEqual([null, 'true']);
    segmentsOf(root)[0].focus();
    await userEvent.tab();
    await settle(fixture);
    expect(state(root)).toEqual(['true', 'true']);
    await expectNoAxeViolations(root);
    await userEvent.click(segmentsOf(root)[1]);
    await settle(fixture);
    expect(state(root)).toEqual([null, 'true']);
  });

  it('exposes invalid after a submit', async () => {
    const { fixture, root } = await render(
      `<form [formGroup]="group">${group('formControlName="view"')}</form>`,
    );
    expect(state(root)[0]).toBeNull();
    query(root, 'form').dispatchEvent(new Event('submit', { cancelable: true }));
    await settle(fixture);
    expect(state(root)[0]).toBe('true');
  });

  it('exposes invalid after a Signal Forms submit', async () => {
    const { fixture, host, root } = await render(group('[formField]="requiredForm.choice"'));
    host.submitRequired();
    await settle(fixture);
    expect(state(root)).toEqual(['true', 'true']);
  });

  it("keeps the consumer's own values, through a round trip", async () => {
    const { fixture, host, root } = await render(
      `${group(`[formControl]="group.controls.view" aria-invalid="false" [attr.aria-required]="value() === 'x' ? 'false' : null"`)}${NEXT}`,
    );
    host.value.set('x');
    await settle(fixture);
    segmentsOf(root)[0].focus();
    await userEvent.tab();
    await settle(fixture);
    expect(state(root)).toEqual(['false', 'false']);
    host.value.set(null);
    await settle(fixture);
    await wait();
    expect(state(root)).toEqual(['false', 'true']);
    host.group.controls.view.setValue('a');
    await settle(fixture);
    expect(state(root)).toEqual(['false', 'true']);
  });

  it('draws a danger border while invalid', async () => {
    const { fixture, host, root } = await render(group('[formControl]="group.controls.view"'));
    root.style.setProperty('--ck-color-danger', 'rgb(200, 0, 0)');
    host.group.controls.view.markAsTouched();
    await settle(fixture);
    expect(getComputedStyle(query(root, 'ck-segmented')).boxShadow).toContain('rgb(200, 0, 0)');
  });

  it.each(['light', 'dark'])(
    'draws invalid as a thicker CanvasText border without moving anything (%s)',
    async (scheme) => {
      const { fixture, root } = await render(
        `${group('[formControl]="group.controls.view"')}${group('value="a"')}`,
      );
      await forcedColors(scheme);
      const [invalid, valid] = Array.from(root.querySelectorAll<HTMLElement>('ck-segmented'));
      const before = segmentsOf(invalid)[0].getBoundingClientRect();
      invalid.setAttribute('aria-invalid', 'true');
      await settle(fixture);
      const style = getComputedStyle(invalid);
      expect(style.outlineColor).toBe(systemColor('CanvasText'));
      expect(style.outlineColor).not.toBe(systemColor('Canvas'));
      expect(parseFloat(style.outlineWidth)).toBeGreaterThanOrEqual(
        parseFloat(getComputedStyle(valid).outlineWidth) + 2,
      );
      expect(segmentsOf(invalid)[0].getBoundingClientRect()).toEqual(before);
    },
  );
});

describe('CkSegmented touched', () => {
  afterEach(() => {
    document.body.replaceChildren();
    TestBed.resetTestingModule();
  });

  const THREE = `<ck-segmented aria-label="View" style="padding: 12px" [formControl]="group.controls.view">
      <ck-segment value="a">Day</ck-segment><ck-segment value="b" disabled>Week</ck-segment><ck-segment value="c">Month</ck-segment>
    </ck-segmented><p style="block-size: 40px">Elsewhere</p>`;

  async function focused() {
    const mounted = await render(THREE);
    segmentsOf(mounted.root)[0].focus();
    return { ...mounted, control: mounted.host.group.controls.view };
  }

  it.each([
    ["another segment's text", 'ck-segment:nth-child(4) .ck-segment__label'],
    ["a disabled segment's text", 'ck-segment:nth-child(3) .ck-segment__label'],
    ['the padding of the group', 'ck-segmented'],
  ])('is not set by a press on %s', async (_name, selector) => {
    const { fixture, root, control } = await focused();
    await userEvent.click(query(root, selector), { position: { x: 3, y: 3 }, force: true });
    await wait();
    await settle(fixture);
    expect(control.touched).toBe(false);
  });

  it('is set by a press outside the group', async () => {
    const { root, control } = await focused();
    await userEvent.click(query(root, 'p'));
    await wait();
    expect(control.touched).toBe(true);
  });

  it('waits a task after a blur without a relatedTarget, and does nothing once destroyed', async () => {
    const { fixture, root, control } = await focused();
    segmentsOf(root)[0].blur();
    expect(control.touched).toBe(false);
    const active = vi.spyOn(document, 'activeElement', 'get');
    fixture.destroy();
    active.mockClear();
    await wait();
    expect(control.touched).toBe(false);
    expect(active).not.toHaveBeenCalled();
    active.mockRestore();
  });
});

describe('CkSegmented in a disabled fieldset', () => {
  afterEach(() => {
    document.body.replaceChildren();
    TestBed.resetTestingModule();
  });

  const fieldset = (binding: string) =>
    `<fieldset ${binding}>${group('value="a" (valueChange)="emitted.push($event)"')}</fieldset>${NEXT}`;

  function expectLocked(root: HTMLElement, locked: boolean): void {
    const track = query(root, 'ck-segmented');
    expect(track.getAttribute('aria-disabled')).toBe(locked ? 'true' : null);
    expect(track.classList.contains('ck-segmented--disabled')).toBe(locked);
    expect(segmentsOf(root).map((segment) => segment.getAttribute('tabindex'))).toEqual(
      locked ? [null, null] : ['0', '-1'],
    );
    expect(segmentsOf(root)[1].getAttribute('aria-disabled')).toBe(locked ? 'true' : null);
  }

  it('is fully disabled from the start', async () => {
    const { fixture, host, root } = await render(fieldset('disabled'));
    expectLocked(root, true);
    segmentsOf(root)[1].click();
    for (const key of ['ArrowRight', ' ', 'End']) {
      segmentsOf(root)[0].dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    }
    await settle(fixture);
    expect(host.emitted).toEqual([]);
  });

  it('follows a bound fieldset', async () => {
    const { fixture, host, root } = await render(fieldset('[disabled]="locked()"'));
    expectLocked(root, false);
    for (const locked of [true, false]) {
      host.locked.set(locked);
      await settle(fixture);
      await wait();
      await settle(fixture);
      expectLocked(root, locked);
    }
  });

  it('follows a fieldset changed by hand, outside Angular', async () => {
    const { fixture, root } = await render(fieldset(''));
    query<HTMLFieldSetElement>(root, 'fieldset').disabled = true;
    await wait();
    await settle(fixture);
    expectLocked(root, true);
  });
});
