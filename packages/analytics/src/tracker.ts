import { observeClicks } from './clicks';

export interface AnalyticsConfig {
  /** Matomo base URL, e.g. https://matomo.example.com/ */
  url: string;
  siteId: number;
  userId?: string;
  /** Default: `${url}matomo.php` */
  trackerUrl?: string;
  /** Default: `${url}matomo.js`. The first instance on the page decides which script is loaded */
  srcUrl?: string;
  /** No script is loaded and every call does nothing */
  disabled?: boolean;
  /** Off by default */
  heartBeat?: { active: boolean; seconds?: number };
  /** Off by default. Listens to links in the whole page, see README */
  linkTracking?: boolean;
  disableCookies?: boolean;
  /** Tracker methods to call on setup, e.g. { setRequestMethod: 'POST' }. An array is spread as arguments */
  configurations?: Record<string, unknown>;
}

export interface CustomDimension {
  id: number;
  value: string;
}

export interface PageContext {
  /** Document title of this request. Default: document.title */
  documentTitle?: string;
  /** URL of this request. Default: window.location.href */
  href?: string | Location;
}

export interface TrackingContext extends PageContext {
  /** Sent with this request only */
  customDimensions?: CustomDimension[];
}

export interface EventParams extends TrackingContext {
  category: string;
  action: string;
  name?: string;
  value?: number;
}

export interface PageViewParams extends TrackingContext {
  /** Alias of documentTitle */
  title?: string;
  /** Alias of href */
  url?: string;
}

export interface SiteSearchParams extends TrackingContext {
  keyword: string;
  category?: string;
  count?: number;
}

export interface LinkParams {
  href: string;
  linkType?: 'link' | 'download';
}

export interface TrackParams extends PageContext {
  /** Tracker method name followed by its arguments. Nothing is sent when empty */
  data: [] | [string, ...unknown[]];
  /** Unlike the other methods, these persist on the instance, as in the original library */
  customDimensions?: CustomDimension[];
}

export interface EcommerceItem {
  sku: string;
  productName?: string;
  productCategory?: string;
  productPrice?: number;
  productQuantity?: number;
}

export interface EcommerceOrder {
  orderId: string;
  orderRevenue: number;
  orderSubTotal?: number;
  taxAmount?: number;
  shippingAmount?: number;
  discountOffered?: boolean | number;
}

export interface EcommerceView {
  sku: string | false;
  productName?: string | false;
  productCategory?: string;
  productPrice?: number;
}

export interface Analytics {
  trackEvent(params: EventParams): void;
  trackPageView(params?: PageViewParams): void;
  trackSiteSearch(params: SiteSearchParams): void;
  trackLink(params: LinkParams): void;
  trackGoal(goalId: number, revenue?: number): void;
  /** Calls any tracker method with the current URL and title */
  track(params: TrackParams): void;
  /**
   * Tracks clicks on `[data-matomo-event="click"]` elements inside `root`.
   * Returns a function that stops tracking.
   */
  trackEvents(root: Element): () => void;
  addEcommerceItem(item: EcommerceItem): void;
  removeEcommerceItem(params: { sku: string }): void;
  clearEcommerceCart(): void;
  trackEcommerceOrder(order: EcommerceOrder): void;
  trackEcommerceCartUpdate(amount: number): void;
  setEcommerceView(view: EcommerceView): void;
  setEcommerceCategoryView(productCategory: string): void;
  setUserId(userId: string): void;
  /** Persists on this instance for all following requests */
  setCustomDimension(id: number, value: string): void;
  enableHeartBeatTimer(seconds?: number): void;
  enableLinkTracking(): void;
  /** Calls a tracker method by name, the equivalent of `_paq.push([name, ...args])` */
  pushInstruction(name: string, ...args: unknown[]): void;
  /** Direct access to this instance's Matomo tracker, for anything not wrapped yet */
  withTracker(fn: (tracker: any) => void): void;
}

const DEFAULT_HEARTBEAT_SECONDS = 15;

let loading: Promise<any> | undefined;

function loadMatomo(src: string): Promise<any> {
  const w = window as any;
  if (w.Matomo) return Promise.resolve(w.Matomo);
  return (loading ??= new Promise((resolve, reject) => {
    let script = document.querySelector<HTMLScriptElement>('script[src*="matomo.js"]');
    if (!script) {
      script = document.createElement('script');
      script.async = true;
      script.src = src;
      document.head.appendChild(script);
    }
    const el = script;
    el.addEventListener('load', () => resolve(w.Matomo));
    el.addEventListener('error', () => {
      loading = undefined;
      el.remove();
      reject(new Error('Failed to load matomo.js'));
    });
  }));
}

function call(tracker: any, method: string, args: unknown[]) {
  if (typeof tracker[method] !== 'function') throw new Error(`Unknown tracker method: ${method}`);
  tracker[method](...args);
}

