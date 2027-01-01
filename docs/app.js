'use strict';
(() => {
const S = window.SHOP; S.root = document.currentScript.src.replace(/app\.js.*$/, '');
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const nis = n => '₪' + n.toLocaleString('en-US');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// ערך פגום, או מסוג אחר מברירת המחדל, מוחלף בברירת המחדל
const read = (k, d) => { if (k in memo) return memo[k]; try { const v = JSON.parse(localStorage.getItem('dashli-' + k)) ?? d; return typeof v === typeof d && Array.isArray(v) === Array.isArray(d) ? v : d; } catch { return d; } };
const memo = {}; // כשהדפדפן חוסם אחסון, הנתונים נשמרים בזיכרון עד סוף הביקור
const write = (k, v) => { try { localStorage.setItem('dashli-' + k, JSON.stringify(v)); delete memo[k]; } catch { memo[k] = v; } };
const session = { get: k => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch {} }, del: k => { try { sessionStorage.removeItem(k); } catch {} } };

/* ---- מדידה: כל שלב במשפך. לא נשלחים פרטים אישיים ---- */
window.dataLayer = window.dataLayer || [];
function gtag() { dataLayer.push(arguments); }
if (S.gaId && !/^(localhost|127\.)/.test(location.hostname)) { // בדיקות מקומיות לא נספרות
  gtag('js', new Date()); gtag('config', S.gaId);
  document.head.append(Object.assign(document.createElement('script'), { async: true, src: 'https://www.googletagmanager.com/gtag/js?id=' + S.gaId }));
}
const ev = (name, data = {}) => gtag('event', name, { transport_type: 'beacon', ...data });
const loadedAs = document.prerendering ? 'prerender' : document.visibilityState;
ev('load_state', { state: loadedAs });
let seen = false;
const onVisible = () => { if (!seen && document.visibilityState === 'visible' && !document.prerendering) { seen = true; ev('page_visible', { was: loadedAs, after_ms: Math.round(performance.now()) }); } };
onVisible(); document.addEventListener('visibilitychange', onVisible); document.addEventListener('prerenderingchange', onVisible);
{ let s = 0; const t = setInterval(() => { if (document.visibilityState !== 'visible') return; s++; if ([5, 15, 30, 60].includes(s)) ev('time_on_page', { seconds: s }); if (s > 59) clearInterval(t); }, 1000); } // רק שניות שבהן הדף גלוי
const depth = new Set();
addEventListener('scroll', () => { const h = document.documentElement, pc = (scrollY + innerHeight) / h.scrollHeight * 100; [25, 50, 75, 90].forEach(t => { if (pc >= t && !depth.has(t)) { depth.add(t); ev('scroll_depth', { percent: t }); } }); }, { passive: true });
const params = new URLSearchParams(location.search), utm = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'].filter(k => params.has(k)).map(k => `${k}=${params.get(k)}`).join(' ');
if (utm) write('source', utm);
// אילו אזורים בדף באמת נראו: לפחות שנייה על המסך, פעם אחת לכל אזור
{
  const timers = new Map(), nameOfSection = el => el.id || el.classList[0];
  const io = new IntersectionObserver(es => es.forEach(({ target: t, isIntersecting }) => {
    clearTimeout(timers.get(t));
    if (isIntersecting) timers.set(t, setTimeout(() => { if (document.visibilityState !== 'visible') return; io.unobserve(t); ev('section_view', { section: nameOfSection(t) }); }, 1000));
  }), { rootMargin: '-35% 0px -35% 0px' }); // האזור הגיע למרכז המסך
  $$('main section').forEach(el => io.observe(el));
}
// לחיצות. שם הקישור נלקח מהטקסט של האתר, לא ממה שהגולש מקליד
document.addEventListener('click', e => {
  const card = e.target.closest('.card'), link = e.target.closest('header nav a, footer a, .compare a, .how'), off = e.target.closest('.btn[aria-disabled]');
  if (card) { const id = card.getAttribute('href').split('/').at(-2), p = S.products[id]; ev('select_item', { item_list_name: card.closest('.more') ? 'more' : 'home', items: [{ item_id: id, item_name: p?.name }] }); }
  else if (link) ev('nav_click', { section: link.closest('header') ? 'header' : link.closest('footer') ? 'footer' : 'page', link_text: link.textContent.trim().slice(0, 60) });
  else if (off) { const id = $('[data-product]').dataset.product; ev('buy_interest', { state: S.products[id].soldOut ? 'sold_out' : 'closed', items: [{ item_id: id, item_name: S.products[id].name, item_variant: $('[name=v]:checked')?.value }] }); }
});
$$('.faq details').forEach(d => d.addEventListener('toggle', () => { if (d.open) ev('faq_open', { question: $('summary', d).textContent.trim().slice(0, 90) }); }));

/* ---- עמוד הבית ---- */
$$('[data-ev]').forEach(b => b.addEventListener('click', () => ev(b.dataset.ev)));
$$('.menu a').forEach(a => a.addEventListener('click', () => { a.closest('details').open = false; }));
const filter = id => {
  $$('[data-filter]').forEach(x => x.setAttribute('aria-pressed', x.dataset.filter === id));
  $$('#products .card').forEach(c => { c.hidden = !!id && c.dataset.cat !== id; });
  const row = $('#products .cards'); if (row) row.scrollLeft = 0;
};
$$('[data-filter]').forEach(b => b.addEventListener('click', () => { filter(b.dataset.filter); ev('filter', { category: b.dataset.filter || 'all' }); }));
$$('[data-goto]').forEach(a => a.addEventListener('click', () => { if ($('[data-filter]')) filter(a.dataset.goto); else session.set('dashli-cat', a.dataset.goto); }));
if ($('[data-filter]') && session.get('dashli-cat')) { filter(session.get('dashli-cat')); session.del('dashli-cat'); }

/* ---- פתיח תלת מימד: פריימים שמתקדמים עם הגלילה.
   התמונה הראשונה מוצגת מיד. בלי פריימים, בחיבור איטי או בהעדפת פחות תנועה, נשארת תמונה אחת ודף רגיל ---- */
const scene = $('[data-scene]');
if (scene) {
  const narrow = matchMedia('(max-width:900px) and (orientation:portrait)'), net = navigator.connection;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches || net?.saveData || /2g|3g/.test(net?.effectiveType || '');
  let set = S.scene[narrow.matches ? 'phone' : 'desk'];
  // תמונה אחת עם הכותרת הראשונה
  const flat = () => { scene.classList.add('flat'); scene.dataset.step = '1'; scene.removeAttribute('data-late'); };
  if (calm || !set.count) flat();
  else {
    const canvas = $('canvas', scene), g = canvas.getContext('2d'); let frames = [];
    canvas.width = set.width; canvas.height = set.height;
    let drawn = -1, now = 0, goal = 0, raf = 0;
    const nearest = i => { for (let d = 0; d < set.count; d++) { if (frames[i - d]) return i - d; if (frames[i + d]) return i + d; } return -1; };
    const fit = () => { // object-fit: cover
      const r = canvas.clientWidth / canvas.clientHeight, f = set.width / set.height;
      canvas.width = r > f ? set.width : Math.round(set.height * r); canvas.height = r > f ? Math.round(set.width / r) : set.height; drawn = -1;
    };
    const paint = () => {
      now += (goal - now) * .3; if (Math.abs(goal - now) < .02) now = goal;
      const i = nearest(Math.round(now));
      if (i >= 0 && i !== drawn) { g.drawImage(frames[i], (canvas.width - set.width) / 2, (canvas.height - set.height) / 2); drawn = i; canvas.classList.add('on'); }
      raf = now === goal ? 0 : requestAnimationFrame(paint);
    };
    const kick = () => { raf ||= requestAnimationFrame(paint); };
    const track = () => {
      if (scene.classList.contains('flat')) return;
      const r = scene.getBoundingClientRect(), stick = $('.stick', scene), top = parseFloat(getComputedStyle(stick).top) || 0, p = Math.min(1, Math.max(0, (top - r.top) / (scene.offsetHeight - stick.offsetHeight)));
      goal = p * (set.count - 1); const st = p < .16 ? '1' : p < .345 ? '2' : '3'; // המסך עובר לרוורס ב-35% מהסצנה
      scene.toggleAttribute('data-late', p > .5);
      if (scene.dataset.step !== st) { scene.dataset.step = st; if (st !== '1') ev('scene_step', { step: +st }); }
      kick();
    };
    const scrolled = scrollY > 0 ? Promise.resolve() : new Promise(go => addEventListener('scroll', go, { passive: true, once: true }));
    const load = async () => { // קודם כל פריים שמיני. את הרווחים ממלאים רק כשמתחילים לגלול, כדי לא להוריד הכול למי שלא גלל
      const steps = [8, 4, 2, 1].map((s, k, a) => Array.from({ length: Math.ceil(set.count / s) }, (_, i) => i * s).filter(i => !k || i % a[k - 1])), order = steps.shift(), rest = steps.flat();
      let failed = 0; const mine = set, own = frames; // אם הרוחב השתנה באמצע, הטעינה הזאת נעצרת
      const worker = async () => { for (let i; mine === set && (i = order.shift()) !== undefined;) { try { const im = new Image(); im.src = `${S.root}${mine.path}${String(i).padStart(3, '0')}.webp?v=${S.scene.v}`; await im.decode(); own[i] = im; if (mine !== set) return; if (i === 0) { fit(); track(); } else if (Math.abs(i - goal) < 5) { drawn = -1; kick(); } } catch { if (++failed > 6) { order.length = rest.length = 0; flat(); } } } };
      const run = () => Promise.all(Array.from({ length: 6 }, worker));
      await run(); await scrolled; order.push(...rest); await run();
    };
    scene.dataset.step = '1'; addEventListener('scroll', track, { passive: true }); addEventListener('resize', () => { fit(); track(); });
    // מעבר בין רוחב מחשב לטלפון (סיבוב מכשיר, שינוי חלון): מחליפים לסצנה שמתאימה
    narrow.addEventListener('change', () => { set = S.scene[narrow.matches ? 'phone' : 'desk']; frames = []; canvas.classList.remove('on'); fit(); track(); load(); });
    if (document.readyState === 'complete') load(); else addEventListener('load', load);
  }
}

/* ---- תנועה עדינה: תוכן שעולה כשמגיעים אליו, וחלקיקים בהירים על הרקע הלבן. בהעדפת פחות תנועה שניהם כבויים ---- */
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
if (!still) {
  // רק מה שמתחת לקצה המסך בטעינה, כדי ששום דבר שכבר נראה לא ייעלם
  const items = $$('main h2:not(.stick h2), .card, .steps figure, .bento figure, .story figure, .rev figure, .rev li, .story p, .night p, .compare table, .box details, .trust li, .specs tr, .inbox li').filter(el => el.getBoundingClientRect().top > innerHeight);
  const io = new IntersectionObserver(es => {
    es.filter(e => e.isIntersecting).forEach((e, i) => { e.target.style.setProperty('--d', Math.min(i, 5) * 70 + 'ms'); e.target.classList.replace('rv', 'in'); io.unobserve(e.target); });
  }, { rootMargin: '0px 3000px -7% 3000px' });
  items.forEach(el => { el.classList.add('rv'); io.observe(el); });
}
const dust = $('.dust canvas');
if (dust && !still && !navigator.connection?.saveData) {
  const g = dust.getContext('2d'), R = Math.random, mouse = { x: -999, y: -999 };
  let W, H, dots = [], last = 0, lastY = scrollY;
  const make = () => { const far = R() < .14; return { x: R() * W, y: R() * H, r: far ? 5 + R() * 9 : .8 + R() * 1.3, a: far ? .035 + R() * .03 : .13 + R() * .17, vx: (R() - .5) * 5, vy: -2 - R() * 6, k: far ? .05 : .1 + R() * .12, t: R() * 6.3, c: R() < .6 ? '30,107,255' : '70,84,110' }; };
  const size = () => {
    const w = innerWidth, h = innerHeight, d = Math.min(2, devicePixelRatio || 1);
    if (w === W && Math.abs(h - H) < 120) return; // סרגל הכתובת בטלפון משנה גובה בזמן גלילה
    W = w; H = h; dust.width = W * d; dust.height = H * d; dust.style.height = H + 'px'; g.setTransform(d, 0, 0, d, 0, 0);
    dots = Array.from({ length: Math.min(64, Math.round(W * H / 21000)) }, make);
  };
  const tick = now => {
    requestAnimationFrame(tick);
    if (now - last < 30) return;
    const dt = Math.min(.05, (now - last) / 1000), dy = scrollY - lastY; last = now; lastY = scrollY;
    if (document.hidden || $('dialog[open]') || (scene && scene.getBoundingClientRect().bottom > H)) return; // לא נראים, אז לא מציירים
    g.clearRect(0, 0, W, H);
    for (const p of dots) {
      p.t += dt; const mx = p.x - mouse.x, my = p.y - mouse.y, m = Math.hypot(mx, my), push = m < 110 ? (1 - m / 110) * 26 : 0;
      p.x += (p.vx + Math.sin(p.t * .5) * 3 + push * mx / (m || 1)) * dt; p.y += (p.vy + push * my / (m || 1)) * dt - dy * p.k;
      p.x = (p.x + W + 40) % (W + 40); p.y = ((p.y % (H + 40)) + H + 40) % (H + 40);
      g.fillStyle = `rgba(${p.c},${p.a * (.72 + .28 * Math.sin(p.t))})`; g.beginPath(); g.arc(p.x - 20, p.y - 20, p.r, 0, 6.3); g.fill();
    }
  };
  size(); addEventListener('resize', size); requestAnimationFrame(tick);
  if (matchMedia('(hover:hover)').matches) addEventListener('pointermove', e => { mouse.x = e.clientX + 20; mouse.y = e.clientY + 20; }, { passive: true });
}
const pulse = el => { if (!el || still) return; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); };

