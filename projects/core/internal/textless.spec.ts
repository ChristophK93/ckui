import { Component, ElementRef, PLATFORM_ID, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { textlessContent } from './textless';

@Component({
  selector: 'ck-textless-probe',
  template: '<span #body> <!-- c --> <span></span></span>',
})
class Probe {
  private readonly body = viewChild.required<ElementRef<HTMLElement>>('body');
  readonly textless = textlessContent(() => this.body().nativeElement);
}

const task = () => new Promise((resolve) => setTimeout(resolve));

function mount() {
  const fixture = TestBed.createComponent(Probe);
  document.body.appendChild(fixture.nativeElement);
  fixture.detectChanges();
  TestBed.tick();
  const body = (fixture.nativeElement as HTMLElement).querySelector('span')!;
  return { probe: fixture.componentInstance, body, fixture };
}

describe('textlessContent', () => {
  afterEach(() => {
    document.body.replaceChildren();
    TestBed.resetTestingModule();
  });

  it('is true for whitespace, comments and empty wrappers', () => {
    expect(mount().probe.textless()).toBe(true);
  });

  it('follows text written into the DOM later, also deep down, and its removal', async () => {
    const { probe, body } = mount();
    const inner = body.querySelector('span')!;
    inner.textContent = 'Row';
    await task();
    expect(probe.textless()).toBe(false);
    inner.firstChild!.nodeValue = '  ';
    await task();
    expect(probe.textless()).toBe(true);
  });

  it.each(['svg', 'img', 'canvas'])('counts a %s as visible content', async (tag) => {
    const { probe, body } = mount();
    body.appendChild(document.createElement(tag));
    await task();
    expect(probe.textless()).toBe(false);
  });

  it('stays false on the server', () => {
    TestBed.configureTestingModule({ providers: [{ provide: PLATFORM_ID, useValue: 'server' }] });
    expect(mount().probe.textless()).toBe(false);
  });
});
