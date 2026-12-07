const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const API = 'https://script.google.com/macros/s/AKfycbyaNBWnyb_P_KXaA_rJA7BuW8qKRoNde93C3UiVlNVfCnCXKhLUIASV5FdKAn7zW0uI/exec';
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  await p.route('https://demo.test/**', r => { const f = path.join('../dist/demo', new URL(r.request().url()).pathname.replace(/^\/$/, '/index.html')); r.fulfill(fs.existsSync(f) ? { path: f } : { status: 404, body: '' }); });
  await p.route(API, r => { const q = JSON.parse(r.request().postData()); r.fulfill({ contentType: 'application/json', body: JSON.stringify(q.fn === 'getConfig' ? { ok: true, data: { directions: [], survey: [], shops: [] } } : { ok: false, error: 'unknown function' }) }); });
  await p.goto('https://demo.test/'); await p.waitForSelector('#p_email'); await p.fill('#p_email', 'ruk@jysk.com'); await p.click('#sendCodeBtn'); await p.waitForSelector('.autherr');
  console.log('shown:', await p.textContent('.autherr'), '| email kept:', await p.inputValue('#p_email')); await p.screenshot({ path: 'shots/err.png' }); await b.close(); })();
