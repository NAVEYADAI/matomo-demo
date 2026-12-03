// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AnalyticsProvider, createAnalytics, useAnalytics, useTrackEvents, type Analytics } from '../src';
import { callsOf, flush, installFakeMatomo } from './fakeMatomo';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let matomo: ReturnType<typeof installFakeMatomo>;
let host: Analytics;
let remote: Analytics;
let container: HTMLElement;
let root: Root;

beforeEach(async () => {
  matomo = installFakeMatomo();
  host = createAnalytics({ url: 'http://matomo.test', siteId: 1 });
  remote = createAnalytics({ url: 'http://matomo.test', siteId: 2 });
  await flush();
  container = document.body.appendChild(document.createElement('div'));
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

function Module({ name }: { name: string }) {
  const { trackEvent } = useAnalytics();
  const ref = useTrackEvents();
  return h(
    'section',
    { ref, id: name },
    h('button', { id: `${name}-hook`, onClick: () => trackEvent({ category: name, action: 'hook' }) }),
    h(
      'button',
      {
        id: `${name}-data`,
        'data-matomo-event': 'click',
        'data-matomo-category': name,
        'data-matomo-action': 'data',
      },
      h('span', { id: `${name}-child` }),
    ),
  );
}

function Host({ showRemote = true }) {
  const ref = useTrackEvents();
  return h(
    'main',
    { ref },
    h(Module, { name: 'Host' }),
    showRemote ? h(AnalyticsProvider, { value: remote }, h(Module, { name: 'Remote' })) : null,
  );
}

const render = (showRemote = true) =>
  act(() => root.render(h(AnalyticsProvider, { value: host }, h(Host, { showRemote }))));

const click = async (id: string) => {
  await act(async () => document.getElementById(id)!.click());
  await flush();
};

const events = (site: number) =>
  callsOf(matomo.site(site), 'trackEvent').map(([category, action]) => `${category}:${action}`);

describe('host and remote on the same page', () => {
  it('sends hook events to the instance of the nearest provider', async () => {
    await render();
    await click('Host-hook');
    await click('Remote-hook');
    expect(events(1)).toEqual(['Host:hook']);
    expect(events(2)).toEqual(['Remote:hook']);
  });

  it('does not let the host pick up data-matomo clicks of the nested remote', async () => {
    await render();
    await click('Remote-child');
    expect(events(1)).toEqual([]);
    expect(events(2)).toEqual(['Remote:data']);
    await click('Host-data');
    expect(events(1)).toEqual(['Host:data']);
    expect(events(2)).toEqual(['Remote:data']);
  });

  it('keeps instance state apart', async () => {
    host.setUserId('host-user');
    remote.setCustomDimension(1, 'remote-value');
    await flush();
    expect(matomo.site(1).calls).toEqual([['setUserId', 'host-user']]);
    expect(matomo.site(2).calls).toEqual([['setCustomDimension', 1, 'remote-value']]);
  });

  it('never touches window._paq', async () => {
    await render();
    await click('Remote-hook');
    await click('Host-data');
    expect((window as any)._paq).toBeUndefined();
  });

  it('counts a click once after the remote is remounted, and nothing after unmount', async () => {
    await render();
    await render(false);
    await render();
    await click('Remote-data');
    expect(events(2)).toEqual(['Remote:data']);
    const button = document.getElementById('Remote-data')!;
    await render(false);
    document.body.appendChild(button);
    button.click();
    await flush();
    button.remove();
    expect(events(2)).toEqual(['Remote:data']);
  });
});

describe('trackEvents', () => {
  const markup = (attributes: string) => {
    container.innerHTML = `<div data-matomo-root><button data-matomo-event="click" ${attributes}></button></div>`;
    return { element: container.firstElementChild!, button: container.querySelector('button')! };
  };

  it('reads name and value, also for elements added later and when propagation stops', async () => {
    const stop = host.trackEvents(container);
    const button = document.createElement('button');
    Object.assign(button.dataset, {
      matomoEvent: 'click', matomoCategory: 'c', matomoAction: 'a', matomoName: 'n', matomoValue: '5',
    });
    button.addEventListener('click', (e) => e.stopPropagation());
    container.appendChild(button);
    button.click();
    await flush();
    expect(callsOf(matomo.site(1), 'trackEvent')).toEqual([['c', 'a', 'n', 5, undefined]]);
    stop();
  });

  it('warns and sends nothing without category and action', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { element, button } = markup('');
    const stop = host.trackEvents(element);
    button.click();
    await flush();
    expect(warn).toHaveBeenCalledOnce();
    expect(events(1)).toEqual([]);
    stop();
  });

  it('keeps a boundary attribute written by the app', () => {
    const { element } = markup('');
    host.trackEvents(element)();
    expect(element.hasAttribute('data-matomo-root')).toBe(true);
  });

  it('removes its own attribute only after the last stop', () => {
    const first = host.trackEvents(container);
    const second = host.trackEvents(container);
    first();
    first();
    expect(container.hasAttribute('data-matomo-root')).toBe(true);
    second();
    expect(container.hasAttribute('data-matomo-root')).toBe(false);
  });
});
