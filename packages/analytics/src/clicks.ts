import type { EventParams } from './tracker';

const ROOT = 'data-matomo-root';
const CLICKABLE = '[data-matomo-event="click"]';

const roots = new WeakMap<Element, number>();

/**
 * One delegated listener per root. An element belongs to its nearest `data-matomo-root`,
 * so a host never picks up the clicks of a module nested inside it.
 */
export function observeClicks(root: Element, track: (params: EventParams) => void): () => void {
  const count = roots.get(root) ?? 0;
  // an attribute written by the app itself is left in place on stop
  const owned = count > 0 || !root.hasAttribute(ROOT);
  if (owned) {
    roots.set(root, count + 1);
    root.setAttribute(ROOT, '');
  }

  const onClick = (event: Event) => {
    const element = (event.target as Element | null)?.closest?.<HTMLElement>(CLICKABLE);
    if (!element || !root.contains(element) || element.closest(`[${ROOT}]`) !== root) return;
    const { matomoCategory, matomoAction, matomoName, matomoValue } = element.dataset;
    if (!matomoCategory || !matomoAction) {
      console.warn('[analytics] data-matomo-category and data-matomo-action are required', element);
      return;
    }
    const value = matomoValue ? Number(matomoValue) : NaN;
    track({
      category: matomoCategory,
      action: matomoAction,
      name: matomoName,
      value: Number.isFinite(value) ? value : undefined,
    });
  };

  // capture, so stopPropagation in the app does not hide clicks
  root.addEventListener('click', onClick, true);

  let stopped = false;
  return () => {
    if (stopped) return;
    stopped = true;
    root.removeEventListener('click', onClick, true);
    if (!owned) return;
    const left = roots.get(root)! - 1;
    if (left > 0) roots.set(root, left);
    else {
      roots.delete(root);
      root.removeAttribute(ROOT);
    }
  };
}
