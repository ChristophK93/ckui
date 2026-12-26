import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CK_CHIP_IMPORTS } from '@ckui/core/chip';

const TOKENS =
  '--ck-control-height-sm:32px;--ck-control-padding-inline-sm:8px;--ck-control-font-size-sm:14px;--ck-line-height-tight:1.25;--ck-space-1:4px;--ck-space-2:8px;--ck-target-min:44px;--ck-radius-full:9999px';

@Component({
  imports: [CK_CHIP_IMPORTS],
  template: `<div style="inline-size: 160px">
    <ck-chip-group aria-label="Category">
      <button ckChip>Long endurance intervals with short recovery</button>
      <button ckChip>Donaudampfschifffahrtsgesellschaft</button>
      <button ckChip>A</button>
    </ck-chip-group>
  </div>`,
})
class Host {}

describe('CkChip long and short labels', () => {
  afterEach(() => {
    document.body.replaceChildren();
    TestBed.resetTestingModule();
  });

  async function render(): Promise<HTMLElement[]> {
    const fixture = TestBed.createComponent(Host);
    const root = fixture.nativeElement as HTMLElement;
    root.setAttribute('style', TOKENS);
    document.body.appendChild(root);
    await fixture.whenStable();
    return Array.from(root.querySelectorAll<HTMLElement>('button'));
  }

  it('wraps a long label and breaks a long word, growing the chip', async () => {
    for (const chip of (await render()).slice(0, 2)) {
      const label = chip.querySelector<HTMLElement>('.ck-chip__label')!;
      expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth);
      expect(chip.scrollWidth).toBeLessThanOrEqual(chip.clientWidth);
      expect(chip.getBoundingClientRect().width).toBeLessThanOrEqual(160);
      expect(chip.getBoundingClientRect().height).toBeGreaterThan(32);
      expect(label.getBoundingClientRect().top).toBeGreaterThanOrEqual(
        chip.getBoundingClientRect().top + 4,
      );
    }
  });

  it('rounds a wrapped chip no more than a one-line one, so the curve stays off the text', async () => {
    const chips = await render();
    for (const chip of chips) {
      expect(parseFloat(getComputedStyle(chip).borderTopLeftRadius)).toBe(16);
    }
  });

  it('keeps a one-line chip at the control height and at least the target minimum wide', async () => {
    const chip = (await render())[2];
    expect(chip.getBoundingClientRect().height).toBe(32);
    expect(chip.getBoundingClientRect().width).toBeGreaterThanOrEqual(44);
  });
});
