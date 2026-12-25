// דף הבית ודף המוצר
const P = {
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10.500 11v5M13.500 11v5',
  menu: 'M4 7h16M4 12h16M4 17h10', cart: 'M3 4h2.500l2.200 11h10.600l2-8H6.500M9 20h.01M17 20h.01', x: 'M6 6l12 12M18 6 6 18',
  phone: 'M8 3h8a1.500 1.500 0 0 1 1.500 1.500v15A1.500 1.500 0 0 1 16 21H8a1.500 1.500 0 0 1-1.500-1.500v-15A1.500 1.500 0 0 1 8 3zM11 18h2', screen: 'M3 6h18v10H3zM9 20h6M12 16v4', radio: 'M4 9h16v10H4zM7 9l9-5M8 14h.01M12 13h5M12 16h5', camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 16.500a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400z', rotate: 'M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5', plug: 'M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4',
  shield: 'M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM8.500 12l2.500 2.500 4.500-5', back: 'M9 7 4 12l5 5M4 12h11a5 5 0 0 1 0 10h-2', box: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8', chat: 'M4 5h16v11H11l-5 4v-4H4z',
  stand: 'M12 4v10M7 4h10M5 20l3-6h8l3 6z', cable: 'M7 3v6M5 9h4v4H5zM7 13v3a4 4 0 0 0 8 0V8a3 3 0 0 1 3-3h2', book: 'M4 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6z', sticker: 'M5 4h14v10l-5 6H5zM14 20v-6h5', arrow: 'M15 5l-7 7 7 7', arrow2: 'M9 5l7 7-7 7'
};

export const icon = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[k]}"/></svg>`;
export const logo = 'DASHLI';
const img = (b, n, alt, { w = 1400, h = 1400, eager, cls } = {}) => `<img${cls ? ` class="${cls}"` : ''} src="${b}media/${n}.webp" alt="${alt}" width="${w}" height="${h}"${eager ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"'}>`;
const still = (b, n, alt, cls) => img(b, n, alt, { w: 1600, h: 1200, cls });

const card = (c, p, b) => `<a class="card" href="${b}p/${p.id}/" data-cat="${p.category}"><span class="shot">${img(b, p.images[0], c.esc(p.name))}${p.soldOut ? '<span class="tag">אזל במלאי</span>' : ''}<span class="peek">${icon('arrow')}</span></span><span class="meta"><small>${c.esc(p.kind)}</small><span class="row"><b>${c.esc(p.name)}</b><b class="pr">${c.priced(p) ? c.priceText(p) : 'בקרוב'}</b></span><span class="sub">${c.esc(p.short)}</span></span></a>`;

