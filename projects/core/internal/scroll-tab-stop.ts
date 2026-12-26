/**
 * Makes an element a tab stop while it scrolls, so the keyboard can scroll it. A `tabindex` of the
 * consumer's stays. A focused element keeps it until focus leaves: taking it away would drop focus.
 */
export function createScrollTabStop(element: HTMLElement): (scrolls: boolean) => void {
  let own = false;
  let wanted = false;
  const remove = (): void => {
    if (own && !wanted) {
      element.removeAttribute('tabindex');
      own = false;
    }
  };
  element.addEventListener('blur', remove);
  return (scrolls) => {
    wanted = scrolls;
    if (scrolls && !element.hasAttribute('tabindex')) {
      element.setAttribute('tabindex', '0');
      own = true;
    } else if (!scrolls && element.ownerDocument.activeElement !== element) {
      remove();
    }
  };
}