/* ---- סל ---- */
const variantOf = l => S.products[l.id].variants?.find(v => v.id === l.v);
const priceOf = l => variantOf(l)?.price ?? S.products[l.id].price;
const nameOf = l => S.products[l.id].name + (l.v ? `, ${variantOf(l).name}` : '');
const valid = l => S.products[l?.id]?.buyable && (!S.products[l.id].variants || variantOf(l)) && Number.isInteger(l.q) && l.q > 0 && l.q <= 10;
let cart = read('cart', []).filter(valid), step = 'cart', order = null;
const total = () => cart.reduce((s, l) => s + priceOf(l) * l.q, 0);
const ecom = () => ({ currency: 'ILS', value: total(), items: cart.map(l => ({ item_id: l.id, item_variant: l.v, item_name: nameOf(l), price: priceOf(l), quantity: l.q })) });
const save = () => { write('cart', cart); const n = cart.reduce((s, l) => s + l.q, 0); if ($('[data-count]').textContent !== String(n)) { $('[data-count]').textContent = n; pulse($('[data-count]')); } $('[data-cart]').toggleAttribute('data-empty', !n); $('[data-cart]').setAttribute('aria-label', `סל הקניות, ${n} פריטים`); };
save();
const dlg = $('dialog.cart'), body = $('.bd', dlg), foot = $('.ft', dlg);
const show = s => {
  const moving = dlg.open; step = s; render(); body.scrollTop = 0; body.classList.remove('enter'); void body.offsetWidth; body.classList.add('enter');
  if (moving) $('[data-title]').focus(); else { dlg.showModal(); if (!history.state?.cart) history.pushState({ cart: 1 }, ''); }
};
// כפתור "אחורה" של הטלפון: חוזר שלב בסל, ומהשלב הראשון סוגר אותו במקום לעזוב את הדף
addEventListener('popstate', () => { if (!dlg.open || history.state?.cart) return; const back = { form: 'cart', pay: 'form' }[step]; if (back) { history.pushState({ cart: 1 }, ''); show(back); } else dlg.close(); });
dlg.addEventListener('close', () => { if (history.state?.cart) history.back(); });
$('[data-cart]').addEventListener('click', () => { show('cart'); ev('view_cart', ecom()); });
$('[data-close]').addEventListener('click', () => dlg.close());
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

