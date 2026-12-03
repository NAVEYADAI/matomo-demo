export interface AnalyticsConfig {
  /** Matomo base URL, e.g. https://matomo.example.com/ */
  url: string;
  siteId: number;
  userId?: string;
  linkTracking?: boolean;
  disableCookies?: boolean;
}

export interface EventParams {
  category: string;
  action: string;
  name?: string;
  value?: number;
}

export interface PageViewParams {
  title?: string;
  url?: string;
}

export interface Analytics {
  trackEvent(params: EventParams): void;
  trackPageView(params?: PageViewParams): void;
  setUserId(userId: string): void;
  setCustomDimension(id: number, value: string): void;
  /** Direct access to this instance's Matomo tracker, for anything not wrapped yet */
  withTracker(fn: (tracker: any) => void): void;
}

let loading: Promise<any> | undefined;

function loadMatomo(base: string): Promise<any> {
  const w = window as any;
  if (w.Matomo) return Promise.resolve(w.Matomo);
  return (loading ??= new Promise((resolve, reject) => {
    let script = document.querySelector<HTMLScriptElement>('script[src*="matomo.js"]');
    if (!script) {
      script = document.createElement('script');
      script.async = true;
      script.src = base + 'matomo.js';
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

export function createAnalytics(config: AnalyticsConfig): Analytics {
  const base = config.url.replace(/\/*$/, '/');

  const ready: Promise<any> =
    typeof window === 'undefined'
      ? new Promise(() => {})
      : loadMatomo(base).then((matomo) => {
          // An isolated tracker: never reads or writes window._paq
          const tracker = matomo.getTracker(base + 'matomo.php', config.siteId);
          if (config.disableCookies) tracker.disableCookies();
          if (config.userId) tracker.setUserId(config.userId);
          if (config.linkTracking) tracker.enableLinkTracking();
          return tracker;
        });

  ready.catch((e) => console.warn('[analytics]', e));

  const run = (fn: (tracker: any) => void) => {
    ready.then(fn).catch((e) => console.warn('[analytics]', e));
  };

  return {
    trackEvent: ({ category, action, name, value }) =>
      run((t) => t.trackEvent(category, action, name, value)),
    trackPageView: (params = {}) => {
      // capture at call time, the route may change before matomo.js loads
      const url = params.url ?? window.location.href;
      const title = params.title ?? document.title;
      run((t) => {
        t.setCustomUrl(url);
        t.trackPageView(title);
      });
    },
    setUserId: (userId) => run((t) => t.setUserId(userId)),
    setCustomDimension: (id, value) => run((t) => t.setCustomDimension(id, value)),
    withTracker: run,
  };
}
