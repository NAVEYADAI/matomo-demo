import { AnalyticsProvider, analytics, provider, useAnalytics, useTrackEvents } from './analytics';

function Content() {
  const { trackEvent } = useAnalytics();
  const root = useTrackEvents();
  return (
    <section ref={root} style={{ border: '2px dashed #888', padding: 16, marginTop: 16 }}>
      <h2>מודול remote ({provider}, remote)</h2>
      <button onClick={() => trackEvent({ category: 'Remote', action: 'click' })}>
        שליחת event מהמודול
      </button>
      <button data-matomo-event="click" data-matomo-category="Remote" data-matomo-action="data-click">
        event מהמודול דרך data-matomo
      </button>
    </section>
  );
}

export default function Widget() {
  return (
    <AnalyticsProvider value={analytics}>
      <Content />
    </AnalyticsProvider>
  );
}
