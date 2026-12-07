# המדריך למתכנת חדש: `@your-org/analytics-posthog`

המדריך מניח שלא עבדתם עם PostHog, ושאתם מכירים React רק בבסיס. קוראים לפי הסדר.

## תוכן
1. מה זה
2. מילון מונחים
3. שרת
4. להוסיף את הספרייה לאפליקציה שלכם
5. כל הפונקציות, עם דוגמאות
6. הגדרות (`createAnalytics`)
7. מעקב אחרי לחיצות בלי לכתוב קוד
8. פיצ'רים של PostHog
9. בדיקה ותקלות
10. איך משנים את הספרייה

## 1. מה זה
**PostHog** הוא שרת שאוסף נתוני שימוש. לספרייה הזו **אותן פונקציות ואותם פרמטרים** כמו ל-`@your-org/analytics-matomo`, כך שקוד של קומפוננטות עובר ביניהן בהחלפת הייבוא וההגדרות. בדף אחד יכולים לרוץ מארח (host) ומודולים (remote), ולכל אחד instance משלו.

## 2. מילון מונחים
| מונח | משמעות |
|---|---|
| event | פעולה של משתמש |
| property | שדה שמצורף ל-event |
| project / `apiKey` | המקום שאליו נכנסים הנתונים. המפתח ב-Project Settings, מתחיל ב-`phc_` |
| instance | האובייקט ששולח נתונים |
| Provider | רכיב React שמעביר את ה-instance לכל מה שבתוכו |

**project אחד:** לפי התיעוד של PostHog, התקנה עצמית בקוד פתוח (hobby) כוללת project אחד בלבד. לכן כל המארחים והמודולים משתמשים באותו `apiKey`, כל אחד עם `name` משלו. כל event נושא property בשם `analytics_instance`, ולפיו מסננים ומפלחים. ב-PostHog Cloud בתשלום אפשר project (ו-`apiKey`) לכל מודול. לכל `name` יש מזהה מבקר משלו, ולכן אותו אדם ייספר פעמיים עד שקוראים ל-`setUserId` עם אותו מזהה בכל instance.

## 3. שרת
עדיין לא הורם שרת בפרויקט. ראו `docs/POSTHOG.md` בשורש.

## 4. להוסיף את הספרייה לאפליקציה שלכם
ב-`package.json` של האפליקציה (תחת `apps/`), ואז בשורש `npm install` ו-`npm run build:lib`:

```json
{ "dependencies": { "@your-org/analytics-posthog": "*", "posthog-js": "1.457.11" } }
```

יוצרים instance פעם אחת, מחוץ לקומפוננטה, ועוטפים ב-Provider:

```tsx
import { AnalyticsProvider, createAnalytics, useAnalytics } from '@your-org/analytics-posthog';

const analytics = createAnalytics({
  url: import.meta.env.VITE_POSTHOG_URL,
  apiKey: import.meta.env.VITE_POSTHOG_KEY,
  name: 'my-module',
});

export default function Exposed() {
  return (
    <AnalyticsProvider value={analytics}>
      <Content />
    </AnalyticsProvider>
  );
}

function Content() {
  const { trackEvent } = useAnalytics();
  return <button onClick={() => trackEvent({ category: 'Document', action: 'save' })}>שמור</button>;
}
```

כל קומפוננטה שמופיעה ב-`exposes` חייבת Provider משלה.

## 5. כל הפונקציות, עם דוגמאות

### דפים ופעולות
**`trackPageView(params?)`**: צפייה בדף (`$pageview`). לא נשלח אוטומטית, קוראים לזה בכל מעבר מסך.
```ts
analytics.trackPageView({ title: 'Home' });
analytics.trackPageView({ documentTitle: 'Home', href: 'https://example.com/home' });
```
`title` ו-`documentTitle` זהים, וכך גם `url` ו-`href`. אם לא מעבירים, נלקחים מהדפדפן.

**`trackEvent(params)`**: פעולה. `category` (איפה) ו-`action` (מה) חובה, ובלעדיהם נזרקת שגיאה. `name` (על מה) ו-`value` (מספר) רשות.
```ts
analytics.trackEvent({ category: 'Document', action: 'download', name: 'report.pdf', value: 1 });
```

**`trackSiteSearch(params)`**: חיפוש בתוך האתר. `keyword` חובה. `category` ו-`count` (מספר תוצאות) רשות.
```ts
analytics.trackSiteSearch({ keyword: 'invoice', category: 'docs', count: 12 });
```

