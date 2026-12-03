// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createAnalytics, type AnalyticsConfig } from '../src';
import { callsOf, flush, installFakeMatomo } from './fakeMatomo';

let matomo: ReturnType<typeof installFakeMatomo>;

beforeEach(() => {
  matomo = installFakeMatomo();
  document.title = 'Page';
  vi.restoreAllMocks();
});

const create = (config: Partial<AnalyticsConfig> = {}) =>
  createAnalytics({ url: 'http://matomo.test', siteId: 1, ...config });

describe('setup', () => {
  it('creates a tracker for the configured site without optional features', async () => {
    create();
    await flush();
    expect(matomo.site(1).url).toBe('http://matomo.test/matomo.php');
    expect(matomo.site(1).calls).toEqual([]);
  });

  it('applies the configuration', async () => {
    create({
      trackerUrl: 'http://proxy.test/t',
      disableCookies: true,
      userId: 'u1',
      configurations: { setRequestMethod: 'POST' },
      heartBeat: { active: true },
      linkTracking: true,
    });
    await flush();
    expect(matomo.site(1).url).toBe('http://proxy.test/t');
    expect(matomo.site(1).calls).toEqual([
      ['disableCookies'],
      ['setUserId', 'u1'],
      ['setRequestMethod', 'POST'],
      ['enableHeartBeatTimer', 15],
      ['enableLinkTracking'],
    ]);
  });

  it('does nothing when disabled', async () => {
    const analytics = create({ disabled: true });
    analytics.trackPageView();
    await flush();
    expect(matomo.trackers).toEqual([]);
  });
});

describe('tracking', () => {
  it('captures the URL and title at call time', async () => {
    const analytics = create();
    history.pushState({}, '', '/first');
    analytics.trackEvent({ category: 'c', action: 'a', name: 'n', value: 3 });
    history.pushState({}, '', '/second');
    await flush();
    expect(matomo.site(1).calls).toEqual([
      ['setCustomUrl', expect.stringMatching(/\/first$/)],
      ['setDocumentTitle', 'Page'],
      ['trackEvent', 'c', 'a', 'n', 3, undefined],
    ]);
  });

  it('accepts both naming styles for page views', async () => {
    const analytics = create();
    analytics.trackPageView({ title: 'A', url: 'http://a.test/' });
    analytics.trackPageView({ documentTitle: 'B', href: 'http://b.test/' });
    await flush();
    expect(callsOf(matomo.site(1), 'setDocumentTitle')).toEqual([['A'], ['B']]);
    expect(callsOf(matomo.site(1), 'setCustomUrl')).toEqual([['http://a.test/'], ['http://b.test/']]);
  });

  it('sends custom dimensions with the single request only', async () => {
    const analytics = create();
    analytics.trackEvent({ category: 'c', action: 'a', customDimensions: [{ id: 2, value: 'x' }] });
    analytics.trackPageView({ customDimensions: [{ id: 3, value: 'y' }] });
    await flush();
    expect(callsOf(matomo.site(1), 'trackEvent')[0]![4]).toEqual({ dimension2: 'x' });
    expect(callsOf(matomo.site(1), 'trackPageView')[0]![1]).toEqual({ dimension3: 'y' });
    expect(callsOf(matomo.site(1), 'setCustomDimension')).toEqual([]);
  });

  it('tracks site search, links and goals', async () => {
    const analytics = create();
    analytics.trackSiteSearch({ keyword: 'k', category: 'c', count: 0 });
    analytics.trackLink({ href: 'http://x.test/' });
    analytics.trackLink({ href: 'http://x.test/f.zip', linkType: 'download' });
    analytics.trackGoal(4, 10);
    await flush();
    const t = matomo.site(1);
    expect(callsOf(t, 'trackSiteSearch')).toEqual([['k', 'c', 0, undefined]]);
    expect(callsOf(t, 'trackLink')).toEqual([['http://x.test/', 'link'], ['http://x.test/f.zip', 'download']]);
    expect(callsOf(t, 'trackGoal')).toEqual([[4, 10]]);
  });

  it('tracks ecommerce', async () => {
    const analytics = create();
    analytics.setEcommerceView({ sku: 's', productName: 'p', productPrice: 5 });
    analytics.setEcommerceCategoryView('cat');
    analytics.addEcommerceItem({ sku: 's' });
    analytics.removeEcommerceItem({ sku: 's' });
    analytics.clearEcommerceCart();
    analytics.trackEcommerceCartUpdate(7);
    analytics.trackEcommerceOrder({ orderId: 'o', orderRevenue: 9 });
    await flush();
    expect(matomo.site(1).calls.filter(([m]) => !String(m).startsWith('setC') && m !== 'setDocumentTitle')).toEqual([
      ['setEcommerceView', 's', 'p', undefined, 5],
      ['setEcommerceView', false, false, 'cat'],
      ['addEcommerceItem', 's', undefined, undefined, 0, 1],
      ['removeEcommerceItem', 's'],
      ['clearEcommerceCart'],
      ['trackEcommerceCartUpdate', 7],
      ['trackEcommerceOrder', 'o', 9, undefined, undefined, undefined, false],
    ]);
  });

  it('supports track, pushInstruction and heartbeat', async () => {
    const analytics = create();
    analytics.track({ data: ['trackGoal', 1], href: 'http://t.test/' });
    analytics.pushInstruction('setRequestMethod', 'GET');
    analytics.enableHeartBeatTimer(30);
    await flush();
    const t = matomo.site(1);
    expect(callsOf(t, 'trackGoal')).toEqual([[1]]);
    expect(callsOf(t, 'setCustomUrl')).toEqual([['http://t.test/']]);
    expect(callsOf(t, 'setRequestMethod')).toEqual([['GET']]);
    expect(callsOf(t, 'enableHeartBeatTimer')).toEqual([[30]]);
  });

  it('warns about an unknown instruction and keeps working', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const analytics = create();
    analytics.pushInstruction('nope');
    analytics.trackGoal(1);
    await flush();
    expect(warn).toHaveBeenCalledOnce();
    expect(callsOf(matomo.site(1), 'trackGoal')).toHaveLength(1);
  });

  it('throws on missing required parameters', () => {
    const analytics = create();
    expect(() => analytics.trackEvent({ category: '', action: 'a' })).toThrow(/required/);
    expect(() => analytics.trackSiteSearch({ keyword: '' })).toThrow(/required/);
  });
});
