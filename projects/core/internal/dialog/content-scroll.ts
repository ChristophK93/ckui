import { createScrollTabStop } from '@ckui/core/internal';

/** The body keeps scrolling on its own while it has room for this many lines of its text. */
const MIN_BODY_LINES = 3;
const SCROLLS = 'ck-dialog--scrolls';
/** Drops the body's room for focus rings, which would count as overflow. */
const MEASURING = 'ck-dialog--measuring';

/**
 * True when the whole content scrolls and the element is not in view with it at the top: focusing
 * it would open the dialog further down, past what has to be read first.
 */
export function isBelowTheFold(content: HTMLElement, element: HTMLElement): boolean {
  if (!content.parentElement?.classList.contains(SCROLLS)) {
    return false;
  }
  const box = content.getBoundingClientRect();
  // The panel may still be scaling in.
  const scale = content.offsetHeight ? box.height / content.offsetHeight : 1;
  const end = (element.getBoundingClientRect().bottom - box.top) / (scale || 1);
  return end + content.scrollTop > content.clientHeight + 1;
}

/**
 * Lets the whole content of a dialog scroll when it cannot be reached otherwise: title and actions
 * leave `ck-dialog-body` too little room, or content outside a body is taller than the screen.
 * While everything fits, nothing changes. Returns the function that stops watching.
 */
export function watchContentScroll(host: HTMLElement, content: HTMLElement): () => void {
  const document = host.ownerDocument;
  const view = document.defaultView;
  if (!view || !view.ResizeObserver || !view.MutationObserver) {
    return () => undefined;
  }
  const tabStop = createScrollTabStop(content);
  let height = 0;
  let frame: number | null = null;
  let pressed = false;

  const squeezed = (body: HTMLElement): boolean => {
    const line = parseFloat(view.getComputedStyle(body).lineHeight) || 24;
    return body.clientHeight + 1 < Math.min(body.scrollHeight, MIN_BODY_LINES * line);
  };

  /** Scrolls a control into view, also out from under the close button. */
  const reveal = (target: Element): void => {
    target.scrollIntoView({ block: 'nearest' });
    const close = host.querySelector(':scope > .ck-dialog__close');
    if (close) {
      const button = close.getBoundingClientRect();
      const box = target.getBoundingClientRect();
      if (
        box.top < button.bottom &&
        box.bottom > button.top &&
        box.left < button.right &&
        box.right > button.left
      ) {
        content.scrollTop -= button.bottom - box.top;
      }
    }
  };

  const update = (): void => {
    const top = content.scrollTop;
    const scrolled = host.classList.contains(SCROLLS);
    host.classList.remove(SCROLLS);
    host.classList.add(MEASURING);
    const scrolls =
      content.scrollHeight > content.clientHeight + 1 ||
      Array.from(content.querySelectorAll<HTMLElement>('.ck-dialog-body')).some(squeezed);
    host.classList.remove(MEASURING);
    host.classList.toggle(SCROLLS, scrolls);
    tabStop(scrolls);
    const changed = !scrolled || height !== content.clientHeight;
    height = content.clientHeight;
    if (!scrolls) {
      return;
    }
    content.scrollTop = top;
    // The keyboard took room, or the content just became the scroller: keep the focus in sight.
    const active = document.activeElement;
    if (changed && active && active !== content && content.contains(active)) {
      reveal(active);
    }
  };

  const schedule = (): void => {
    frame ??= view.requestAnimationFrame(() => {
      frame = null;
      update();
    });
  };

  const sizes = new view.ResizeObserver(schedule);
  const observe = (): void => {
    sizes.disconnect();
    sizes.observe(content);
    for (const element of content.querySelectorAll(
      ':scope > *, :scope > * > *, .ck-dialog-body__inner',
    )) {
      sizes.observe(element);
    }
  };
  const changes = new view.MutationObserver(() => {
    observe();
    schedule();
  });
  changes.observe(content, { childList: true, characterData: true, subtree: true });

  const onPress = (): void => {
    pressed = true;
  };
  const onRelease = (): void => {
    pressed = false;
  };
  // Only for the keyboard: a button that moved under a pressed pointer would lose its click.
  const onFocus = (event: FocusEvent): void => {
    const target = event.target;
    if (!pressed && target !== content && host.classList.contains(SCROLLS)) {
      reveal(target as Element);
    }
  };
  content.addEventListener('focusin', onFocus);
  content.addEventListener('pointerdown', onPress);
  document.addEventListener('pointerup', onRelease, true);
  document.addEventListener('pointercancel', onRelease, true);

  observe();
  update();

  return () => {
    sizes.disconnect();
    changes.disconnect();
    if (frame !== null) {
      view.cancelAnimationFrame(frame);
    }
    content.removeEventListener('focusin', onFocus);
    content.removeEventListener('pointerdown', onPress);
    document.removeEventListener('pointerup', onRelease, true);
    document.removeEventListener('pointercancel', onRelease, true);
  };
}