**`trackLink(params)`**: לחיצה על קישור החוצה או הורדה. `linkType` הוא `'link'` (ברירת מחדל) או `'download'`.
```ts
analytics.trackLink({ href: 'https://example.com/file.zip', linkType: 'download' });
```

**`trackGoal(goalId, revenue?)`**: יעד הושג. נשלח כ-event בשם `goal`, והמספר הוא שלכם.
```ts
analytics.trackGoal(1);
```

### custom dimensions
ב-`trackEvent`, `trackPageView` ו-`trackSiteSearch` השדה `customDimensions` נשלח **רק עם אותה בקשה**:
```ts
analytics.trackEvent({ category: 'a', action: 'b', customDimensions: [{ id: 1, value: 'admin' }] });
```
**`setCustomDimension(id, value)`**: נשמר לכל הבקשות הבאות של ה-instance.
```ts
analytics.setCustomDimension(1, 'admin');
```

### משתמש
**`setUserId(userId)`**: מזהה משתמש. לא להעביר מידע רגיש כמו אימייל או תעודת זהות.
```ts
analytics.setUserId('user-4821');
```

### חנות (ecommerce)
```ts
analytics.setEcommerceView({ sku: 'A1', productName: 'Chair', productCategory: 'Home', productPrice: 100 });
analytics.setEcommerceCategoryView('Home');
analytics.trackPageView(); // צפייה במוצר או בקטגוריה נשלחת עם ה-page view

analytics.addEcommerceItem({ sku: 'A1', productName: 'Chair', productPrice: 100, productQuantity: 2 });
analytics.trackEcommerceCartUpdate(200); // הסכום הכולל בעגלה

analytics.removeEcommerceItem({ sku: 'A1' });
analytics.clearEcommerceCart();

analytics.trackEcommerceOrder({
  orderId: 'ORD-1', // חייב להיות ייחודי
  orderRevenue: 234,
  orderSubTotal: 200,
  taxAmount: 34,
  shippingAmount: 0,
  discountOffered: false,
});
```
`addEcommerceItem`, `removeEcommerceItem`, `clearEcommerceCart`, `trackEcommerceCartUpdate`, `trackEcommerceOrder`, `setEcommerceView` ו-`setEcommerceCategoryView` מופיעות כולן בדוגמה.

### זמן שהייה וקישורים
**`enableHeartBeatTimer(seconds = 15)`**: מפעיל `$pageleave`, שממנו מחושב הזמן בדף. מספר השניות לא משפיע.
```ts
analytics.enableHeartBeatTimer(30);
```
**`enableLinkTracking()`**: מעקב אוטומטי אחרי קישורים. שימו לב: מאזין **לכל הדף**, כולל מודולים אחרים. להפעיל ב-instance אחד בלבד, בדרך כלל במארח.
```ts
analytics.enableLinkTracking();
```

