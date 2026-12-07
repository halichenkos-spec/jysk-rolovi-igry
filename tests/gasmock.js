// Мінімальна імітація Google Apps Script для перевірки Code.gs у Node
const vm = require('vm'), fs = require('fs'), crypto = require('crypto');
function pad(n){ return String(n).padStart(2, '0'); }
function fmt(d, tz, f){
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: tz || 'Europe/Kyiv', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit', hour12:false }).formatToParts(d);
  const g = t => p.find(x => x.type === t).value;
  return f.replace('yyyy', g('year')).replace('MM', g('month')).replace('dd', g('day')).replace('HH', g('hour') === '24' ? '00' : g('hour')).replace('mm', g('minute')).replace('ss', g('second'));
}
class Sheet {
  constructor(name, id, rows){ this.name = name; this.id = id; this.rows = rows || []; }
  getName(){ return this.name; } getSheetId(){ return this.id; }
  getLastRow(){ return this.rows.length; }
  getLastColumn(){ return Math.max(0, ...this.rows.map(r => r.length)); }
  getDataRange(){ const s = this; return { getValues: () => s.rows.map(r => r.slice()), getDisplayValues: () => s.rows.map(r => r.map(v => v instanceof Date ? fmt(v,'Europe/Kyiv','dd.MM.yyyy') : String(v))) }; }
  getRange(r, c, nr, nc){ const s = this; nr = nr || 1; nc = nc || 1; const api = {
    getValues: () => { const o = []; for (let i = 0; i < nr; i++){ const row = s.rows[r-1+i] || []; const x = []; for (let j = 0; j < nc; j++) x.push(row[c-1+j] ?? ''); o.push(x); } return o; },
    setValues: v => { for (let i = 0; i < nr; i++){ s.rows[r-1+i] = s.rows[r-1+i] || []; for (let j = 0; j < nc; j++) s.rows[r-1+i][c-1+j] = v[i][j]; } return api; },
    setValue: v => { s.rows[r-1] = s.rows[r-1] || []; s.rows[r-1][c-1] = v; return api; },
    setFontWeight: () => api, setWrap: () => api, setVerticalAlignment: () => api, setNumberFormat: () => api };
    return api; }
  appendRow(r){ this.rows.push(r.slice()); }
  setFrozenRows(){} setColumnWidth(){} clear(){ this.rows = []; }
}
class SS {
  constructor(){ this.sheets = []; this.n = 1; }
  getSheetByName(n){ return this.sheets.find(s => s.name === n) || null; }
  insertSheet(n){ const s = new Sheet(n, this.n++); this.sheets.push(s); return s; }
  getSheets(){ return this.sheets; }
  getSpreadsheetTimeZone(){ return 'Europe/Kyiv'; }
}
function makeCache(){ const m = new Map(); return {
  get: k => { const e = m.get(k); return e && e.exp > Date.now() ? e.v : null; },
  put: (k, v, t) => { if (String(v).length > 100000) throw new Error('too big'); m.set(k, { v: String(v), exp: Date.now() + (t || 600) * 1000 }); },
  remove: k => m.delete(k),
  putAll: (o, t) => Object.keys(o).forEach(k => m.set(k, { v: o[k], exp: Date.now() + t * 1000 })),
  getAll: ks => { const o = {}; ks.forEach(k => { const e = m.get(k); if (e && e.exp > Date.now()) o[k] = e.v; }); return o; } }; }
function load(codePath, setupSheets){
  const active = new SS(), main = new SS(); main.insertSheet('Main');
  setupSheets(active, main);
  const props = {}, mails = [], cache = makeCache();
  const ctx = {
    console, JSON, Math, Date, String, Number, Object, Array, Error, RegExp, isNaN,
    SpreadsheetApp: { getActiveSpreadsheet: () => active, openById: () => main, getUi: () => { throw new Error('no ui'); } },
    CacheService: { getScriptCache: () => cache },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; }, getProperties: () => Object.assign({}, props) }) },
    MailApp: { sendEmail: o => mails.push(o) },
    LockService: { getScriptLock: () => ({ waitLock(){}, releaseLock(){} }) },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'me@example.com' }) },
    Utilities: { formatDate: fmt, getUuid: () => crypto.randomUUID(), DigestAlgorithm: { SHA_256: 1 },
      computeDigest: (a, s) => Array.from(crypto.createHash('sha256').update(s).digest()).map(b => b > 127 ? b - 256 : b) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ text: t, setMimeType(){ return this; } }) },
    HtmlService: {}
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(codePath, 'utf8'), ctx);
  ctx.__active = active; ctx.__main = main; ctx.__mails = mails; ctx.__props = props;
  // тестові (вигадані) працівники замість справжнього списку
  ctx.setupTest = () => { ctx.setup(); const st = active.getSheetByName('Працівники'); const N = ['Бондар Аліна', 'Гнатюк Роман', 'Кравець Софія', 'Мельник Тарас', 'Олійник Віра', 'Петренко Ігор'];
    ['J001', 'J010', 'J020', 'J030', 'J087', 'J099'].forEach(sh => N.forEach(n => st.appendRow([sh, n]))); };
  ctx.call = (fn, args) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ fn, args }) } }).text);
  return ctx;
}
module.exports = { load, Sheet };
