// בונה את האתר לתיקיית docs. הרצה: node build.mjs [--catalog קובץ] [--store קובץ] [--out תיקייה]
import { readFileSync, readdirSync, writeFileSync, mkdirSync, cpSync, rmSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { home, product, icon, logo, favicon } from './src/templates.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const store = JSON.parse(readFileSync(arg('store', 'data/store.json')));
const { categories: allCategories, products: all } = JSON.parse(readFileSync(arg('catalog', 'data/catalog.json')));
// מוצר עם hidden: true לא מופיע בשום מקום, כולל כאפשרות בתוספות שמתאימות לו
const hidden = new Set(all.filter(p => p.hidden).map(p => p.id));
const products = all.filter(p => !p.hidden).map(p => ({ ...p, goesWith: p.goesWith.filter(g => !hidden.has(g)), ...(p.variants ? { variants: p.variants.filter(v => !hidden.has(v.id) && !v.hidden) } : {}) }))
  .map(p => p.variants?.length === 1 ? { ...p, price: p.variants[0].price, variants: undefined } : p); // נשארה גרסה אחת: אין מה לבחור
const categories = allCategories.filter(k => products.some(p => p.category === k.id)); // קטגוריה שכל מוצריה מוסתרים לא מוצגת
const out = arg('out', 'docs'), media = arg('media', 'media');
const SCENE = JSON.parse(readFileSync('data/scene.json'));

const SOUND = { speaker: 'רמקול במסך', aux: 'כבל AUX', fm: 'תדר FM', bluetooth: 'Bluetooth' };

/* ---- בדיקות: עדיף שהבנייה תיכשל מאשר שיתפרסם פרט לא נכון ---- */
const errors = [];
const isPrice = n => Number.isFinite(n) && n > 0;
const priceOf = (p, v) => v?.price ?? p.price;
const priced = p => (p.variants || [null]).every(v => isPrice(priceOf(p, v)));
const ids = new Set(products.map(p => p.id));
if (ids.size !== products.length) errors.push('יש שני מוצרים עם אותו id');
for (const p of products) {
  const bad = m => errors.push(`${p.id}: ${m}`);
  if (!categories.some(c => c.id === p.category)) bad('קטגוריה לא קיימת');
  for (const k of ['supplier', 'supplierUrl', 'cost', 'margin', 'compareAt', 'oldPrice']) if (k in p) bad(`השדה ${k} אסור: הריפו ציבורי, ואין מחירי "לפני"`);
  for (const g of p.goesWith) if (!ids.has(g)) bad(`goesWith מצביע על מוצר שלא קיים: ${g}`);
  if (p.warranty !== undefined && p.warranty !== null && !(Number.isInteger(p.warranty) && p.warranty > 0)) bad('warranty הוא מספר חודשים, או null כשהספק לא מציין');
  if (p.orders && p.warranty === undefined) bad('אי אפשר לפתוח הזמנות בלי warranty: מספר חודשים, או null למוצר בלי תקופת אחריות');
  for (const [k, t] of [['maker', 'יצרן'], ['origin', 'ארץ ייצור']]) if (p.orders && !p[k]) bad(`אי אפשר לפתוח הזמנות בלי ${k} (${t}): הוא חובה במסמך לקונה`);
  if (p.orders && !p.verified) bad('אי אפשר לפתוח הזמנות למוצר לא מאומת');
  if (p.orders && p.needsApproval && !p.approval) bad('מוצר אלחוטי: כדי לפתוח הזמנות צריך למלא approval עם מספר האישור או הפניה לתשובת משרד התקשורת');
  if (p.verified) {
    if (!priced(p)) bad('מאומת, אבל חסר מחיר');
    if (!(p.ship?.min > 0 && p.ship?.max >= p.ship.min)) bad('מאומת, אבל חסר זמן משלוח');
    if (!p.specs.length) bad('מאומת, אבל חסר מפרט');
    if (!p.box.length) bad('מאומת, אבל חסר מה בקופסה');
  } else if (p.ship) bad('יש זמן משלוח בלי verified: true');
  for (const a of p.audio) if (!(a in SOUND)) bad(`חיבור קול לא מוכר: ${a}`);
}
// תמונה שחסרה עוצרת את הבנייה, כדי שלא יעלה לאוויר ריבוע ריק
const shareOf = id => existsSync(join(media, `share-${id}.jpg`)) ? `share-${id}` : 'share-max';
if (!existsSync(join(media, 'share-max.jpg'))) errors.push(`חסרה תמונת שיתוף: ${media}/share-max.jpg`);
const needed = [...products.flatMap(p => [...p.images, ...(p.photo ? [p.photo[0]] : []), ...Object.values(p.variantImages || {})]), ...SCENE.stills, 'desk-poster', 'phone-poster'];
for (const m of new Set(needed)) if (!existsSync(join(media, m + '.webp'))) errors.push(`חסרה תמונה: ${media}/${m}.webp`);
if (store.ordersOpen) {
  for (const k of ['email', 'businessName', 'businessId', 'businessAddress', 'taxNote']) if (!store[k]) errors.push(`אי אפשר לפתוח הזמנות בלי ${k}`);
  if (!store.paypalClientId && !store.paypalMe) errors.push('אי אפשר לפתוח הזמנות בלי PayPal');
  if (!products.some(p => p.orders)) errors.push('ordersOpen דלוק, אבל אין אף מוצר עם orders: true');
}
if (errors.length) { console.error('הבנייה נעצרה:\n- ' + errors.join('\n- ')); process.exit(1); }

/* ---- עזרים ---- */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nis = n => '₪' + n.toLocaleString('en-US');
const buyable = p => store.ordersOpen && p.orders && p.verified && !p.soldOut;
const minPrice = p => Math.min(...(p.variants || [null]).map(v => priceOf(p, v)));
const manyPrices = p => new Set((p.variants || []).map(v => priceOf(p, v))).size > 1;
const priceText = p => priced(p) ? (manyPrices(p) ? 'מ-' : '') + nis(minPrice(p)) : '';
const shipText = p => `${p.ship.min} עד ${p.ship.max} ימי עסקים`;
const mail = store.email ? `<a href="mailto:${store.email}">${store.email}</a>` : 'הכתובת תפורסם כאן לפני פתיחת המכירה';

const months = n => n === 12 ? 'שנה' : `${n} חודשים`;
const WARRANTY = n => `${months(n)}, לפי הספק`;
const warranty = `<p>${products.filter(p => p.warranty).map(p => `ל-${esc(p.name)}: ${WARRANTY(p.warranty)}. `).join('')}בכל מוצר, גם בלי תקופת אחריות, הזכויות לפי החוק במקרה של פגם נשמרות.</p><p>משהו לא עובד? כתבו לנו: ${mail}.</p>`;
// פרטי העסק מוצגים בעמוד המידע, בשלב התשלום ובמסמך לקונה. כל פרט שהוזן מוצג, גם כששם העסק זהה לשם החנות
const business = [store.businessName, store.businessId && `מספר עוסק ${store.businessId}`, store.businessAddress].filter(Boolean).join(', ');
const CANCEL = `אפשר לבטל בטופס באתר${store.email ? ` או במייל ${store.email}` : ''}. בהודעה כותבים שם ומספר זהות.`;
// גרסת הפתיח לפי תוכן הקבצים: השמות קבועים, והכתובת משתנה כשמחליפים פריימים, כדי שהדפדפן לא יערבב ישן וחדש
const sceneV = (() => { const h = createHash('sha256'); for (const f of ['desk-poster.webp', 'phone-poster.webp', ...['desk', 'phone'].flatMap(d => existsSync(join(media, d)) ? readdirSync(join(media, d)).sort().map(f => `${d}/${f}`) : [])]) h.update(readFileSync(join(media, f))); return h.digest('hex').slice(0, 8); })();
const assets = { 'style.css': readFileSync('src/style.css', 'utf8'), 'app.js': readFileSync('src/app.js', 'utf8') };
assets['data.js'] = 'window.SHOP=' + JSON.stringify({
  name: store.name, open: store.ordersOpen, icons: Object.fromEntries(['cart', 'trash', 'shield', 'back'].map(k => [k, icon(k)])), scene: { desk: SCENE.desk, phone: SCENE.phone, v: sceneV }, email: store.email, paypalClientId: store.paypalClientId, paypalMe: store.paypalMe, paypalName: store.paypalName, business, taxNote: store.taxNote, cancel: CANCEL, siteUrl: store.siteUrl, gaId: store.gaId,
  products: Object.fromEntries(products.map(p => [p.id, { name: p.name, buyable: buyable(p), soldOut: p.soldOut, pics: { '': p.images[0], ...p.variantImages }, price: p.price, variants: p.variants, ship: p.ship, ...(buyable(p) ? { maker: p.maker, origin: p.origin, warranty: p.warranty ? WARRANTY(p.warranty) : '', specs: p.specs } : {}) }]))
}).replace(/</g, '\\u003c') + ';';
const hash = createHash('sha256').update(Object.values(assets).join('')).digest('hex').slice(0, 8);

const NAV = base => `<a href="${base}#products">מוצרים</a><a href="${base}#setup">התקנה</a><a href="${base}#compare">השוואה</a><a href="${base}#faq">שאלות</a>`;
const ctx = { store, categories, products, esc, nis, buyable, priced, priceOf, priceText, minPrice, shipText, WARRANTY, CANCEL, sceneV, SOUND };

const page = ({ path, title, desc, body, ld, share = 'share-max', file, root }) => {
  const base = root ? '/' : path ? '../'.repeat(path.split('/').filter(Boolean).length) : '';
  const html = `<!doctype html>
<html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
${file ? '' : `<link rel="canonical" href="${store.siteUrl}${path}">`}${store.ordersOpen && !file ? '' : '<meta name="robots" content="noindex">'}
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:locale" content="he_IL"><meta property="og:type" content="website"><meta property="og:site_name" content="${store.name}"><meta property="og:url" content="${store.siteUrl}${path}"><meta property="og:image" content="${store.siteUrl}media/${share}.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#000000">
<link rel="icon" href="${base}favicon.svg" type="image/svg+xml"><link rel="preload" href="${base}fonts/rubik-hebrew-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${base}style.css?v=${hash}"><script src="${base}data.js?v=${hash}" defer></script><script src="${base}app.js?v=${hash}" defer></script>
${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}</head><body>
<a class="skip" href="#main">דילוג לתוכן</a>
<aside class="bar" aria-label="הודעה">${store.ordersOpen ? '<bdi>תשלום ב-PayPal</bdi> <i></i> <bdi>14 יום לביטול</bdi>' : 'החנות נפתחת להזמנות בקרוב'}</aside>
<div class="sheet"><div class="dust" aria-hidden="true"><canvas></canvas></div><header class="top"><details class="menu"><summary aria-label="תפריט">${icon('menu')}</summary><nav aria-label="תפריט נייד">${NAV(base)}</nav></details><nav class="wide" aria-label="ראשי">${NAV(base)}</nav><a class="logo" href="${base || './'}">${logo}</a><button class="cartBtn" type="button" data-cart aria-label="סל הקניות">${icon('cart')}<span data-count>0</span></button></header>
<main id="main">${body(base)}</main></div>
<footer><div class="wrap"><div class="cols"><div><a class="logo" href="${base || './'}">${logo}</a><p>מסכים וגאדג'טים לרכב.</p><p>יצירת קשר: ${mail}</p></div>
<nav aria-label="מוצרים"><h2>מוצרים</h2>${categories.map(c => `<a href="${base}#products" data-goto="${c.id}">${esc(c.name)}</a>`).join('')}</nav>
<nav aria-label="מידע"><h2>מידע</h2><a href="${base}info/#about">מי אנחנו</a><a href="${base}info/#shipping">משלוחים</a><a href="${base}info/#cancel">ביטולים והחזרות</a><a href="${base}info/#warranty">אחריות</a><a href="${base}cancel/">ביטול עסקה</a><a href="${base}info/#terms">תקנון</a><a href="${base}info/#privacy">פרטיות</a><a href="${base}info/#a11y">נגישות</a></nav></div>
<p class="fine">תמונות המוצר והסצנות באתר הן הדמיות מחשב, חלקן בעזרת AI, והתוכן על המסכים להמחשה. CarPlay הוא סימן מסחר של <bdi>Apple Inc.</bdi> ו-Android Auto הוא סימן מסחר של <bdi>Google LLC</bdi>. ${store.name} היא חנות עצמאית ואינה קשורה לחברות האלה.</p></div></footer>
<dialog class="cart" aria-label="סל הקניות"><div class="hd"><h2><span data-title tabindex="-1">הסל</span><i class="pill" data-pill hidden></i></h2><button class="x" type="button" data-close aria-label="סגירה">${icon('x')}</button></div><ol class="prog" data-prog hidden><li>סל</li><li>משלוח</li><li>תשלום</li></ol><div class="bd"></div><div class="ft"></div></dialog>
</body></html>`;
  mkdirSync(join(out, path), { recursive: true });
  writeFileSync(join(out, path, file || 'index.html'), html);
};

page({ path: '', title: 'Dashli | מסך נייד לרכב, עם CarPlay ו-Android Auto', desc: 'מסך נייד שמוסיפים לרכב בלי להחליף את הרדיו. ניווט, מוזיקה ושיחות מהטלפון.', body: b => home(ctx, b) });

page({ path: '', file: '404.html', root: true, title: 'העמוד לא נמצא | Dashli', desc: 'העמוד לא נמצא.', body: b => `<div class="wrap prose"><h1>העמוד לא נמצא</h1><p>אולי הקישור ישן, או שנפלה בו טעות.</p><p style="margin-top:26px"><a class="btn" href="${b}#products">לכל המוצרים</a></p></div>` });

rmSync(join(out, 'p'), { recursive: true, force: true });
for (const p of products) page({
  path: `p/${p.id}/`, share: shareOf(p.id), title: `${p.name} | Dashli`, desc: `${p.kind}. ${p.short}`,
  ld: buyable(p) ? { '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: p.about, image: p.images.map(i => `${store.siteUrl}media/${i}.webp`), offers: (p.variants || [null]).map(v => ({ '@type': 'Offer', priceCurrency: 'ILS', price: priceOf(p, v), availability: 'https://schema.org/InStock', url: `${store.siteUrl}p/${p.id}/` })) } : null,
  body: b => product(ctx, p, b)
});

page({
  path: 'info/', title: 'משלוחים, ביטולים ותקנון | Dashli', desc: 'משלוחים, ביטול עסקה, תקנון, פרטיות ונגישות.',
  body: b => `<div class="wrap prose"><h1>מידע לקונים</h1>
<h2 id="about">מי אנחנו</h2><p>${store.name} היא חנות אינטרנט בעברית למסכים וגאדג'טים לרכב. אנחנו לא היצרן: אנחנו בוחרים את המוצרים, והם נשלחים אליכם מהספק. ${business && business !== store.name ? `פרטי העסק: ${esc(business)}.` : ''} יצירת קשר: ${mail}.</p>
<h2 id="shipping">משלוחים</h2><p>המוצרים נשלחים מחוץ לישראל. למסכים ולרוב התוספות המשלוח לוקח כ-2 עד 3 שבועות, ולמתנע כ-3 עד 6 שבועות. אלה הערכות לפי הספקים, והזמן של כל מוצר מופיע בעמוד שלו לפני ההזמנה.</p><p>${store.taxNote ? esc(store.taxNote) : 'לפני פתיחת המכירה נכתוב כאן מי משלם מסי יבוא, אם יחולו.'}</p>
<h2 id="cancel">ביטולים והחזרות</h2><p>אפשר לבטל עסקה תוך 14 יום מקבלת המוצר או מקבלת מסמך עם פרטי העסקה, לפי המאוחר מביניהם. מבטלים דרך <a href="${b}cancel/">טופס ביטול עסקה</a> או בכל פנייה אלינו.</p><ul><li>בביטול שלא בגלל תקלה או טעות שלנו אפשר לגבות דמי ביטול של 5% ממחיר המוצר או 100 ₪, הנמוך מביניהם, ומשלוח ההחזרה הוא על הקונה.</li><li>אם המוצר פגום, לא תואם לתיאור או לא הגיע בזמן, אין דמי ביטול וההחזרה על חשבוננו.</li><li>הכסף, כולל דמי המשלוח ששילמתם בהזמנה, מוחזר תוך 14 יום מקבלת הודעת הביטול, בניכוי דמי הביטול אם יש.</li><li>אזרחים ותיקים, אנשים עם מוגבלות ועולים חדשים זכאים לתקופת ביטול של ארבעה חודשים כשהעסקה כללה שיחה עם נציג, כולל בצ'אט.</li></ul>
<h2 id="warranty">אחריות</h2>${warranty}
<h2 id="terms">תקנון</h2><p>הקנייה באתר כפופה לחוק הגנת הצרכן. המחירים בשקלים. אם נפלה טעות במחיר או שהמוצר אזל, נודיע לכם ונחזיר את מלוא הסכום אם כבר שולם. בזמן נסיעה מותר להציג לנהג ניווט, ואסור לצפות בווידאו. יש לפעול לפי חוקי התנועה.</p>
<h2 id="privacy">פרטיות</h2><p>בהזמנה אנחנו מבקשים שם, טלפון, מייל וכתובת, כדי לטפל בהזמנה ולשלוח אותה. אין חובה בחוק למסור אותם, אבל בלעדיהם אי אפשר לשלוח. בטופס ביטול עסקה אפשר לציין גם מספר זהות. הפרטים מההזמנה מועברים לספק ששולח את המוצר ולחברת המשלוחים, וייתכן שהם מחוץ לישראל, ול-FormSubmit, השירות שמעביר אלינו את טופס ההזמנה ואת טופס הביטול. התשלום נעשה ב-PayPal, ופרטי הכרטיס לא מגיעים אלינו.</p><p>הסל ופרטי המשלוח נשמרים בדפדפן שלכם כדי שלא תצטרכו להקליד שוב.${store.gaId ? ' אנחנו מודדים שימוש באתר עם Google Analytics, בלי לשלוח אליו שם, טלפון, מייל, כתובת או מספר זהות.' : ''} כדי לעיין בפרטים שלכם, לתקן או למחוק אותם, פנו אלינו: ${mail}.</p><p><button class="btn ghost" type="button" data-forget>מחיקת הפרטים מהמכשיר הזה</button> <span data-forgot role="status"></span></p>
<h2 id="a11y">נגישות</h2><p>האתר בנוי לשימוש במקלדת ובקורא מסך, עם ניגודיות גבוהה וטקסט שאפשר להגדיל. לא נעשתה לו עדיין בדיקת נגישות חיצונית. נתקלתם בבעיה? פנו אלינו: ${mail}.</p></div>`
});
page({
  path: 'cancel/', title: 'ביטול עסקה | Dashli', desc: 'טופס לביטול עסקה.',
  body: () => `<div class="wrap prose"><h1>ביטול עסקה</h1>${store.email && store.ordersOpen ? `<p>מלאו את הפרטים ונחזור אליכם במייל עם אישור.</p><form class="form" data-cancel style="margin-top:24px;max-width:460px" novalidate><label>מספר הזמנה (אם יש)<input name="order"></label><label>שם מלא<input name="name" autocomplete="name" required></label><label>מייל או טלפון<input name="contact" required></label><label>מספר זהות (לא חובה)<input name="idn" inputmode="numeric" maxlength="9" autocomplete="off" aria-describedby="idWhy"></label><p class="note" id="idWhy">החוק מבקש לציין אותו בהודעת ביטול.</p><label>סיבה (לא חובה)<textarea name="reason" rows="3"></textarea></label><p class="err" role="alert"></p><button class="btn">שליחת בקשת ביטול</button></form>` : `<p>הטופס ייפתח יחד עם פתיחת המכירה. עדיין אי אפשר להזמין באתר.</p>${store.email ? `<p>לשאלות: ${mail}</p>` : ''}`}</div>`
});

// החנות לא נפתחת אם פרטי העסק לא מופיעים בפועל בעמוד המידע
if (store.ordersOpen) { const info = readFileSync(join(out, 'info/index.html'), 'utf8'); for (const k of ['businessName', 'businessId', 'businessAddress']) if (!info.includes(esc(store[k]))) { console.error(`הבנייה נעצרה: ${k} לא מופיע בעמוד המידע`); process.exit(1); } }

rmSync(join(out, 'fonts'), { recursive: true, force: true });
cpSync('src/fonts', join(out, 'fonts'), { recursive: true });
for (const [f, s] of Object.entries(assets)) writeFileSync(join(out, f), s);
writeFileSync(join(out, 'favicon.svg'), favicon);
rmSync(join(out, 'media'), { recursive: true, force: true });
cpSync(media, join(out, 'media'), { recursive: true });
writeFileSync(join(out, '.nojekyll'), '');
writeFileSync(join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['', ...products.map(p => `p/${p.id}/`), 'info/'].map(u => `<url><loc>${store.siteUrl}${u}</loc></url>`).join('')}</urlset>`);
console.log(`נבנו ${products.length + 3} עמודים ב-${out}. מאומתים: ${products.filter(p => p.verified).length}. פתוחים להזמנה: ${products.filter(buyable).length}.`);
