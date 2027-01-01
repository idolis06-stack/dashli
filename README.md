# Dashli

חנות סטטית בעברית למסכי CarPlay ניידים. בלי תלויות: Node בונה את `data/` ואת `src/` לתיקיית `docs/`, וממנה GitHub Pages מגיש.

```
node build.mjs        # בנייה
node test/e2e.mjs     # בדיקת קנייה מלאה מול PayPal ו-FormSubmit מדומים (צריך Playwright)
```

## עדכון מוצר (`data/catalog.json`)
- `verified`: רק אחרי שהדגם המדויק אומת אצל הספק. אז ממלאים `price`, `ship: {min, max}` בימי עסקים, `specs`, `box`, `audio` (`speaker` / `aux` / `fm` / `bluetooth`) ו-`images` (שם קובץ מתוך `media/`, בלי הסיומת). `variantImages` קובע איזו תמונה מוצגת לכל גרסה, ו-`chips` את ארבע התכונות עם האייקונים. מחיר (`price`, גם בתוך `variants`) ושורות `specs` שכבר ידועות אפשר לפרסם גם לפני כן, והעמוד יציין שהמחיר עשוי להשתנות. זמן משלוח רק עם `verified`. `note` הוא משפט שחייבים לראות לפני הקנייה.
- `orders`: המתג שפותח או סוגר הזמנות למוצר. במוצר עם `needsApproval` (משדר אלחוטית) חייבים גם `approval`, כלומר מספר האישור או הפניה לתשובת משרד התקשורת.
- `hidden: true`: מסתיר מוצר, או גרסה אחת בתוך `variants`, בלי למחוק. `soldOut: true`: המוצר מוצג עם "אזל במלאי" ואי אפשר להזמין אותו, גם כשההזמנות פתוחות. `warranty`: חודשי אחריות לפי הספק, או `null` למוצר בלי תקופה. `maker` ו-`origin`: יצרן וארץ ייצור, למסמך לקונה, בלי שם הספק. שלושתם חובה לפני `orders`. `shipEstimate`: טווח משוער לתצוגה, לפני שיש `ship` מאומת.
- `photo`: תמונה ותיאור שלה, שפותחת את הגלריה בעמוד המוצר בלבד. שם הקובץ מסתיים ב-`-road`. גם היא מסומנת "הדמיה".
- `sizes`: שם, רוחב וגובה בס"מ לפי היצרן. מציג בעמוד המוצר איור גודל מול טלפון רגיל, באותו קנה מידה.
- אין לשמור כאן ספקים או עלויות. הבנייה נכשלת אם הם נמצאים בקובץ.

## תמונות והדמיות
- כל התמונות ב-`media/` (webp). הבנייה נעצרת אם תמונה חסרה.
- תמונות מוצר, עם Blender כמודול Python (`pip install bpy pillow numpy`):
  `node render/ui/shoot.cjs /tmp/ui`, אחר כך `python render/products.py /tmp/ui /tmp/out 1200 56`, ובסוף `python render/post.py /tmp/out media 1200`.
- `images: []` מציג "תמונה בקרוב". עדיף על הדמיה שלא נראית כמו הדגם שנשלח. `imageAlts` מתאר כל תמונה.
- תמונות השיתוף (וואטסאפ, אינסטגרם): `python render/share.py media` אחרי כל החלפת תמונה.
- הפתיח בדף הבית מצייר פריימים לפי הגלילה: `media/desk/000.webp` והלאה למחשב, `media/phone/` לטלפון. הכמות והגודל ב-`data/scene.json`. עם `count: 0` מוצגת רק התמונה `desk-poster` או `phone-poster`.
- בדיקה עם תמונות ותיקייה אחרות: `node build.mjs --media X --out Y` ואז `MEDIA=X DOCS=Y node test/e2e.mjs`.

## פתיחת החנות (`data/store.json`)
`ordersOpen: true` הוא המתג הראשי. הוא דורש `email`, `businessName`, `businessId`, `businessAddress`, `taxNote` ואמצעי תשלום:
- `paypalClientId` (עדיף): PayPal בתוך האתר, עם סכום נעול ואישור תשלום אוטומטי. זה מזהה ציבורי. את ה-Secret לא שמים כאן.
- `paypalMe`: קישור פשוט. `paypalName`: השם שמופיע בחשבון, אם הוא שונה משם החנות. הקונה רואה הסבר לפני התשלום.

המסמך לקונה (פרטי העסקה) מוצג בתשלום ובסיום וניתן לשמירה, ומגיע גם בתוך מייל ההזמנה לחנות. FormSubmit לא שולח עותק אוטומטי לקונה בשליחת ajax, לכן צריך להעביר לו את המסמך ידנית במייל.

FormSubmit שולח מייל אישור בפעם הראשונה, וצריך ללחוץ בו לפני שהזמנות מגיעות. כל עוד החנות סגורה, העמודים מסומנים `noindex`.
`gaId` מפעיל מדידה ב-Google Analytics (לא נשלחת בהרצה מקומית).

## מה נמדד
- כניסה: `load_state` ו-`page_visible` (האם הדף באמת נראה או רק נטען ברקע), `time_on_page`, `scroll_depth`, `section_view` (אזור שהגיע למרכז המסך לשנייה), `scene_step`.
- לחיצות: `hero_cta`, `nav_click`, `filter`, `select_item`, `faq_open`, `view_image`, `select_variant`, `buy_interest` (לחיצה על כפתור קנייה סגור או "אזל").
- קנייה: `view_item`, `add_to_cart`, `view_cart`, `begin_checkout`, `add_shipping_info`, `checkout_error`, `add_payment_info`, `purchase`.
לא שולחים שם, טלפון, מייל או כתובת.
