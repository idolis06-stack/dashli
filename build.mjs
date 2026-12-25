// בונה את האתר לתיקיית docs. הרצה: node build.mjs [--catalog קובץ] [--store קובץ] [--out תיקייה]
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { art, scene, mark } from './src/art.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const store = JSON.parse(readFileSync(arg('store', 'data/store.json')));
const { categories, products: all } = JSON.parse(readFileSync(arg('catalog', 'data/catalog.json')));
// מוצר עם hidden: true לא מופיע בשום מקום, כולל כאפשרות בתוספות שמתאימות לו
const hidden = new Set(all.filter(p => p.hidden).map(p => p.id));
const products = all.filter(p => !p.hidden).map(p => ({ ...p, goesWith: p.goesWith.filter(g => !hidden.has(g)), ...(p.variants ? { variants: p.variants.filter(v => !hidden.has(v.id)) } : {}) }));
const out = arg('out', 'docs');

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
if (store.ordersOpen) {
  for (const k of ['email', 'businessName', 'businessId', 'taxNote', 'warrantyMonths']) if (!store[k]) errors.push(`אי אפשר לפתוח הזמנות בלי ${k}`);
  if (!store.paypalClientId && !store.paypalMe) errors.push('אי אפשר לפתוח הזמנות בלי PayPal');
  if (!products.some(p => p.orders)) errors.push('ordersOpen דלוק, אבל אין אף מוצר עם orders: true');
}
if (errors.length) { console.error('הבנייה נעצרה:\n- ' + errors.join('\n- ')); process.exit(1); }

/* ---- עזרים ---- */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nis = n => '₪' + n.toLocaleString('en-US');
const buyable = p => store.ordersOpen && p.orders && p.verified;
const minPrice = p => Math.min(...(p.variants || [null]).map(v => priceOf(p, v)));
const manyPrices = p => new Set((p.variants || []).map(v => priceOf(p, v))).size > 1;
const priceText = p => priced(p) ? (manyPrices(p) ? 'מ-' : '') + nis(minPrice(p)) : '';
const shipText = p => `${p.ship.min} עד ${p.ship.max} ימי עסקים`;
const pic = (p, base) => p.images.length ? `<img src="${base}${p.images[0]}" alt="${esc(p.name)}" loading="lazy">` : art(p);
const mail = store.email ? `<a href="mailto:${store.email}">${store.email}</a>` : 'הכתובת תפורסם כאן לפני פתיחת המכירה';

const assets = { 'style.css': readFileSync('src/style.css', 'utf8'), 'app.js': readFileSync('src/app.js', 'utf8') };
assets['data.js'] = 'window.SHOP=' + JSON.stringify({
  name: store.name, open: store.ordersOpen, email: store.email, paypalClientId: store.paypalClientId, paypalMe: store.paypalMe, gaId: store.gaId,
  products: Object.fromEntries(products.map(p => [p.id, { name: p.name, buyable: buyable(p), price: p.price, variants: p.variants, ship: p.ship }]))
}).replace(/</g, '\\u003c') + ';';
const hash = createHash('sha256').update(Object.values(assets).join('')).digest('hex').slice(0, 8);

