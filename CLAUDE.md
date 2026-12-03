# matomo-demo

## הבעיה
ב-module federation, המארח והמודול המיוצא השתמשו שניהם ב-`@datapunt/matomo-tracker-react`.
ה-events של המודול הגיעו ל-instance של המארח, כי כל ה-instances חולקים את `window._paq`.

## ההחלטה
ספרייה צוותית (`packages/analytics`) שיוצרת tracker מבודד עם `Matomo.getTracker`, בלי `_paq`.
ה-instance נבחר לפי ה-`AnalyticsProvider` הקרוב. `withTracker` נותן גישה לכל יכולות Matomo.
המטרה: שכמה צוותים ימשיכו לפתח ולתחזק אותה. ראו `packages/analytics/CONTRIBUTING.md`.

## מבנה
- `apps/host` (site 1, פורט 5173), `apps/remote` (site 2, פורט 5174). React + Vite.
- `docker-compose.yml`: Matomo 4.16.0 + MariaDB (פורט 8080).
- הרצה: ראו `README.md`.

## מצב (3.12.2026)
- Matomo 4.16.0 רץ מקומית ב-Docker. האשף הושלם ויש שני אתרים: `host` (id 1), `remote` (id 2).
- נדרשה הוספת `localhost:8080` ל-`trusted_hosts` ב-`config/config.ini.php` שבתוך הקונטיינר.
- נבדק בדפדפן: ב-Visits Log של כל אתר מופיעים רק ה-events שלו.
- ה-repo: https://github.com/NAVEYADAI/matomo-demo (פרטי, ענף `main`).

## המשך אפשרי
- להשלים את יכולות `@datapunt/matomo-tracker-react`: site search, trackLink, heartbeat, ecommerce, `track`, `trackEvents` לפי `data-matomo-*` (להגביל לאלמנט השורש של המודול). `getTracker` לא קיים בספרייה המקורית.
- בדיקות אוטומטיות לבידוד instances, CI, CODEOWNERS, פרסום ל-registry, החלפת `@your-org`.
- להוסיף ל-README את שלב ה-`trusted_hosts`:
  `docker compose exec matomo sed -i '/^\[General\]/a trusted_hosts[] = "localhost:8080"' config/config.ini.php`

## כללי עבודה
- כל שינוי ב-`packages/analytics/src` חייב לשמור על תאימות ל-`@datapunt/matomo-tracker-react` (`test/parity.test.ts`). סטייה מכוונת מסומנת שם ובמדריך.
- באותו שינוי מעדכנים את `packages/analytics/docs/GUIDE.md`, ברמה שמתכנת חדש יבין, ואז `npm run docs:approve`.
- לא מחלישים בדיקות כדי שיעברו.
- Stop hook ב-`.claude/settings.json` מריץ `npm test` ו-`npm run build:lib` אחרי כל תשובה.

## שפה
המשתמש כותב בעברית.
