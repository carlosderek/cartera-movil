// Genera demo/cartera-movil.json: un sobre cifrado con datos INVENTADOS para probar la app.
// En la app: identificador del gist «demo» y la contraseña DEMO_PASS de abajo.
// Uso: node tools/make-demo.mjs
import { writeFileSync } from 'node:fs';
import { webcrypto as crypto } from 'node:crypto';

const DEMO_PASS = 'demo-cartera-2026';
const ITER = 310000;
const d = (n) => { const t = new Date(); t.setDate(t.getDate() + n); return t.toISOString().slice(0, 10); };

function pos(o) {
  const val = o.sh * o.px * o.fx, inv = o.sh * o.buy * o.fx;
  return { id: o.id, t: o.t, n: o.n, ty: o.ty || 'Acción', cur: o.cur, fx: o.fx, sh: o.sh, px: o.px, chg: o.chg, buy: o.buy,
    inv: Math.round(inv * 100) / 100, val: Math.round(val * 100) / 100, pl: Math.round((val - inv) * 100) / 100, plPct: (val - inv) / inv, w: null,
    ctry: o.ctry, sec: o.sec, lo: o.lo, hi: o.hi, strat: o.strat || null, q: o.q, div: o.div || null, th: o.th || { avisos: [], sell: [], ev: [], sc: {} } };
}
const positions = [
  pos({ id: 'p1', t: 'MSFT', n: 'Microsoft Corp.', cur: 'USD', fx: 0.92, sh: 30, px: 452.1, chg: 0.0081, buy: 310, ctry: 'EE. UU.', sec: 'Software', lo: 385, hi: 468, strat: 'Compounder',
    q: { y: 'MSFT', ex: 'NASDAQ', isin: 'US5949181045' }, div: { a: 3.32, x: 0.83, cur: 'USD', f: 'trimestral', ex: d(16), pay: d(44) },
    th: { conv: 5, health: 82, verdict: 'Tesis intacta', status: 'Vigente', cur: 'USD',
      sc: { bear: { p: 340, pr: 0.15, d: d(365) }, conservative: { p: 430, pr: 0.25, d: d(365) }, base: { p: 540, pr: 0.45, d: d(365), dv: 3.4 }, bull: { p: 650, pr: 0.15, d: d(540), dv: 5.2 } },
      text: 'Ejemplo inventado. Franquicia de software empresarial con nube creciendo a doble dígito.\n\nLa IA amplía el gasto por cliente.', cat: 'Resultados del trimestre; adopción de Copilot.', risks: 'Capex en centros de datos más alto de lo previsto.',
      sell: [{ t: 'Crecimiento de Azure por debajo del 20 % dos trimestres seguidos', l: 'alto', x: false }, { t: 'Margen operativo < 40 %', l: 'medio', x: false }],
      ev: [{ d: d(9), k: 'Resultados', t: 'Q2 fiscal', ok: true }, { d: d(40), k: 'Dividendo', t: 'Pago trimestral', ok: false }],
      nextE: d(9), review: d(60), updated: d(-12), avisos: [],
      kpis: [{ n: 'Crecimiento de Azure (interanual)', op: '>=', th: 20, v: 31, u: '%', per: 'Q1 fiscal', ok: 'cumple' }, { n: 'Margen operativo', op: '>=', th: 40, v: 44.6, u: '%', per: 'Q1 fiscal', ok: 'cumple' }],
      rev: [{ l: 'i', c: 'rerating_short', t: 'El base aplica un múltiplo de 33 veces frente a 30 hoy en 12 meses, y ningún catalizador de re-rating tiene fecha dentro de ese plazo.' }], revN: 1 } }),
  pos({ id: 'p2', t: 'ASML', n: 'ASML Holding', cur: 'EUR', fx: 1, sh: 18, px: 668.4, chg: -0.0214, buy: 702, ctry: 'Países Bajos', sec: 'Semiconductores', lo: 590, hi: 940, strat: 'Calidad a buen precio',
    q: { y: 'ASML.AS', ex: 'AMS', isin: 'NL0010273215' },
    th: { conv: 4, health: 58, verdict: 'Vigilar', status: 'En revisión', cur: 'EUR',
      sc: { bear: { p: 520, pr: 0.2, d: d(365) }, base: { p: 850, pr: 0.6, d: d(365) }, bull: { p: 1050, pr: 0.2, d: d(540) } },
      text: 'Ejemplo inventado. Monopolio en litografía EUV.', cat: 'Pedidos de High-NA.', risks: 'Restricciones de exportación a China.',
      sell: [{ t: 'Pedidos netos por debajo de 3.000 M€ dos trimestres', l: 'alto', x: true }],
      ev: [{ d: d(3), k: 'Día del inversor', t: 'Actualización de objetivos 2030', ok: true }], nextE: d(55), review: d(-2), updated: d(-30),
      avisos: [{ s: 'high', t: 'Criterio de venta tocado', d: 'Los pedidos netos del último trimestre quedaron por debajo del umbral.' }, { s: 'med', t: 'Revisión vencida', d: 'La fecha de revisión de la tesis ya ha pasado.' }],
      kpis: [{ n: 'Pedidos netos trimestrales', op: '>=', th: 3000, v: 2630, u: 'M', per: '3T', ok: 'no_cumple' }, { n: 'Margen bruto', op: '>=', th: 51, v: 51.6, u: '%', per: '3T', ok: 'cumple' }],
      rev: [{ l: 'w', c: 'rerating_nocat', t: 'El 62 % de la subida del base viene de que el mercado pague un múltiplo mayor, y no hay un catalizador con fecha que lo explique.' }, { l: 'i', c: 'guide_silent', t: 'Hay resultados posteriores al último dato de guía y no consta si la empresa la reafirmó.' }], revN: 2 } }),
  pos({ id: 'p3', t: 'ITX', n: 'Industria de Diseño Textil', cur: 'EUR', fx: 1, sh: 220, px: 51.3, chg: 0.0123, buy: 38.5, ctry: 'España', sec: 'Distribución', lo: 41.2, hi: 55.6,
    q: { y: 'ITX.MC', ex: 'BME', isin: 'ES0148396007' }, div: { a: 1.68, x: 0.84, cur: 'EUR', f: 'semestral', ex: null, pay: d(33) },
    th: { conv: 4, health: 74, verdict: 'Tesis intacta', status: 'Vigente', cur: 'EUR', sc: { conservative: { p: 48, pr: 0.3, d: d(730), dv: 3.4 }, base: { p: 60, pr: 0.5, d: d(730), dv: 3.6 }, bull: { p: 70, pr: 0.2, d: d(730), dv: 3.8 } },
      text: 'Ejemplo inventado.', sell: [], ev: [{ d: d(12), k: 'Resultados', t: '9M', ok: true }], nextE: d(12), avisos: [] } }),
  pos({ id: 'p4', t: 'BP', n: 'BP plc', cur: 'GBX', fx: 0.0119, sh: 1500, px: 412.5, chg: -0.0087, buy: 455, ctry: 'Reino Unido', sec: 'Petróleo y gas', lo: 380, hi: 520, strat: 'Valor profundo',
    q: { y: 'BP.L', ex: 'LSE', isin: 'GB0007980591' }, div: { a: 25.6, x: 6.4, cur: 'GBX', f: 'trimestral', ex: d(5), pay: d(26) },
    th: { conv: 2, health: 35, verdict: 'Tesis debilitada', status: 'En revisión', cur: 'GBX', sc: { bear: { p: 330, pr: 0.35, d: d(900), dv: 60 }, base: { p: 480, pr: 0.5, d: d(900), dv: 64 }, bull: { p: 560, pr: 0.15, d: d(900), dv: 68 } },
      keys: ['Precio normalizado de tu tabla: 72 (conservador 69 · optimista 77). Esta tesis usa 75 (+4 %).', 'La cotización descuenta brent a 66 US$/bbl (−8 % frente al normalizado, −5 % frente al contado).'],
      kpis: [{ n: 'Deuda neta', op: '<=', th: 22, v: 26.1, u: 'MM', per: '3T', ok: 'no_cumple' }],
      text: 'Ejemplo inventado.', sell: [{ t: 'Recorte del dividendo', l: 'alto', x: false }], ev: [], avisos: [{ s: 'high', t: 'Deuda neta al alza', d: 'La deuda neta sube tres trimestres seguidos.' }] } }),
  pos({ id: 'p5', t: 'BTC', n: 'Bitcoin', ty: 'Cripto', cur: 'EUR', fx: 1, sh: 0.25, px: 82000, chg: 0.031, buy: 41000, ctry: null, sec: 'Cripto', lo: 52000, hi: 95000,
    q: { cg: 'bitcoin', y: 'BTC-EUR' }, th: { conv: 3, health: null, sc: {}, sell: [], ev: [], avisos: [] } }),
  pos({ id: 'p6', t: 'VANG-GLB', n: 'Vanguard Global Stock Index EUR Acc', ty: 'Fondo', cur: 'EUR', fx: 1, sh: 140, px: 52.8, chg: 0.004, buy: 41.2, ctry: 'Global', sec: 'Fondo indexado', lo: null, hi: null,
    q: { isin: 'IE00B03HD191' }, th: { sc: {}, sell: [], ev: [], avisos: [] } }),
];
const value = positions.reduce((s, p) => s + p.val, 0), invested = positions.reduce((s, p) => s + p.inv, 0);
positions.forEach((p) => { p.w = p.val / value; });
positions.sort((a, b) => b.val - a.val);
const dayPl = positions.reduce((s, p) => s + p.val * p.chg / (1 + p.chg), 0);
const cash = [{ n: 'Cuenta broker', a: 8200 }, { n: 'Cuenta remunerada', a: 15000 }];
const cashT = cash.reduce((s, c) => s + c.a, 0);
const pkg = {
  schema: 1, app: 'cartera-movil', appVersion: '18.10', generatedAt: new Date(Date.now() - 3 * 3600e3).toISOString(), clone: false,
  totals: { value, invested, pl: value - invested, dayPl, dayPct: dayPl / (value - dayPl), cash: cashT, grand: value + cashT },
  positions, cash,
  ideas: [
    { t: 'NVO', n: 'Novo Nordisk', cur: 'USD', px: 58.2, chg: -0.012, trg: 60, dir: 'below', conv: 4, base: 95, bear: 48, bd: d(900), by: 'rr', q: { y: 'NVO' },
      st: { l: 'Revisar · fecha vencida', w: 'la fecha de revisión pasó hace 12 días', k: 'r' } },
    { t: 'RACE', n: 'Ferrari', cur: 'EUR', px: 402, chg: 0.004, trg: 380, dir: 'below', conv: 5, base: 470, bear: 330, bd: d(700), by: 'tir', st: null, q: { y: 'RACE.MI' } },
  ],
  cycle: { phase: 3, lbl: 'Expansión tardía', R: 0.42, next: 4, nextLbl: 'Desaceleración', p: 0.35, week: 47, prov: false,
    fga: { lbl: 'Crecimiento con inflación', watch: true, date: d(-5), stale: false } },
};