/** Matomo's per-request custom data, so dimensions do not stick to later requests */
function requestData(dimensions?: CustomDimension[]) {
  if (!dimensions?.length) return undefined;
  return Object.fromEntries(dimensions.map(({ id, value }) => [`dimension${id}`, value]));
}

export function createAnalytics(config: AnalyticsConfig): Analytics {
  const base = config.url.replace(/\/*$/, '/');
  const active = typeof window !== 'undefined' && !config.disabled;

  const ready: Promise<any> = !active
    ? new Promise(() => {})
    : loadMatomo(config.srcUrl ?? base + 'matomo.js').then((matomo) => {
        // An isolated tracker: never reads or writes window._paq
        const tracker = matomo.getTracker(config.trackerUrl ?? base + 'matomo.php', config.siteId);
        if (config.disableCookies) tracker.disableCookies();
        if (config.userId) tracker.setUserId(config.userId);
        for (const [method, args] of Object.entries(config.configurations ?? {})) {
          call(tracker, method, Array.isArray(args) ? args : [args]);
        }
        if (config.heartBeat?.active) {
          tracker.enableHeartBeatTimer(config.heartBeat.seconds ?? DEFAULT_HEARTBEAT_SECONDS);
        }
        if (config.linkTracking) tracker.enableLinkTracking();
        return tracker;
      });

  ready.catch((e) => console.warn('[analytics]', e));

  const run = (fn: (tracker: any) => void) => {
    ready.then(fn).catch((e) => console.warn('[analytics]', e));
  };

  const send = (method: string, ...args: unknown[]) => run((t) => call(t, method, args));

  /** Like `run`, with the URL and title of this request */
  const runOnPage = ({ href, documentTitle }: PageContext, fn: (tracker: any) => void) => {
    if (typeof window === 'undefined') return;
    // capture at call time, the route may change before matomo.js loads
    const url = String(href ?? window.location.href);
    const title = documentTitle ?? document.title;
    run((t) => {
      t.setCustomUrl(url);
      t.setDocumentTitle(title);
      fn(t);
    });
  };

  const trackEvent = (params: EventParams) => {
    const { category, action, name, value, customDimensions } = params;
    if (!category || !action) throw new Error('trackEvent: category and action are required');
    runOnPage(params, (t) =>
      t.trackEvent(category, action, name, value, requestData(customDimensions)),
    );
  };

  return {
    trackEvent,
    trackPageView: (params = {}) => {
      const page = {
        href: params.href ?? params.url,
        documentTitle: params.documentTitle ?? params.title,
      };
      runOnPage(page, (t) => t.trackPageView(undefined, requestData(params.customDimensions)));
    },
    trackSiteSearch: (params) => {
      const { keyword, category, count, customDimensions } = params;
      if (!keyword) throw new Error('trackSiteSearch: keyword is required');
      runOnPage(params, (t) =>
        t.trackSiteSearch(keyword, category, count, requestData(customDimensions)),
      );
    },
    trackLink: ({ href, linkType = 'link' }) => send('trackLink', href, linkType),
    trackGoal: (goalId, revenue) => send('trackGoal', goalId, revenue),
    track: (params) => {
      const [method, ...args] = params.data;
      if (!method) return;
      for (const { id, value } of params.customDimensions ?? []) send('setCustomDimension', id, value);
      runOnPage(params, (t) => call(t, method, args));
    },
    trackEvents: (root) => observeClicks(root, trackEvent),
    addEcommerceItem: ({ sku, productName, productCategory, productPrice = 0, productQuantity = 1 }) =>
      send('addEcommerceItem', sku, productName, productCategory, productPrice, productQuantity),
    removeEcommerceItem: ({ sku }) => send('removeEcommerceItem', sku),
    clearEcommerceCart: () => send('clearEcommerceCart'),
    trackEcommerceOrder: (order) =>
      runOnPage({}, (t) =>
        t.trackEcommerceOrder(
          order.orderId,
          order.orderRevenue,
          order.orderSubTotal,
          order.taxAmount,
          order.shippingAmount,
          order.discountOffered ?? false,
        ),
      ),
    trackEcommerceCartUpdate: (amount) => send('trackEcommerceCartUpdate', amount),
    setEcommerceView: ({ sku, productName, productCategory, productPrice }) =>
      send('setEcommerceView', sku, productName, productCategory, productPrice),
    setEcommerceCategoryView: (productCategory) =>
      send('setEcommerceView', false, false, productCategory),
    setUserId: (userId) => send('setUserId', userId),
    setCustomDimension: (id, value) => send('setCustomDimension', id, value),
    enableHeartBeatTimer: (seconds = DEFAULT_HEARTBEAT_SECONDS) =>
      send('enableHeartBeatTimer', seconds),
    enableLinkTracking: () => send('enableLinkTracking'),
    pushInstruction: (name, ...args) => send(name, ...args),
    withTracker: run,
  };
}
