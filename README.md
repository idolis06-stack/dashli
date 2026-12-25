# Dashli

חנות סטטית בעברית למסכי CarPlay ניידים. בלי תלויות: Node בונה את `data/` ואת `src/` לתיקיית `docs/`, וממנה GitHub Pages מגיש.

```
node build.mjs        # בנייה
node test/e2e.mjs     # בדיקת קנייה מלאה מול PayPal ו-FormSubmit מדומים (צריך Playwright)
```

## עדכון מוצר (`data/catalog.json`)
- `verified`: רק אחרי שהדגם המדויק אומת אצל הספק. אז ממלאים `price`, `ship: {min, max}` בימי עסקים, `specs`, `box`, `audio` (`speaker` / `aux` / `fm` / `bluetooth`) ו-`images` (נתיב בתוך `docs/`, למשל `img/one-1.jpg`). מחיר (`price`, גם בתוך `variants`) ושורות `specs` שכבר ידועות אפשר לפרסם גם לפני כן, והעמוד יציין שהמחיר עשוי להשתנות. זמן משלוח רק עם `verified`. `note` הוא משפט שחייבים לראות לפני הקנייה.
- `orders`: המתג שפותח או סוגר הזמנות למוצר. במוצר עם `needsApproval` (משדר אלחוטית) חייבים גם `approval`, כלומר מספר האישור או הפניה לתשובת משרד התקשורת.
- `hidden: true`: מסתיר מוצר מהחנות בלי למחוק אותו.
- אין לשמור כאן ספקים או עלויות. הבנייה נכשלת אם הם נמצאים בקובץ.

## פתיחת החנות (`data/store.json`)
`ordersOpen: true` הוא המתג הראשי. הוא דורש `email`, `businessName`, `businessId`, `taxNote`, `warrantyMonths` ואמצעי תשלום:
- `paypalClientId` (עדיף): PayPal בתוך האתר, עם סכום נעול ואישור תשלום אוטומטי. זה מזהה ציבורי. את ה-Secret לא שמים כאן.
- `paypalMe`: קישור פשוט, כגיבוי.

FormSubmit שולח מייל אישור בפעם הראשונה, וצריך ללחוץ בו לפני שהזמנות מגיעות. כל עוד החנות סגורה, העמודים מסומנים `noindex`.
`gaId` מפעיל מדידה ב-Google Analytics.
