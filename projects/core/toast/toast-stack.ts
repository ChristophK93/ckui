const SCROLLS = 'ck-toast-host--scrolls';

export interface ToastStack {
  /** `newest` is the key of the latest toast shown, `edge` the screen edge the stack sits on. */
  update(newest: number, edge: 'top' | 'bottom'): void;
  destroy(): void;
}

/**
 * Lets the stack scroll once it is taller than the screen: a new toast is brought into view, a
 * focused button stays in it. While everything fits, the host is left as it is.
 */
export function watchToastStack(host: HTMLElement): ToastStack {
  let newest = -1;
  let edge: 'top' | 'bottom' = 'bottom';
  let observer: ResizeObserver | null = null;
  let frame: number | null = null;

  /** Layout sizes, so that a toast sliding in does not count. */
  const overflows = (): boolean => {
    const view = host.ownerDocument.defaultView!;
    const end = Array.from(host.children as HTMLCollectionOf<HTMLElement>).reduce(
      (lowest, item) => Math.max(lowest, item.offsetTop + item.offsetHeight),
      0,
    );
    return end + parseFloat(view.getComputedStyle(host).paddingBottom) > host.clientHeight + 1;
  };

  const measure = (moved: boolean): void => {
    const scrolled = host.classList.contains(SCROLLS);
    const scrolls = overflows();
    host.classList.toggle(SCROLLS, scrolls);
    if (!scrolls || (!moved && scrolled)) {
      return;
    }
    const active = host.ownerDocument.activeElement;
    if (active && host.contains(active)) {
      active.scrollIntoView({ block: 'nearest' });
    } else {
      host.scrollTop = edge === 'bottom' ? host.scrollHeight : 0;
    }
  };

  return {
    update(latest, side) {
      const view = host.ownerDocument.defaultView;
      if (!view?.ResizeObserver) {
        return;
      }
      const moved = latest > newest || side !== edge;
      newest = Math.max(newest, latest);
      edge = side;
      observer?.disconnect();
      observer = new view.ResizeObserver(() => {
        // In the next frame: a scrollbar changes the sizes that are being observed.
        frame ??= view.requestAnimationFrame(() => {
          frame = null;
          measure(false);
        });
      });
      observer.observe(host);
      for (const item of host.children) {
        observer.observe(item);
      }
      measure(moved);
    },
    destroy() {
      observer?.disconnect();
      if (frame !== null) {
        host.ownerDocument.defaultView?.cancelAnimationFrame(frame);
      }
    },
  };
}
