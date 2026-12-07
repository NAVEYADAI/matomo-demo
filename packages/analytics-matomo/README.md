# @your-org/analytics-matomo

כמה instances של Matomo באותו דף, בלי `window._paq`.

ספרייה מקבילה ל-PostHog עם אותו ממשק: `@your-org/analytics-posthog`.

מתחילים כאן: **[המדריך למתכנת חדש](docs/GUIDE.md)**.

## התקנה
`npm install` ואז `npm run build`, ופרסום ל-registry הפנימי (`npm publish`).

## שימוש (מארח ומודולים, אותו דבר)

```tsx
import { createAnalytics, AnalyticsProvider, useAnalytics } from '@your-org/analytics-matomo';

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

## יכולות

| method | הערות |
|---|---|
| `trackPageView({ title?, url? })` | גם `documentTitle` ו-`href` |
| `trackEvent({ category, action, name?, value? })` | |
| `trackSiteSearch({ keyword, category?, count? })` | |
| `trackLink({ href, linkType? })` | `link` (ברירת מחדל) או `download` |
| `trackGoal(id, revenue?)` | |
| `track({ data: [method, ...args] })` | כל method של ה-tracker, עם ה-URL והכותרת הנוכחיים |
| `trackEvents(root)` / `useTrackEvents()` | לחיצות לפי `data-matomo-*`, ראו למטה |
| `addEcommerceItem`, `removeEcommerceItem`, `clearEcommerceCart` | |
| `trackEcommerceOrder`, `trackEcommerceCartUpdate` | |
| `setEcommerceView`, `setEcommerceCategoryView` | |
| `setUserId`, `setCustomDimension` | נשמרים ב-instance |
| `enableHeartBeatTimer(seconds = 15)`, `enableLinkTracking()` | |
| `pushInstruction(name, ...args)` | במקום `_paq.push` |
| `withTracker(fn)` | גישה ישירה ל-tracker |

ב-`trackEvent`, `trackPageView` ו-`trackSiteSearch` אפשר להעביר `customDimensions: [{ id, value }]`, והם נשלחים רק עם אותה בקשה.

הגדרות ל-`createAnalytics`: `url`, `siteId`, `userId`, `trackerUrl`, `srcUrl`, `disabled`, `heartBeat`, `linkTracking`, `disableCookies`, `configurations`.

## לחיצות לפי data-matomo

```tsx
function MyModule() {
  const root = useTrackEvents(); // מתחת ל-AnalyticsProvider
  return (
    <section ref={root}>
      <button data-matomo-event="click" data-matomo-category="MyModule" data-matomo-action="save">Save</button>
    </section>
  );
}
```

אפשר להוסיף `data-matomo-name` ו-`data-matomo-value`. אלמנט שייך ל-`data-matomo-root` הקרוב אליו, ולכן המארח לא קולט לחיצות של מודול שמוטמע בתוכו.

**מודול שלא קורא ל-`useTrackEvents` אבל משתמש ב-`data-matomo-*`, או שלא רוצה שהמארח יספור אותו, צריך לשים `data-matomo-root` על אלמנט השורש שלו.** אחרת הלחיצות ייספרו אצל המארח.

## מעבר מ-`@datapunt/matomo-tracker-react`
- אין `MatomoProvider` / `useMatomo`: משתמשים ב-`AnalyticsProvider` / `useAnalytics`.
- heartbeat ו-link tracking כבויים כברירת מחדל (במקורית דלוקים).
- `trackEvents` מקבל אלמנט שורש ומחזיר פונקציה לעצירה, במקום להאזין לכל הדף.
- `customDimensions` נשלחים עם הבקשה בלבד (במקורית נשמרים).
- `enableLinkTracking` הוא method רגיל, לא hook.

## איך נבחר ה-instance
לפי ה-`AnalyticsProvider` הקרוב ביותר בעץ הקומפוננטות.

## כללים
- link tracking (`linkTracking` / `enableLinkTracking`) מאזין לקישורים בכל הדף, לא רק במודול. להפעיל ב-instance אחד לכל היותר (בדרך כלל המארח). מודול ישתמש ב-`trackLink`.
- כל קומפוננטה ב-`exposes` חייבת להיות עטופה ב-Provider משלה, אחרת היא עלולה לקבל את זה של המארח.
- `react` ו-`react-dom` ב-`shared` כ-singleton.
- קוד מחוץ לעץ React: לקרוא ישירות ל-`analytics.trackEvent`.
- Portals שומרים על ה-context. `createRoot` נפרד צריך Provider משלו.
- page views לא נשלחים אוטומטית: לקרוא ל-`trackPageView()` בשינוי route.
- בזמן המעבר, מערכות שנשארו עם הספרייה הישנה (`_paq`) באותו דף צריכות בדיקה: הן עלולות לדלג על האתחול אם `matomo.js` כבר נטען.
