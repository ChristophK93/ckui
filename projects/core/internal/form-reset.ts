import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, PLATFORM_ID, afterEveryRender, inject } from '@angular/core';

/**
 * A native form reset puts an input back to its attributes after the framework wrote the value.
 * Runs `restore` in the task after a reset of the input's owning form, so the input can be written
 * again from the value. A prevented reset changes nothing, so restoring then is harmless.
 *
 * Call in an injection context. The listener sits on the document (and on a shadow root, which
 * `reset` does not leave), so a form that changes or appears late, and `form="id"`, need no rewiring.
 */
export function restoreOnFormReset(input: () => HTMLInputElement, restore: () => void): void {
  if (!isPlatformBrowser(inject(PLATFORM_ID))) {
    return;
  }
  const destroyRef = inject(DestroyRef);
  const targets = new Set<Node>();
  const listener = (event: Event): void => {
    if (event.target !== input().form) {
      return;
    }
    setTimeout(() => {
      if (!destroyRef.destroyed) {
        restore();
      }
    });
  };
  afterEveryRender(() => {
    const element = input();
    const root = element.getRootNode();
    for (const target of [element.ownerDocument, root]) {
      // 9 is a document, a shadow root has a host; a detached tree is looked at again next render.
      if (!targets.has(target) && (target.nodeType === 9 || 'host' in target)) {
        targets.add(target);
        target.addEventListener('reset', listener, true);
      }
    }
  });
  destroyRef.onDestroy(() => {
    targets.forEach((target) => target.removeEventListener('reset', listener, true));
    targets.clear();
  });
}
