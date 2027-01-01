// בדיקת קנייה מלאה מול שירותים מדומים. הרצה: node test/e2e.mjs [תיקייה לצילומים]
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFileSync, existsSync, readdirSync, statSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import assert from 'node:assert/strict';
import { buildDemo } from './demo.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const shots = process.argv[2], tmp = mkdtempSync(join(tmpdir(), 'dashli-'));
const type = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp' };
const serve = dir => new Promise(ok => { const s = createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]).replace(/^\/dashli/, ''); if (u.endsWith('/')) u += 'index.html'; const f = join(dir, u); if (!existsSync(f)) { r.writeHead(404).end(); return; } r.writeHead(200, { 'content-type': type[extname(f)] || 'text/plain' }).end(readFileSync(f)); }).listen(0, () => ok({ s, url: `http://localhost:${s.address().port}/dashli/` })); });
const walk = d => readdirSync(d).flatMap(f => statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]);

const docs = process.env.DOCS || 'docs';
const live = await serve(docs), me = await serve(buildDemo(tmp + '/me')), sdk = await serve(buildDemo(tmp + '/sdk', { paypalClientId: 'test' }));
const browser = await chromium.launch(), errors = [];
const open = async (w, h) => { const c = await browser.newContext({ viewport: { width: w, height: h } }), p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); return p; };
const phone = await open(390, 664), desk = await open(1280, 800);

