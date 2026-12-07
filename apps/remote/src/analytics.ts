import * as matomo from '@your-org/analytics-matomo';
import * as posthog from '@your-org/analytics-posthog';

const env = import.meta.env;

export const provider: 'matomo' | 'posthog' = env.VITE_ANALYTICS === 'posthog' ? 'posthog' : 'matomo';

// the Provider and the hooks must come from the same library as the instance
const library: Pick<typeof matomo, 'AnalyticsProvider' | 'useAnalytics' | 'useTrackEvents'> =
  provider === 'posthog' ? posthog : matomo;

export const { AnalyticsProvider, useAnalytics, useTrackEvents } = library;

export const analytics: matomo.Analytics =
  provider === 'posthog'
    ? posthog.createAnalytics({
        url: env.VITE_POSTHOG_URL,
        apiKey: env.VITE_POSTHOG_KEY,
        name: 'remote',
        disabled: !env.VITE_POSTHOG_KEY,
      })
    : matomo.createAnalytics({ url: env.VITE_MATOMO_URL, siteId: Number(env.VITE_MATOMO_SITE_ID) });
