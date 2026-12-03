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

## מצב
- נבדק בסביבת ענן: build, טעינת המודול, ושליחה ל-idsite הנכון עם `matomo.js` 4.16.0 מול שרת מדומה.
- לא נבדק: docker-compose, אשף ההתקנה של Matomo, נתונים בדשבורד.
- רעיונות להמשך: CI, פרסום ל-registry פנימי, בדיקה אוטומטית לבידוד instances.

## שפה
המשתמש כותב בעברית.
