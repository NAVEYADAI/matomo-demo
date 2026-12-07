import posthog, {
  type BeforeSendFn,
  type PostHog,
  type PostHogConfig as PostHogOptions,
} from 'posthog-js';
import { observeClicks } from './core/clicks';
import type {
  Analytics,
  CustomDimension,
  EcommerceItem,
  EcommerceView,
  EventParams,
  PageContext,
} from './core/types';

export interface PostHogConfig {
  /** PostHog base URL, e.g. https://posthog.example.com */
  url: string;
  /** Project API key (starts with `phc_`). Replaces Matomo's siteId */
  apiKey: string;
  userId?: string;
  /** Name of the posthog-js instance and of its browser storage, sent as `analytics_instance`. Default: derived from apiKey */
  name?: string;
  /** Nothing is initialised and every call does nothing */
  disabled?: boolean;
  /** Off by default. PostHog has no heartbeat: this sends `$pageleave`, which carries time on page */
  heartBeat?: { active: boolean; seconds?: number };
  /** Off by default. Listens to links in the whole page, see the guide */
  linkTracking?: boolean;
  /** Keeps the visitor id in localStorage instead of a cookie */
  disableCookies?: boolean;
  /** Methods to call on setup, as in `pushInstruction`. An array is spread as arguments */
  configurations?: Record<string, unknown>;
  /** Any posthog-js option, overrides the isolated defaults of this library */
  options?: Partial<PostHogOptions>;
}

const DOWNLOAD = /\.(7z|apk|avi|csv|dmg|docx?|exe|gz|iso|jar|mp3|mp4|msi|pdf|pkg|pptx?|rar|tar|txt|xlsx?|zip)$/i;

/**
 * Everything posthog-js collects on its own listens to the whole page, so a host would also
 * collect the activity of its modules. It is all off unless `options` turns it on.
 */
const ISOLATED_DEFAULTS: Partial<PostHogOptions> = {
  autocapture: false,
  capture_pageview: false,
  capture_pageleave: false,
  capture_exceptions: false,
  capture_performance: false,
  capture_dead_clicks: false,
  capture_heatmaps: false,
  rageclick: false,
  disable_session_recording: true,
  disable_surveys: true,
};

const instanceName = (config: PostHogConfig) => config.name ?? `analytics_${config.apiKey}`;

function createClient(config: PostHogConfig): PostHog {
  const name = instanceName(config);
  return posthog.init(
    config.apiKey,
    {
      api_host: config.url.replace(/\/+$/, ''),
      ...ISOLATED_DEFAULTS,
      persistence: config.disableCookies ? 'localStorage' : 'localStorage+cookie',
      persistence_name: name,
      ...config.options,
      before_send: [restoreTitle, ...[config.options?.before_send ?? []].flat()],
    },
    name,
  );
}

/** posthog-js replaces `title` on page views with document.title, so ours is restored before sending */
const TITLE = '$analytics_title';
const restoreTitle: BeforeSendFn = (event) => {
  if (event && TITLE in event.properties) {
    event.properties.title = event.properties[TITLE];
    delete event.properties[TITLE];
  }
  return event;
};

const dimensionProps = (dimensions?: CustomDimension[]) =>
  Object.fromEntries((dimensions ?? []).map(({ id, value }) => [`dimension${id}`, value]));

/** The URL and title properties of one request. Missing values are left to posthog-js */
function pageProps(href?: string, title?: string): Record<string, unknown> {
  const props: Record<string, unknown> = {};
  if (title !== undefined) props.title = props[TITLE] = title;
  if (href !== undefined) {
    props.$current_url = href;
    try {
      const url = new URL(href, window.location.href);
      props.$host = url.host;
      props.$pathname = url.pathname;
    } catch {
      // not a URL, keep it as it was given
    }
  }
  return props;
}

