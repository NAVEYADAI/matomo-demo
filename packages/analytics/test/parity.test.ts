// @vitest-environment jsdom
/**
 * Compares every function of @datapunt/matomo-tracker-react with ours.
 * The expectations are a snapshot of the original source (github.com/Amsterdam/matomo-tracker, main),
 * translated from `_paq.push([method, ...args])` to a call on our isolated tracker.
 * `difference` marks a deliberate deviation; keep docs/GUIDE.md in step with it.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import * as library from '../src';
import { createAnalytics, type Analytics, type AnalyticsConfig } from '../src';
import { flush, installFakeMatomo } from './fakeMatomo';

const ORIGINAL_EXPORTS = {
  createInstance: 'createAnalytics',
  MatomoProvider: 'AnalyticsProvider',
  useMatomo: 'useAnalytics',
  MatomoContext: null, // difference: the context is private, use useAnalytics
} as const;

const ORIGINAL_HOOK = [
  'trackEvent', 'trackEvents', 'trackPageView', 'trackSiteSearch', 'trackLink',
  'enableLinkTracking', 'pushInstruction',
];

const ORIGINAL_TRACKER = [
  'enableHeartBeatTimer', 'enableLinkTracking', 'trackEvents', 'stopObserving', 'trackEvent',
  'trackSiteSearch', 'trackLink', 'trackPageView', 'addEcommerceItem', 'removeEcommerceItem',
  'clearEcommerceCart', 'trackEcommerceOrder', 'trackEcommerceCartUpdate', 'setEcommerceView',
  'setEcommerceCategoryView', 'track', 'pushInstruction',
];

/** Ours only, each covered in tracker.test.ts */
const EXTENSIONS = ['trackGoal', 'setUserId', 'setCustomDimension', 'withTracker'];

const page = [['setCustomUrl', 'http://p.test/'], ['setDocumentTitle', 'T']];
const at = { href: 'http://p.test/', documentTitle: 'T' };