### כשחסרה פונקציה
**`pushInstruction(name, ...args)`**: מפעיל פונקציה לפי שם: שם של Matomo (`trackEvent`, `trackGoal`, `setCustomUrl` וכו') או של `posthog-js`. שם ללא מקבילה רק מדפיס אזהרה.
```ts
analytics.pushInstruction('trackGoal', 1);
```
**`track(params)`**: כמו `pushInstruction`, אבל מצרף את ה-URL והכותרת הנוכחיים. ה-`data` הוא שם הפונקציה ואחריו הארגומנטים. כאן `customDimensions` **נשמרים** ב-instance.
```ts
analytics.track({ data: ['trackGoal', 1] });
```
**`withTracker(fn)`**: גישה ישירה לאובייקט `posthog-js`. הקוד שבפנים לא עובר לספריית Matomo.
```ts
analytics.withTracker((posthog) => posthog.register({ app_version: '1.0' }));
```
התיעוד של `posthog-js`: https://posthog.com/docs/libraries/js

**`trackEvents(root)`**: ראו סעיף 7.

### מה נשלח ל-PostHog
| פונקציה | event ב-PostHog |
|---|---|
| `trackEvent(` | שם ה-event הוא ה-`action`. ‏`category`, `name`, `value` הם properties |
| `trackPageView(` | `$pageview` |
| `trackSiteSearch(` | `site_search` |
| `trackLink(` | `outbound_link` או `download` |
| `trackGoal(` | `goal` עם `goal_id` ו-`revenue` |
| `trackEcommerceCartUpdate(` | `ecommerce_cart_update` עם תוכן העגלה |
| `trackEcommerceOrder(` | `ecommerce_order` עם תוכן העגלה, והעגלה מתרוקנת |
| `setUserId(` | `identify` |

- העגלה נשמרת בזיכרון הדף בלבד.
- `setEcommerceView` ו-`setEcommerceCategoryView` מצורפים ל-`trackPageView` הבא.
- custom dimension הוא property בשם `dimension1`, `dimension2` וכן הלאה.

## 6. הגדרות (`createAnalytics`)
| הגדרה | חובה | מה היא עושה |
|---|---|---|
| `url` | כן | כתובת שרת PostHog |
| `apiKey` | כן | מפתח ה-project |
| `userId` | לא | מזהה משתמש מההתחלה |
| `name` | לא | שם ה-instance ושל האחסון בדפדפן, ונשלח כ-`analytics_instance`. ברירת מחדל: לפי `apiKey` |
| `disabled` | לא | `true` מכבה הכל |
| `heartBeat` | לא | `{ active: true }`. כבוי כברירת מחדל |
| `linkTracking` | לא | כמו `enableLinkTracking`. כבוי כברירת מחדל |
| `disableCookies` | לא | המזהה נשמר ב-localStorage ולא ב-cookie |
| `configurations` | לא | פונקציות להפעלה בהתחלה, כמו ב-`pushInstruction` |
| `options` | לא | אפשרויות `posthog-js`, גוברות על ברירות המחדל של הספרייה |

## 7. מעקב אחרי לחיצות בלי לכתוב קוד
מסמנים אלמנטים במאפייני `data-matomo-*`, ומחברים את אלמנט השורש עם `useTrackEvents`:

```tsx
import { useTrackEvents } from '@your-org/analytics-matomo';

function Toolbar() {
  const root = useTrackEvents();
  return (
    <div ref={root}>
      <button
        data-matomo-event="click"
        data-matomo-category="Toolbar"
        data-matomo-action="print"
        data-matomo-name="A4"
        data-matomo-value="1"
      >
        הדפס
      </button>
    </div>
  );
}
```

- `data-matomo-event="click"`, `data-matomo-category` ו-`data-matomo-action` חובה. `name` ו-`value` רשות.
- `useTrackEvents` חייב להיקרא **מתחת** ל-`AnalyticsProvider`.
- מחוץ ל-React: `const stop = analytics.trackEvents(element);` ובסיום `stop();`.
- הספרייה מסמנת את השורש ב-`data-matomo-root`. אלמנט שייך לשורש הקרוב אליו.
- **מודול שלא קורא ל-`useTrackEvents` ויש בו `data-matomo-*`, או שלא רוצה שהמארח יספור אותו, שם `data-matomo-root` על אלמנט השורש שלו.**

## 8. פיצ'רים של PostHog
כל איסוף אוטומטי **כבוי**, כי הוא מאזין לכל הדף והמארח היה אוסף גם את המודולים. מדליקים דרך `options` (כל אפשרות של `posthog-js`), ב-instance אחד בדף:

```ts
createAnalytics({ url, apiKey, options: { autocapture: true, disable_session_recording: false } });
```

feature flags:
```ts
analytics.withTracker((posthog) => posthog.onFeatureFlags(() => {
  if (posthog.isFeatureEnabled('new-screen')) showNewScreen();
}));
```

## 9. בדיקה ותקלות
DevTools > Network: בקשות לכתובת של PostHog (למשל `/e/`), ואז Activity ב-PostHog. דפדפן אוטומטי (headless) מסונן כ-bot ולא שולח.

| מה רואים | סיבה אפשרית |
|---|---|
| `useAnalytics must be used inside <AnalyticsProvider>` | אין Provider, או שה-Provider מיובא מהספרייה השנייה |
| אין בקשות בכלל | `disabled: true`, חוסם פרסומות, או `url` שגוי |
| `ERR_CONNECTION_REFUSED` | שרת PostHog לא רץ |
| `[analytics] ... Unknown tracker method` | שם שגוי ב-`pushInstruction` או ב-`track` |

## 10. איך משנים את הספרייה
1. משנים את הקוד ב-`src/`. ‏`src/core/` זהה גם ב-`packages/analytics-matomo`: שינוי שם מעתיקים לשתי הספריות, ופונקציה חדשה ממומשת בשתיהן.
2. מוסיפים בדיקה ב-`test/posthog.test.ts`. הבדיקות מריצות את `posthog-js` האמיתי בלי שרת.
3. מעדכנים את המדריך, מריצים בשורש `npm run docs:approve`, ואז `npm test` ו-`npm run build`.
