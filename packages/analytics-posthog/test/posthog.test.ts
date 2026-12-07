// @vitest-environment jsdom
/** Runs the real posthog-js. `before_send` records every event and stops it from leaving. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import * as matomoLibrary from '../../analytics-matomo/src';
import { flush, installFakeMatomo } from '../../analytics-matomo/test/fakeMatomo';
import * as posthogLibrary from '../src';
import { createAnalytics, type Analytics, type PostHogConfig } from '../src';

let counter = 0;
function setup(config: Partial<PostHogConfig> = {}) {
  const sent: { event: string; properties: Record<string, any> }[] = [];
  const analytics = createAnalytics({
    url: 'http://posthog.test/',
    apiKey: `phc_test${++counter}`,
    ...config,
    options: {
      advanced_disable_flags: true,
      disable_external_dependency_loading: true,
      opt_out_useragent_filter: true,
      before_send: (e) => {
        if (e) sent.push(e);
        return null;
      },
      ...config.options,
    },
  });
  const events = (name?: string) =>
    sent.filter((e) => (name ? e.event === name : !e.event.startsWith('$identify')));
  return { analytics, sent, events };
}

const at = { href: 'http://p.test/a', documentTitle: 'T' };
const page = { $current_url: 'http://p.test/a', $pathname: '/a', $host: 'p.test', title: 'T' };

afterEach(() => {
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('same interface as Matomo', () => {
  it('keeps src/core identical in both libraries', () => {
    const core = (pkg: string) => {
      const dir = join(__dirname, '..', '..', pkg, 'src', 'core');
      return readdirSync(dir).sort().map((file) => [file, readFileSync(join(dir, file), 'utf8')]);
    };
    expect(core('analytics-posthog')).toEqual(core('analytics-matomo'));
  });

  it('has the same exports and the same functions', async () => {
    expect(Object.keys(posthogLibrary).sort()).toEqual(Object.keys(matomoLibrary).sort());
    installFakeMatomo();
    const matomo = matomoLibrary.createAnalytics({ url: 'http://matomo.test', siteId: 1 });
    await flush();
    expect(Object.keys(setup().analytics).sort()).toEqual(Object.keys(matomo).sort());
  });
});

describe('posthog', () => {
  it('sends nothing on its own', () => {
    expect(setup().sent).toEqual([]);
  });

  it('sends events, page views, searches, goals and links', () => {
    const { analytics, events } = setup();
    analytics.trackEvent({ ...at, category: 'c', action: 'save', name: 'n', value: 1 });
    analytics.trackPageView({ title: 'T', url: 'http://p.test/a' });
    analytics.trackSiteSearch({ ...at, keyword: 'k', count: 2 });
    analytics.trackGoal(3, 10);
    analytics.trackLink({ href: 'http://x.test/' });
    expect(events().map((e) => e.event)).toEqual([
      'save', '$pageview', 'site_search', 'goal', 'outbound_link',
    ]);
    expect(events('save')[0]!.properties).toMatchObject({ ...page, category: 'c', name: 'n', value: 1 });
    expect(events('$pageview')[0]!.properties).toMatchObject(page);
    expect(events('site_search')[0]!.properties).toMatchObject({ keyword: 'k', count: 2 });
    expect(events('goal')[0]!.properties).toMatchObject({ goal_id: 3, revenue: 10 });
  });

  it('requires the same parameters', () => {
    const { analytics } = setup();
    expect(() => analytics.trackEvent({ category: '', action: 'a' })).toThrow('required');
    expect(() => analytics.trackSiteSearch({ keyword: '' })).toThrow('required');
  });

  it('sends request dimensions once and instance dimensions always', () => {
    const { analytics, events } = setup();
    analytics.setCustomDimension(1, 'kept');
    analytics.trackEvent({ category: 'c', action: 'one', customDimensions: [{ id: 2, value: 'once' }] });
    analytics.trackEvent({ category: 'c', action: 'two' });
    expect(events('one')[0]!.properties).toMatchObject({ dimension1: 'kept', dimension2: 'once' });
    expect(events('two')[0]!.properties.dimension1).toBe('kept');
    expect(events('two')[0]!.properties).not.toHaveProperty('dimension2');
  });

  it('sends the cart with updates and orders', () => {
    const { analytics, events } = setup();
    analytics.addEcommerceItem({ sku: 'a' });
    analytics.addEcommerceItem({ sku: 'b', productPrice: 5, productQuantity: 2 });
    analytics.removeEcommerceItem({ sku: 'a' });
    analytics.trackEcommerceCartUpdate(10);
    analytics.trackEcommerceOrder({ orderId: 'o', orderRevenue: 10 });
    analytics.trackEcommerceCartUpdate(0);
    const [first, second] = events('ecommerce_cart_update');
    expect(first!.properties.items).toMatchObject([{ sku: 'b', productQuantity: 2 }]);
    expect(second!.properties.items).toEqual([]);
    expect(events('ecommerce_order')[0]!.properties).toMatchObject({ order_id: 'o', revenue: 10 });
    analytics.addEcommerceItem({ sku: 'c' });
    analytics.clearEcommerceCart();
    analytics.trackEcommerceCartUpdate(0);
    expect(events('ecommerce_cart_update')[2]!.properties.items).toEqual([]);
  });

  it('adds the ecommerce view to the next page view only', () => {
    const { analytics, events } = setup();
    analytics.setEcommerceView({ sku: 's', productName: 'n' });
    analytics.trackPageView();
    analytics.setEcommerceCategoryView('cat');
    analytics.trackPageView();
    analytics.trackPageView();
    const [a, b, c] = events('$pageview').map((e) => e.properties);
    expect(a).toMatchObject({ product_sku: 's', product_name: 'n' });
    expect(b!.product_category).toBe('cat');
    expect(c).not.toHaveProperty('product_category');
  });

  it('accepts Matomo method names in track and pushInstruction', () => {
    const { analytics, events } = setup();
    analytics.track({ ...at, data: ['trackGoal', 1], customDimensions: [{ id: 1, value: 'v' }] });
    analytics.pushInstruction('trackEvent', 'c', 'pushed');
    analytics.pushInstruction('capture', 'native');
    expect(events('goal')[0]!.properties).toMatchObject({ ...page, goal_id: 1, dimension1: 'v' });
    expect(events('pushed')[0]!.properties.$current_url).toBe(window.location.href);
    expect(events('native')).toHaveLength(1);
  });

  it('warns on an unknown method instead of throwing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    setup().analytics.pushInstruction('nope');
    expect(warn).toHaveBeenCalled();
  });

  it('marks every event with the instance name, also on a shared project', () => {
    const host = setup({ apiKey: 'phc_shared', name: 'host' });
    const remote = setup({ apiKey: 'phc_shared', name: 'remote' });
    host.analytics.trackGoal(1);
    remote.analytics.trackGoal(2);
    expect(host.events().map((e) => e.properties.analytics_instance)).toEqual(['host']);
    expect(remote.events().map((e) => e.properties.analytics_instance)).toEqual(['remote']);
  });

  it('identifies the user', () => {
    const { analytics, sent } = setup({ userId: 'first' });
    analytics.trackGoal(1);
    expect(sent.find((e) => e.event === 'goal')!.properties.distinct_id).toBe('first');
  });

  it('keeps host and module apart, also for data-matomo clicks', () => {
    const host = setup();
    const remote = setup();
    document.body.innerHTML = `<main><div>
      <button data-matomo-event="click" data-matomo-category="r" data-matomo-action="inner"></button>
    </div></main>`;
    host.analytics.trackEvents(document.querySelector('main')!);
    remote.analytics.trackEvents(document.querySelector('div')!);
    document.querySelector('button')!.click();
    expect(host.sent).toEqual([]);
    expect(remote.events().map((e) => e.event)).toEqual(['inner']);
    expect(remote.sent[0]!.properties.token).toBe(`phc_test${counter}`);
  });

  it('tracks outgoing links and downloads only when enabled', () => {
    const { analytics, events } = setup();
    document.body.innerHTML = '<a id="out" href="http://x.test/">x</a><a id="file" href="/r.pdf">f</a><a id="in" href="/in">i</a>';
    document.addEventListener('click', (e) => e.preventDefault());
    const click = () => ['out', 'file', 'in'].forEach((id) => document.getElementById(id)!.click());
    click();
    expect(events()).toEqual([]);
    analytics.enableLinkTracking();
    analytics.enableLinkTracking();
    click();
    expect(events().map((e) => e.event)).toEqual(['outbound_link', 'download']);
  });

  it('turns page leave on for heartbeat and gives access to the instance', () => {
    const { analytics } = setup({ heartBeat: { active: true } });
    let config: any;
    analytics.withTracker((t) => (config = t.config));
    expect(config).toMatchObject({ capture_pageleave: true, autocapture: false });
  });

  it('does nothing when disabled', () => {
    const { analytics, sent } = setup({ disabled: true, userId: 'u' });
    const used = vi.fn();
    analytics.trackGoal(1);
    analytics.withTracker(used);
    expect(sent).toEqual([]);
    expect(used).not.toHaveBeenCalled();
  });
});