const FAQ = [
  ['זה מסך או מעמד לטלפון?', 'מסך. בקופסה מגיע מסך שלם עם תושבת. הטלפון לא יושב עליו, אלא מתחבר אליו ומציג עליו את CarPlay או Android Auto.'],
  ['זה מתאים לרכב שלי?', 'המסך עומד על הדשבורד ומקבל חשמל מהרכב, אז לא צריך להחליף את הרדיו. צריך מקום יציב שלא חוסם את הכביש, ושקע חשמל זמין.'],
  ['איך הקול מגיע לרמקולים?', 'ב-Dashli Max וב-Dashli One יש רמקול מובנה, ואפשר להעביר את הקול לרמקולי הרכב בכבל AUX או בתדר FM. הקול לא עובר לרכב ב-Bluetooth.'],
  ['זה עובד בלי טלפון?', 'לא. CarPlay ו-Android Auto פועלים מהטלפון, והמסך מציג אותם ומאפשר לשלוט בהם.'],
  ['מצלמת הרוורס כלולה?', 'רק בגרסה "עם מצלמה" של Dashli Max ושל Dashli One. בוחרים אותה בעמוד המוצר.'],
  ['איך משלמים?', 'ב-PayPal. בשלב הזה אין דרך תשלום אחרת באתר.']
];
const faq = (c, b) => `<section class="faq" id="faq"><div class="box"><div><h2>שאלות נפוצות</h2><p>לא מצאתם תשובה? ${c.store.email ? `כתבו לנו: <a href="mailto:${c.store.email}">${c.store.email}</a>` : 'הכתובת שלנו תופיע כאן לפני פתיחת המכירה.'}</p></div><div>${FAQ.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}<details><summary>אפשר לבטל?</summary><p>כן, תוך 14 יום מקבלת המוצר. <a href="${b}info/#cancel">כל הפרטים</a></p></details></div></div></section>`;
const trust = (c, car = true) => `<section class="trust"><ul class="wrap"><li>${icon('shield')}<b>תשלום ב-PayPal</b><span>פרטי הכרטיס לא מגיעים אלינו</span></li><li>${icon('back')}<b>14 יום לביטול</b><span>מיום קבלת המוצר</span></li>${car ? `<li>${icon('radio')}<b>בלי להחליף רדיו</b><span>המסך נפרד מהמערכת של הרכב</span></li>` : ''}${c.store.email ? `<li>${icon('chat')}<b>שירות בעברית</b><span>במייל</span></li>` : `<li>${icon('chat')}<b>הכול בעברית</b><span>האתר, הטפסים והמחירים בשקלים</span></li>`}</ul></section>`;
const setup = b => `<section class="setup" id="setup"><div class="wrap"><h2>מתקינים לבד, <em>בלי לפרק כלום</em></h2><div class="steps" tabindex="0" role="group" aria-label="שלבי ההתקנה">${[['mount', 'מצמידים את המסך לדשבורד', 'במקום יציב, נמוך מקו הראייה לכביש.'], ['car-day', 'מחברים את המסך לחשמל', 'מהשקע של הרכב.'], ['connect', 'מחברים את הטלפון למסך', 'מגדירים פעם אחת. אחר כך הטלפון נשאר בכיס, ו-CarPlay או Android Auto עולים על המסך.']].map(([i, t, s], k) => `<figure>${still(b, i, '')}<figcaption><b>${k + 1}. ${t}</b>${s}</figcaption></figure>`).join('')}</div></div></section>`;