const page = ({ path, title, desc, body, ld }) => {
  const base = path ? '../'.repeat(path.split('/').filter(Boolean).length) : '';
  const html = `<!doctype html>
<html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${store.siteUrl}${path}">${store.ordersOpen ? '' : '<meta name="robots" content="noindex">'}
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:locale" content="he_IL"><meta name="theme-color" content="#F3F5F2">
<link rel="icon" href="${base}favicon.svg" type="image/svg+xml"><link rel="preload" href="${base}fonts/secular-one-hebrew-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${base}style.css?v=${hash}"><script src="${base}data.js?v=${hash}" defer></script><script src="${base}app.js?v=${hash}" defer></script>
${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}</head><body>
<a class="skip" href="#main">דילוג לתוכן</a>
<header class="top"><div class="wrap"><a class="logo" href="${base || './'}">${mark}dashli</a>
<nav aria-label="ראשי"><a href="${base}#car">מסכים לרכב</a><a href="${base}#moto">לאופנוע</a><a href="${base}#addons">תוספות</a><a href="${base}#fit">התאמה לרכב</a><a href="${base}#faq">שאלות</a></nav>
<button class="cartBtn" type="button" data-cart>סל (<span data-count>0</span>)</button></div></header>
<main id="main">${body(base)}</main>
<footer><div class="wrap"><div class="cols"><div><a class="logo" href="${base || './'}">${mark}dashli</a><p class="note">יצירת קשר: ${mail}</p></div>
<div class="links"><a href="${base}info/#shipping">משלוחים</a><a href="${base}info/#cancel">ביטולים והחזרות</a><a href="${base}cancel/">ביטול עסקה</a><a href="${base}info/#terms">תקנון</a><a href="${base}info/#privacy">פרטיות</a><a href="${base}info/#a11y">נגישות</a></div></div>
<p class="fine">${store.businessName ? `האתר מופעל על ידי ${esc(store.businessName)}${store.businessId ? `, מספר עוסק ${esc(store.businessId)}` : ''}. ` : ''}CarPlay הוא סימן מסחר של Apple Inc.&rlm; ו-Android Auto הוא סימן מסחר של Google LLC.&rlm; ${store.name} היא חנות עצמאית ואינה קשורה לחברות האלה. האיורים באתר הם להמחשה.</p></div></footer>
<dialog class="cart" aria-label="סל הקניות"><div class="hd"><h2 style="font-size:24px" data-title>הסל</h2><button class="x" type="button" data-close aria-label="סגירה">×</button></div><div class="bd"></div><div class="ft"></div></dialog>
</body></html>`;
  mkdirSync(join(out, path), { recursive: true });
  writeFileSync(join(out, path, 'index.html'), html);
};

const card = (p, base) => `<a class="card" href="${base}p/${p.id}/"><span class="pic">${pic(p, base)}</span><span class="in"><h3>${esc(p.name)}</h3><span>${esc(p.short)}</span><span class="pr">${priced(p) ? priceText(p) : '<span class="pending">המחיר יפורסם בקרוב</span>'}</span></span></a>`;
const inCat = id => products.filter(p => p.category === id);
const ARROW = '<svg viewBox="0 0 30 30" aria-hidden="true"><path d="M26 15H5m9-10L4 15l10 10" fill="none" stroke="#fff" stroke-width="4"/></svg>';
const faq = [
  ['זה מתאים לכל רכב?', 'מסך נייד עומד על הדשבורד ומקבל חשמל מהרכב, אז אין צורך להחליף את הרדיו. צריך לבדוק שלושה דברים: מקום יציב שלא חוסם את שדה הראייה, שקע חשמל זמין, ודרך להעביר את הקול לרמקולים. אפשר לבדוק את הקול בחלק "איך תשמעו את זה ברכב?" למעלה.'],
  ['הקול עובר לרכב ב-Bluetooth?', 'ב-Dashli Max לא. אפשר לשמוע ברמקול של המסך, לחבר כבל AUX או לכוון את הרדיו לתדר FM שהמסך משדר בו.'],
  ['צריך להחליף את הרדיו?', 'לא. המסך נפרד מהרדיו המקורי, והרדיו נשאר במקום.'],
  ['זה עובד בלי טלפון?', 'CarPlay ו-Android Auto פועלים מהטלפון. המסך מציג אותם ומאפשר לשלוט בהם, אבל הטלפון צריך להיות ברכב.'],
  ['מה ההבדל בין המסכים?', 'בעיקר הגודל: Dashli One הוא 7 אינץ\', Max הוא 10.26, ו-Turn הוא מסך 8 אינץ\' שמסתובב. את One ואת Max יש גם עם מצלמת רוורס. המפרט המלא יופיע בעמוד המוצר כשהדגם יעלה למכירה.'],
  ['איך משלמים?', 'ב-PayPal. בשלב הזה אין דרך תשלום אחרת באתר.'],
  ['אפשר לבטל?', 'כן, תוך 14 יום מקבלת המוצר. כל הפרטים בעמוד <a href="info/#cancel">ביטולים והחזרות</a>.']
];

