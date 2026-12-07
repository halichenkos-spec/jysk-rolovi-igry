// Регресія: українська версія (без прапорця EN) має давати той самий текст на сторінці, що й оригінал
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const res = {};
  for (const f of ['fixtures/Index.orig.html', '../web/Index.html']) {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { localStorage.setItem('rp_profile', JSON.stringify({ name: 'Демченко Олена', shop: 'J087' })); });
    await p.goto('file://' + process.cwd() + '/' + f);
    const texts = [];
    const grab = async () => texts.push(await p.evaluate(() => document.body.innerText));
    await p.waitForSelector('#p_shop'); await grab();
    await p.click('button[type=submit]'); await p.waitForSelector('[data-dir]'); await grab();
    await p.click('[data-dir="0"]'); await p.waitForSelector('[data-game]'); await grab();
    await p.click('[data-game="0"]'); await p.waitForSelector('#s_seller'); await grab();
    res[f] = { texts, errs, title: await p.title(), lang: await p.evaluate(() => document.documentElement.lang) };
  }
  const a = res['fixtures/Index.orig.html'], c = res['../web/Index.html'];
  a.texts.forEach((t, i) => console.log('screen', i, t === c.texts[i] ? 'identical' : 'DIFFERENT'));
  console.log('title:', a.title, '|', c.title, '| errors:', a.errs, c.errs);
  await b.close();
})();
