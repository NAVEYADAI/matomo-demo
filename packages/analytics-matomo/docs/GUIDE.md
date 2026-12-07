# המדריך למתכנת חדש: `@your-org/analytics-matomo`

המדריך מניח שלא עבדתם עם Matomo, ושאתם מכירים React רק בבסיס. קוראים לפי הסדר.

## תוכן
1. מה זה ולמה צריך את זה
2. מילון מונחים
3. להריץ את הדוגמה
4. להוסיף את הספרייה לאפליקציה שלכם
5. כל הפונקציות, עם דוגמאות
6. הגדרות (`createAnalytics`)
7. מעקב אחרי לחיצות בלי לכתוב קוד
8. איך בודקים שזה עובד
9. תקלות נפוצות
10. עברתם מ-`@datapunt/matomo-tracker-react`?
11. איך משנים את הספרייה

## 1. מה זה ולמה צריך את זה
**Matomo** הוא שרת שאוסף נתוני שימוש: אילו דפים נפתחו ועל מה לחצו. האפליקציה שלנו שולחת אליו בקשות.

אצלנו בדף אחד יכולות לרוץ כמה אפליקציות: **מארח** (host) ובתוכו **מודולים** (remote) שנטענים עם module federation. כל אחד צריך לדווח לאתר משלו ב-Matomo. הספרייה הרגילה מערבבת ביניהם, כי כולם משתמשים באותו משתנה גלובלי (`window._paq`). הספרייה שלנו נותנת לכל אחד אובייקט נפרד.

ל-PostHog יש ספרייה נפרדת עם אותו ממשק: `packages/analytics-posthog`.

## 2. מילון מונחים

| מונח | משמעות |
|---|---|
| site / `siteId` | "תיקייה" ב-Matomo שאליה נכנסים הנתונים. מספר. |
| tracker / instance | האובייקט ששולח נתונים לאתר אחד |
| event | פעולה של משתמש, למשל לחיצה על "שמור" |
| page view | צפייה בדף או במסך |
| goal | יעד שהוגדר ב-Matomo, למשל "הרשמה הושלמה" |
| custom dimension | שדה נוסף שהוגדר ב-Matomo, למשל "סוג משתמש" |
| Provider | רכיב React שמעביר את ה-instance לכל מה שבתוכו |
| hook | פונקציית React שמתחילה ב-`use` ונקראת רק בתוך קומפוננטה |

## 3. להריץ את הדוגמה
ראו את `README.md` שבשורש הפרויקט. אחרי ההרצה פותחים את http://localhost:5173.
הקוד לדוגמה: `apps/host/src/bootstrap.tsx` (מארח) ו-`apps/remote/src/Widget.tsx` (מודול), ובכל אחד `src/analytics.ts` שיוצר את ה-instance ובוחר ספרייה לפי `VITE_ANALYTICS`.

## 4. להוסיף את הספרייה לאפליקציה שלכם

### שלב א: תלות
הספרייה עדיין לא פורסמה ל-registry. בתוך ה-repo הזה, מוסיפים ל-`package.json` של האפליקציה (תחת `apps/`):

```json
{ "dependencies": { "@your-org/analytics-matomo": "*" } }
```

ואז מריצים בשורש `npm install` ו-`npm run build:lib`.

### שלב ב: כתובת ומספר אתר
קובץ `.env` בתיקיית האפליקציה:

```
VITE_MATOMO_URL=http://localhost:8080/
VITE_MATOMO_SITE_ID=1
```

את המספר לוקחים מ-Matomo: Administration > Websites > Manage. לכל אפליקציה ולכל מודול מספר משלהם.

### שלב ג: יוצרים instance, פעם אחת
קובץ `src/analytics.ts`. חשוב: **מחוץ** לקומפוננטה, אחרת ייווצר instance חדש בכל רינדור.

```ts
import { createAnalytics } from '@your-org/analytics-matomo';

export const analytics = createAnalytics({
  url: import.meta.env.VITE_MATOMO_URL,
  siteId: Number(import.meta.env.VITE_MATOMO_SITE_ID),
});
```