page({
  path: '', title: 'Dashli | מסך נייד לרכב, עם CarPlay ו-Android Auto', desc: 'מסך נייד שמוסיפים לרכב בלי להחליף את הרדיו. ניווט, מוזיקה ושיחות מהטלפון.',
  body: b => `
<div class="hero"><div class="heroText"><h1>הרכב נשאר. המסך מתחדש.</h1><p>מסך נייד שמניחים על הדשבורד ומחברים לטלפון. ניווט, מוזיקה ושיחות <span class="nb">ב-CarPlay</span> או <span class="nb">ב-Android Auto</span>, בלי להחליף את הרדיו.</p>
<a class="btn" href="#car" data-ev="hero_cta">${inCat('car').some(priced) ? `לבחירת מסך, מ-${nis(Math.min(...inCat('car').filter(priced).map(minPrice)))}` : 'לכל המסכים'}</a></div>
<div class="stage" data-show="nav">${scene()}<span class="tagArt">איור להמחשה</span><div class="tabs" role="group" aria-label="מה מוצג על המסך"><button type="button" data-tab="off" aria-pressed="false">בלי</button><button type="button" data-tab="nav" aria-pressed="true">ניווט</button><button type="button" data-tab="music" aria-pressed="false">מוזיקה</button><button type="button" data-tab="call" aria-pressed="false">שיחה</button></div></div></div>
<section id="signs" style="padding-bottom:0"><div class="wrap"><nav class="signs" aria-label="קטגוריות">${categories.map(c => `<a class="sign" href="#${c.id}"><span><b>${esc(c.name)}</b>${ARROW}<small>${esc(c.line)}</small></span></a>`).join('')}</nav></div></section>
<section id="car"><div class="wrap"><h2>איזה מסך מתאים לרכב שלכם?</h2><p class="lead">כולם עומדים על הדשבורד ומציגים את מה שבטלפון. ההבדל העיקרי הוא בגודל.</p><div class="grid screens">${inCat('car').map(p => card(p, b)).join('')}</div></div></section>
<section class="band"><div class="wrap split"><div><h2>מהקופסה לנסיעה</h2><p class="lead">בלי לפרק את הדשבורד ובלי לנתק את הרדיו המקורי.</p></div><ol class="steps"><li><h3>מניחים</h3><p>בוחרים מקום יציב על הדשבורד, נמוך מקו הראייה לכביש.</p></li><li><h3>מחברים לחשמל</h3><p>מהשקע של הרכב.</p></li><li><h3>מצמידים את הטלפון</h3><p>פעם אחת, דרך הגדרות הטלפון. משם CarPlay או Android Auto מופיעים על המסך.</p></li></ol></div></section>
<section id="fit"><div class="wrap"><h2>איך תשמעו את זה ברכב?</h2><p class="lead">ב-Dashli Max הקול יוצא מהרמקול של המסך, או עובר לרמקולי הרכב ב-AUX או ב-FM. הוא לא עובר לרכב ב-Bluetooth. בדגמים האחרים חיבורי הקול יופיעו בעמוד המוצר. סמנו מה יש ברדיו שלכם.</p><div class="split" style="margin-top:28px"><form class="fit">
${[['aux', 'יש כניסת AUX (שקע אוזניות עגול)?'], ['fm', 'יש רדיו FM שעובד?']].map(([k, q]) => `<fieldset><legend>${q}</legend><div class="row">${[['y', 'יש'], ['n', 'אין'], ['u', 'לא יודעים']].map(([v, t]) => `<label class="pick"><input type="radio" name="${k}" value="${v}"><span>${t}</span></label>`).join('')}</div></fieldset>`).join('')}</form>
<div class="result" aria-live="polite" data-result><h3>עוד לא סימנתם</h3><p>ענו על שתי השאלות ונגיד איך הקול יגיע לרמקולים.</p></div></div></div></section>
<section id="moto" class="band"><div class="wrap split" style="align-items:center"><div><h2>גם על שני גלגלים</h2><p class="lead">מסך לאופנוע ולקטנוע, ב-5 או ב-7 אינץ'.</p></div>${inCat('moto').map(p => card(p, b)).join('')}</div></section>
<section id="addons"><div class="wrap"><h2>תוספות</h2><p class="lead">רוצים מצלמת רוורס? את Dashli One ואת Dashli Max אפשר לבחור יחד עם מצלמה.</p><div class="grid pair">${inCat('addons').map(p => card(p, b)).join('')}</div></div></section>
<section id="road" style="padding-top:0"><div class="wrap"><h2>ציוד לדרך</h2><div class="grid pair">${inCat('road').map(p => card(p, b)).join('')}</div></div></section>
<section class="safe"><div class="wrap"><h2>העיניים על הכביש</h2><p>מצמידים את הטלפון ומגדירים יעד לפני שיוצאים. את המסך מניחים כך שלא יסתיר את הכביש, ובנסיעה לא צופים בו בסרטונים.</p></div></section>
<section id="faq"><div class="wrap split"><h2>שאלות נפוצות</h2><div>${faq.map(([q, a]) => `<details><summary>${q}</summary><div>${a}</div></details>`).join('')}</div></div></section>`
});