export const home = (c, b) => {
  const max = c.products.find(p => p.id === 'max'), cars = c.products.filter(p => p.category === 'car');
  const spec = (p, k) => p.specs.find(s => s[0] === k)?.[1];
  return `<section class="scene" data-scene><div class="stick"><picture><source media="(max-width:900px) and (orientation:portrait)" srcset="${b}media/phone-poster.webp" width="900" height="1200"><img src="${b}media/desk-poster.webp" alt="הדמיה: Dashli Max על דשבורד של רכב, מציג ניווט" width="1600" height="900" fetchpriority="high"></picture><canvas aria-hidden="true"></canvas>
<span class="tag">הדמיה</span><div class="pin"><div class="caps"><div class="cap one"><p class="kick"><bdi>Dashli Max</bdi>, מסך <bdi>10.26 אינץ'</bdi></p><h1>CarPlay בכל רכב.<br><span>גם בישן שלכם.</span></h1><p>מסך שלם שמצמידים לדשבורד. הטלפון נשאר בכיס, והרדיו נשאר במקום.</p></div>
<div class="cap two" aria-hidden="true"><h2>הדרך מול העיניים.</h2><p>ניווט ומוזיקה זה לצד זה, על מסך אחד.</p></div>
<div class="cap three" aria-hidden="true"><h2>נכנסים לרוורס? <span>רואים מה מאחור.</span></h2><p>המצלמה כלולה רק בגרסה שעולה ${c.nis(max.variants.find(v => v.id === 'cam').price)}.</p></div></div>
<div class="go"><a class="btn light" href="${b}p/max/" data-ev="hero_cta">לצפייה במסך</a><strong>${c.priceText(max)}</strong></div></div><div class="beats" aria-hidden="true"><i></i><i></i><i></i></div></div></section>
<section class="products" id="products"><div class="wrap"><h2>המוצרים שלנו</h2><div class="tabs" role="group" aria-label="סינון מוצרים"><button type="button" data-filter="" aria-pressed="true">הכול</button>${c.categories.map(k => `<button type="button" data-filter="${k.id}" aria-pressed="false">${c.esc(k.name)}</button>`).join('')}</div><div class="cards">${c.products.map(p => card(c, p, b)).join('')}</div></div></section>
<section class="story"><div class="wrap"><figure>${img(b, 'max-phone', 'הדמיה: Dashli Max, ולידו טלפון רגיל להשוואת גודל', { w: 1600, h: 1600 })}<figcaption><span>המסך של <bdi>Dashli</bdi></span><span>הטלפון שלכם</span></figcaption></figure><div><h2>המסך על הדשבורד. <em>הטלפון בכיס.</em></h2><p>Dashli הוא מסך שלם עם תושבת משלו. הטלפון רק מתחבר אליו, והמפה והמוזיקה עולות על המסך.</p></div></div></section>
<section class="night">${still(b, 'car-night', 'הדמיה: המסך ברכב בלילה')}<div class="wrap"><h2>יום או לילה, <em>המסך איתכם</em></h2><p>מגדירים יעד לפני שיוצאים, והעיניים נשארות על הכביש.</p></div></section>
<section class="compare" id="compare"><div class="wrap"><h2>איזה מסך <em>מתאים לכם?</em></h2><div class="tableWrap"><table><thead><tr><td></td>${cars.map(p => `<th scope="col"><a href="${b}p/${p.id}/">${img(b, p.images[0], '')}<span>${c.esc(p.name)}</span></a></th>`).join('')}</tr></thead><tbody>
${[['גודל', p => spec(p, 'גודל מסך')], ['כיוון', p => p.id === 'turn' ? 'לגובה ולרוחב' : 'לרוחב'], ['עם מצלמת רוורס', p => p.variants?.some(v => v.id === 'cam') ? c.nis(p.variants.find(v => v.id === 'cam').price) : 'אין'], ['מחיר', p => `<b>${c.priceText(p)}</b>${p.soldOut ? '<br>אזל במלאי' : ''}`]].map(([t, f]) => `<tr><th scope="row">${t}</th>${cars.map(p => `<td>${f(p) || ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div></section>
${setup(b)}${faq(c, b)}${trust(c)}`;
};

const BOX = [[/מתאם/, 'plug'], [/מגן/, 'shield'], [/כבל/, 'cable'], [/תושבת/, 'stand'], [/מדריך/, 'book'], [/מדבקה/, 'sticker'], [/מצלמ/, 'camera'], [/מסך/, 'screen']];
export const product = (c, p, b) => {
  const first = p.variants?.[0], isMax = p.id === 'max', carScreen = p.category === 'car';
  const button = extra => c.buyable(p) ? `<button class="btn${extra}" type="button" data-add>הוספה לסל</button>` : `<button class="btn${extra}" type="button" disabled>${p.soldOut ? 'אזל במלאי' : 'נפתח להזמנות בקרוב'}</button>`;
  return `<div class="wrap pdp" data-product="${p.id}"><div class="gal"><div class="main">${img(b, p.images[0], `הדמיה: ${c.esc(p.name)}`, { eager: true }).replace('<img', '<img data-main')}<span class="tag">הדמיה</span></div>${p.images.length > 1 ? `<div class="thumbs">${p.images.map((s, i) => `<button type="button" data-img="${b}media/${s}.webp" aria-current="${!i}" aria-label="תמונה ${i + 1}">${img(b, s, '')}</button>`).join('')}</div>` : ''}</div>
<div class="buy"><p class="kick">${c.esc(p.kind)}</p><h1>${c.esc(p.name)}</h1><p>${c.esc(p.about)}</p>${c.priced(p) ? `<div class="price" data-price>${c.nis(c.priceOf(p, first))}</div>` : ''}
${p.chips?.length ? `<ul class="chips">${p.chips.map(([i, t]) => `<li>${icon(i)}${c.esc(t)}</li>`).join('')}</ul>` : ''}
${p.variants ? `<fieldset class="opts"><legend>${c.esc(p.variantLabel || 'גודל')}</legend>${p.variants.map((v, i) => `<label><input type="radio" name="v" value="${v.id}"${i ? '' : ' checked'}${p.variantImages?.[v.id] ? ` data-pic="${b}media/${p.variantImages[v.id]}.webp"` : ` data-pic="${b}media/${p.images[0]}.webp"`}><span>${c.esc(v.name)}<b>${c.nis(c.priceOf(p, v))}</b></span></label>`).join('')}</fieldset>` : ''}
${button(' full')}${p.note ? `<p class="mind">${c.esc(p.note)}</p>` : ''}
<ul class="mini"><li>${icon('shield')}תשלום ב-PayPal</li><li>${icon('back')}14 יום לביטול</li><li>${icon('box')}${p.soldOut ? 'אזל במלאי' : p.verified ? c.shipText(p) : p.shipEstimate ? `משלוח: ${c.esc(p.shipEstimate)}` : 'זמן משלוח יפורסם'}</li></ul>
${p.verified ? '' : '<p class="soft">המחיר והמפרט עשויים להשתנות עד פתיחת המכירה.</p>'}</div></div>
${isMax ? `<section class="bento"><div class="wrap"><div class="txt"><h2>משדרגים את הרכב <em>בלי מוסך</em></h2><p>מסך רחב שמראה מפה ומוזיקה יחד, עם CarPlay ו-Android Auto בכבל או באלחוט.</p></div><figure class="tall">${still(b, 'car-day', 'הדמיה: המסך על הדשבורד')}<figcaption><b>10.26 אינץ'</b>מפה ומוזיקה זו לצד זו</figcaption></figure><figure class="low">${still(b, 'rear', 'הדמיה: המסך במצב רוורס')}<figcaption><b>רואים מה מאחור</b>בגרסה עם מצלמה</figcaption></figure><figure class="lite">${img(b, 'max-2', 'הדמיה: המסך מהצד')}<figcaption><b>רגל אחת, בלי ברגים</b>מתייצב על הדשבורד</figcaption></figure></div></section>` : ''}
${isMax ? setup(b) : ''}
${p.specs.length || p.box.length ? `<section class="info"><div class="wrap">${p.specs.length ? `<div><h2>מפרט</h2><table class="specs">${p.specs.map(([k, v]) => `<tr><th scope="row">${c.esc(k)}</th><td>${c.esc(v)}</td></tr>`).join('')}${p.audio.length ? `<tr><th scope="row">קול</th><td>${p.audio.map(a => c.SOUND[a]).join(', ')}</td></tr>` : ''}</table></div>` : ''}${p.box.length ? `<div class="inbox"><h2>מה בקופסה</h2><ul>${p.box.map(x => `<li><span>${icon((BOX.find(([r]) => r.test(x)) || [0, 'box'])[1])}</span>${c.esc(x)}</li>`).join('')}</ul></div>` : ''}</div></section>` : ''}
<section class="products more"><div class="wrap"><h2>עוד מוצרים</h2><div class="cards">${c.products.filter(x => x.id !== p.id).sort((x, y) => (y.category === p.category) - (x.category === p.category)).slice(0, 4).map(x => card(c, x, b)).join('')}</div></div></section>
${carScreen ? faq(c, b) : ''}${trust(c, carScreen)}${c.priced(p) && !p.soldOut ? `<div class="buybar"><span><b>${c.esc(p.name)}</b><span data-price>${c.nis(c.priceOf(p, first))}</span></span>${button('')}</div>` : ''}`;
};
