# @your-org/analytics

כמה instances של Matomo באותו דף, בלי `window._paq`.

## התקנה
`npm install` ואז `npm run build`, ופרסום ל-registry הפנימי (`npm publish`).

## שימוש (מארח ומודולים, אותו דבר)

```tsx
import { createAnalytics, AnalyticsProvider, useAnalytics } from '@your-org/analytics';

// פעם אחת, מחוץ לקומפוננטה
const analytics = createAnalytics({
  url: import.meta.env.VITE_MATOMO_URL,
  siteId: Number(import.meta.env.VITE_MATOMO_SITE_ID),
});

export default function Exposed() {
  return (
    <AnalyticsProvider value={analytics}>
      <MyModule />
    </AnalyticsProvider>
  );
}

function MyModule() {
  const { trackEvent } = useAnalytics();
  return <button onClick={() => trackEvent({ category: 'MyModule', action: 'click' })}>Save</button>;
}
```

## איך נבחר ה-instance
לפי ה-`AnalyticsProvider` הקרוב ביותר בעץ הקומפוננטות.

## כללים
- כל קומפוננטה ב-`exposes` חייבת להיות עטופה ב-Provider משלה, אחרת היא עלולה לקבל את זה של המארח.
- `react` ו-`react-dom` ב-`shared` כ-singleton.
- קוד מחוץ לעץ React: לקרוא ישירות ל-`analytics.trackEvent`.
- Portals שומרים על ה-context. `createRoot` נפרד צריך Provider משלו.
- page views לא נשלחים אוטומטית: לקרוא ל-`trackPageView()` בשינוי route.
- בזמן המעבר, מערכות שנשארו עם הספרייה הישנה (`_paq`) באותו דף צריכות בדיקה: הן עלולות לדלג על האתחול אם `matomo.js` כבר נטען.
