const { chromium, devices } = require('playwright'); const fs = require('fs');
const { load } = require('./gasmock');
const API = 'https://script.google.com/macros/s/AKfycbyaNBWnyb_P_KXaA_rJA7BuW8qKRoNde93C3UiVlNVfCnCXKhLUIASV5FdKAn7zW0uI/exec';
(async () => {
  const g = load('../apps-script/Code.gs', () => {}); g.setupTest(); g.ADMIN_PIN = '4821';
  g.__main.getSheets()[0].appendRow(['Дата','ПІБ Продавця','ПІБ Фідбекера','Магазин','1','2','3','4','5','6','7','8']);
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['Pixel 7'] }); const p = await ctx.newPage();
  p.on('dialog', d => d.accept()); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await ctx.route('https://store.test/**', r => r.fulfill({ contentType: 'text/html; charset=utf-8', body: fs.readFileSync('../web/Index.html', 'utf8') }));
  await ctx.route(API, r => { const q = JSON.parse(r.request().postData()); r.fulfill({ contentType: 'application/json', body: JSON.stringify(g.call(q.fn, q.args)) }); });
  await p.clock.install();
  await p.goto('https://store.test/'); await p.waitForSelector('#p_shop');
  // --- admin: PIN into the normal code field, no email to the store
  await p.fill('#p_shop', '10'); await p.waitForSelector('#p_code');
  console.log('admin button present:', await p.$('[data-act=adminmode]') ? 'YES (bad)' : 'no (ok)');
  console.log('emergency before trying code:', await p.$('#emBtn') ? 'VISIBLE (bad)' : 'hidden (ok)');
  await p.fill('#p_code', '1111'); await p.waitForTimeout(400); console.log('wrong code toast:', await p.textContent('#toast'));
  await p.fill('#p_code', '4821'); await p.waitForSelector('#p_name'); await p.waitForTimeout(300);
  console.log('admin ->', (await p.textContent('.authok')).trim(), '| mails so far:', g.__mails.length);
  console.log('staff loaded:', (await p.$$eval('#p_name option', o => o.length)) > 2);
  // --- emergency on another shop
  await p.fill('#p_shop', '20'); await p.waitForSelector('#sendCodeBtn'); await p.click('#sendCodeBtn'); await p.waitForSelector('#p_code');
  console.log('emergency right after send:', await p.$('#emBtn') ? 'VISIBLE (bad)' : 'hidden (ok)');
  await p.clock.fastForward(61000); await p.waitForSelector('#emBtn', { timeout: 5000 });
  await p.screenshot({ path: 'shots/emergency.png' });
  await p.click('#emBtn'); await p.waitForSelector('#p_name'); await p.waitForTimeout(300);
  console.log('emergency ->', (await p.textContent('.authok')).trim(), '| toast:', await p.textContent('#toast'));
  const tok = JSON.parse(await p.evaluate(() => localStorage.getItem('rp_auth_J020')));
  console.log('emergency token expires (Kyiv):', new Date(tok.exp).toLocaleString('uk-UA', { timeZone: 'Europe/Kyiv' }));
  // play one quick game under emergency
  const nm = await p.$$eval('#p_name option', o => o.map(x => x.value).filter(v => v && v !== '__other'));
  await p.selectOption('#p_name', nm[0]); await p.click('button[type=submit]'); await p.waitForSelector('[data-dir]');
  await p.click('[data-dir="0"]'); await p.click('[data-game="0"]'); await p.waitForSelector('#s_seller');
  await p.selectOption('#s_seller', nm[1]); await p.waitForTimeout(200); await p.selectOption('#s_buyer', nm[2]); await p.waitForTimeout(200);
  await p.click('#handoffBtn'); await p.click('[data-act=reveal]'); await p.click('[data-act=readdone]'); await p.click('[data-act=start]');
  await p.waitForSelector('.stage'); await p.click('.stage[data-k="0"]'); await p.click('#sendBtn'); await p.waitForSelector('.fbbar');
  const res = g.__active.getSheetByName('Результати').rows; const h = res[0], last = res.at(-1);
  console.log('Результати «Вхід»:', last[h.indexOf('Вхід')], '| shop:', last[h.indexOf('Магазин')]);
  console.log('main table rows:', g.__main.getSheets()[0].getLastRow() - 1);
  console.log('Особливі входи:', JSON.stringify(g.__active.getSheetByName('Особливі входи').rows));
  // limit 3/day
  for (let i = 0; i < 3; i++) { const r = g.call('emergencyLogin', ['J020']); if (!r.ok) console.log('emergency #' + (i + 2) + ':', r.error); }
  // admin block after 10 wrong
  for (let i = 0; i < 30; i++) g.call('verifyCode', ['J030', String(1000 + i)]);
  console.log('PIN after 30 wrong codes:', g.call('verifyCode', ['J031', '4821']).error || 'ACCEPTED (bad)');
  console.log('adminLogin in API:', g.call('adminLogin', ['J030', '4821']).error);
  console.log('mails sent:', g.__mails.length, '| errors:', errs.length ? errs : 'none');
  await b.close();
})();
