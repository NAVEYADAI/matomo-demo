import { AnalyticsProvider, createAnalytics, useAnalytics } from '@your-org/analytics';
import { Suspense, lazy, useEffect } from 'react';
import { createRoot } from 'react-dom/client';

const Widget = lazy(() => import('remote/Widget'));

const analytics = createAnalytics({
  url: import.meta.env.VITE_MATOMO_URL,
  siteId: Number(import.meta.env.VITE_MATOMO_SITE_ID),
});

function Host() {
  const { trackEvent, trackPageView } = useAnalytics();
  useEffect(() => trackPageView({ title: 'Host home' }), []);
  return (
    <main>
      <h1>אפליקציה מארחת (site {import.meta.env.VITE_MATOMO_SITE_ID})</h1>
      <button onClick={() => trackEvent({ category: 'Host', action: 'click' })}>
        שליחת event מהמארח
      </button>
      <Suspense fallback={<p>טוען מודול...</p>}>
        <Widget />
      </Suspense>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(
  <AnalyticsProvider value={analytics}>
    <Host />
  </AnalyticsProvider>,
);
