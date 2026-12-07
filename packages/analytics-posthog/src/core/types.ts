/** The interface shared by every provider. Switching provider must not change calling code. */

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
  /** Direct access to this instance's underlying tracker (Matomo or PostHog), for anything not wrapped yet */
  withTracker(fn: (tracker: any) => void): void;
}
