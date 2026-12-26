import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CK_TABS_IMPORTS } from '@ckui/core/tabs';

const TOKENS =
  '--ck-control-height-md:44px;--ck-control-padding-inline-md:8px;--ck-control-font-size-md:16px;--ck-target-min:44px';

@Component({
  imports: [CK_TABS_IMPORTS],
  template: `<ck-tabs>
      <ck-tab-list aria-label="Content">
        <ck-tab value="a">A</ck-tab><ck-tab value="b">1</ck-tab>
        <ck-tab value="c">A much longer tab label</ck-tab>
      </ck-tab-list>
    </ck-tabs>
    <div style="inline-size: 320px">
      <ck-tabs fullWidth>
        <ck-tab-list aria-label="Full width">
          <ck-tab value="a">A</ck-tab><ck-tab value="b">1</ck-tab>
          <ck-tab value="c">A much longer tab label</ck-tab>
        </ck-tab-list>
      </ck-tabs>
    </div>`,
})
class Host {}

describe('CkTabs short labels', () => {
  afterEach(() => {
    document.body.replaceChildren();
    TestBed.resetTestingModule();
  });

  it('is at least the target minimum wide and still shows long labels in full', async () => {
    const fixture = TestBed.createComponent(Host);
    const root = fixture.nativeElement as HTMLElement;
    root.setAttribute('style', TOKENS);
    document.body.appendChild(root);
    await fixture.whenStable();
    for (const tab of Array.from(root.querySelectorAll<HTMLElement>('ck-tab'))) {
      expect(tab.getBoundingClientRect().width).toBeGreaterThanOrEqual(44);
      const label = tab.querySelector<HTMLElement>('.ck-tab__label')!;
      expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth);
    }
  });
});
