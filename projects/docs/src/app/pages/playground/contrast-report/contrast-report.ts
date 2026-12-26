import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import type { ContrastResult } from '../../../contrast/measure';
import type { ThemeMode } from '../theme-draft';

export const ANNOUNCE_DELAY = 700;

/** The contrast of the edited theme. It warns and never blocks anything. */
@Component({
  selector: 'docs-contrast-report',
  styleUrl: './contrast-report.css',
  templateUrl: './contrast-report.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContrastReport {
  readonly results = input.required<readonly ContrastResult[]>();
  readonly mode = input.required<ThemeMode>();

  protected readonly failures = computed(() => this.results().filter((result) => !result.passes));
  protected readonly summary = computed(
    () => `${this.results().length} pairs, ${this.failures().length} below target`,
  );
  private readonly spoken = computed(
    () => `${this.mode() === 'light' ? 'Light' : 'Dark'} theme: ${this.summary()}`,
  );
  protected readonly announcement = signal('');

  private readonly document = inject(DOCUMENT);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  /** Moves focus to the heading and brings it to the top. */
  showHeading(): void {
    const heading = this.heading().nativeElement;
    const reduced = this.document.defaultView!.matchMedia('(prefers-reduced-motion: reduce)');
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: 'start', behavior: reduced.matches ? 'auto' : 'smooth' });
  }

  constructor() {
    let initial = true;
    // Debounced: a colour picker reports every step of a drag.
    effect((onCleanup) => {
      const text = this.spoken();
      if (initial) {
        initial = false;
        return;
      }
      const timer = setTimeout(() => this.announcement.set(text), ANNOUNCE_DELAY);
      onCleanup(() => clearTimeout(timer));
    });
  }

  /** Cut, not rounded, so a failing ratio never reads as the target. */
  protected format(ratio: number | null): string {
    return ratio === null ? 'not measured' : (Math.floor(ratio * 100) / 100).toFixed(2);
  }
}
