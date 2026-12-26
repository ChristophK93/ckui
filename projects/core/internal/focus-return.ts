const FOCUSABLE =
  'a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"]), [contenteditable]';
/** Toasts and overlays are not part of the page. */
const NOT_THE_PAGE = '[data-ck-inert-exempt], .cdk-overlay-container';

/** Brings focus back to an element, or as close to it as the page still allows. */
export type CkFocusReturn = () => boolean;

/**
 * Remembers where an element sits in the page, while it is still there. The returned function
 * focuses the element; when that is not possible any more, the first of what followed it that can
 * take focus, or a focusable ancestor, whichever is nearer. It returns whether focus moved.
 */
export function rememberFocusPlace(element: HTMLElement): CkFocusReturn {
  const document = element.ownerDocument;
  const levels: { parent: HTMLElement; following: Element[] }[] = [];
  let node: HTMLElement | null = element.closest(NOT_THE_PAGE) ? null : element;
  while (node?.parentElement && node !== document.body) {
    const following: Element[] = [];
    for (let next = node.nextElementSibling; next; next = next.nextElementSibling) {
      following.push(next);
    }
    levels.push({ parent: node.parentElement, following });
    node = node.parentElement;
  }

  const take = (candidate: Element): boolean => {
    (candidate as HTMLElement).focus();
    return document.activeElement === candidate;
  };

  return () => {
    if (element.isConnected && take(element)) {
      return true;
    }
    for (const { parent, following } of levels) {
      for (const next of following) {
        if (!next.isConnected || next.matches(NOT_THE_PAGE)) {
          continue;
        }
        const candidates = [next, ...next.querySelectorAll(FOCUSABLE)];
        if (candidates.some((candidate) => candidate.matches(FOCUSABLE) && take(candidate))) {
          return true;
        }
      }
      if (parent !== document.body && parent.matches(`${FOCUSABLE}, [tabindex]`) && take(parent)) {
        return true;
      }
    }
    return false;
  };
}

const standIns = new WeakMap<Element, CkFocusReturn>();

/**
 * For an element that is about to go (a button of a toast): whoever wants to give focus back to it
 * later calls `restore` instead.
 */
export function setFocusStandIn(element: Element, restore: CkFocusReturn): void {
  standIns.set(element, restore);
}

export function focusStandIn(element: Element): boolean {
  return standIns.get(element)?.() ?? false;
}
