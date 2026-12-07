# דוגמה חיה: שני instances של Matomo עם module federation

| תיקייה | מה זה | כתובת |
|---|---|---|
| packages/analytics-matomo | הספרייה ל-Matomo | |
| packages/analytics-posthog | הספרייה ל-PostHog | |
| apps/host | אפליקציה מארחת, site 1 | http://localhost:5173 |
| apps/remote | מודול מיוצא, site 2 | http://localhost:5174 |
| docker-compose.yml | Matomo 4.16.0 + MariaDB | http://localhost:8080 |

נדרש: Docker, Node 20.19+. הסיסמאות ב-docker-compose מיועדות לפיתוח מקומי בלבד.

## 1. Matomo
    npm run matomo:up

לפתוח http://localhost:8080 ולעבור את אשף ההתקנה (פעם אחת):
- פרטי ה-DB כבר ממולאים.
- ליצור משתמש admin.
- באתר הראשון: שם `host`, כתובת `http://localhost:5173` (יקבל id 1).

אחרי הכניסה: Administration > Websites > Manage > Add a new website:
שם `remote`, כתובת `http://localhost:5174` (יקבל id 2).

להוסיף את `localhost:8080` ל-`trusted_hosts` (פעם אחת, אחרי האשף):

    docker compose exec matomo sed -i '/^\[General\]/a trusted_hosts[] = "localhost:8080"' config/config.ini.php

## 2. האפליקציות
    npm install
    npm start

לפתוח http://localhost:5173 וללחוץ על הכפתורים.

## 3. בדיקה
- DevTools > Network, סינון `matomo.php`: המארח שולח `idsite=1`, המודול `idsite=2`.
- ב-Matomo: Visitors > Visits Log, ולהחליף בין שני האתרים.
- חוסמי פרסומות עלולים לחסום את הבקשות.

אחרי שינוי בקוד: לעצור ולהריץ שוב `npm start`.

## PostHog
`packages/analytics-posthog` היא ספרייה מקבילה עם אותו ממשק (`VITE_ANALYTICS=posthog` בקובצי `.env`). שרת PostHog לא כלול ב-compose, ראו `docs/POSTHOG.md`.

## בדיקות אוטומטיות
    npm test

## איפוס
    docker compose down -v
