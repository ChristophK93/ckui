import { Component, ElementRef, PLATFORM_ID, signal, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { restoreOnFormReset } from './form-reset';

const restored = vi.fn();
const task = () => new Promise((resolve) => setTimeout(resolve));

@Component({
  selector: 'ck-reset-probe',
  template: '<input #input type="checkbox" [attr.form]="owner()" />',
})
class Probe {
  readonly owner = signal<string | null>(null);
  private readonly input = viewChild.required<ElementRef<HTMLInputElement>>('input');

  constructor() {
    restoreOnFormReset(() => this.input().nativeElement, restored);
  }
}

function mount(wrapper: HTMLElement) {
  const fixture = TestBed.createComponent(Probe);
  wrapper.appendChild(fixture.nativeElement);
  document.body.appendChild(wrapper);
  fixture.detectChanges();
  TestBed.tick();
  return fixture;
}

describe('restoreOnFormReset', () => {
  afterEach(() => {
    restored.mockClear();
    document.body.replaceChildren();
    TestBed.resetTestingModule();
  });

  it('runs in the next task, after the browser reset the input', async () => {
    const form = document.createElement('form');
    mount(form);
    form.reset();
    expect(restored).not.toHaveBeenCalled();
    await task();
    expect(restored).toHaveBeenCalledTimes(1);
  });

  it('follows a form attribute that appears and changes later, and ignores other forms', async () => {
    const first = document.createElement('form');
    first.id = 'reset-first';
    const second = document.createElement('form');
    second.id = 'reset-second';
    document.body.append(first, second);
    const fixture = mount(document.createElement('div'));
    first.reset();
    await task();
    expect(restored).not.toHaveBeenCalled();
    fixture.componentInstance.owner.set('reset-first');
    fixture.detectChanges();
    first.reset();
    second.reset();
    await task();
    expect(restored).toHaveBeenCalledTimes(1);
    fixture.componentInstance.owner.set('reset-second');
    fixture.detectChanges();
    second.reset();
    await task();
    expect(restored).toHaveBeenCalledTimes(2);
  });

  it('works for a form inside a shadow root, where the event does not leave the root', async () => {
    const host = document.createElement('div');
    const form = document.createElement('form');
    host.attachShadow({ mode: 'open' }).appendChild(form);
    document.body.appendChild(host);
    const fixture = TestBed.createComponent(Probe);
    form.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    TestBed.tick();
    form.reset();
    await task();
    expect(restored).toHaveBeenCalledTimes(1);
  });

  it('does nothing once destroyed, also with a reset already pending', async () => {
    const form = document.createElement('form');
    const fixture = mount(form);
    form.reset();
    fixture.destroy();
    await task();
    form.reset();
    await task();
    expect(restored).not.toHaveBeenCalled();
  });

  it('listens to nothing on the server', async () => {
    TestBed.configureTestingModule({ providers: [{ provide: PLATFORM_ID, useValue: 'server' }] });
    const form = document.createElement('form');
    mount(form);
    form.reset();
    await task();
    expect(restored).not.toHaveBeenCalled();
  });
});
