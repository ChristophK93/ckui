import { TestBed } from '@angular/core/testing';
import { userEvent } from 'vitest/browser';
import { inputs, mount, query, settle } from '../testing/checkbox-host';

const task = () => new Promise((resolve) => setTimeout(resolve));
const RESET = '<button type="reset">Reset</button>';

describe('CkCheckbox and a native form reset', () => {
  afterEach(() => {
    document.body.replaceChildren();
    TestBed.resetTestingModule();
  });

  async function clickReset(root: HTMLElement) {
    await userEvent.click(query(root, 'button[type="reset"]'));
    await task();
  }

  it('shows what the reactive form holds after its reset, not the native default', async () => {
    const { fixture, host, root } = mount(
      `<form [formGroup]="defaulted"><ck-checkbox formControlName="terms">Terms</ck-checkbox>
        <ck-checkbox-group formControlName="zones" aria-label="Zones">
          <ck-checkbox option="a">A</ck-checkbox><ck-checkbox option="b">B</ck-checkbox>
        </ck-checkbox-group>${RESET}</form>`,
    );
    await settle(fixture);
    await userEvent.click(inputs(root)[0]);
    await userEvent.click(inputs(root)[1]);
    await clickReset(root);
    await settle(fixture);
    expect(host.defaulted.getRawValue()).toEqual({ terms: true, zones: ['b'] });
    expect(checkedOf(inputs(root))).toEqual([true, false, true]);
  });

  it('keeps [(value)] checked and mixed in a plain form, emits nothing and takes the next click', async () => {
    const { fixture, host, root } = mount(
      `<form><ck-checkbox [value]="true" (valueChange)="emitted.push($event)">A</ck-checkbox>
        <ck-checkbox [indeterminate]="true">B</ck-checkbox>
        <ck-checkbox-group [value]="['a']" (valueChange)="emitted.push($event)" aria-label="Zones">
          <ck-checkbox option="a">A</ck-checkbox><ck-checkbox option="b">B</ck-checkbox>
        </ck-checkbox-group>${RESET}</form>`,
    );
    await settle(fixture);
    await clickReset(root);
    expect(checkedOf(inputs(root))).toEqual([true, false, true, false]);
    expect(inputs(root)[1].indeterminate).toBe(true);
    expect(host.emitted).toEqual([]);
    await userEvent.click(inputs(root)[0]);
    expect(host.emitted).toEqual([false]);
  });

  it('changes nothing when the reset is prevented', async () => {
    const { fixture, root } = mount(
      `<form><ck-checkbox [value]="true">A</ck-checkbox>${RESET}</form>`,
    );
    query(root, 'form').addEventListener('reset', (event) => event.preventDefault());
    await settle(fixture);
    await clickReset(root);
    expect(inputs(root)[0].checked).toBe(true);
  });

  it('leaves the input alone when destroyed before the next task', async () => {
    const { fixture, root } = mount(
      `<form><ck-checkbox [value]="true">A</ck-checkbox>${RESET}</form>`,
    );
    await settle(fixture);
    const input = inputs(root)[0];
    query(root, 'button').click();
    fixture.destroy();
    await task();
    expect(input.checked).toBe(false);
  });
});

function checkedOf(list: HTMLInputElement[]): boolean[] {
  return list.map((input) => input.checked);
}