const cases: Record<string, { run: (a: Analytics) => void; expected: unknown[][] }> = {
  trackPageView: {
    run: (a) => a.trackPageView(at),
    expected: [...page, ['trackPageView', undefined, undefined]],
  },
  trackEvent: {
    run: (a) => a.trackEvent({ ...at, category: 'c', action: 'a', name: 'n', value: 1 }),
    expected: [...page, ['trackEvent', 'c', 'a', 'n', 1, undefined]],
  },
  trackSiteSearch: {
    run: (a) => a.trackSiteSearch({ ...at, keyword: 'k', category: 'c', count: 2 }),
    expected: [...page, ['trackSiteSearch', 'k', 'c', 2, undefined]],
  },
  trackLink: {
    run: (a) => a.trackLink({ href: 'http://x.test/' }),
    expected: [['trackLink', 'http://x.test/', 'link']],
  },
  track: {
    run: (a) => {
      a.track({ data: [] });
      a.track({ ...at, data: ['trackGoal', 1], customDimensions: [{ id: 1, value: 'v' }] });
    },
    expected: [['setCustomDimension', 1, 'v'], ...page, ['trackGoal', 1]],
  },
  addEcommerceItem: {
    run: (a) => a.addEcommerceItem({ sku: 's' }),
    expected: [['addEcommerceItem', 's', undefined, undefined, 0, 1]],
  },
  removeEcommerceItem: {
    run: (a) => a.removeEcommerceItem({ sku: 's' }),
    expected: [['removeEcommerceItem', 's']],
  },
  clearEcommerceCart: { run: (a) => a.clearEcommerceCart(), expected: [['clearEcommerceCart']] },
  trackEcommerceOrder: {
    run: (a) => {
      history.pushState({}, '', '/order');
      document.title = 'T';
      a.trackEcommerceOrder({ orderId: 'o', orderRevenue: 5 });
    },
    expected: [
      ['setCustomUrl', expect.stringMatching(/\/order$/)],
      ['setDocumentTitle', 'T'],
      ['trackEcommerceOrder', 'o', 5, undefined, undefined, undefined, false],
    ],
  },
  trackEcommerceCartUpdate: {
    run: (a) => a.trackEcommerceCartUpdate(3),
    expected: [['trackEcommerceCartUpdate', 3]],
  },
  setEcommerceView: {
    run: (a) => a.setEcommerceView({ sku: 's', productName: 'n', productCategory: 'c', productPrice: 2 }),
    expected: [['setEcommerceView', 's', 'n', 'c', 2]],
  },
  setEcommerceCategoryView: {
    run: (a) => a.setEcommerceCategoryView('c'),
    expected: [['setEcommerceView', false, false, 'c']],
  },
  enableHeartBeatTimer: {
    run: (a) => a.enableHeartBeatTimer(20),
    expected: [['enableHeartBeatTimer', 20]],
  },
  // difference: no `active` argument
  enableLinkTracking: { run: (a) => a.enableLinkTracking(), expected: [['enableLinkTracking']] },
  pushInstruction: {
    run: (a) => a.pushInstruction('trackGoal', 7, 8),
    expected: [['trackGoal', 7, 8]],
  },
  // difference: takes a root element instead of observing the whole document
  trackEvents: {
    run: (a) => {
      document.body.innerHTML =
        '<div><button data-matomo-event="click" data-matomo-category="c" data-matomo-action="a"></button></div>';
      history.pushState({}, '', '/clicks');
      document.title = 'T';
      const stop = a.trackEvents(document.body.firstElementChild!);
      document.querySelector('button')!.click();
      stop();
    },
    expected: [
      ['setCustomUrl', expect.stringMatching(/\/clicks$/)],
      ['setDocumentTitle', 'T'],
      ['trackEvent', 'c', 'a', undefined, undefined, undefined],
    ],
  },
  // difference: the function returned by trackEvents replaces stopObserving
  stopObserving: {
    run: (a) => {
      document.body.innerHTML = '<div><button data-matomo-event="click"></button></div>';
      a.trackEvents(document.body.firstElementChild!)();
      document.querySelector('button')!.click();
    },
    expected: [],
  },
};

let matomo: ReturnType<typeof installFakeMatomo>;
beforeEach(() => {
  matomo = installFakeMatomo();
});

const setup = async (config: Partial<AnalyticsConfig> = {}) => {
  const analytics = createAnalytics({ url: 'http://matomo.test/', siteId: 1, ...config });
  await flush();
  return analytics;
};

describe('parity with @datapunt/matomo-tracker-react', () => {
  it('has a case for every original function', () => {
    const originals = new Set([...ORIGINAL_HOOK, ...ORIGINAL_TRACKER]);
    expect(Object.keys(cases).sort()).toEqual([...originals].sort());
  });

  it('has a case or an extension entry for every function of ours', async () => {
    const ours = Object.keys(await setup());
    expect(ours.filter((name) => !(name in cases) && !EXTENSIONS.includes(name))).toEqual([]);
    const missing = Object.keys(cases).filter((n) => n !== 'stopObserving' && !ours.includes(n));
    expect(missing).toEqual([]);
  });

  it('has a replacement for every original export', () => {
    for (const replacement of Object.values(ORIGINAL_EXPORTS)) {
      if (replacement) expect(library).toHaveProperty(replacement);
    }
  });

  it.each(Object.entries(cases))('%s', async (_name, { run, expected }) => {
    run(await setup());
    await flush();
    expect(matomo.site(1).calls).toEqual(expected);
  });

  it('applies the setup options, with heartbeat and link tracking opt-in (difference)', async () => {
    await setup({ userId: 'u', configurations: { setRequestMethod: ['POST'] } });
    expect(matomo.trackers[0]!.calls).toEqual([['setUserId', 'u'], ['setRequestMethod', 'POST']]);
    await setup({ siteId: 2, heartBeat: { active: true, seconds: 9 }, linkTracking: true });
    expect(matomo.site(2).calls).toEqual([['enableHeartBeatTimer', 9], ['enableLinkTracking']]);
  });
});
