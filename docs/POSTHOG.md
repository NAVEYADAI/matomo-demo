# PostHog: שרת עצמי ברשת מנותקת

**מצב:** השרת עדיין **לא הורם** בפרויקט הזה, ולא נוסף ל-`docker-compose.yml`. מה שכתוב כאן נלקח מהתיעוד ומקבצי ה-compose הרשמיים (6.12.2026) ולא נבדק בהרצה. הקוד (הספרייה) מוכן, ראו `packages/analytics-posthog/docs/GUIDE.md`.

## מה צריך לדעת לפני שמתחילים
- **זה לא image אחד.** ‏PostHog הוא עשרות שירותים: אפליקציית web ו-workers, ‏PostgreSQL, ‏ClickHouse, ‏Redpanda (Kafka), ‏Redis, ‏Zookeeper, ‏Temporal, ‏SeaweedFS, ‏Caddy ושירותי קליטה.
- **חומרה:** התיעוד דורש 4 vCPU, ‏16GB RAM ויותר מ-30GB דיסק. ההורדה הראשונה היא מעל 10GB.
- **מערכת:** סקריפט ההתקנה תומך ב-Ubuntu בלבד ודורש פורטים 80 ו-443.
- **אין תמיכה** בהתקנה עצמית, ופיצ'רים בתשלום זמינים רק ב-Cloud.
- **project אחד** ו-organization אחד בהתקנה בקוד פתוח.
- **אין גרסאות:** חלק מה-images מתויגים `master` או `latest`. ברשת מנותקת חייבים לשמור את ה-images עצמם (או digest), אחרת אי אפשר לשחזר התקנה.

## תוכנית להתקנה מנותקת
העיקרון: מתקינים ובודקים על מכונה **עם** אינטרנט, אורזים, ומעבירים.

1. **מכונה מחוברת** (Ubuntu, אותה ארכיטקטורה כמו השרת): מריצים את ההתקנה הרשמית מ-https://posthog.com/docs/self-host . היא משכפלת את ה-repo, יוצרת `.env` עם סודות, מורידה מסד GeoIP ומושכת images.
2. **אורזים images:**
   ```
   docker compose config --images | sort -u > images.txt
   docker save $(cat images.txt) | gzip > posthog-images.tar.gz
   ```
3. **אורזים קבצים:** `docker-compose.yml`, ‏`docker-compose.base.yml`, ‏`.env`, ‏`.env.services`, ותיקיות `posthog/` (יש ממנה mounts), `compose/` ו-`share/`. ה-`.env` מכיל סודות.
4. **בשרת המנותק:** `docker load < posthog-images.tar.gz` ואז `docker compose up -d --no-build --pull never`.
5. **TLS:** ‏Let's Encrypt לא יעבוד. צריך תעודה פנימית ב-Caddy (`CADDY_TLS_BLOCK`).
6. **תקשורת החוצה:** לכבות דיווחי שימוש (`OPT_OUT_CAPTURE=true`) ולעבור על https://posthog.com/docs/self-host/configure/egress .
7. **בדיקה:** להרים פעם אחת במכונה בלי רשת לפני ההעברה.

מה שלא יעבוד בלי אינטרנט: פיצ'רי AI, אינטגרציות חיצוניות (Slack, ‏GitHub וכו'), ועדכוני GeoIP.

## צעדים ראשונים אחרי שהשרת עולה
1. נכנסים לכתובת השרת ויוצרים משתמש ראשון.
2. Project Settings > Project API key. מעתיקים את המפתח (`phc_...`).
3. בקובצי `apps/host/.env` ו-`apps/remote/.env`:
   ```
   VITE_ANALYTICS=posthog
   VITE_POSTHOG_URL=https://posthog.example.internal/
   VITE_POSTHOG_KEY=phc_...
   ```
4. `npm start`, לוחצים על הכפתורים, ובודקים ב-Activity ב-PostHog. מסננים לפי `analytics_instance`.

## פיצ'רים, בסדר מומלץ ללמידה
| פיצ'ר | מה זה | מה נדרש בקוד |
|---|---|---|
| Product analytics (Insights, Funnels, Dashboards) | גרפים ומשפכים על events | כלום מעבר ל-`trackEvent` |
| Web analytics | תנועה ודפים | `trackPageView` בכל מעבר מסך |
| Session replay | הקלטת מסך המשתמש | `options: { disable_session_recording: false }` ב-instance אחד |
| Feature flags ו-experiments | הדלקת פיצ'ר לחלק מהמשתמשים | `withTracker` ו-`isFeatureEnabled` |
| Surveys | שאלונים באפליקציה | `options: { disable_surveys: false }` |
| Error tracking | איסוף שגיאות | `options: { capture_exceptions: true }` |

שימו לב: session replay מצלם את כל הדף, כולל מודולים אחרים, ועלול להכיל מידע אישי. לבדוק הגדרות הסתרה (masking) לפני שמדליקים.

## מקורות
- https://posthog.com/docs/self-host
- https://posthog.com/docs/self-host/open-source/support
- https://posthog.com/docs/self-host/configure/egress
- https://posthog.com/docs/settings/organizations-and-projects
- https://github.com/PostHog/posthog/blob/master/docker-compose.hobby.yml
