# תחזוקת הספרייה

## יכולת חדשה
1. לנסות קודם בלי שחרור גרסה: `analytics.withTracker((t) => t.trackGoal(1))`
2. אם כמה צוותים צריכים אותה: להוסיף method טיפוסית ל-`Analytics` ול-`createAnalytics` ב-`src/tracker.ts`.
3. לעדכן README, להריץ `npm run build`, ולפתוח PR.

## כללים
- לא משתמשים ב-`window._paq`.
- כל קריאה ל-tracker עוברת דרך `run`.

## גרסאות (semver)
- patch: תיקון באג. `npm version patch`
- minor: יכולת חדשה. `npm version minor`
- major: הסרה או שינוי חתימה. `npm version major`

אחר כך `npm publish`.

## רשימת היכולות
https://developer.matomo.org/api-reference/tracking-javascript
