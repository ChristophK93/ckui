import { TestBed } from '@angular/core/testing';
import { mount, query, segmentsOf, settle } from '../testing/segmented-host';

const GAP = 4;
const rect = (element: Element) => element.getBoundingClientRect();
const LABELS = ['This calendar month', 'This business quarter', 'The whole year'];

const group = (attributes: string, labels: readonly string[] = LABELS) =>
  `<ck-segmented aria-label="Period" ${attributes}>${labels
    .map((label, index) => `<ck-segment value="${index}">${label}</ck-segment>`)
    .join('')}</ck-segmented>`;

const inBox = (width: number, content: string, direction = 'ltr') =>
  `<div id="box" dir="${direction}" style="inline-size: ${width}px">${content}</div>`;

async function frames(count = 3): Promise<void> {
  for (let frame = 0; frame < count; frame += 1) {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  }
}

const stacked = (root: HTMLElement) => {
  const tops = segmentsOf(root).map((segment) => Math.round(rect(segment).top));
  return new Set(tops).size === tops.length;
};
const labelsOf = (root: HTMLElement) =>
  Array.from(root.querySelectorAll<HTMLElement>('.ck-segment__label'));

function expectStacked(root: HTMLElement): void {
  const track = rect(query(root, 'ck-segmented'));
  const boxes = segmentsOf(root).map(rect);
  boxes.forEach((box, index) => {
    expect(box.width, `width of ${index}`).toBeCloseTo(track.width, 0);
    expect(box.height).toBeGreaterThanOrEqual(40);
    if (index > 0) {
      expect(box.top).toBeGreaterThanOrEqual(boxes[index - 1].bottom - 0.5);
    }
  });
  expect(boxes.at(-1)!.bottom).toBeLessThanOrEqual(track.bottom + 0.5);
  for (const label of labelsOf(root)) {
    expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth);
    expect(label.scrollHeight).toBeLessThanOrEqual(label.clientHeight + 1);
  }
}

function expectIndicatorOn(root: HTMLElement, index: number): void {
  const indicator = rect(query(root, '.ck-segmented__indicator'));
  const segment = rect(segmentsOf(root)[index]);
  expect(indicator.top).toBeCloseTo(segment.top + GAP, 0);
  expect(indicator.height).toBeCloseTo(segment.height - 2 * GAP, 0);
  expect(indicator.left).toBeCloseTo(segment.left + GAP, 0);
  expect(indicator.width).toBeCloseTo(segment.width - 2 * GAP, 0);
}

describe('CkSegmented stacked', () => {
  afterEach(() => {
    document.body.replaceChildren();
    TestBed.resetTestingModule();
  });

  describe.each(['ltr', 'rtl'])('%s', (direction) => {
    it.each(['fullWidth', ''])(
      'stacks full-width segments with wrapped labels when they do not fit (%s)',
      async (attributes) => {
        const { fixture, host, root } = mount(
          inBox(150, group(`${attributes} [value]="objectValue()"`), direction),
        );
        host.objectValue.set('0');
        await settle(fixture);
        await expect.poll(() => stacked(root)).toBe(true);
        await settle(fixture);
        expectStacked(root);
        expect(rect(query(root, 'ck-segmented')).width).toBeCloseTo(150, 0);
        for (const index of [1, 2, 0]) {
          host.objectValue.set(String(index));
          await settle(fixture);
          await frames();
          expectIndicatorOn(root, index);
        }
      },
    );
  });

  it('breaks a single very long word instead of overflowing', async () => {
    const { fixture, root } = mount(
      inBox(160, group('fullWidth value="0"', ['Donaudampfschifffahrtsgesellschaft', 'B'])),
    );
    await settle(fixture);
    await expect.poll(() => stacked(root)).toBe(true);
    await settle(fixture);
    expectStacked(root);
    const track = query(root, 'ck-segmented');
    expect(track.scrollWidth).toBeLessThanOrEqual(track.clientWidth);
  });

  it.each(['fullWidth', ''])('goes back side by side and again (%s)', async (attributes) => {
    const { fixture, root } = mount(inBox(200, group(`${attributes} value="0"`)));
    await settle(fixture);
    await expect.poll(() => stacked(root)).toBe(true);
    for (const [width, expected] of [
      [700, false],
      [200, true],
      [700, false],
    ] as const) {
      query(root, '#box').style.inlineSize = `${width}px`;
      await expect.poll(() => stacked(root)).toBe(expected);
      await settle(fixture);
      expectIndicatorOn(root, 0);
    }
  });

  it('does not flip back and forth at the limit', async () => {
    const { fixture, root } = mount(inBox(700, group('value="0"')));
    await settle(fixture);
    let previous = false;
    let flips = 0;
    for (let width = 520; width >= 300; width -= 2) {
      query(root, '#box').style.inlineSize = `${width}px`;
      await frames(2);
      if (stacked(root) !== previous) {
        previous = stacked(root);
        flips += 1;
      }
    }
    expect(flips).toBe(1);
  });

  it('comes back in a parent that shrinks to its content', async () => {
    const { fixture, root } = mount(
      inBox(
        200,
        `<div style="display: inline-block; max-inline-size: 100%">${group('value="0"')}</div>`,
      ),
    );
    await settle(fixture);
    await expect.poll(() => stacked(root)).toBe(true);
    query(root, '#box').style.inlineSize = '800px';
    await expect.poll(() => stacked(root)).toBe(false);
  });

  it('slides down to a new segment', async () => {
    const { fixture, host, root } = mount(inBox(200, group('fullWidth [value]="objectValue()"')));
    host.objectValue.set('0');
    root.style.setProperty('--ck-duration-normal', '10000ms');
    await settle(fixture);
    await expect.poll(() => stacked(root)).toBe(true);
    await settle(fixture);
    await frames();
    const indicator = query(root, '.ck-segmented__indicator');
    const from = rect(indicator);
    host.objectValue.set('2');
    await settle(fixture);
    await frames();
    const [animation] = indicator.getAnimations();
    animation.pause();
    animation.currentTime = 0;
    expect(rect(indicator).top).toBeCloseTo(from.top, 0);
    expect(rect(indicator).left).toBeCloseTo(from.left, 0);
    expect(rect(indicator).height).toBeCloseTo(from.height, 0);
    animation.finish();
    expectIndicatorOn(root, 2);
  });

  it('stays side by side with three short segments at 320px', async () => {
    const { fixture, root } = mount(
      inBox(320, group('size="sm" value="0"', ['Day', 'Week', 'Month'])),
    );
    await settle(fixture);
    await frames();
    expect(stacked(root)).toBe(false);
  });
});

describe('CkSegmented short labels', () => {
  afterEach(() => {
    document.body.replaceChildren();
    TestBed.resetTestingModule();
  });

  it.each(['', 'fullWidth'])('is at least the target minimum wide (%s)', async (attributes) => {
    const icon = '<svg aria-hidden="true" viewBox="0 0 16 16"></svg>';
    const { fixture, root } = mount(
      inBox(
        320,
        `<ck-segmented aria-label="U" ${attributes} value="0"><ck-segment value="0">A</ck-segment><ck-segment value="1">B</ck-segment><ck-segment value="2" aria-label="C">${icon}</ck-segment></ck-segmented>`,
      ),
    );
    root.style.setProperty('--ck-target-min', '44px');
    await settle(fixture);
    await frames();
    for (const segment of segmentsOf(root)) {
      expect(rect(segment).width).toBeGreaterThanOrEqual(44);
    }
    expect(stacked(root)).toBe(false);
  });
});
