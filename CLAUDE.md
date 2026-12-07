# matomo-demo

## הבעיה
ב-module federation, המארח והמודול המיוצא השתמשו שניהם ב-`@datapunt/matomo-tracker-react`.
ה-events של המודול הגיעו ל-instance של המארח, כי כל ה-instances חולקים את `window._paq`.

## ההחלטה
ספרייה צוותית (`packages/analytics-matomo`) שיוצרת tracker מבודד עם `Matomo.getTracker`, בלי `_paq`.
ה-instance נבחר לפי ה-`AnalyticsProvider` הקרוב. `withTracker` נותן גישה לכל יכולות Matomo.
המטרה: שכמה צוותים ימשיכו לפתח ולתחזק אותה. ראו `packages/analytics-matomo/CONTRIBUTING.md`.

## מבנה
- `apps/host` (site 1, פורט 5173), `apps/remote` (site 2, פורט 5174). React + Vite.
- `docker-compose.yml`: Matomo 4.16.0 + MariaDB (פורט 8080).
- הרצה: ראו `README.md`. דורש Node 20.19+.
- `packages/analytics-matomo/docs/GUIDE.md`: מדריך למתכנת חדש.
- בדיקות: `npm test` (vitest + jsdom). CI ב-`.github/workflows/ci.yml` על Node 20 ו-24.

## מצב (3.12.2026)
- Matomo 4.16.0 רץ מקומית ב-Docker. האשף הושלם ויש שני אתרים: `host` (id 1), `remote` (id 2).
- נדרשה הוספת `localhost:8080` ל-`trusted_hosts` ב-`config/config.ini.php` שבתוך הקונטיינר.
- נבדק בדפדפן: ב-Visits Log של כל אתר מופיעים רק ה-events שלו.
- ה-repo: https://github.com/NAVEYADAI/matomo-demo (פרטי, ענף `main`).

- יכולות `@datapunt/matomo-tracker-react` הושלמו (גרסה 0.2.0, לא פורסמה). `getTracker` לא קיים בספרייה המקורית.
- ההבדלים המכוונים מהמקורית רשומים בסעיף 10 ב-`GUIDE.md`. התאימות נבדקת מול צילום של קוד המקור, בלי להריץ את הספרייה המקורית.
- `trackEvents` מוגבל לאלמנט שורש. מודול שלא קורא לו צריך `data-matomo-root`.

## PostHog (6.12.2026)
- כנראה עוברים ל-PostHog, בשרת עצמי ברשת מנותקת. שתי ספריות נפרדות עם אותו ממשק: `packages/analytics-matomo` (0.3.0) ו-`packages/analytics-posthog` (0.1.0). `src/core` מועתק בשתיהן וחייב להישאר זהה (נבדק).
- שרת PostHog עוד לא הורם. ראו `docs/POSTHOG.md`.

## תלויות
- כל הגרסאות נעולות (`.npmrc`: `save-exact`). `peerDependencies` של הספרייה נשאר טווח.
- `overrides.ws` בשורש מתקן אזהרת אבטחה, ולכן `npm ls ws` מציג `invalid`. להסיר כש-module federation יעדכנו את `ws`.
- npm לא עדכן את `package-lock.json` לפי ה-override בעצמו, והרשומה של `ws` עודכנה ידנית.

## המשך אפשרי
- CODEOWNERS, פרסום ל-registry, החלפת `@your-org`.
- בדיקה מול `@module-federation/vite` 1.16 (המשתמש ציין שזו כנראה הגרסה שלהם; כאן נעול 1.25.2). נדחה.
- לא נבדקו: ecommerce, חיפוש ו-heartbeat בדשבורד של Matomo; `dts` של module federation.

## כללי עבודה
- כל שינוי ב-`packages/analytics-matomo/src` חייב לשמור על תאימות ל-`@datapunt/matomo-tracker-react` (`test/parity.test.ts`). סטייה מכוונת מסומנת שם ובמדריך.
- באותו שינוי מעדכנים את `packages/analytics-matomo/docs/GUIDE.md`, ברמה שמתכנת חדש יבין, ואז `npm run docs:approve`.
- לא מחלישים בדיקות כדי שיעברו.
- Stop hook ב-`.claude/settings.json` מריץ `npm test` ו-`npm run build:lib` אחרי כל תשובה.

## שפה
המשתמש כותב בעברית.