// האתר החי: קישורים פנימיים, גלישה לצדדים, כפתור מעל הקפל, ואי אפשר להזמין
for (const f of walk(docs).filter(f => f.endsWith('index.html'))) {
  const rel = f.slice(docs.length + 1).replaceAll('\\', '/').replace('index.html', '');
  await phone.goto(live.url + rel);
  assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'גלישה לצדדים: ' + rel);
  assert.equal(await phone.locator('[data-add]').count(), 0, 'כפתור קנייה באתר סגור');
  for (const h of await phone.$$eval('a[href]', a => a.map(x => x.href).filter(h => h.startsWith(location.origin)))) {
    const u = new URL(h), file = join(docs, u.pathname.replace('/dashli', ''), u.pathname.endsWith('/') ? 'index.html' : '');
    assert.ok(existsSync(file), `קישור שבור ב-${rel}: ${h}`);
    if (u.hash) assert.ok(readFileSync(file, 'utf8').includes(`id="${u.hash.slice(1)}"`), `עוגן שבור ב-${rel}: ${h}`);
  }
}
await phone.goto(live.url); await desk.goto(live.url);
{ // בלי גלילה נטענים רק מעט פריימים, וכל השאר אחרי שגוללים
  const p = await open(390, 664), got = new Set(); p.on('request', r => /media\/phone\//.test(r.url()) && got.add(r.url())); await p.goto(live.url); await p.waitForTimeout(1500);
  assert.equal(got.size, 9, 'נטענו פריימים מיותרים: ' + got.size); await p.evaluate(() => scrollTo(0, 300)); await p.waitForTimeout(2500); assert.equal(got.size, 72);
}
{ // נתונים פגומים או אחסון חסום לא מפילים את האתר
  for (const bad of ['{}', '[null]', '"x"', '{']) { const p = await open(390, 664); await p.addInitScript(b => localStorage.setItem('dashli-cart', b), bad); await p.goto(live.url); await p.locator('[data-cart]').click(); assert.equal(await p.locator('dialog[open]').count(), 1, 'הסל לא נפתח עם ' + bad); }
  const p = await open(390, 664); await p.addInitScript(() => { for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(window, k, { get() { throw new Error('blocked'); } }); }); await p.goto(live.url); await p.locator('[data-cart]').click();
  await p.goBack(); assert.equal(await p.locator('dialog[open]').count(), 0, 'אחורה לא סגר את הסל'); assert.equal(p.url(), live.url);
}
{ // כל עמוד עם תמונת שיתוף שקיימת, ודף 404
  for (const f of walk(docs).filter(f => f.endsWith('.html'))) { const m = readFileSync(f, 'utf8').match(/og:image" content="https:\/\/[^/]+\/([^"]+)"/); assert.ok(m && existsSync(join(docs, m[1])), 'חסרה תמונת שיתוף: ' + f); }
}
const cta = await phone.locator('.scene .btn').boundingBox(); assert.ok(cta.y + cta.height <= 664, 'הכפתור מתחת לקפל');
for (const p of [phone, desk]) {
  // הפתיח: שלוש כותרות לפי הגלילה, והפריים האחרון מצויר בסוף
  const at = async f => { await p.evaluate(f => { const s = document.querySelector('.scene'); scrollTo({ top: s.offsetTop + f * (s.offsetHeight - innerHeight), behavior: 'instant' }); }, f); await p.waitForTimeout(700); return p.evaluate(() => [document.querySelector('.scene').dataset.step, getComputedStyle(document.querySelector('.stick canvas')).opacity]); };
  await p.locator('.stick canvas.on').waitFor({ state: 'attached' });
  assert.deepEqual(await at(.25), ['2', '1']); assert.deepEqual(await at(.98), ['3', '1']);
  await p.locator('[data-filter=moto]').click(); assert.equal(await p.locator('#products .card:visible').count(), 1, 'סינון המוצרים'); await p.locator('[data-filter=""]').click();
}
{ // חלון רחב שהפך לצר: הסצנה מתחלפת לגרסת הטלפון, אחרת המסך נחתך
  const p = await open(1280, 800), got = []; p.on('request', r => got.push(r.url())); await p.goto(live.url); await p.locator('.stick canvas.on').waitFor({ state: 'attached' });
  await p.setViewportSize({ width: 393, height: 852 }); await p.waitForFunction(() => { const c = document.querySelector('.stick canvas'); return c.classList.contains('on') && c.width === 900; });
  assert.ok(got.some(u => u.includes('/phone/000')), 'הסצנה לא התחלפה');
  for (const id of ['max', 'one', 'moto']) { await p.setViewportSize({ width: 393, height: 750 }); await p.goto(live.url + `p/${id}/`); const r = await p.locator('.buy .btn').boundingBox(); assert.ok(r.y + r.height <= 750, `כפתור הקנייה מתחת לקפל: ${id} ${r.y + r.height}`); }
}
{ // העדפת פחות תנועה: תמונה אחת, בלי גלילה ארוכה
  const c = await browser.newContext({ viewport: { width: 390, height: 664 }, reducedMotion: 'reduce' }), p = await c.newPage(); await p.goto(live.url);
  assert.equal(await p.locator('.scene.flat').count(), 1); assert.ok(await p.evaluate(() => document.querySelector('.scene').offsetHeight < 700));
}
if (shots) for (const [p, n] of [[phone, 'phone'], [desk, 'desk']]) {
  await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(400); await p.screenshot({ path: `${shots}/${n}-top.png` }); await p.screenshot({ path: `${shots}/${n}-full.png`, fullPage: true });
  await p.goto(live.url + 'p/max/'); await p.screenshot({ path: `${shots}/${n}-product.png` });
}

{ // מוצר שאזל: מוצג, ואי אפשר להזמין גם כשהחנות פתוחה
  const p = await open(390, 664); await p.goto(me.url + 'p/turn/'); assert.equal(await p.locator('[data-add]').count(), 0); assert.match(await p.locator('.buy .btn').innerText(), /אזל/);
}
const fill = async (p, over = {}) => { const v = { name: 'ישראל בדיקה', phone: '050-1234567', email: 'a@b.co', street: 'הרצל 1', city: 'חיפה', ...over }; for (const k in v) await p.locator(`#addr [name=${k}]`).fill(v[k]); };

// PayPal.me: השליחה הראשונה נכשלת, ההזמנה נשמרת ונשלחת שוב
{
  const p = await open(390, 664), sent = []; let fail = 1;
  await p.route('https://formsubmit.co/**', r => { if (fail-- > 0) return r.fulfill({ status: 500, body: '{}' }); sent.push(r.request().postDataJSON()); return r.fulfill({ json: { success: 'true' }, headers: { 'access-control-allow-origin': '*' } }); });
  await p.goto(me.url + 'p/max/?utm_source=tiktok');
  assert.equal(await p.locator('.buybar').isVisible(), false, 'סרגל הקנייה מכסה את הבחירות');
  await p.locator('[value=cam]').click(); assert.equal(await p.locator('.price').innerText(), '₪250'); assert.match(await p.locator('[data-main]').getAttribute('src'), /max-cam/);
  await p.locator('.buy [data-add]').click(); await p.getByLabel('עוד').click();
  assert.match(await p.locator('.ft .tot').innerText(), /₪500/);
  if (shots) await p.screenshot({ path: `${shots}/cart.png` });
  await p.locator('.ft .btn').first().click(); await fill(p, { phone: '12' }); await p.locator('.ft .btn').first().click();
  assert.match(await p.locator('#addr .err').innerText(), /טלפון/);
  await fill(p); await p.locator('.ft .btn').first().click();
  assert.match(await p.locator('#pp a').getAttribute('href'), /demo\/500ILS$/); assert.match(await p.locator('#pp').innerText(), /יופיע השם בדיקת חשבון/);
  await p.goBack(); await p.locator('#addr').waitFor(); await p.locator('.ft .btn').first().click(); await p.locator('#pp a').waitFor(); // אחורה חוזר לפרטים
  await p.waitForFunction(() => /התקבלו/.test(document.querySelector('#sendState').textContent));
  assert.equal(sent.length, 1); assert.match(sent[0]['מקור הגעה'], /tiktok/); assert.match(sent[0]['מוצרים'], /Dashli Max/); assert.match(sent[0]['מסמך לקונה'], /מספר עוסק 000[\s\S]*יצרן בדיקה[\s\S]*ארץ בדיקה[\s\S]*שנה, לפי הספק/);
  await p.locator('.deal summary').click(); const [file] = await Promise.all([p.waitForEvent('download'), p.locator('[data-doc]').click()]); assert.match(readFileSync(await file.path(), 'utf8'), /כתובת בדיקה/);
  if (shots) await p.screenshot({ path: `${shots}/pay.png` });
  await p.reload(); assert.equal(await p.locator('[data-count]').innerText(), '2', 'הסל לא שרד');
}
// פרטי העסק בעמוד המידע, וטופס הביטול נשלח גם בלי מספר זהות
{
  const p = await open(390, 664), sent = []; await p.route('https://formsubmit.co/**', r => { sent.push(r.request().postDataJSON()); return r.fulfill({ json: { success: 'true' }, headers: { 'access-control-allow-origin': '*' } }); });
  await p.goto(me.url + 'info/'); assert.match(await p.locator('main').innerText(), /מספר עוסק 000, כתובת בדיקה/);
  await p.goto(me.url); await p.locator('.undo a').click(); await p.locator('[name=name]').fill('בדיקה'); await p.locator('[name=contact]').fill('a@b.co'); await p.locator('form .btn').click(); await p.getByText('בקשת הביטול נשלחה').waitFor(); assert.equal(sent[0]['מספר זהות'], 'לא צוין');
}
// PayPal מוטמע: הסכום, הכתובת, אישור והתרוקנות הסל
{
  const p = await open(1280, 800), sent = [];
  await p.route('https://formsubmit.co/**', r => { sent.push(r.request().postDataJSON()); return r.fulfill({ json: { success: 'true' }, headers: { 'access-control-allow-origin': '*' } }); });
  await p.route('https://www.paypal.com/**', r => r.fulfill({ contentType: 'text/javascript', body: `window.paypal={Buttons:o=>({render:async el=>{const b=document.createElement('button');b.id='fake';b.textContent='PayPal';b.onclick=async()=>{o.onClick();await o.createOrder({}, {order:{create:x=>{window.made=x}}});await o.onApprove({}, {order:{capture:async()=>({purchase_units:[{payments:{captures:[{id:'CAP1',status:'COMPLETED'}]}}]})}})};el.append(b)}})}` }));
  await p.goto(sdk.url + 'p/one/'); await p.locator('.buy [data-add]').click(); await p.locator('.ft .btn').first().click(); await fill(p); await p.locator('.ft .btn').first().click(); await p.locator('#fake').click();
  await p.getByText('התשלום עבר').waitFor();
  const u = await p.evaluate(() => window.made.purchase_units[0]); assert.equal(u.amount.value, '200.00'); assert.equal(u.shipping.address.country_code, 'IL');
  await p.waitForFunction(() => JSON.parse(localStorage['dashli-outbox']).length === 0);
  assert.equal(sent[0]['מזהה תשלום'], 'CAP1'); assert.equal(await p.locator('.deal').count(), 1); assert.equal(await p.locator('[data-count]').innerText(), '0');
}
// מדידה: האירועים נרשמים, ו-Google Analytics לא נטען בבדיקות מקומיות
{
  const ga = await serve(buildDemo(tmp + '/ga', { gaId: 'G-TEST000000', ordersOpen: false })), p = await open(390, 664), google = [];
  p.on('request', r => /google/.test(r.url()) && google.push(r.url()));
  const events = () => p.evaluate(() => dataLayer.filter(a => a[0] === 'event').map(a => [a[1], a[2]]));
  const has = async (name, f = () => true) => { for (let i = 0; i < 30; i++) { if ((await events()).some(([n, d]) => n === name && f(d))) return; await p.waitForTimeout(100); } assert.fail('חסר אירוע: ' + name); };
  await p.goto(ga.url); await has('page_visible');
  await p.locator('#faq').scrollIntoViewIfNeeded(); await p.locator('#faq summary').first().click(); await has('faq_open', d => d.question.includes('מסך')); await has('scroll_depth', d => d.percent === 50); await has('section_view', d => d.section === 'faq');
  await p.evaluate(() => { addEventListener('click', e => e.target.closest('a') && e.preventDefault()); });
  await p.locator('#products .card').first().click(); await has('select_item', d => d.items[0].item_id && d.items[0].item_name);
  await p.locator('footer a[href*="#terms"]').click(); await has('nav_click', d => d.section === 'footer' && d.link_text === 'תקנון');
  await p.goto(ga.url + 'p/max/'); await has('view_item', d => d.value === 200 && d.currency === 'ILS');
  await p.locator('[value=cam]').click(); await has('select_variant', d => d.items[0].item_variant === 'cam');
  await p.locator('.buy .btn').click({ force: true }); await has('buy_interest', d => d.state === 'closed' && d.items[0].item_id === 'max');
  assert.equal(await p.locator('dialog[open]').count(), 0); assert.deepEqual(google, []); ga.s.close();
}
assert.deepEqual(errors, []);
await browser.close(); [live, me, sdk].forEach(x => x.s.close());
console.log('הכול עבר');
