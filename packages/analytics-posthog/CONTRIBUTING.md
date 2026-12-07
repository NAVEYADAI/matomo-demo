# תחזוקת הספרייה

## יכולת חדשה
1. לנסות קודם בלי שחרור גרסה: `analytics.withTracker((posthog) => posthog.capture('x'))`
2. אם כמה צוותים צריכים אותה: להוסיף method טיפוסית ל-`Analytics` ב-`src/core/types.ts`, ולממש אותה ב-`src/tracker.ts` בשתי הספריות (`analytics-matomo`, `analytics-posthog`).
3. להוסיף בדיקה ב-`test/`, לעדכן את `docs/GUIDE.md`, להריץ `npm run docs:approve`, `npm test` ו-`npm run build`, ולפתוח PR.

## כללים
- כל איסוף אוטומטי כבוי כברירת מחדל.
- כל קריאה ל-tracker עוברת דרך `run`.
- `src/core/` זהה בשתי הספריות.
- הממשק של שני הספקים נשאר זהה (`analytics-posthog/test/posthog.test.ts`).

## גרסאות (semver)
- patch: תיקון באג. `npm version patch`
- minor: יכולת חדשה. `npm version minor`
- major: הסרה או שינוי חתימה. `npm version major`

אחר כך `npm publish`.

## רשימת היכולות
https://posthog.com/docs/libraries/js
