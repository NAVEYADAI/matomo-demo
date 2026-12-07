import { Suspense, lazy, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { AnalyticsProvider, analytics, provider, useAnalytics, useTrackEvents } from './analytics';

const Widget = lazy(() => import('remote/Widget'));

function Host() {
  const { trackEvent, trackPageView } = useAnalytics();
  const root = useTrackEvents();
  useEffect(() => trackPageView({ title: 'Host home' }), []);
  return (
    <main ref={root}>
      <h1>אפליקציה מארחת ({provider}, host)</h1>
      <button onClick={() => trackEvent({ category: 'Host', action: 'click' })}>
        שליחת event מהמארח
      </button>
      <button data-matomo-event="click" data-matomo-category="Host" data-matomo-action="data-click">
        event מהמארח דרך data-matomo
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