### שלב ד: עוטפים ב-Provider
```tsx
import { AnalyticsProvider } from '@your-org/analytics-matomo';
import { analytics } from './analytics';

export default function Root() {
  return (
    <AnalyticsProvider value={analytics}>
      <App />
    </AnalyticsProvider>
  );
}
```

**מודול מיוצא (remote):** כל קומפוננטה שמופיעה ב-`exposes` חייבת Provider משלה. בלעדיו היא תדווח לאתר של המארח. וב-`vite.config.ts` צריך `react` ו-`react-dom` ב-`shared` כ-singleton.

### שלב ה: שולחים נתונים
```tsx
import { useEffect } from 'react';
import { useAnalytics } from '@your-org/analytics-matomo';

function SaveScreen() {
  const { trackEvent, trackPageView } = useAnalytics();

  useEffect(() => {
    trackPageView({ title: 'Save screen' });
  }, []);

  return (
    <button onClick={() => trackEvent({ category: 'Document', action: 'save' })}>
      שמור
    </button>
  );
}
```

`useAnalytics` מחזיר את ה-instance של ה-`AnalyticsProvider` הקרוב ביותר. בקוד שאינו קומפוננטה (למשל קובץ שירות) מייבאים את `analytics` ישירות.

כל הקריאות בטוחות גם לפני ש-Matomo נטען: הן ממתינות ונשלחות אחר כך.

## 5. כל הפונקציות, עם דוגמאות

### דפים ופעולות
**`trackPageView(params?)`**: צפייה בדף. לא נשלח אוטומטית, קוראים לזה בכל מעבר מסך.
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

**`trackGoal(goalId, revenue?)`**: יעד הושג. את המספר מגדירים ב-Matomo.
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
**`enableHeartBeatTimer(seconds = 15)`**: מדידה מדויקת יותר של זמן בדף.
```ts
analytics.enableHeartBeatTimer(30);
```
**`enableLinkTracking()`**: מעקב אוטומטי אחרי קישורים. שימו לב: מאזין **לכל הדף**, כולל מודולים אחרים. להפעיל ב-instance אחד בלבד, בדרך כלל במארח.
```ts
analytics.enableLinkTracking();
```

### כשחסרה פונקציה
**`pushInstruction(name, ...args)`**: מפעיל פונקציה של Matomo לפי שם (במקום `_paq.push`).
```ts
analytics.pushInstruction('setDoNotTrack', true);
```
**`track(params)`**: כמו `pushInstruction`, אבל מצרף את ה-URL והכותרת הנוכחיים. ה-`data` הוא שם הפונקציה ואחריו הארגומנטים. כאן `customDimensions` **נשמרים** ב-instance.
```ts
analytics.track({ data: ['trackGoal', 1] });
```
**`withTracker(fn)`**: גישה ישירה ל-tracker של Matomo.
```ts
analytics.withTracker((tracker) => tracker.setCookieDomain('*.example.com'));
```
רשימת כל הפונקציות של Matomo: https://developer.matomo.org/api-reference/tracking-javascript

**`trackEvents(root)`**: ראו סעיף 7.

## 6. הגדרות (`createAnalytics`)

| הגדרה | חובה | מה היא עושה |
|---|---|---|
| `url` | כן | כתובת שרת Matomo |
| `siteId` | כן | מספר האתר |
| `userId` | לא | מזהה משתמש מההתחלה |
| `trackerUrl` | לא | לאן נשלחים הנתונים. ברירת מחדל: `url` + `matomo.php` |
| `srcUrl` | לא | מאיפה נטען הסקריפט. ברירת מחדל: `url` + `matomo.js`. ה-instance הראשון בדף קובע |
| `disabled` | לא | `true` מכבה הכל, למשל בסביבת בדיקות |
| `heartBeat` | לא | `{ active: true, seconds: 15 }`. כבוי כברירת מחדל |
| `linkTracking` | לא | כמו `enableLinkTracking`. כבוי כברירת מחדל |
| `disableCookies` | לא | בלי cookies |
| `configurations` | לא | פונקציות להפעלה בהתחלה, למשל `{ setRequestMethod: 'POST' }`. מערך נפרס לארגומנטים |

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

