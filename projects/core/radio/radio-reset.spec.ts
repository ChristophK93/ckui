import { TestBed } from '@angular/core/testing';
import { userEvent } from 'vitest/browser';
import { checkedOf, inputs, mount, query, settle } from '../testing/radio-host';

const task = () => new Promise((resolve) => setTimeout(resolve));
const RESET = '<button type="reset">Reset</button>';
const RADIOS = '<ck-radio option="kg">kg</ck-radio><ck-radio option="lb">lb</ck-radio>';
const PLAIN = `<form><ck-radio-group aria-label="Unit" value="lb" (valueChange)="emitted.push($event)">${RADIOS}</ck-radio-group>${RESET}</form>`;

describe('CkRadioGroup and a native form reset', () => {
  afterEach(() => {
    document.body.replaceChildren();
    TestBed.resetTestingModule();
  });

  async function clickReset(root: HTMLElement) {
    await userEvent.click(query(root, 'button[type="reset"]'));
    await task();
  }

  it('shows what the reactive form holds after its reset', async () => {
    const { fixture, host, root } = mount(
      `<form [formGroup]="defaulted"><ck-radio-group formControlName="unit" aria-label="Unit">${RADIOS}</ck-radio-group>${RESET}</form>`,
    );
    await settle(fixture);
    await userEvent.click(inputs(root)[0]);
    await clickReset(root);
    await settle(fixture);
    expect(host.defaulted.controls.unit.value).toBe('lb');
    expect(checkedOf(root)).toEqual([false, true]);
  });

  it('keeps [(value)] in a plain form, emits nothing and takes the next click', async () => {
    const { fixture, host, root } = mount(PLAIN);
    await settle(fixture);
    await clickReset(root);
    expect(checkedOf(root)).toEqual([false, true]);
    expect(host.emitted).toEqual([]);
    await userEvent.click(inputs(root)[0]);
    expect(host.emitted).toEqual(['kg']);
  });

  it('changes nothing when the reset is prevented', async () => {
    const { fixture, root } = mount(PLAIN);
    query(root, 'form').addEventListener('reset', (event) => event.preventDefault());
    await settle(fixture);
    await clickReset(root);
    expect(checkedOf(root)).toEqual([false, true]);
  });

  it('leaves the inputs alone when destroyed before the next task', async () => {
    const { fixture, root } = mount(PLAIN);
    await settle(fixture);
    const list = inputs(root);
    query(root, 'button').click();
    fixture.destroy();
    await task();
    expect(list.map((input) => input.checked)).toEqual([false, false]);
  });
});
