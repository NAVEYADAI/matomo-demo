# תחזוקת הספרייה

## יכולת חדשה
1. לנסות קודם בלי שחרור גרסה: `analytics.withTracker((t) => t.trackGoal(1))`
2. אם כמה צוותים צריכים אותה: להוסיף method טיפוסית ל-`Analytics` ב-`src/core/types.ts`, ולממש אותה ב-`src/tracker.ts` בשתי הספריות (`analytics-matomo`, `analytics-posthog`).
3. להוסיף בדיקה ב-`test/` (כולל `parity.test.ts`), לעדכן את `docs/GUIDE.md`, להריץ `npm run docs:approve`, `npm test` ו-`npm run build`, ולפתוח PR.

## כללים
- לא משתמשים ב-`window._paq`.
- כל קריאה ל-tracker עוברת דרך `run`.
- `src/core/` זהה בשתי הספריות.
- הממשק של שני הספקים נשאר זהה (`analytics-posthog/test/posthog.test.ts`).

## גרסאות (semver)
- patch: תיקון באג. `npm version patch`
- minor: יכולת חדשה. `npm version minor`
- major: הסרה או שינוי חתימה. `npm version major`

אחר כך `npm publish`.

## רשימת היכולות
https://developer.matomo.org/api-reference/tracking-javascript