## 8. איך בודקים שזה עובד
1. פותחים DevTools (F12) > Network ומסננים `matomo.php`.
2. לוחצים באפליקציה. צריכה להופיע בקשה.
3. בודקים שה-`idsite` בבקשה הוא המספר שלכם.
4. ב-Matomo: Visitors > Visits Log, ובוחרים את האתר שלכם.

## 9. תקלות נפוצות

| מה רואים | סיבה אפשרית |
|---|---|
| `useAnalytics must be used inside <AnalyticsProvider>` | הקומפוננטה לא עטופה ב-Provider |
| הנתונים של המודול נכנסים לאתר של המארח | חסר Provider בקומפוננטה המיוצאת, או חסר `data-matomo-root` |
| אין בקשות בכלל | חוסם פרסומות, `disabled: true`, או `url` שגוי |
| `[analytics] Failed to load matomo.js` | שרת Matomo לא רץ |
| `[analytics] ... Unknown tracker method` | שם שגוי ב-`pushInstruction` או ב-`track` |
| אזהרת `trusted_hosts` ב-Matomo | ראו `README.md` בשורש |
| שיניתם קוד ולא רואים שינוי | להריץ שוב `npm run build` |

## 10. עברתם מ-`@datapunt/matomo-tracker-react`?

| לפני | אחרי |
|---|---|
| `createInstance` | `createAnalytics` (`urlBase` נקרא עכשיו `url`) |
| `MatomoProvider` | `AnalyticsProvider` |
| `useMatomo` | `useAnalytics` |
| `MatomoContext` | לא מיוצא. משתמשים ב-`useAnalytics` |
| `stopObserving()` | הפונקציה ש-`trackEvents` מחזיר |

הבדלים בהתנהגות:
- heartbeat ו-link tracking כבויים כברירת מחדל.
- `trackEvents` מקבל אלמנט שורש במקום להאזין לכל הדף.
- `customDimensions` נשלחים עם הבקשה בלבד (חוץ מ-`track`).
- `enableLinkTracking` הוא פונקציה רגילה ללא ארגומנטים.

ההשוואה נבדקת ב-`test/parity.test.ts` מול צילום מצב של קוד המקור. היא לא מריצה את הספרייה המקורית עצמה.

## 11. איך משנים את הספרייה
1. משנים את הקוד ב-`src/`. ‏`src/core/` (הממשק, ה-Provider ומעקב הלחיצות) זהה גם ב-`packages/analytics-posthog`: שינוי שם מעתיקים לשתי הספריות, ופונקציה חדשה ממומשת בשתיהן.
2. מוסיפים בדיקה: ב-`test/tracker.test.ts`, ואם זו פונקציה של הספרייה המקורית גם ב-`test/parity.test.ts`. פונקציה חדשה שאינה במקורית נרשמת שם ב-`EXTENSIONS`.
3. מעדכנים את המדריך הזה.
4. מריצים בשורש `npm run docs:approve`. זה אישור שקראתם את המדריך והוא תואם לקוד.
5. מריצים `npm test` ו-`npm run build`.

**מה ייכשל אם שוכחים:**
- פונקציה, הגדרה או שדה חדשים שלא מוזכרים במדריך.
- דוגמה במדריך שקוראת לפונקציה שכבר לא קיימת.
- שינוי ב-`src/` בלי `npm run docs:approve`.

הבדיקות רצות ב-`npm test`, ב-CI (`.github/workflows/ci.yml`), ואוטומטית כשעובדים עם Claude Code (`.claude/settings.json`).
המנגנון לא יודע אם ההסבר עצמו נכון. את זה בודק מי שעושה review.
