// Консультант з іншого магазину (зустріч у дистрикті): тренер увійшов у J010, грає працівник J020.
// Очікування: гра йде в магазин J020 (загальна таблиця і «Результати»), фасилітатор лишається в J010, список J010 не засмічується.
const { chromium, devices } = require('playwright'); const fs = require('fs');
const { load } = require('./gasmock');
const API = 'https://script.google.com/macros/s/AKfycbyaNBWnyb_P_KXaA_rJA7BuW8qKRoNde93C3UiVlNVfCnCXKhLUIASV5FdKAn7zW0uI/exec';
(async () => {
  const g = load('../apps-script/Code.gs', () => {}); g.setupTest(); g.ADMIN_PIN = '4821';
  const st = g.__active.getSheetByName('Працівники'); ['Сидоренко Влад', 'Тарасенко Ольга'].forEach(n => st.appendRow(['J020', n]));
  g.__main.getSheets()[0].appendRow(['Дата','ПІБ Продавця','ПІБ Фідбекера','Магазин','1','2','3','4','5','6','7','8']);
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['Pixel 7'] }); const p = await ctx.newPage();
  p.on('dialog', d => d.accept()); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await ctx.route('https://store.test/**', r => r.fulfill({ contentType: 'text/html; charset=utf-8', body: fs.readFileSync('../web/Index.html', 'utf8') }));
  await ctx.route(API, r => { const q = JSON.parse(r.request().postData()); r.fulfill({ contentType: 'application/json', body: JSON.stringify(g.call(q.fn, q.args)) }); });
  await p.goto('https://store.test/'); await p.waitForSelector('#p_shop');
  await p.fill('#p_shop', '10'); await p.waitForSelector('#p_code'); await p.fill('#p_code', '4821'); await p.waitForSelector('#p_name'); await p.waitForTimeout(300);
  await p.selectOption('#p_name', 'Бондар Аліна'); await p.click('button[type=submit]'); await p.waitForSelector('[data-dir]');
  await p.click('[data-dir="0"]'); await p.click('[data-game="0"]'); await p.waitForSelector('#otherShopBtn');
  await p.click('#otherShopBtn'); await p.waitForSelector('#s_sshop');
  await p.selectOption('#s_sshop', 'J020'); await p.waitForFunction(() => [...document.querySelectorAll('#s_seller option')].some(o => o.value === 'Сидоренко Влад'));
  await p.screenshot({ path: 'shots/othershop.png' });
  const opts = await p.$$eval('#s_seller option', o => o.map(x => x.value));
  console.log('seller list is J020:', opts.includes('Сидоренко Влад') ? 'yes (ok)' : 'NO (bad)');
  console.log('consultant box hidden:', await p.$('.cstat') ? 'VISIBLE (bad)' : 'yes (ok)');
  await p.selectOption('#s_seller', 'Сидоренко Влад'); await p.waitForTimeout(200);
  // покупець: вручну (може бути з третього магазину)
  await p.selectOption('#s_buyer', '__other'); await p.fill('#s_buyer', 'Іваненко Петро');
  await p.click('#handoffBtn'); await p.click('[data-act=reveal]'); await p.click('[data-act=readdone]'); await p.click('[data-act=start]');
  await p.waitForSelector('.stage'); await p.click('.stage[data-k="0"]');
  console.log('survey meta:', (await p.textContent('#sf .meta')).trim());
  await p.click('#sendBtn'); await p.waitForSelector('.fbbar');
  const main = g.__main.getSheets()[0].rows.at(-1);
  console.log('main table:', main.slice(1, 4).join(' | '), main[3] === 'J020' ? '(ok)' : '(BAD)');
  const res = g.__active.getSheetByName('Результати').rows, h = res[0], last = res.at(-1);
  console.log('Результати: Магазин', last[h.indexOf('Магазин')], '| Магазин фасилітатора', last[h.indexOf('Магазин фасилітатора')], '| Консультант', last[h.indexOf('Консультант')]);
  const staff = st.rows.map(r => r.join('|'));
  console.log('J010 got J020 names:', staff.some(r => r === 'J010|Сидоренко Влад' || r === 'J010|Іваненко Петро') ? 'YES (bad)' : 'no (ok)');
  console.log('manual buyer added anywhere:', staff.some(r => r.endsWith('|Іваненко Петро')) ? 'YES (bad)' : 'no (ok)');
  // ім'я вписане вручну без вибору магазину: сервер сам знаходить магазин за списком працівників
  const tok = JSON.parse(await p.evaluate(() => localStorage.getItem('rp_auth_J010'))).token;
  const base = { shop: 'J010', token: tok, facilitator: 'Бондар Аліна', buyer: 'Гнатюк Роман', direction: 'Д', gameNo: 1, game: 'Г', stages: ['Так','Ні','Так','Ні','Так','Ні','Так','Ні'], answers: [] };
  g.call('submitResult', [{ ...base, seller: 'Ольга Тарасенко' }]);
  let r = g.__main.getSheets()[0].rows.at(-1); console.log('manual «Ольга Тарасенко»:', r[1], '|', r[3], r[3] === 'J020' && r[1] === 'Тарасенко Ольга' ? '(ok)' : '(BAD)');
  g.call('submitResult', [{ ...base, seller: 'Новенький Іван' }]);
  r = g.__main.getSheets()[0].rows.at(-1); console.log('unknown name stays in own shop:', r[3], r[3] === 'J010' ? '(ok)' : '(BAD)');
  g.call('submitResult', [{ ...base, seller: 'Тарас Мельник' }]);
  r = g.__main.getSheets()[0].rows.at(-1); console.log('name also in own shop stays:', r[3], r[3] === 'J010' ? '(ok)' : '(BAD)');
  g.call('submitResult', [{ ...base, seller: '20 Тарасенко Ольга' }]);
  r = g.__main.getSheets()[0].rows.at(-1); console.log('«20 Тарасенко Ольга»:', r[1], '|', r[3], r[3] === 'J020' && r[1] === 'Тарасенко Ольга' ? '(ok)' : '(BAD)');
  // виправлення вже записаних рядків (меню «Виправити магазини консультантів»)
  const M = g.__main.getSheets()[0];
  M.appendRow(['21.12.2026, 10:00:00', 'Влад Сидоренко', 'Тренер А', 'J010', 'Так','Так','Так','Так','Так','Так','Так','Так']);
  M.appendRow(['22.12.2026, 14:59:10', '20 Тарасенко Ольга', 'Тренер Б', 'J010', 'Так','Так','Так','Так','Так','Так','Так','Так']);
  M.appendRow(['22.12.2026, 15:02:09', 'Влад Сидоренко', 'Тренер А', 'J010', 'Так','Так','Так','Так','Так','Так','Так','Так']);
  M.appendRow(['22.12.2026, 15:05:00', 'Бондар Аліна', 'Тренер А', 'J010', 'Так','Так','Так','Так','Так','Так','Так','Так']);
  console.log('fixed rows:', g.fixShopsFrom_('22.12.2026'));
  console.log(M.rows.slice(-4).map(x => x[0].slice(0, 10) + ' ' + x[1] + ' ' + x[3]).join(' / '));
  console.log('log sheet rows:', g.__active.getSheetByName('Виправлення магазинів').rows.length - 1);
  console.log('second run fixes:', g.fixShopsFrom_('22.12.2026'), '(expect 0)');
  console.log('getStaffFor without login:', g.call('getStaffFor', ['J010', 'bad', 'J020']).error);
  console.log('errors:', errs.length ? errs : 'none');
  await b.close();
})();
