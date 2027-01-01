// יוצר חנות לדוגמה עם נתונים מומצאים, רק לבדיקות. לא עולה לאוויר.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
export const buildDemo = (dir, extra = {}) => {
  mkdirSync(dir, { recursive: true });
  const cat = JSON.parse(readFileSync('data/catalog.json')), store = JSON.parse(readFileSync('data/store.json'));
  cat.products.forEach((p, i) => { Object.assign(p, { verified: true, orders: true, approval: 'בדיקה', hidden: p.hidden, warranty: p.warranty ?? null, maker: 'יצרן בדיקה', origin: 'ארץ בדיקה', price: 100 + i * 10, ship: { min: 5, max: 9 }, specs: [['בדיקה', 'בדיקה']], box: ['בדיקה'] }); p.variants?.forEach((v, j) => { v.price = 200 + j * 50; }); });
  Object.assign(store, { ordersOpen: true, email: 'test@example.com', businessName: 'בדיקה', businessId: '000', businessAddress: 'כתובת בדיקה', taxNote: 'בדיקה.', paypalMe: 'demo', paypalName: 'בדיקת חשבון' }, extra);
  writeFileSync(dir + '/c.json', JSON.stringify(cat)); writeFileSync(dir + '/s.json', JSON.stringify(store));
  execFileSync('node', ['build.mjs', '--catalog', dir + '/c.json', '--store', dir + '/s.json', '--out', dir + '/site', '--media', process.env.MEDIA || 'media']);
  return dir + '/site';
};