/* ---- עמוד מוצר ---- */
const pdp = $('[data-product]');
if (pdp) {
  const id = pdp.dataset.product, line = () => ({ id, v: $('[name=v]:checked', pdp)?.value, q: 1 });
  ev('view_item', { currency: 'ILS', value: priceOf(line()), items: [{ item_id: id, item_name: S.products[id].name, item_variant: line().v, price: priceOf(line()), quantity: 1 }] });
  const pic = src => { const m = $('[data-main]'); if (m.getAttribute('src') !== src) { m.src = src; m.alt = $(`[data-img="${src}"]`)?.dataset.alt || m.alt; if (!still) m.animate([{ opacity: 0, transform: 'scale(1.03)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.3,1)' }); } $$('[data-img]').forEach(x => x.setAttribute('aria-current', x.dataset.img === src)); };
  $$('[name=v]', pdp).forEach(r => r.addEventListener('change', () => { $$('[data-price]').forEach(x => { x.textContent = nis(priceOf(line())); pulse(x); }); pic(r.dataset.pic); const how = $('.how', pdp); if (how) how.hidden = r.value !== 'cam'; ev('select_variant', { items: [{ item_id: id, item_name: S.products[id].name, item_variant: r.value, price: priceOf(line()) }] }); }));
  $$('[data-img]').forEach(b => b.addEventListener('click', () => { pic(b.dataset.img); ev('view_image', { items: [{ item_id: id, item_name: S.products[id].name }] }); }));
  $$('[data-add]').forEach(b => b.addEventListener('click', () => {
    const l = line(), same = cart.find(x => x.id === l.id && x.v === l.v);
    if (same) same.q = Math.min(10, same.q + 1); else cart.push(l);
    save(); show('cart');
    ev('add_to_cart', { currency: 'ILS', value: priceOf(l), items: [{ item_id: id, item_variant: l.v, item_name: nameOf(l), price: priceOf(l), quantity: 1 }] });
  }));
  // הסרגל התחתון מופיע רק אחרי שעוברים את הכפתור הראשי, כדי שלא יכסה את הבחירות
  const main = $('.buy .btn'), bar = $('.buybar');
  if (main && bar) new IntersectionObserver(([e]) => bar.classList.toggle('on', !e.isIntersecting && e.boundingClientRect.top < 0)).observe(main);
}

/* ---- שליחת פרטי הזמנה: נשמרת בתור עד שהיא מצליחה ---- */
const wait = ms => new Promise(r => setTimeout(r, ms));
const post = async data => {
  const r = await fetch('https://formsubmit.co/ajax/' + S.email, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ _template: 'table', _captcha: 'false', ...data }) });
  const j = await r.json().catch(() => null);
  if (!r.ok || String(j?.success) !== 'true') throw new Error('send failed'); // רק אישור מפורש נחשב הצלחה
};
let flushing = null;
const flush = () => flushing ||= (async () => {
  for (const item of read('outbox', [])) for (let i = 0; i < 3; i++) {
    try { await post(item.data); write('outbox', read('outbox', []).filter(x => x.key !== item.key)); ev('order_details_sent', { order_id: item.id }); break; }
    catch { ev('order_details_failed', { order_id: item.id, attempt: i + 1 }); if (i < 2) await wait(1500 * 2 ** i); }
  }
})().finally(() => { flushing = null; });
const queue = async (id, status, data) => {
  const key = id + '/' + status;
  if (!read('sent', []).includes(key)) { write('outbox', [...read('outbox', []), { key, id, data }]); write('sent', [...read('sent', []), key].slice(-30)); }
  if (flushing) await flushing;
  await flush();
  return !read('outbox', []).some(x => x.key === key);
};
if (S.email) { flush(); addEventListener('online', flush); }
const details = (o, status) => ({
  _subject: `${status} ${o.id} · ${nis(o.total)}`, 'מצב': status, 'מספר הזמנה': o.id, 'סכום': nis(o.total), 'מוצרים': o.lines.join('\n'),
  'שם': o.to.name, 'טלפון': o.to.phone, 'מייל': o.to.email, 'רחוב': o.to.street, 'דירה': o.to.apt || '-', 'עיר': o.to.city, 'מיקוד': o.to.zip || '-', 'הערות': o.to.note || '-',
  'מזהה תשלום': o.paymentId || '-', 'מקור הגעה': read('source', '-'), 'מסמך לקונה': docOf(o).map(([k, v]) => `${k}: ${v}`).join('\n')
});

