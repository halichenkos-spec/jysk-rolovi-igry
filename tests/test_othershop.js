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
  console.log('default mode is shop:', await p.$('#modeSlide.on') ? 'NO (bad)' : 'yes (ok)');
  await p.fill('#p_shop', '10'); await p.waitForSelector('#p_code'); await p.fill('#p_code', '4821'); await p.waitForSelector('#p_name'); await p.waitForTimeout(300);
  await p.selectOption('#p_name', 'Бондар Аліна'); await p.click('button[type=submit]'); await p.waitForSelector('[data-dir]');
  // гра в магазині: поля вибору магазину немає
  await p.click('[data-dir="0"]'); await p.click('[data-game="0"]'); await p.waitForSelector('#s_seller');
  console.log('shop mode, no shop picker:', await p.$('#s_sshop') ? 'VISIBLE (bad)' : 'yes (ok)');
  // назад на екран входу (тап по імені вгорі) → перемикач → хмаринка
  await p.click('#who'); await p.waitForSelector('#modeKnob');
  await p.fill('#p_shop', '10'); await p.waitForTimeout(300);
  let kb = await (await p.$('#modeKnob')).boundingBox(); await p.mouse.click(kb.x + kb.width / 2, kb.y + kb.height / 2); await p.waitForTimeout(200);
  console.log('tap does not switch:', await p.$('#modeSlide.on') ? 'SWITCHED (bad)' : 'yes (ok)');
  const sw = (await (await p.$('#modeSlide')).boundingBox()).width;
  await p.mouse.move(kb.x + kb.width / 2, kb.y + kb.height / 2); await p.mouse.down(); await p.mouse.move(kb.x + kb.width / 2 + sw * 0.7, kb.y + kb.height / 2, { steps: 10 }); await p.mouse.up();
  await p.waitForSelector('#modeTip'); console.log('drag switches:', await p.$('#modeSlide.on') ? 'yes (ok)' : 'NO (bad)');
  console.log('shop number kept after toggle:', await p.inputValue('#p_shop'));
  await p.waitForTimeout(400); await p.screenshot({ path: 'shots/mode_toggle.png' });
  await p.waitForTimeout(7200); console.log('bubble hides itself:', await p.$('#modeTip') ? 'NO (bad)' : 'yes (ok)');
  console.log('district: no facilitator name field:', await p.$('#p_name') ? 'VISIBLE (bad)' : 'yes (ok)');
  await p.click('button[type=submit]'); await p.waitForSelector('[data-dir]');
  console.log('header:', (await p.textContent('#who')).trim());
  await p.click('[data-dir="0"]'); await p.click('[data-game="0"]'); await p.waitForSelector('#s_sshop');
  console.log('before shop chosen:', (await p.textContent('#handoffNote')).trim(), '| seller disabled:', await p.$eval('#s_seller', e => e.disabled));
  await p.selectOption('#s_sshop', 'J020'); await p.waitForFunction(() => [...document.querySelectorAll('#s_seller option')].some(o => o.value === 'Сидоренко Влад'));
  await p.screenshot({ path: 'shots/othershop.png' });
  const opts = await p.$$eval('#s_seller option', o => o.map(x => x.value));
  console.log('seller list is J020:', opts.includes('Сидоренко Влад') ? 'yes (ok)' : 'NO (bad)');
  console.log('consultant box hidden:', await p.$('.cstat') ? 'VISIBLE (bad)' : 'yes (ok)');
  await p.selectOption('#s_seller', 'Сидоренко Влад'); await p.waitForTimeout(200);
  // покупець за бажанням: без нього кнопка «Далі» активна
  console.log('handoff without buyer:', await p.$eval('#handoffBtn', e => e.disabled) ? 'DISABLED (bad)' : 'enabled (ok)');
  await p.click('#handoffBtn'); await p.click('[data-act=reveal]'); await p.click('[data-act=readdone]'); await p.click('[data-act=start]');
  await p.waitForSelector('.stage'); await p.click('.stage[data-k="0"]');
  console.log('survey meta:', (await p.textContent('#sf .meta')).trim());
  await p.click('#sendBtn'); await p.waitForSelector('.fbbar');
  const main = g.__main.getSheets()[0].rows.at(-1);
  console.log('main table:', main.slice(1, 4).join(' | '), main[3] === 'J020' && main[2] === 'Тренінг поза магазином' ? '(ok)' : '(BAD)');
  console.log('trainer label not in staff:', st.rows.some(x => x[1] === 'Тренінг поза магазином') ? 'ADDED (bad)' : 'yes (ok)');
  const res = g.__active.getSheetByName('Результати').rows, h = res[0], last = res.at(-1);
  console.log('Результати: Магазин', last[h.indexOf('Магазин')], '| Магазин фасилітатора', last[h.indexOf('Магазин фасилітатора')], '| Консультант', last[h.indexOf('Консультант')]);
  const staff = st.rows.map(r => r.join('|'));
  console.log('J010 got J020 names:', staff.some(r => r === 'J010|Сидоренко Влад' || r === 'J010|Іваненко Петро') ? 'YES (bad)' : 'no (ok)');
  console.log('manual buyer added anywhere:', staff.some(r => r.endsWith('|Іваненко Петро')) ? 'YES (bad)' : 'no (ok)');
  // без режиму «Тренінг у дистрикті» все як раніше: магазин фасилітатора, жодного пошуку за ім'ям
  const tok = JSON.parse(await p.evaluate(() => localStorage.getItem('rp_auth_J010'))).token;
  const base = { shop: 'J010', token: tok, facilitator: 'Бондар Аліна', buyer: 'Гнатюк Роман', direction: 'Д', gameNo: 1, game: 'Г', stages: ['Так','Ні','Так','Ні','Так','Ні','Так','Ні'], answers: [] };
  g.call('submitResult', [{ ...base, seller: 'Ольга Тарасенко' }]);
  let r = g.__main.getSheets()[0].rows.at(-1); console.log('manual name, no district mode:', r[1], '|', r[3], r[3] === 'J010' ? '(ok)' : '(BAD)');
  g.call('submitResult', [{ ...base, seller: '20 Тарасенко Ольга' }]);
  r = g.__main.getSheets()[0].rows.at(-1); console.log('number before name, no district mode:', r[3], r[3] === 'J010' ? '(ok)' : '(BAD)');
  // режим дистрикту + ім'я вручну → вибраний магазин
  g.call('submitResult', [{ ...base, sellerShop: 'J020', seller: 'Новенький Іван' }]);
  r = g.__main.getSheets()[0].rows.at(-1); console.log('district mode, manual name:', r[1], '|', r[3], r[3] === 'J020' ? '(ok)' : '(BAD)');
  console.log('manual name added to J020 list:', st.rows.some(x => x[0] === 'J020' && x[1] === 'Новенький Іван') ? 'yes (ok)' : 'NO (bad)');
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
