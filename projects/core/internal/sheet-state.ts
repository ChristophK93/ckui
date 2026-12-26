import { Injectable, computed, signal } from '@angular/core';

/**
 * Whether a bottom sheet is open, so that what lives at the bottom of the screen (the toasts) can
 * get out of its way without depending on the overlay code.
 */
@Injectable({ providedIn: 'root' })
export class CkSheetState {
  private readonly count = signal(0);
  readonly open = computed(() => this.count() > 0);

  /** Counts one sheet until the returned function is called; later calls of it do nothing. */
  hold(): () => void {
    this.count.update((count) => count + 1);
    let held = true;
    return () => {
      if (held) {
        held = false;
        this.count.update((count) => count - 1);
      }
    };
  }
}