rmSync(join(out, 'p'), { recursive: true, force: true });
for (const p of products) page({
  path: `p/${p.id}/`, title: `${p.name} | Dashli`, desc: `${p.kind}. ${p.short}`,
  ld: buyable(p) ? { '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: p.about, ...(p.images.length ? { image: p.images.map(i => store.siteUrl + i) } : {}), offers: (p.variants || [null]).map(v => ({ '@type': 'Offer', priceCurrency: 'ILS', price: priceOf(p, v), availability: 'https://schema.org/InStock', url: `${store.siteUrl}p/${p.id}/` })) } : null,
  body: b => `<div class="wrap"><p class="crumb"><a href="${b}#${p.category}">${esc(categories.find(c => c.id === p.category).name)}</a></p><div class="pdp" data-product="${p.id}">
<div><div class="pic big">${p.images.length ? `<img data-main src="${b}${p.images[0]}" alt="${esc(p.name)}">` : art(p) + '<span class="tagArt">איור להמחשה</span>'}</div>${p.images.length > 1 ? `<div class="thumbs">${p.images.map((s, i) => `<button type="button" data-img="${b}${s}" aria-current="${!i}" aria-label="תמונה ${i + 1}"><img src="${b}${s}" alt=""></button>`).join('')}</div>` : ''}</div>
<div><p class="note">${esc(p.kind)}</p><h1>${esc(p.name)}</h1><p style="margin-top:12px">${esc(p.about)}</p><div class="buy">
${priced(p) ? `<div class="price" data-price>${nis(priceOf(p, p.variants?.[0]))}</div>` : ''}
${p.variants ? `<fieldset class="opts"><legend>${esc(p.variantLabel || 'גודל')}</legend><div class="row">${p.variants.map((v, i) => `<label class="pick"><input type="radio" name="v" value="${v.id}"${i ? '' : ' checked'}><span>${esc(v.name)}</span></label>`).join('')}</div></fieldset>` : ''}
${buyable(p) ? '<button class="btn full" type="button" data-add>הוספה לסל</button>' : `<button class="btn full" type="button" disabled>עוד לא נפתח למכירה</button>`}
<p class="note">${p.verified ? `משלוח: ${shipText(p)}.` : priced(p) ? 'המחיר והמפרט עשויים להשתנות עד פתיחת המכירה. זמן המשלוח יפורסם לפניה.' : 'המחיר, המפרט המלא וזמן המשלוח יפורסמו לפני פתיחת המכירה.'}</p>${p.note ? `<p class="mind">${esc(p.note)}</p>` : ''}</div>
<div style="margin-top:22px">${p.specs.length ? `<details open><summary>מפרט</summary><div><table class="specs">${p.specs.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}${p.audio.length ? `<tr><td>קול</td><td>${p.audio.map(a => SOUND[a]).join(', ')}</td></tr>` : ''}</table></div></details>` : ''}
${p.box.length ? `<details><summary>מה בקופסה</summary><div><ul>${p.box.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div></details>` : ''}
<details><summary>ביטולים והחזרות</summary><div>אפשר לבטל תוך 14 יום מקבלת המוצר. <a href="${b}info/#cancel">כל הפרטים</a></div></details></div>
${p.goesWith.length ? `<h2 style="font-size:24px;margin:30px 0 10px">מתחבר יחד</h2><ul class="withit">${p.goesWith.map(g => products.find(x => x.id === g)).map(g => `<li><a href="${b}p/${g.id}/">${pic(g, b)}<span>${esc(g.name)}${priced(g) ? ` · ${priceText(g)}` : ''}</span></a></li>`).join('')}</ul>` : ''}
</div></div></div>${buyable(p) ? `<div class="buybar"><b data-price>${nis(priceOf(p, p.variants?.[0]))}</b><button class="btn" type="button" data-add>הוספה לסל</button></div>` : ''}`
});

page({
  path: 'info/', title: 'משלוחים, ביטולים ותקנון | Dashli', desc: 'משלוחים, ביטול עסקה, תקנון, פרטיות ונגישות.',
  body: b => `<div class="wrap prose"><h1>מידע לקונים</h1>
<h2 id="shipping">משלוחים</h2><p>זמן המשלוח שונה ממוצר למוצר ומופיע בעמוד של כל מוצר לפני ההזמנה. חלק מהמוצרים עשויים להישלח מחוץ לישראל.${store.taxNote ? ' ' + esc(store.taxNote) : ''}</p>
<h2 id="cancel">ביטולים והחזרות</h2><p>אפשר לבטל עסקה תוך 14 יום מקבלת המוצר או מקבלת מסמך עם פרטי העסקה, לפי המאוחר מביניהם. מבטלים דרך <a href="${b}cancel/">טופס ביטול עסקה</a> או בכל פנייה אלינו.</p><ul><li>בביטול שלא בגלל תקלה או טעות שלנו אפשר לגבות דמי ביטול של 5% ממחיר המוצר או 100 ₪, הנמוך מביניהם, ומשלוח ההחזרה הוא על הקונה.</li><li>אם המוצר פגום, לא תואם לתיאור או לא הגיע בזמן, אין דמי ביטול וההחזרה על חשבוננו.</li><li>הכסף מוחזר תוך 14 יום מקבלת הודעת הביטול.</li><li>אזרחים ותיקים, אנשים עם מוגבלות ועולים חדשים זכאים לתקופת ביטול של ארבעה חודשים כשהעסקה כללה שיחה עם נציג, כולל בצ'אט.</li></ul>
${store.warrantyMonths ? `<h2 id="warranty">אחריות</h2><p>${store.warrantyMonths} חודשי אחריות על תקלות במוצר.</p>` : ''}
<h2 id="terms">תקנון</h2><p>הקנייה באתר כפופה לחוק הגנת הצרכן. המחירים בשקלים. אם נפלה טעות במחיר או שהמוצר אזל, נודיע לכם ונחזיר את מלוא הסכום אם כבר שולם. האחריות לשימוש במסך בזמן נהיגה, לפי חוקי התנועה, היא על הנהג.</p>
<h2 id="privacy">פרטיות</h2><p>בהזמנה אנחנו מבקשים שם, טלפון, מייל וכתובת, כדי לטפל בהזמנה ולשלוח אותה. הפרטים מועברים לספק ששולח את המוצר ולחברת המשלוחים, וייתכן שהם מחוץ לישראל, ול-FormSubmit, השירות שמעביר אלינו את טופס ההזמנה. התשלום נעשה ב-PayPal, ופרטי הכרטיס לא מגיעים אלינו.</p><p>הסל ופרטי המשלוח נשמרים בדפדפן שלכם כדי שלא תצטרכו להקליד שוב.${store.gaId ? ' אנחנו מודדים שימוש באתר עם Google Analytics, בלי לשלוח אליו שם, טלפון, מייל או כתובת.' : ''} כדי לעיין בפרטים שלכם, לתקן או למחוק אותם, פנו אלינו: ${mail}.</p>
<h2 id="a11y">נגישות</h2><p>האתר בנוי לשימוש במקלדת ובקורא מסך, עם ניגודיות גבוהה וטקסט שאפשר להגדיל. לא נעשתה לו עדיין בדיקת נגישות חיצונית. נתקלתם בבעיה? פנו אלינו: ${mail}.</p></div>`
});
page({
  path: 'cancel/', title: 'ביטול עסקה | Dashli', desc: 'טופס לביטול עסקה.',
  body: () => `<div class="wrap prose"><h1>ביטול עסקה</h1><p>מלאו את הפרטים ונחזור אליכם במייל עם אישור.</p>${store.email ? `<form class="form" data-cancel style="margin-top:24px;max-width:460px" novalidate><label>מספר הזמנה<input name="order" required></label><label>שם מלא<input name="name" autocomplete="name" required></label><label>מייל או טלפון<input name="contact" required></label><label>סיבה (לא חובה)<textarea name="reason" rows="3"></textarea></label><p class="err" role="alert"></p><button class="btn">שליחת בקשת ביטול</button></form>` : '<p>הטופס ייפתח יחד עם פתיחת המכירה. עדיין אי אפשר להזמין באתר.</p>'}</div>`
});

rmSync(join(out, 'fonts'), { recursive: true, force: true });
cpSync('src/fonts', join(out, 'fonts'), { recursive: true });
for (const [f, s] of Object.entries(assets)) writeFileSync(join(out, f), s);
writeFileSync(join(out, 'favicon.svg'), mark.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"').replace('0 0 40 28', '0 -6 40 40'));
writeFileSync(join(out, '.nojekyll'), '');
writeFileSync(join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['', ...products.map(p => `p/${p.id}/`), 'info/'].map(u => `<url><loc>${store.siteUrl}${u}</loc></url>`).join('')}</urlset>`);
console.log(`נבנו ${products.length + 3} עמודים ב-${out}. מאומתים: ${products.filter(p => p.verified).length}. פתוחים להזמנה: ${products.filter(buyable).length}.`);
