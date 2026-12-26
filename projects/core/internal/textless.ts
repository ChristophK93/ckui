import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, PLATFORM_ID, Signal, afterNextRender, inject, signal } from '@angular/core';

/** Elements that show something without holding any text. */
const GRAPHIC = 'img, svg, picture, video, canvas, iframe, input, select, textarea, button';

/**
 * Whether an element shows no content: only whitespace, comments and empty wrappers. Follows later
 * changes. `false` on the server and before the first render, where CSS `:empty` has to do.
 *
 * Call in an injection context.
 */
export function textlessContent(element: () => HTMLElement): Signal<boolean> {
  const textless = signal(false);
  if (!isPlatformBrowser(inject(PLATFORM_ID))) {
    return textless.asReadonly();
  }
  const destroyRef = inject(DestroyRef);
  afterNextRender(() => {
    if (destroyRef.destroyed) {
      return;
    }
    const target = element();
    const read = (): void =>
      textless.set(target.textContent.trim() === '' && target.querySelector(GRAPHIC) === null);
    read();
    const view = target.ownerDocument.defaultView;
    if (view) {
      const observer = new view.MutationObserver(read);
      observer.observe(target, { childList: true, characterData: true, subtree: true });
      destroyRef.onDestroy(() => observer.disconnect());
    }
  });
  return textless.asReadonly();
}