export function createAnalytics(config: PostHogConfig): Analytics {
  const active = typeof window !== 'undefined' && !config.disabled;
  let client: PostHog | undefined;
  try {
    if (active) client = createClient(config);
  } catch (e) {
    console.warn('[analytics]', e);
  }

  /** Analytics must never break the app, so errors are only reported */
  const run = (fn: (client: PostHog) => void) => {
    if (!client) return;
    try {
      fn(client);
    } catch (e) {
      console.warn('[analytics]', e);
    }
  };

  const dimensions: CustomDimension[] = [];
  const setCustomDimension = (id: number, value: string) => {
    const existing = dimensions.findIndex((d) => d.id === id);
    if (existing >= 0) dimensions.splice(existing, 1);
    dimensions.push({ id, value });
  };

  // set by the Matomo methods setCustomUrl and setDocumentTitle, through pushInstruction or track
  let customUrl: string | undefined;
  let customTitle: string | undefined;

  const capture = (
    event: string,
    props: Record<string, unknown> = {},
    { href, documentTitle }: PageContext = {},
    requestDimensions?: CustomDimension[],
  ) => {
    if (typeof window === 'undefined') return;
    const page = pageProps(
      String(href ?? customUrl ?? window.location.href),
      documentTitle ?? customTitle ?? document.title,
    );
    run((c) => {
      c.capture(event, {
        // tells host and modules apart when they share one project
        analytics_instance: instanceName(config),
        ...props,
        ...page,
        ...dimensionProps(dimensions),
        ...dimensionProps(requestDimensions),
      });
    });
  };

  const trackEvent = (params: EventParams) => {
    const { category, action, name, value, customDimensions } = params;
    if (!category || !action) throw new Error('trackEvent: category and action are required');
    capture(action, { category, action, name, value }, params, customDimensions);
  };

  const cart = new Map<string, EcommerceItem>();
  /** Product or category being viewed, sent with the next page view as in Matomo */
  let view: Record<string, unknown> | undefined;

  const setView = ({ sku, productName, productCategory, productPrice }: EcommerceView) => {
    view = {
      product_sku: sku || undefined,
      product_name: productName || undefined,
      product_category: productCategory,
      product_price: productPrice,
    };
  };

  const trackLink: Analytics['trackLink'] = ({ href, linkType = 'link' }) =>
    capture(linkType === 'download' ? 'download' : 'outbound_link', { href, link_type: linkType });

  let linksTracked = false;
  const enableLinkTracking = () => {
    if (linksTracked || !client) return;
    linksTracked = true;
    document.addEventListener(
      'click',
      (event) => {
        const link = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
        if (!link || !/^https?:$/.test(link.protocol)) return;
        const download = link.hasAttribute('download') || DOWNLOAD.test(link.pathname);
        if (!download && link.host === window.location.host) return;
        trackLink({ href: link.href, linkType: download ? 'download' : 'link' });
      },
      true,
    );
  };

  const analytics: Analytics = {
    trackEvent,
    trackPageView: (params = {}) => {
      const page = {
        href: params.href ?? params.url,
        documentTitle: params.documentTitle ?? params.title,
      };
      capture('$pageview', { ...view }, page, params.customDimensions);
      view = undefined;
    },
    trackSiteSearch: (params) => {
      const { keyword, category, count, customDimensions } = params;
      if (!keyword) throw new Error('trackSiteSearch: keyword is required');
      capture('site_search', { keyword, category, count }, params, customDimensions);
    },
    trackLink,
    trackGoal: (goalId, revenue) => capture('goal', { goal_id: goalId, revenue }),
    track: (params) => {
      const [method, ...args] = params.data;
      if (!method) return;
      for (const { id, value } of params.customDimensions ?? []) setCustomDimension(id, value);
      const previous = [customUrl, customTitle] as const;
      if (params.href !== undefined) customUrl = String(params.href);
      if (params.documentTitle !== undefined) customTitle = params.documentTitle;
      try {
        call(method, args);
      } finally {
        [customUrl, customTitle] = previous;
      }
    },
    trackEvents: (root) => observeClicks(root, trackEvent),
    addEcommerceItem: ({ sku, productName, productCategory, productPrice = 0, productQuantity = 1 }) => {
      cart.set(sku, { sku, productName, productCategory, productPrice, productQuantity });
    },
    removeEcommerceItem: ({ sku }) => {
      cart.delete(sku);
    },
    clearEcommerceCart: () => cart.clear(),
    trackEcommerceOrder: (order) => {
      capture('ecommerce_order', {
        order_id: order.orderId,
        revenue: order.orderRevenue,
        sub_total: order.orderSubTotal,
        tax: order.taxAmount,
        shipping: order.shippingAmount,
        discount: order.discountOffered ?? false,
        items: [...cart.values()],
      });
      cart.clear();
    },
    trackEcommerceCartUpdate: (amount) =>
      capture('ecommerce_cart_update', { revenue: amount, items: [...cart.values()] }),
    setEcommerceView: setView,
    setEcommerceCategoryView: (productCategory) => setView({ sku: false, productCategory }),
    setUserId: (userId) => run((c) => c.identify(userId)),
    setCustomDimension,
    enableHeartBeatTimer: () => run((c) => c.set_config({ capture_pageleave: true })),
    enableLinkTracking,
    pushInstruction: (name, ...args) => call(name, args),
    withTracker: run,
  };

  /** Matomo method names with their positional arguments, so `pushInstruction` keeps working */
  const matomo: Record<string, (...args: any[]) => void> = {
    trackEvent: (category, action, name, value) => trackEvent({ category, action, name, value }),
    trackPageView: (title) => analytics.trackPageView({ title }),
    trackSiteSearch: (keyword, category, count) =>
      analytics.trackSiteSearch({ keyword, category, count }),
    trackLink: (href, linkType) => trackLink({ href, linkType }),
    trackGoal: analytics.trackGoal,
    addEcommerceItem: (sku, productName, productCategory, productPrice, productQuantity) =>
      analytics.addEcommerceItem({ sku, productName, productCategory, productPrice, productQuantity }),
    removeEcommerceItem: (sku) => analytics.removeEcommerceItem({ sku }),
    clearEcommerceCart: analytics.clearEcommerceCart,
    trackEcommerceOrder: (orderId, orderRevenue, orderSubTotal, taxAmount, shippingAmount, discountOffered) =>
      analytics.trackEcommerceOrder({
        orderId,
        orderRevenue,
        orderSubTotal,
        taxAmount,
        shippingAmount,
        discountOffered,
      }),
    trackEcommerceCartUpdate: analytics.trackEcommerceCartUpdate,
    setEcommerceView: (sku, productName, productCategory, productPrice) =>
      setView({ sku, productName, productCategory, productPrice }),
    setUserId: analytics.setUserId,
    resetUserId: () => run((c) => c.reset()),
    setCustomDimension,
    setCustomUrl: (url) => {
      customUrl = url === undefined ? undefined : String(url);
    },
    setDocumentTitle: (title) => {
      customTitle = title;
    },
    enableHeartBeatTimer: analytics.enableHeartBeatTimer,
    enableLinkTracking,
  };

  /** A Matomo method name, or else a method of the posthog-js instance */
  function call(method: string, args: unknown[]) {
    run((c) => {
      if (Object.prototype.hasOwnProperty.call(matomo, method)) return matomo[method]!(...args);
      const target = (c as any)[method];
      if (typeof target !== 'function') throw new Error(`Unknown tracker method: ${method}`);
      target.apply(c, args);
    });
  }

  if (client) {
    if (config.userId) analytics.setUserId(config.userId);
    for (const [method, args] of Object.entries(config.configurations ?? {})) {
      call(method, Array.isArray(args) ? args : [args]);
    }
    if (config.heartBeat?.active) analytics.enableHeartBeatTimer(config.heartBeat.seconds);
    if (config.linkTracking) enableLinkTracking();
  }

  return analytics;
}