/* ---- המסמך לקונה: מוצג בתשלום ובסיום, וחלק מהמייל שמגיע לחנות. FormSubmit לא שולח עותק לקונה ב-ajax, אז לא כותבים שנשלח ---- */
const docOf = o => {
  const row = (k, v) => v ? [[k, v]] : [], each = f => [...new Set(o.items.map(l => { const p = S.products[l.id], v = f(p); return v ? `${p.name}: ${v}` : ''; }))].filter(Boolean).join('\n');
  return [
    ...row('העסק', S.business), ...row('יצירת קשר', S.email), ['מספר הזמנה', o.id], ['תאריך', o.date], ['מוצרים', o.lines.join('\n')],
    ...row('תכונות עיקריות', each(p => p.specs?.slice(0, 6).map(([k, v]) => `${k} ${v}`).join(', '))), ['סכום כולל', nis(o.total)], ['תשלום', 'תשלום אחד ב-PayPal'], ...row('מסי יבוא', S.taxNote),
    ['אספקה', each(p => `${p.ship.min} עד ${p.ship.max} ימי עסקים`) + `\nמשלוח לכתובת: ${[o.to.street, o.to.apt, o.to.city].filter(Boolean).join(', ')}`],
    ...row('יצרן', each(p => p.maker)), ...row('ארץ ייצור', each(p => p.origin)), ...row('אחריות', each(p => p.warranty)),
    ['ביטול עסקה', `תוך 14 יום מקבלת המוצר או מקבלת המסמך הזה, לפי המאוחר. ${S.cancel}`], ['תנאים נוספים', `${S.siteUrl}info/`]
  ];
};
const docRows = o => docOf(o).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v).replace(/\n/g, '<br>')}</dd>`).join('');
const docBox = o => `<details class="deal"><summary>מסמך עם פרטי העסקה</summary><dl>${docRows(o)}</dl><button class="btn ghost full" type="button" data-doc>שמירת המסמך</button></details>`;
body.addEventListener('click', e => {
  if (!e.target.closest('[data-doc]')) return;
  const html = `<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>הזמנה ${order.id}</title><style>body{font:16px/1.6 Arial,sans-serif;max-width:640px;margin:32px auto;padding:0 16px}dt{font-weight:700;margin-top:14px}dd{margin:0}</style><h1>פרטי העסקה, ${esc(S.name)}</h1><dl>${docRows(order)}</dl></html>`;
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([html], { type: 'text/html' })), download: `dashli-${order.id}.html` });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
});

/* ---- PayPal ---- */
let sdk;
const loadPaypal = () => sdk ||= new Promise((ok, no) => document.head.append(Object.assign(document.createElement('script'), { src: `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(S.paypalClientId)}&currency=ILS&locale=he_IL&intent=capture`, onload: ok, onerror: () => { sdk = null; no(new Error('paypal')); } })));
const payButtons = async () => {
  const o = order, box = $('#pp'), msg = $('#ppMsg');
  try { await loadPaypal(); } catch { msg.textContent = 'PayPal לא נטען. בדקו את החיבור לאינטרנט.'; box.innerHTML = '<button class="btn full" type="button">ניסיון נוסף</button>'; box.firstChild.onclick = () => show('pay'); return; }
  if (!box.isConnected) return;
  box.textContent = '';
  await window.paypal.Buttons({
    onClick: () => ev('add_payment_info', { payment_type: 'paypal', ...ecom() }),
    createOrder: (d, a) => a.order.create({
      purchase_units: [{ custom_id: o.id, description: `Dashli ${o.id}`, amount: { currency_code: 'ILS', value: o.total.toFixed(2) },
        shipping: { name: { full_name: o.to.name }, address: { address_line_1: o.to.street, address_line_2: o.to.apt || undefined, admin_area_2: o.to.city, postal_code: o.to.zip || undefined, country_code: 'IL' } } }],
      application_context: { shipping_preference: 'SET_PROVIDED_ADDRESS' }
    }),
    onApprove: async (d, a) => {
      const cap = (await a.order.capture()).purchase_units[0].payments.captures[0];
      o.paymentId = cap.id; o.paid = cap.status === 'COMPLETED';
      ev(o.paid ? 'purchase' : 'payment_pending', { transaction_id: o.id, ...ecom() });
      cart = []; save(); show('done');
      o.sent = await queue(o.id, 'paid', details(o, o.paid ? 'שולם' : 'תשלום בבדיקה')); if (step === 'done') render();
    },
    onCancel: () => { msg.textContent = 'התשלום בוטל. הסל נשמר.'; },
    onError: () => { ev('payment_error', { order_id: o.id }); msg.textContent = 'התשלום לא הושלם. אם קיבלתם אישור מ-PayPal, אל תשלמו שוב וכתבו לנו.'; }
  }).render(box);
};

/* ---- מסכי הסל ---- */
const FIELDS = [['name', 'שם מלא', 'name', 'text'], ['phone', 'טלפון נייד', 'tel', 'tel'], ['email', 'מייל', 'email', 'email'], ['street', 'רחוב ומספר בית', 'address-line1', 'text'], ['apt', 'דירה או קומה (לא חובה)', 'address-line2', 'text'], ['city', 'עיר', 'address-level2', 'text'], ['zip', 'מיקוד (לא חובה)', 'postal-code', 'text']];
const check = to => {
  if (!to.name) return ['name', 'חסר שם מלא.'];
  if (!/^(0|\+?972)\d{8,9}$/.test(to.phone.replace(/[\s-]/g, ''))) return ['phone', 'מספר הטלפון לא תקין. לדוגמה: 050-1234567.'];
  if (!/^\S+@\S+\.\S+$/.test(to.email)) return ['email', 'כתובת המייל לא תקינה.'];
  if (!to.street) return ['street', 'חסרים רחוב ומספר בית.'];
  if (!to.city) return ['city', 'חסרה עיר.'];
  if (to.zip && !/^\d{7}$/.test(to.zip)) return ['zip', 'מיקוד בישראל הוא 7 ספרות. אפשר גם להשאיר ריק.'];
};
const newId = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `D${p(d.getMonth() + 1)}${p(d.getDate())}-${Array.from(crypto.getRandomValues(new Uint8Array(4)), b => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 31]).join('')}`; };
const sumRow = () => `<div class="tot"><span>לתשלום</span><b>${nis(total())}</b></div>`;
const render = () => {
  $('[data-title]').textContent = { cart: 'הסל', form: 'פרטים למשלוח', pay: 'תשלום', done: 'ההזמנה התקבלה' }[step];
  const n = cart.reduce((s, l) => s + l.q, 0), at = ['cart', 'form', 'pay'].indexOf(step), pill = $('[data-pill]'), prog = $('[data-prog]');
  pill.hidden = step !== 'cart' || !n; pill.textContent = n === 1 ? 'מוצר אחד' : `${n} מוצרים`;
  prog.hidden = !n || at < 0; [...prog.children].forEach((li, i) => { li.className = i < at ? 'was' : ''; if (i === at) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
  if (step === 'done') {
    body.innerHTML = `<span class="orb ok"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg></span><p>תודה, ${esc(order.to.name)}.</p><p style="margin-top:10px">מספר ההזמנה: <b>${order.id}</b></p><p style="margin-top:10px">${order.paid ? 'התשלום עבר.' : 'התשלום נמצא בבדיקה ב-PayPal.'} ${order.sent === false ? `פרטי המשלוח עוד לא הגיעו אלינו. האתר ינסה שוב כשתחזרו אליו. ליתר ביטחון כתבו ל-${esc(S.email)} עם מספר ההזמנה.` : 'נכתוב לכם למייל כשהחבילה תצא.'}</p>${docBox(order)}`;
    foot.innerHTML = '<button class="btn full" type="button">סגירה</button>'; foot.firstChild.onclick = () => dlg.close(); return;
  }
  if (!cart.length) {
    body.innerHTML = `<div class="none"><span class="orb">${S.icons.cart}</span><h3>הסל עוד ריק</h3><p>${S.open ? 'מה שתוסיפו יחכה לכם כאן.' : 'החנות נפתחת להזמנות בקרוב. כשתוסיפו מוצר, הוא יחכה לכם כאן.'}</p></div>`;
    foot.innerHTML = '<button class="btn full" type="button">להמשיך לגלוש</button>'; foot.firstChild.onclick = () => dlg.close(); return;
  }
  if (step === 'cart') {
    body.innerHTML = `<ul class="lines">${cart.map((l, i) => { const p = S.products[l.id], v = variantOf(l); return `<li class="ln"><a class="th" href="${S.root}p/${l.id}/" tabindex="-1" aria-hidden="true">${p.pics[l.v] || p.pics[''] ? `<img src="${S.root}media/${p.pics[l.v] || p.pics['']}.webp" alt="">` : ''}</a><div class="nm"><b>${esc(p.name)}</b>${v ? `<span>${esc(v.name)}</span>` : ''}<small>מגיע תוך ${p.ship.min} עד ${p.ship.max} ימי עסקים</small></div><button type="button" class="rm" data-i="${i}" aria-label="הסרה: ${esc(nameOf(l))}">${S.icons.trash}</button><div class="qty"><button type="button" data-q="-1" data-i="${i}" aria-label="פחות">−</button><b>${l.q}</b><button type="button" data-q="1" data-i="${i}" aria-label="עוד" ${l.q > 9 ? 'disabled' : ''}>+</button></div><b class="lp">${nis(priceOf(l) * l.q)}</b></li>`; }).join('')}</ul>`;
    foot.innerHTML = sumRow() + `<button class="btn full" type="button">המשך לפרטי משלוח</button><ul class="safe"><li>${S.icons.shield}תשלום ב-PayPal</li><li>${S.icons.back}14 יום לביטול</li></ul>`;
    $('.btn', foot).onclick = () => { show('form'); ev('begin_checkout', ecom()); };
  } else if (step === 'form') {
    const to = read('address', {});
    body.innerHTML = `<form class="form" id="addr" novalidate>${FIELDS.map(([k, t, ac, ty]) => `<label>${t}<input name="${k}" type="${ty}" autocomplete="${ac}" value="${esc(to[k] || '')}"${k === 'zip' ? ' inputmode="numeric" maxlength="7"' : ''}></label>`).join('')}<label>הערות לשליח (לא חובה)<textarea name="note" rows="2">${esc(to.note || '')}</textarea></label><p class="note">הפרטים משמשים לטיפול בהזמנה ולמשלוח, ומועברים לספק ולחברת המשלוחים. אין חובה בחוק למסור אותם, אבל בלעדיהם אי אפשר לשלוח. עוד ב<a href="${$('footer a[href*="#privacy"]').getAttribute('href')}" target="_blank">עמוד הפרטיות</a>.</p><p class="err" role="alert"></p></form>`;
    foot.innerHTML = sumRow() + '<button class="btn full" form="addr">המשך לתשלום</button><button class="btn ghost full" type="button">חזרה לסל</button>';
    $('.ghost', foot).onclick = () => show('cart');
    $('#addr').onsubmit = e => {
      e.preventDefault();
      const f = e.target, to = Object.fromEntries([...new FormData(f)].map(([k, v]) => [k, v.trim()])), bad = check(to);
      $$('[aria-invalid]', f).forEach(x => x.removeAttribute('aria-invalid')); $('.err', f).textContent = bad ? bad[1] : '';
      if (bad) { f.elements[bad[0]].setAttribute('aria-invalid', 'true'); f.elements[bad[0]].focus(); ev('checkout_error', { field: bad[0] }); return; }
      write('address', to);
      const sig = JSON.stringify([cart, to]);
      if (order?.sig !== sig) order = { id: newId(), date: new Date().toLocaleDateString('he-IL'), items: cart.map(l => ({ ...l })), sig, to, total: total(), lines: cart.map(l => `${nameOf(l)}\u200f, כמות ${l.q}, ${nis(priceOf(l) * l.q)}`) };
      ev('add_shipping_info', ecom()); show('pay');
    };
  } else {
    body.innerHTML = `<p>הזמנה <b>${order.id}</b></p><p class="note">${order.lines.map(esc).join('<br>')}<br>${esc(order.to.name)}, ${esc(order.to.street)}, ${esc(order.to.city)}</p><div id="pp" style="margin-top:22px"><p class="note">טוען את PayPal</p></div><p class="err" id="ppMsg" role="alert" style="margin-top:10px"></p><p class="note" style="margin-top:14px">בתשלום אתם מאשרים את <a href="${$('footer a[href*="#terms"]').getAttribute('href')}" target="_blank">התקנון</a>.</p>${S.business ? `<p class="note" style="margin-top:14px">העסק: ${esc(S.business)}</p>` : ''}${docBox(order)}`;
    foot.innerHTML = sumRow() + '<button class="btn ghost full" type="button">חזרה לפרטים</button>'; $('.ghost', foot).onclick = () => show('form');
    if (S.paypalClientId) payButtons();
    else {
      const o = order;
      $('#pp').innerHTML = `<a class="btn full" target="_blank" rel="noopener" href="https://paypal.me/${encodeURIComponent(S.paypalMe)}/${o.total}ILS">תשלום ${nis(o.total)} ב-PayPal</a>${S.paypalName ? `<p class="note" style="margin-top:12px">בעמוד התשלום יופיע השם <bdi>${esc(S.paypalName)}</bdi>. זה החשבון שלנו ב-PayPal.</p>` : ''}<p class="note" id="sendState" style="margin-top:12px">שולחים את פרטי ההזמנה</p>`;
      $('#pp a').onclick = () => ev('add_payment_info', { payment_type: 'paypal_me', ...ecom() });
      queue(o.id, 'pending', details(o, 'ממתין לתשלום')).then(ok => { const s = $('#sendState'); if (s && order === o) s.textContent = ok ? `פרטי ההזמנה התקבלו. כתבו את המספר ${o.id} בהערה לתשלום.` : `פרטי ההזמנה עוד לא נשלחו, וננסה שוב. אם שילמתם, כתבו ל-${S.email} עם המספר ${o.id}.`; });
    }
  }
};
body.addEventListener('click', e => {
  const b = e.target.closest('[data-i]'); if (!b) return;
  const l = cart[+b.dataset.i], sel = b.dataset.q ? `[data-q="${b.dataset.q}"][data-i="${b.dataset.i}"]` : null;
  if (sel) l.q += +b.dataset.q; else l.q = 0;
  const gone = l.q < 1, row = b.closest('.ln');
  if (gone) { ev('remove_from_cart', { items: [{ item_id: l.id }] }); cart.splice(+b.dataset.i, 1); }
  const redraw = () => { render(); if (!cart.length) { body.classList.remove('enter'); void body.offsetWidth; body.classList.add('enter'); } else pulse($('.tot b', foot)); ((sel && $(sel, body)) || $('[data-close]')).focus(); };
  save();
  if (!gone || still) return redraw();
  body.inert = true; // השורה נסגרת, ורק אז מציירים מחדש
  row.animate([{ height: row.offsetHeight + 'px', opacity: 1 }, { height: 0, opacity: 0, paddingBlock: 0, marginBottom: '-12px', transform: 'translateX(-24px)' }], { duration: 260, easing: 'ease', fill: 'forwards' }).finished.finally(() => { body.inert = false; redraw(); });
});

