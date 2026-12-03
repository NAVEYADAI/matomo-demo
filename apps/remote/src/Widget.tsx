import { AnalyticsProvider, createAnalytics, useAnalytics } from '@your-org/analytics';

const analytics = createAnalytics({
  url: import.meta.env.VITE_MATOMO_URL,
  siteId: Number(import.meta.env.VITE_MATOMO_SITE_ID),
});

function Content() {
  const { trackEvent } = useAnalytics();
  return (
    <section style={{ border: '2px dashed #888', padding: 16, marginTop: 16 }}>
      <h2>מודול remote (site {import.meta.env.VITE_MATOMO_SITE_ID})</h2>
      <button onClick={() => trackEvent({ category: 'Remote', action: 'click' })}>
        שליחת event מהמודול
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
