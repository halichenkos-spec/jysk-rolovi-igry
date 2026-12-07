const { load } = require('./gasmock');
const assert = require('assert');
const g = load('../apps-script/Code.gs', () => {});
g.setupTest();
const main = g.__main.getSheets()[0]; main.appendRow(['Дата','ПІБ Продавця','ПІБ Фідбекера','Магазин','1','2','3','4','5','6','7','8']);
// 1. UA config unchanged
let r = g.call('getConfig', []); assert(r.ok); assert.equal(r.data.directions.length, 10); assert(!r.data.edition); assert(r.data.shops.length >= 6);
// 2. EN config
r = g.call('getConfig', ['en']); assert(r.ok, r.error);
const c = r.data; console.log('EN dirs:', c.directions.map(d => d.tag + ' ' + d.name + (d.en ? ' (' + d.en + ')' : '') + ' ' + d.games.length).join(' | '));
assert.equal(c.directions[0].name, 'Mattresses'); assert.equal(c.directions[1].games.length, 8); assert.equal(c.directions.length, 10);
assert.deepEqual(c.shops, ['J999']); assert(!c.staff); assert.equal(c.survey[0].q, '1. Greeting');
// 3. demo auth
assert(!g.call('demoRequestCode', ['bad']).ok);
r = g.call('demoRequestCode', ['Tester@Jysk.DK']); assert(r.ok, r.error); assert.equal(r.data.email, 'tester@jysk.dk');
assert.equal(g.__mails.length, 1); const code = g.__mails[0].subject.match(/code: (\d{4})/)[1]; console.log('mail subject:', g.__mails[0].subject, '->', g.__mails[0].to);
r = g.call('demoRequestCode', ['tester@jysk.dk']); assert(!r.ok); console.log('resend too soon:', r.error);
r = g.call('demoVerifyCode', ['tester@jysk.dk', code === '0000' ? '1111' : '0000']); assert(!r.ok); console.log('wrong:', r.error);
r = g.call('demoVerifyCode', ['tester@jysk.dk', code]); assert(r.ok, r.error); const tok = r.data.token; assert.equal(r.data.shop, 'J999');
// 4. protected calls
assert(!g.call('getStaff', ['J999', 'nope']).ok);
r = g.call('getStaff', ['J999', tok]); assert(r.ok, r.error); console.log('demo staff:', r.data.join(', '));
r = g.call('getPlayed', ['J999', '18.11.2026', tok]); assert(r.ok, r.error); console.log('played:', JSON.stringify(r.data));
r = g.call('getConsultantStats', ['J999', tok]); assert(r.ok, r.error); console.log('cstats:', JSON.stringify(r.data));
// demo token must not open a real store
assert(!g.call('getStaff', ['J001', tok]).ok);
// UA requestCode for J999 refused
assert(!g.call('requestCode', ['999']).ok);
// 5. submit
const before = main.getLastRow(), resBefore = (g.__active.getSheetByName('Результати').getLastRow());
r = g.call('submitResult', [{ shop: 'J999', token: tok, facilitator: 'Lars Tester', seller: 'Anna Larsen', buyer: 'Mikkel Hansen', direction: 'Mattresses', gameNo: 3, game: 'Check the PS25 before buying', planMin: 5, factMin: 4.2, stagesPassed: '5 / 8', stages: ['Так','Ні','Так','Так','Так','Ні','Так','Ні'], answers: [] }]);
assert(r.ok, r.error);
assert.equal(main.getLastRow(), before, 'main sheet must be untouched'); assert.equal(g.__active.getSheetByName('Результати').getLastRow(), resBefore);
const dr = g.__active.getSheetByName('Demo results'); console.log('demo row:', JSON.stringify(dr.rows[dr.rows.length - 1]));
assert(g.__active.getSheetByName('Demo staff').rows.some(x => x[0] === 'Lars Tester'));
assert(!g.__active.getSheetByName('Працівники').rows.some(x => x[1] === 'Lars Tester'));
// 6. export_demo
let ex = JSON.parse(g.doGet({ parameter: { action: 'export_demo', key: 'x' } }).text); assert(!ex.ok);
ex = JSON.parse(g.doGet({ parameter: { action: 'export_demo', key: g.DEMO_EXPORT_KEY } }).text); assert(ex.ok);
console.log('export_demo:', ex.month, ex.count, JSON.stringify(ex.header), JSON.stringify(ex.rows[ex.rows.length - 1]));
console.log('access log:', JSON.stringify(g.__active.getSheetByName('Demo access').rows));
console.log('ALL BACKEND TESTS PASSED');
// 7. dashboard tickets
(() => {
  const ask = e => { g.call('demoRequestCode', [e]); const c = g.__mails.at(-1).subject.match(/code: (\d{4})/)[1]; return g.call('demoVerifyCode', [e, c]).data; };
  const corp = ask('anne@jysk.dk'), priv = ask('someone@gmail.com');
  assert.equal(corp.dash, true); assert.equal(priv.dash, false);
  assert(!g.call('demoTicket', [priv.token]).ok);
  assert(!g.call('demoTicket', ['nope']).ok);
  const t = g.call('demoTicket', [corp.token]); assert(t.ok, t.error);
  const r1 = g.call('demoRedeem', [t.data.ticket]); assert(r1.ok); assert.equal(r1.data.email, 'anne@jysk.dk');
  assert(!g.call('demoRedeem', [t.data.ticket]).ok, 'ticket must be one-time');
  assert(g.DEMO_DASH_RE.test('x@jysk.com') && g.DEMO_DASH_RE.test('x@se.jysk.com') && !g.DEMO_DASH_RE.test('x@jysk.com.evil.io') && !g.DEMO_DASH_RE.test('x@notjysk.com'));
  console.log('DASHBOARD TICKET TESTS PASSED');
})();