/* ---- מחיקת הפרטים השמורים. הזמנה שעוד לא נשלחה אלינו נשארת, כדי שלא תלך לאיבוד ---- */
$('[data-forget]')?.addEventListener('click', () => { ['cart', 'address', 'source'].forEach(k => { delete memo[k]; try { localStorage.removeItem('dashli-' + k); } catch {} }); cart = []; save(); $('[data-forgot]').textContent = 'הפרטים נמחקו מהמכשיר הזה.'; });

/* ---- טופס ביטול ---- */
$('[data-cancel]')?.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, d = Object.fromEntries(new FormData(f)), err = $('.err', f), btn = $('button', f);
  if (!d.name.trim() || !d.contact.trim()) { err.textContent = 'צריך שם, ומייל או טלפון.'; return; }
  d.order = d.order.trim() || 'לא צוין';
  btn.disabled = true; err.textContent = '';
  try { await post({ _subject: `בקשת ביטול ${d.order}`, 'מספר הזמנה': d.order, 'שם': d.name, 'קשר': d.contact, 'מספר זהות': d.idn.trim() || 'לא צוין', 'סיבה': d.reason || '-' }); f.innerHTML = '<p><b>בקשת הביטול נשלחה.</b> נחזור אליכם עם אישור.</p>'; ev('cancel_request'); }
  catch { btn.disabled = false; err.textContent = `השליחה נכשלה. נסו שוב או כתבו ל-${S.email}.`; }
});
})();
