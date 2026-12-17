/** Focuses the first h1 of the main content, or the skip link when there is no h1. */
export const focusMainHeading = () => {
  const mainElement = document.querySelector('#jod-main');
  // HydrateFallback calls this again when the page replaces it.
  if (mainElement?.getAttribute('aria-busy') === 'true') {
    return;
  }
  const firstHeading = mainElement?.querySelector('h1') || document.querySelector('h1');

  if (firstHeading) {
    firstHeading.setAttribute('tabIndex', '-1');
    firstHeading.focus({ preventScroll: true });
  } else {
    const skipLink = document.querySelector<HTMLAnchorElement>('a[href="#jod-main"]');
    skipLink?.focus();
  }
};
