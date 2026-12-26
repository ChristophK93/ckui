import { TestBed } from '@angular/core/testing';
import { userEvent } from 'vitest/browser';
import { inputOf, mount, query, settle } from '../testing/switch-host';

const task = () => new Promise((resolve) => setTimeout(resolve));
const RESET = '<button type="reset">Reset</button>';

describe('CkSwitch and a native form reset', () => {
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
      `<form [formGroup]="group"><ck-switch formControlName="on">A</ck-switch>${RESET}</form>`,
    );
    await settle(fixture);
    await clickReset(root);
    await settle(fixture);
    expect(inputOf(root).checked).toBe(host.group.controls.on.value);
    expect(inputOf(root).checked).toBe(true);
  });

  it('keeps [(value)] on in a plain form, emits nothing and takes the next click', async () => {
    const { fixture, host, root } = mount(
      `<form><ck-switch [value]="true" (valueChange)="emitted.push($event)">A</ck-switch>${RESET}</form>`,
    );
    await settle(fixture);
    await clickReset(root);
    expect(inputOf(root).checked).toBe(true);
    expect(host.emitted).toEqual([]);
    await userEvent.click(inputOf(root));
    expect(host.emitted).toEqual([false]);
  });

  it('changes nothing when the reset is prevented', async () => {
    const { fixture, root } = mount(`<form><ck-switch [value]="true">A</ck-switch>${RESET}</form>`);
    query(root, 'form').addEventListener('reset', (event) => event.preventDefault());
    await settle(fixture);
    await clickReset(root);
    expect(inputOf(root).checked).toBe(true);
  });

  it('leaves the input alone when destroyed before the next task', async () => {
    const { fixture, root } = mount(`<form><ck-switch [value]="true">A</ck-switch>${RESET}</form>`);
    await settle(fixture);
    const input = inputOf(root);
    query(root, 'button').click();
    fixture.destroy();
    await task();
    expect(input.checked).toBe(false);
  });
});
