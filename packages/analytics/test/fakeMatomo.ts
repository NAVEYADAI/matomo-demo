const METHODS = [
  'trackEvent', 'trackPageView', 'trackSiteSearch', 'trackLink', 'trackGoal',
  'addEcommerceItem', 'removeEcommerceItem', 'clearEcommerceCart', 'trackEcommerceOrder',
  'trackEcommerceCartUpdate', 'setEcommerceView', 'setUserId', 'setCustomDimension',
  'setCustomUrl', 'setDocumentTitle', 'enableHeartBeatTimer', 'enableLinkTracking',
  'disableCookies', 'setRequestMethod',
];

export interface FakeTracker {
  url: string;
  siteId: number;
  calls: unknown[][];
  [method: string]: any;
}

/** Stands in for matomo.js and records the calls of every tracker separately */
export function installFakeMatomo() {
  const trackers: FakeTracker[] = [];
  (window as any).Matomo = {
    getTracker(url: string, siteId: number) {
      const tracker: FakeTracker = { url, siteId, calls: [] };
      for (const method of METHODS) {
        tracker[method] = (...args: unknown[]) => tracker.calls.push([method, ...args]);
      }
      trackers.push(tracker);
      return tracker;
    },
  };
  return {
    trackers,
    site: (id: number) => trackers.find((t) => t.siteId === id)!,
  };
}

export const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

/** The calls of one method, without the method name */
export const callsOf = (tracker: FakeTracker, method: string) =>
  tracker.calls.filter(([name]) => name === method).map(([, ...args]) => args);
