const { chromium, devices } = require('playwright'); const fs = require('fs'), path = require('path');
const { load } = require('./gasmock');
const API = 'https://script.google.com/macros/s/AKfycbyaNBWnyb_P_KXaA_rJA7BuW8qKRoNde93C3UiVlNVfCnCXKhLUIASV5FdKAn7zW0uI/exec';
async function run(label, oldServer) {
  const g = load('../apps-script/Code.gs', () => {}); g.setupTest();
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPhone 13'] }); const p = await ctx.newPage();
  let popups = 0; ctx.on('page', () => popups++);
  await ctx.route('https://demo.test/**', r => { const f = path.join('../dist/demo', new URL(r.request().url()).pathname.replace(/^\/$/, '/index.html')); r.fulfill(fs.existsSync(f) ? { path: f } : { status: 404, body: '' }); });
  await ctx.route('https://ruslan-lake.vercel.app/**', r => r.fulfill({ contentType: 'text/html', body: '<h1>RSS guest</h1>' }));
  await ctx.route(API, r => { const q = JSON.parse(r.request().postData()); const res = (oldServer && q.fn === 'demoTicket') ? { ok: false, error: 'unknown function' } : g.call(q.fn, q.args); r.fulfill({ contentType: 'application/json', body: JSON.stringify(res) }); });
  await p.goto('https://demo.test/'); await p.waitForSelector('#p_email'); await p.fill('#p_email', 'kro@jysk.com'); await p.click('#sendCodeBtn'); await p.waitForSelector('#p_code');
  await p.fill('#p_code', g.__mails.at(-1).subject.match(/code: (\d{4})/)[1]); await p.waitForSelector('[data-dash]'); await p.waitForTimeout(800);
  await p.click('[data-dash]'); await p.waitForTimeout(1500);
  const err = await p.$('.autherr'); console.log(label, '| url:', p.url(), '| popups:', popups, '| error:', err ? await err.textContent() : 'none');
  if (err) await p.screenshot({ path: 'shots/dash-err.png' });
  await b.close();
}
(async () => { await run('OLD server', true); await run('NEW server', false); })();