// schema 2: series inventadas (paseo aleatorio con semilla fija) para las gráficas.
let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const days = []; for (let i = 400; i >= 1; i--) { const t = new Date(); t.setDate(t.getDate() - i); if (t.getDay() % 6) days.push(t.toISOString().slice(0, 10)); }
let nav = 100, idx = 100, val = value * 0.78, inv = invested * 0.85;
pkg.schema = 3;
pkg.hurdle = { h: 0.12, m: 0.08 };   // v1.5
pkg.divs = { ttm: 1842.6, n: 14, last: d(-9) };
// v1.6 (escritorio v14.09): la tesis en breve, valoración, KPI con historial, fiscal, ideas con lo corrido y el origen
{
  const P = (t) => pkg.positions.find((x) => x.t === t);
  Object.assign(P('MSFT').th, { head: 'Ejemplo inventado: la nube y la IA sostienen un crecimiento de doble dígito con márgenes altos', headOwn: true,
    must: ['Azure crece por encima del 20 % los próximos cuatro trimestres', 'El margen operativo se mantiene por encima del 40 % pese al capex', 'Copilot llega al 10 % de los puestos de Office antes de 2028'],
    lv: { v: '✅', d: d(-6), t: 'Resultados del primer trimestre fiscal por encima de la guía: Azure +31 % y margen operativo del 44,6 %. Nada que cambie el base.' },
    val: { px: 452.1, t: ['Qué descuenta el precio (cálculo de la app): capitalización 3.360.000 M + deuda neta −60.000 M = valor de empresa 3.300.000 M. Son 23,4 veces el EBITDA de hoy y 18,6 veces el del base de 2027; la tesis valora a 22 veces. Al múltiplo de la tesis, el precio da por bueno un EBITDA entre el de hoy y el del base, así que paga una parte de la mejora que proyecta la tesis.'],
      mo: { px: 452.1, P1: 540, tot: 0.1944, parts: [['Ventas', 0.21], ['Márgenes', 0.04], ['Múltiplo', -0.07], ['Caja neta', 0.02]], dv: 0.0075, ms: null, m0: 23.4, m1: 22, what: 'EBITDA', sChg: 0.24, mg0: 52.1, mg1: 53.8 } } });
  P('MSFT').th.kpis[0].h = [['3T 25', 27, 'cumple'], ['4T 25', 29, 'cumple'], ['1T 26', 33, 'cumple'], ['2T 26', 28, 'cumple'], ['1T 27', 31, 'cumple']];
  P('MSFT').th.kpis[1].h = [['3T 25', 41.2, 'cumple'], ['4T 25', 39.6, 'no_cumple'], ['1T 26', 42.8, 'cumple'], ['1T 27', 44.6, 'cumple']];
  Object.assign(P('ASML').th, { head: 'Monopolio de la litografía EUV con un ciclo de pedidos que tarda en girar', headOwn: false,
    must: ['Pedidos netos por encima de 3.000 M al trimestre', 'China por debajo del 25 % de las ventas sin hundir el margen'],
    lv: { v: '⚠️', d: d(-40), t: 'Pedidos del tercer trimestre por debajo del umbral por segundo trimestre. La tesis sigue en pie, pero el base se aleja un año.' },
    val: { px: 668.4, t: ['Qué descuenta el precio (cálculo de la app): valor de empresa 258.000 M, 27 veces el EBIT de hoy y 19 veces el del base; la tesis valora a 25 veces. El precio da por bueno un EBIT por encima del de hoy: paga una parte de la recuperación.'],
      mo: { px: 668.4, P1: 900, tot: 0.3465, parts: [['EBIT', 0.12], ['Múltiplo', 0.21], ['Caja neta', 0.017]], dv: 0.011, ms: 0.61, m0: 27, m1: 25, what: 'EBIT', sChg: null, mg0: null, mg1: null } } });
  P('ASML').th.kpis[0].h = [['3T 25', 2600, 'no_cumple'], ['4T 25', 7100, 'cumple'], ['1T 26', 3900, 'cumple'], ['2T 26', 2900, 'no_cumple'], ['3T 26', 2630, 'no_cumple']];
  P('ASML').tax = { lb: d(-20), free: d(41) };
  pkg.tax = { y: String(new Date().getFullYear()), val: -1240.5, cr: 310.2, gain: 2150.4, loss: -3080.7, def: 185.3, div: 1610.4, n: 12, inc: 1, fx: 0,
    top: [{ t: 'PYPL', d: d(-30), v: -1610.2, df: null }, { t: 'BTC', d: d(-90), v: 310.2, df: null }, { t: 'INTC', d: d(-50), v: -420.8, df: 185.3 }],
    pend: [{ t: 'INTC', a: 185.3 }] };
  pkg.ideas[0].run = { ytd: -0.38, m1: 0.04, ran: false, on: d(-1) }; pkg.ideas[0].org = 'Carta trimestral · Gestor X · aumenta'; pkg.ideas[0].gate = [3, 5, 0];
  pkg.ideas[1].run = { ytd: 0.12, m1: 0.23, ran: true, on: d(-1) }; pkg.ideas[1].org = 'Idea propia'; pkg.ideas[1].gate = [2, 5, 1];
}
// v1.7 (escritorio v14.72): resultado desde la compra, revisión contable, fallos graves y régimen de fondo
{
  const P = (t) => pkg.positions.find((x) => x.t === t);
  P('MSFT').rd = { ok: 1, early: 0, since: '2023-03-14', y0: 2022, y1: 2026, s: 0.52, m: 0.09, x: -0.05, fx: -0.06, dv: 0.03, tot: 0.53, gS: 1.48, gM: 1.12, gX: 0.94, mk: 'neto', lbl: 'PER', mw: null,
    t: 'La subida la explica el negocio: las ventas crecen un 48 % y el margen sube desde el ejercicio anterior a tu compra.', tone: 'pos', ap: 0 };
  P('ITX').rd = { ok: 1, early: 0, since: '2022-06-01', y0: 2021, y1: 2025, s: 0.21, m: 0.07, x: 0.12, fx: 0, dv: 0.14, tot: 0.54, gS: 1.36, gM: 1.15, gX: 1.18, mk: 'neto', lbl: 'PER', mw: null,
    t: 'La subida la explica el negocio: las ventas crecen un 36 % y el margen sube desde el ejercicio anterior a tu compra.', tone: 'pos', ap: 0 };
  P('ASML').rd = { ok: 1, early: 1, since: d(-200), y0: 2025, y1: 2026, s: 0.05, m: 0.01, x: -0.11, fx: 0, dv: 0.004, tot: -0.05, mk: 'neto', lbl: 'PER', t: 'Lleva menos de un año en cartera: en tan poco tiempo el precio se mueve sobre todo por expectativas. Aún es pronto para leerlo.', tone: 'muted' };
  P('BP').rd = { ok: 0, why: 'la serie histórica de la tesis no llega al ejercicio anterior a la compra (2023)' };
  P('MSFT').th.acct = { lv: 'pos', t: 'Sin hallazgos relevantes en lo leído', r: [], un: [] };
  P('ASML').th.acct = { lv: 'amb', t: 'Cuentas utilizables, con ajustes', r: [{ k: 'a', t: '1 señal de alarma: anticipos de clientes en caída.' }, { k: 'a', t: 'La deuda ajustada sube un 28 % con los arrendamientos.' }], un: ['Áreas clave sin leer: litigios y garantías.'] };
  P('ASML').th.rev.unshift({ l: 'w', c: 'grave_prob', t: 'Ejemplo inventado: las probabilidades de los cuatro escenarios suman 110 %, no 100 %: el valor esperado de la tesis no vale.', g: 1, fx: 'Corrige «probability» en los cuatro escenarios.' });
  pkg.cycle.reg = { from: 'real', to: 'high', fromL: 'Activos reales', toL: 'Tipos reales altos', drawnL: 'Tipos reales altos', q: 2, need: 3, conf: false, confirm: '2027-04-15', infl3: 3.09, real: 2.2, tips: 2.9,
    src: 'curso', at: '2026-12-08', stale: false, probs: { high: 60, restr: 15, easy: 15, real: 10 }, win: ['Deep value', 'Calidad defensiva', 'Value'], lose: ['Compounders', 'REITs'], wWin: 0.46, wLose: 0.38,
    cancel: [{ t: 'Tipo real en el 1 % o menos', hit: false }, { t: 'Inflación media de 3 años en el 4 % o más', hit: false }] };
}
// v1.8 (escritorio v16.50): atención, fin de año, catalizadores, liquidez en bolsa, resistencia y salidas del ciclo. Todo inventado.
{
  const P = (t) => pkg.positions.find((x) => x.t === t), y = String(new Date().getFullYear());
  const wt = { ASML: 0.295, BP: 0.13, BTC: 0.142, MSFT: 0.166 };
  const at = (t, tone, l, dd, more) => ({ id: P(t).id, t, w: wt[t], tone, l, d: dd, more: more || [] });
  pkg.aten = { n: 4, off: 1, wait: 0, rows: [
    at('ASML', 'neg', 'Fallo grave en la tesis', 'Ejemplo inventado: las probabilidades de los cuatro escenarios suman 110 %, no 100 %.', ['Posible cambio de historia', 'Peso superior al 10%']),
    at('BP', 'neg', 'Tesis en riesgo', 'Tesis en riesgo: la deuda neta incumple dos trimestres seguidos.'),
    at('BTC', 'amber', 'Peso superior al 10%', 'Pesa 14,2% de la cartera.'),
    at('MSFT', 'pos', 'En objetivo o cerca', 'A un 6 % del escenario base.') ] };
  pkg.close = { y, gp: -930.3, rend: 1720, pend: 640, prop: 1, cuota: 312, g: 14210, l: -1985.4, nG: 4, nL: 2, cad: [], sin: ['COBAS'] };
  P('ASML').yc = { g: -1160.2, c: -940.1, df: 220.1, q: -178.6, w: 2, u: 0, ap: 0 }; P('BP').yc = { g: -825.2, c: -825.2, df: null, q: -156.8, w: 12, u: 0, ap: 1 };
  P('MSFT').yc = { g: 5210, c: 5210, df: null, q: 1002, w: 12, u: 0, ap: 0 };
  P('MSFT').liq = { eur: 8.4e9, days: 0, lv: 0, z: null, max: 8.4e9, on: d(-1) }; P('BP').liq = { eur: 96000, days: 7.4, lv: 1, z: [8, 60], max: 96000, on: d(-1) };
  P('MSFT').th.cats = [{ t: 'Conferencia de desarrolladores', d: d(11) }, { t: 'Nueva capacidad de centros de datos', d: d(150), w: '1S 27' }]; P('ASML').th.cats = [{ t: 'Primer envío de la nueva máquina', d: d(-12), o: 1 }, { t: 'Relajación de las restricciones a China', d: d(260), e: 1 }];
  P('MSFT').th.kpis[0].yy = ['+4 puntos frente a 1T 26', 1, null]; P('ASML').th.kpis[0].yy = ['+1,2 % frente a 3T 25', 1, '2T 26'];
  pkg.ideas[0].liq = 2.4e6; pkg.ideas[1].liq = 18400;
  pkg.stress = { cfg: { idx: 20, rate: 15, usd: 10, cry: 50 }, nb: 1, rows: [
    { k: 'idx', p: -0.186, cov: 1, top: [['ASML', -0.31], ['MSFT', -0.2]] }, { k: 'rate', p: -0.032, cov: 1, top: [['BP', -0.15]] }, { k: 'usd', p: -0.041, cov: 1, top: [['MSFT', -0.1]] },
    { k: 'cry', p: -0.071, cov: 1, top: [['BTC', -0.5]] }, { k: 'todo', p: -0.274, cov: 1, top: [['BTC', -0.5], ['ASML', -0.31]] }, { k: 'bear', p: -0.337, cov: 0.76, top: [['ASML', -0.45], ['BP', -0.3]] }] };
  Object.assign(pkg.cycle, { R: 44, next: 5, nextLbl: 'Desaceleración', p: 0.15, out: { au: 1, now: [0.42, 0.21], stay: [2, 4], tie: null, ex: [{ to: 5, l: 'Desaceleración', m: 4, n: 7, p: 0.15, s: [0.18, 0.36] }, { to: 4, l: 'Goldilocks', m: 2, n: 6, p: 0.08, s: [0.61, 0.05] }] } });
}
// v1.9 (escritorio v18.10): lectura de la tesis, riesgos, condiciones, guía, preguntas, dividendos cobrados, plazos y riesgo conjunto. Todo inventado.
{
  const P = (t) => pkg.positions.find((x) => x.t === t), y = new Date().getFullYear();
  const how = (b, s, x) => [{ k: 'biz', v: b[0], s: b[1], t: b[2] }, { k: 'sto', v: s[0], s: s[1], t: s[2] }, { k: 'dat', v: x[0], s: x[1], t: x[2] }];
  Object.assign(P('MSFT').th, {
    how: how(['82 · Mejora', '5 hechos a favor y 1 en contra', 'pos'], ['Sin cambio claro', 'sin señales', 'dim'], ['Sin avisos', 'Contabilidad: sin hallazgos relevantes en lo leído', 'pos']),
    cond: [{ t: 'Azure crece por encima del 20 % los próximos cuatro trimestres', s: 'cumple', n: 'pos', d: 'último, 31 % (1T 27) · umbral ≥ 20 %' }, { t: 'El margen operativo se mantiene por encima del 40 % pese al capex', s: 'cumple', n: 'pos', d: 'último, 44,6 % (1T 27) · umbral ≥ 40 %' }, { t: 'Copilot llega al 10 % de los puestos de Office antes de 2028', s: 'aún no toca', n: 'dim', d: 'como tarde el 31 dic 2027' }],
    rk: { l: 'No ha ocurrido ninguno de los 3 riesgos. Uno invalidaría la tesis si ocurre: «La inversión en IA no se rentabiliza».', it: [
      { t: 'La inversión en IA no se rentabiliza', g: 'quiet', s: 'quiet', k: 1, pr: '25 %', kpi: 'Margen operativo: cumple' }, { t: 'Regulación de la nube en Europa', g: 'quiet', s: 'quiet', pr: '30 %' }, { t: 'Depreciación más alta por el capex', g: 'quiet', s: 'quiet', pr: '40 %' }] },
    catS: { l: '1 de 3 se ha cumplido y suma 4 puntos. Lo próximo es «Conferencia de desarrolladores».', h: null, dn: [{ t: 'Renovación del acuerdo con OpenAI', ok: 1, d: d(-60), p: 4 }] },
    ask: ['¿Qué parte del capex de este año se puede frenar si la demanda baja?', '¿Cuántos puestos de Copilot son de pago y cuántos de prueba?'], askN: 6 });
  Object.assign(P('ASML').th, {
    how: how(['58 · Estable', '3 hechos a favor y 2 en contra', 'neutral'], ['En duda', '2 señales débiles', 'amb'], ['1 fallo grave', 'Contabilidad: cuentas utilizables, con ajustes', 'neg']),
    cond: [{ t: 'Pedidos netos por encima de 3.000 M al trimestre', s: 'incumple', n: 'neg', d: 'último, 2.630 M (3T 26) · umbral ≥ 3.000 M' }, { t: 'China por debajo del 25 % de las ventas sin hundir el margen' }],
    rk: { l: '1 de 4 riesgos ya ha ocurrido y resta 4 puntos. Da señales un riesgo que invalidaría la tesis: «Los clientes aplazan la próxima máquina».', it: [
      { t: 'Restricciones de exportación a China', g: 'hit', s: 'hit', p: 4 }, { t: 'Los clientes aplazan la próxima máquina', g: 'sig', s: 'sig', c: 'a', k: 1, pr: '30 %', kpi: 'Pedidos netos: incumple', sl: 'a 370 M' },
      { t: 'Ciclo de memoria más largo', g: 'sig', s: 'sig', c: 'a', pr: '35 %', kpi: 'Pedidos netos: incumple' }, { t: 'Un rival chino con máquina propia', g: 'quiet', s: 'quiet', pr: '10 %' }] },
    catS: { l: '1 de 3 ha fallado y resta 5 puntos.', h: 'Toda la subida del escenario base depende de que el mercado pague un múltiplo mayor, y ningún catalizador de la tesis lo explica.', dn: [{ t: 'Pedido grande de memoria en el tercer trimestre', ok: 0, d: d(-45), p: -5 }] },
    todo: { d: [{ t: 'Hay señales de que la historia puede haber cambiado y no las has revisado.', f: 'Registra la revisión: si la historia ha cambiado, si la comprarías hoy y qué decides.' }], f: 3, g: 1, k: [{ t: 'KPI crítico sin actualizar', d: 'Los resultados salieron hace 40 días y faltan los pedidos netos.' }] },
    gr: [{ m: 'Ventas', y, n: 9, v: 21800, u: 'M', c: 'EUR', pct: 0.69, it: [['baja', 30000, 0, 0.128, 0.04], ['media', 31500, 0, 0.335, 0.12], ['alta', 33000, 0, 0.541, 0.21]] }],
    why: { a: 980, b: 900, d: d(-40), tot: -0.0816, st: [['EBIT', -0.11], ['Múltiplo', 0.02], ['Acciones', 0.01]], m: 0 }, aft: [{ d: d(-12), t: 'Primer envío de la nueva máquina' }] });
  P('ASML').th.kpis.push({ n: 'Margen bruto de la nueva máquina', op: '>=', th: 45, v: null, u: '%', per: null, ok: 'sin_dato', so: { w: 'con los resultados del 4T', v: 38, p: '3T 26' } });
  Object.assign(P('BP').th, { how: how(['35 · En riesgo', '1 hecho a favor y 4 en contra', 'neg'], ['Puede haber cambiado', '2 señales fuertes', 'neg'], ['Sin avisos', 'la revisión automática no ve incoherencias', 'pos']) });
  if (P('BP').th.sc.bear) P('BP').th.sc.bear = { ...P('BP').th.sc.bear, p: 0, dv: 0 };   // perderlo todo también cuenta
  Object.assign(P('BP').th.sell[0], { st: 'cerca', n: 'amb', g: 'le falta un 8 %' });
  P('MSFT').dg = { e: 612.4, y: 158.2 }; P('ITX').dg = { e: 1480.5, y: 520 }; P('BP').dg = { e: 903.1, y: 402.6 };
  const Y = y + 1;
  pkg.tdates = [{ k: 'Ventas', t: 'Último día para que una venta cuente en ' + y, d: 'Cuenta la fecha de la operación.', i: y + '-12-31', f: y + '-12-31' },
    { k: '720 y 721', t: 'Comprueba si te obligan', d: 'Bienes en el extranjero a 31 de diciembre de ' + y + '.', i: Y + '-01-01', f: Y + '-03-31' }, { k: 'Renta', t: 'Declaración de ' + y, d: 'Por internet, hasta el 30 de junio de ' + Y + '.', i: Y + '-04-06', f: Y + '-06-30', nc: 1 }];
  pkg.stress.rk = { n: 6, eq: 5.1, a: ['ASML', 0.295], c5: 0.94, ne: 2.8, cov: 0.92, g: { t: ['ASML', 'MSFT'], n: 2, w: 0.461 }, rc: ['ASML', 0.41] };
  const sg = (l, ok, v, th, g, mv) => ({ l, ok, v, th, g, mv });
  pkg.cycle.out.ex[0].sig = [sg('PMI de China < 50', 1, '49,4', '< 50', '0,6', 'pierde margen'), sg('Pedidos ISM < 52', 0, '56,9', '< 52', '4,9', 'se aleja'), sg('Escaneo adelantado en alerta', 0)];
  pkg.cycle.out.ex[1].sig = [sg('Inflación a la baja', 0, '3,1 %', '< 2,5 %', '0,6', 'se acerca'), sg('Bajadas de tipos descontadas', null)];
}
// v1.4: dv en los escenarios, rev, keys y kpis en cada tesis; st, by, bear y bd en cada idea
pkg.nav = []; pkg.bench = { name: 'Compuesto (auto)', rebalance: 'mensual', partial: false, s: [],
  legs: [{ k: 'ACWI', n: 'MSCI World (acciones grandes)', w: 0.62, y: ['URTH', 'ACWI'] }, { k: 'WSML', n: 'MSCI World Small Cap (pequeñas y medianas)', w: 0.08, y: ['WSML.L'] },
    { k: 'STOXX', n: 'MSCI World Value (fondos value)', w: 0.12, y: ['XDEV.DE', 'IWVL.L'] }, { k: 'BTC', n: 'Altcoins (pata cripto)', w: 0.18, y: null }] };
pkg.hist = [];
days.forEach((dd, i) => {
  const m = (rand() - 0.47) * 0.018;
  nav *= 1 + m * 1.2; idx *= 1 + m + (rand() - 0.5) * 0.006;
  pkg.nav.push([dd, Math.round(nav * 1e4) / 1e4]); pkg.bench.s.push([dd, Math.round(idx * 1e4) / 1e4]);
  if (rand() < 0.7) { if (i % 60 === 0) inv += 2500; val = val * (1 + m * 1.2) + (i % 60 === 0 ? 2500 : 0); pkg.hist.push([dd, Math.round(val), Math.round(inv)]); }
});

const b64 = (u) => Buffer.from(u).toString('base64');
const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(DEMO_PASS), 'PBKDF2', false, ['deriveKey']);
const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(pkg)));
const env = { v: 1, app: 'cartera-movil', alg: 'AES-GCM-256', kdf: 'PBKDF2-SHA256', iter: ITER, salt: b64(salt), iv: b64(iv), ct: b64(new Uint8Array(ct)), at: new Date().toISOString() };
writeFileSync('demo/cartera-movil.json', JSON.stringify(env));
console.log('demo/cartera-movil.json generado (' + positions.length + ' posiciones)');
