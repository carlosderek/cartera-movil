// model.js — Valoración con los precios descargados por el móvil.
// Calcula: valor, variación del día, ganancia frente a `inv`, pesos y patrimonio.
// No recalcula: nota de salud, avisos, escenarios ni ciclo (son del escritorio, a fecha de generatedAt).
import { SUB, normCur } from './quotes.js';
import { isNum, todayStr, daysUntil } from './format.js';

export function makeRates(pkg, fx) {
  const fromPkg = {};
  pkg.positions.forEach((p) => {
    const c = normCur(p.cur);
    if (!(p.fx > 0) || !c) return;
    if (SUB[c]) fromPkg[SUB[c][0]] = p.fx * SUB[c][1]; else fromPkg[c] = p.fx;
  });
  const used = new Set(); // divisas valoradas con el cambio del paquete
  function rate(cur) {
    const c = normCur(cur);
    if (!c || c === 'EUR') return 1;
    if (SUB[c]) { const b = rate(SUB[c][0]); return b == null ? null : b / SUB[c][1]; }
    if (fx.live[c] > 0) return fx.live[c];
    if (fromPkg[c] > 0) { used.add(c); return fromPkg[c]; }
    return null;
  }
  return { rate, used };
}

// TIR anual desde el precio de hoy hasta un objetivo con fecha, contando los dividendos del camino.
// Con menos de tres meses por delante no se anualiza: el resultado no dice nada.
export function irrOf(target, dv, dateStr, pxNow) {
  const n = daysUntil(dateStr);
  if (!(isNum(target) && target >= 0 && pxNow > 0 && n != null && n >= 90)) return null;
  return Math.pow((target + (isNum(dv) ? dv : 0)) / pxNow, 365.25 / n) - 1;
}

// v1.8: la misma TIR con un mínimo de 3 años (escritorio v15.60): el mismo precio, cumplido entonces y cobrando mientras el dividendo
// de hoy. Sin esto, una tesis a un año gana a otra solo por tener la fecha más cerca. Nunca mejora la cifra.
const CMP_YEARS = 3;
export function irr3Of(irr, target, dv, dateStr, pxNow, dy) {
  const n = daysUntil(dateStr);
  if (!isNum(irr) || n == null) return null;
  const y = n / 365.25;
  if (y >= CMP_YEARS) return irr;
  const own = isNum(dv) && dv > 0, k = own ? dy * (CMP_YEARS - y) / CMP_YEARS : dy;
  return Math.min(irr, Math.pow((target + (own ? dv : 0)) / pxNow, 1 / CMP_YEARS) - 1 + k);
}

// v1.9: lectura de los escenarios con el precio de ahora (mismas reglas que TesisV2.scenarioIRR y scenarioRead del escritorio v16.80).
// Un escenario a cero es perderlo todo: cuenta, y no se le supone dividendo.
const SCK = ['bear', 'conservative', 'base', 'bull'];
export function scenRead(sc, px, dy, fix) {
  if (!sc || !sc.base || !(px > 0)) return null;
  const L = SCK.filter((k) => sc[k] && isNum(sc[k].p)).map((k) => {
    const s = sc[k], own = s.dv > 0 || s.p === 0, dv = s.dv > 0 ? s.dv : 0, n = daysUntil(s.d), y = n == null ? null : n / 365.25;
    const i0 = irrOf(s.p, dv, s.d, px), irr = i0 == null ? null : i0 + (own ? 0 : dy);
    const irr3 = irr == null ? null : fix || y >= CMP_YEARS ? irr : Math.pow((s.p + dv) / px, 1 / CMP_YEARS) - 1 + (s.p === 0 ? 0 : own ? dy * (CMP_YEARS - y) / CMP_YEARS : dy);
    const pr = isNum(s.pr) ? (s.pr > 1 ? s.pr / 100 : s.pr) : null;
    return { k, p: s.p, dv, own, y, irr, irr3, pr, tot: own ? (s.p + dv) / px - 1 : irr != null && dy ? Math.pow(1 + irr, y) - 1 : s.p / px - 1 };
  });
  const out = { L, base: L.find((x) => x.k === 'base'), bear: L.find((x) => x.k === 'bear') || null, own: false };
  const w = L.filter((x) => x.pr > 0), sum = w.reduce((a, x) => a + x.pr, 0);
  if (w.length >= 2 && Math.abs(sum - 1) <= 0.02) {
    out.own = true;
    const side = (f) => { const a = w.filter(f), pr = a.reduce((t, x) => t + x.pr, 0); return pr > 0 ? { pr, avg: a.reduce((t, x) => t + x.pr * x.tot, 0) / pr } : null; };
    out.win = side((x) => x.tot >= 0); out.lose = side((x) => x.tot < 0); out.ev = w.reduce((t, x) => t + x.pr * x.tot, 0);
    if (w.every((x) => x.irr != null)) { out.w = w; out.irrW = w.reduce((t, x) => t + x.pr * x.irr, 0); out.irrW3 = Math.min(out.irrW, w.reduce((t, x) => t + x.pr * x.irr3, 0)); }
  }
  return out;
}
// Precio al que los escenarios dan tu listón, todos con su probabilidad; y hasta qué probabilidad del negativo aguanta la tesis
export function priceFor(R, dy, h) {
  if (!R || !R.w) return null;
  const at = (x) => R.w.reduce((a, o) => a + o.pr * (Math.pow((o.p + o.dv) / x, 1 / o.y) - 1 + (o.own ? 0 : dy)), 0) - h;
  let lo = 1e-6, hi = 1e9;
  if (!(at(lo) > 0 && at(hi) < 0)) return null;
  for (let i = 0; i < 90; i++) { const m = Math.sqrt(lo * hi); if (at(m) > 0) lo = m; else hi = m; }
  return Math.sqrt(lo * hi);
}
export function bearLimit(R, h) {
  const b = R && R.w && R.w.find((x) => x.k === 'bear'), oth = b ? R.w.filter((x) => x !== b) : [], so = oth.reduce((t, x) => t + x.pr, 0);
  if (!b || !(so > 0)) return null;
  const A = oth.reduce((t, x) => t + x.pr * x.irr, 0) / so;
  return A <= h ? 0 : b.irr >= h ? 1 : (A - h) / (A - b.irr);
}

export function compute(pkg, quotes) {
  const { live, fx } = quotes;
  const R = makeRates(pkg, fx);
  const gen = pkg.generatedAt ? new Date(pkg.generatedAt) : null;
  const sameDay = gen && (gen.getFullYear() + '-' + String(gen.getMonth() + 1).padStart(2, '0') + '-' + String(gen.getDate()).padStart(2, '0')) === todayStr();

  let value = 0, dayPl = 0, invested = 0, nLive = 0;
  const pos = pkg.positions.map((p) => {
    const q = live['p:' + p.id];
    const isLive = !!q;
    const px = isLive ? q.px : p.px;
    const cur = normCur(isLive ? q.cur || p.cur : p.cur);
    const chg = isLive ? q.chg : (sameDay ? p.chg : null);
    let r = R.rate(cur);
    if (r == null && cur === normCur(p.cur) && p.fx > 0) r = p.fx;
    let val = isNum(px) && isNum(p.sh) && r != null ? p.sh * px * r : p.val;
    if (!isNum(val)) val = 0;
    const dpl = isNum(chg) && chg > -1 ? val * chg / (1 + chg) : 0;
    const pl = isNum(p.inv) ? val - p.inv : p.pl;
    const plPct = p.inv > 0 ? pl / p.inv : p.plPct;
    if (isLive) nLive++;
    value += val; dayPl += dpl; invested += isNum(p.inv) ? p.inv : 0;
    // Precio expresado en otra divisa (para escenarios, compra, 52 semanas).
    const priceIn = (c2) => {
      if (!isNum(px)) return null;
      const a = normCur(c2) || cur;
      if (a === cur) return px;
      const r2 = R.rate(a);
      return r != null && r2 ? px * r / r2 : null;
    };
    const at = isLive ? q.at : Date.parse(pkg.generatedAt);
    const today = isNum(chg) && isNum(at) && new Date(at).toDateString() === new Date().toDateString();
    const thc = (p.th && p.th.cur) || p.cur;
    const base = p.th && p.th.sc && p.th.sc.base && p.th.sc.base.p;
    const pxTh = isNum(px) ? priceIn(thc) : null;
    const pot = isNum(base) && pxTh > 0 ? base / pxTh - 1 : null;              // potencial al escenario base
    const pxCur = isNum(px) ? priceIn(p.cur) : null;
    const vsBuy = p.buy > 0 && isNum(pxCur) ? pxCur / p.buy - 1 : null;          // precio frente a tu compra (en su moneda)
    // schema 3: TIR anual al base y ponderada por las probabilidades (si las cuatro suman 1)
    const sc = (p.th && p.th.sc) || {};
    // v1.8: si el escenario no trae sus dividendos, se suma la rentabilidad por dividendo de hoy (como el escritorio)
    const dy = p.div && isNum(p.div.a) && pxCur > 0 && (!p.div.cur || normCur(p.div.cur) === normCur(p.cur)) && p.div.a / pxCur < 0.25 ? p.div.a / pxCur : 0;
    const irrB = sc.base ? irrOf(sc.base.p, sc.base.dv, sc.base.d, pxTh) : null, irr = irrB == null ? null : irrB + (sc.base.dv > 0 ? 0 : dy);
    // v1.8: con un mínimo de 3 años, para comparar tesis con plazos distintos (los arbitrajes conservan el suyo)
    const fix = !!(p.th && p.th.fix);
    const read = scenRead(sc, pxTh, dy, fix), irrW = read && isNum(read.irrW) ? read.irrW : null;
    const irr3 = !sc.base ? null : fix ? irr : irr3Of(irr, sc.base.p, sc.base.dv, sc.base.d, pxTh, dy);
    // v1.5: dónde está el precio de ahora frente a los escenarios (en la moneda de la tesis)
    const bear = sc.bear && isNum(sc.bear.p) ? sc.bear.p : null, baseP = isNum(base) ? base : null;
    const zone = isNum(pxTh) && pxTh > 0 ? (bear != null && pxTh < bear ? 'bear' : baseP != null && pxTh >= baseP ? 'base' : null) : null;
    return { p, px, cur, chg, today, isLive, pot, irr, irr3, irrW, read, dy, down: bear != null && pxTh > 0 ? bear / pxTh - 1 : null, vsBuy, pxTh, zone, src: isLive ? q.src : 'Escritorio', at: isLive ? q.at : Date.parse(pkg.generatedAt), val, dayPl: dpl, pl, plPct, priceIn, w: 0 };
  });
  pos.forEach((d) => { d.w = value > 0 ? d.val / value : null; });

  const cash = isNum(pkg.totals.cash) ? pkg.totals.cash : pkg.cash.reduce((s, c) => s + (c.a || 0), 0);
  const ideas = pkg.ideas.map((i) => {
    const q = live['i:' + i.t];
    const px = q ? q.px : i.px;
    const cur = normCur(q ? q.cur || i.cur : i.cur);
    let pxIn = px;
    if (q && cur !== normCur(i.cur)) { const a = R.rate(cur), b = R.rate(i.cur); pxIn = a && b ? px * a / b : null; }
    const hit = isNum(pxIn) && isNum(i.trg) && (i.dir === 'above' ? pxIn >= i.trg : pxIn <= i.trg);
    // schema 3: `st` = el escritorio dice que algo impide comprarla aunque esté en precio
    return { i, px: pxIn, chg: q ? q.chg : (sameDay ? i.chg : null), isLive: !!q, hit, blocked: !!i.st, irr: irrOf(i.base, 0, i.bd, pxIn), irr3: irr3Of(irrOf(i.base, 0, i.bd, pxIn), i.base, 0, i.bd, pxIn, 0), dist: isNum(pxIn) && i.trg > 0 ? pxIn / i.trg - 1 : null };
  });

  // Índice compuesto: variación del día (media ponderada de sus patas, como el escritorio).
  let bench = null;
  if (pkg.bench && pkg.bench.legs && pkg.bench.legs.length) {
    let cv = 0, cc = 0;
    pos.forEach((d) => { if (d.p.ty === 'Cripto' && isNum(d.chg)) { cv += d.val; cc += d.val * d.chg; } });
    let acc = 0, ws = 0, missing = [];
    pkg.bench.legs.forEach((l) => {
      const c = l.y ? (live['b:' + l.k] ? live['b:' + l.k].chg : null) : (cv > 0 ? cc / cv : null);
      if (isNum(c) && l.w > 0) { acc += l.w * c; ws += l.w; } else missing.push(l.n);
    });
    bench = { name: pkg.bench.name || 'Índice compuesto', chg: ws > 0 ? acc / ws : null, cover: ws, missing };
  }

  return {
    pos, ideas, sameDay, bench, anyToday: pos.some((d) => d.today) && pos.filter((d) => isNum(d.chg) && d.p.ty !== 'Cripto').every((d) => d.today),
    totals: { value, dayPl, dayPct: value - dayPl > 0 ? dayPl / (value - dayPl) : null, invested, pl: value - invested, plPct: invested > 0 ? (value - invested) / invested : null, cash, grand: value + cash },
    nLive, nPos: pos.length, fxFallback: [...R.used], rate: R.rate,
  };
}

// ---------- v1.9: plazos de Hacienda (del escritorio) ----------
// n = días hasta la fecha que manda: la de apertura si aún no se ha abierto; si no, la de cierre
export function taxDates(pkg) {
  return (pkg.tdates || []).map((x) => { const a = daysUntil(x.i), b = daysUntil(x.f), open = a <= 0 && x.i !== x.f; return { ...x, open, n: open ? b : a, end: b, at: open ? x.f : x.i }; }).filter((x) => x.end != null && x.end >= 0).sort((a, b) => a.n - b.n);
}

// ---------- avisos agregados ----------
export function alertsOf(pkg, M, quotes) {
  const out = { data: [], live: [], grave: [], sell: [], thesis: [], review: [], decide: [], tax: [], ideas: [], ideasBlocked: [], dates: [], later: [] };
  if (pkg.clone) out.data.push({ s: 'high', t: 'Datos del clon de pruebas', d: 'Este paquete lo subió el clon de pruebas del escritorio, no la app real.' });
  const age = (Date.now() - Date.parse(pkg.generatedAt)) / 86400000;
  if (age >= 2) out.data.push({ s: age >= 7 ? 'high' : 'med', t: 'Datos del escritorio de hace ' + Math.floor(age) + ' días', d: 'Nota de salud, avisos, escenarios y ciclo valen a esa fecha. Abre la app de escritorio para que suba una copia nueva.' });
  if (quotes.status && quotes.status.blocked) out.data.push({ s: 'med', t: 'El servicio de precios ha rechazado esta conexión', d: 'El intermediario por el que pasan Yahoo y los fondos no acepta consultas desde esta red. Prueba con los datos móviles en lugar del wifi. Para no depender de él, pon tu propio intermediario en Ajustes. Las acciones de EE. UU. con clave de Twelve Data y las criptos no pasan por ahí.' });
  if (M.fxFallback.length) out.data.push({ s: 'med', t: 'Cambio de divisa del escritorio', d: 'No se pudo obtener el cambio actual de ' + M.fxFallback.join(', ') + '; se usa el del paquete.' });
  const st = quotes.status;
  if (!st.running && st.lastAt && M.nPos - M.nLive > 0) {
    const miss = M.pos.filter((d) => !d.isLive).map((d) => d.p.t);
    out.data.push({ s: 'med', t: miss.length + ' sin cotización actual', d: 'Se valoran con el último precio del escritorio: ' + miss.join(', ') + '.' });
  }

  M.pos.forEach((d) => {
    const p = d.p, th = p.th || {};
    // v1.5: avisos que salen del precio de ahora, no del escritorio
    if (d.zone) out.live.push({ p, d, k: d.zone });
    (th.sell || []).forEach((s) => { if (s.x) out.sell.push({ p, s }); });
    (th.avisos || []).forEach((a) => out.thesis.push({ p, a }));
    // v1.7: los fallos graves (cambian la conclusión de la tesis) van aparte y cuentan como importantes
    (th.rev || []).forEach((r) => { if (r.g) out.grave.push({ p, r }); else if (r.l === 'w') out.review.push({ p, r }); });   // los informativos, en la ficha
    if (th.todo && th.todo.d && th.todo.d.length) out.decide.push({ p, d: th.todo.d });   // v1.9: lo que te toca decidir
    (th.ev || []).forEach((e) => { const n = daysUntil(e.d); if (n != null && n >= 0) (n <= 14 ? out.dates : out.later).push({ p, d: e.d, n, k: e.k, t: e.t, ok: e.ok }); });
    const ne = daysUntil(th.nextE);
    if (ne != null && ne >= 0 && !(th.ev || []).some((e) => e.d === th.nextE)) (ne <= 14 ? out.dates : out.later).push({ p, d: th.nextE, n: ne, k: 'Resultados', t: '', ok: null });
    // v1.8: catalizadores con día fijo (los que solo tienen una ventana, en la ficha)
    (th.cats || []).forEach((c) => { if (c.w || c.e) return; const n = daysUntil(c.d); if (n != null && n >= 0 && !(th.ev || []).some((e) => e.d === c.d)) (n <= 14 ? out.dates : out.later).push({ p, d: c.d, n, k: 'Catalizador', t: c.t, ok: null }); });
    const rv = daysUntil(th.review);
    if (rv != null) (rv <= 14 ? out.dates : out.later).push({ p, d: th.review, n: rv, k: 'Revisión de la tesis', t: rv < 0 ? 'Vencida' : '', ok: null });
  });
  out.thesis.sort((a, b) => (a.a.s === b.a.s ? 0 : a.a.s === 'high' ? -1 : 1));
  out.dates.sort((a, b) => a.n - b.n);
  out.later.sort((a, b) => a.n - b.n);
  out.tax = taxDates(pkg).filter((x) => x.n <= 30);
  out.ideas = M.ideas.filter((x) => x.hit && !x.blocked);
  out.ideasBlocked = M.ideas.filter((x) => x.hit && x.blocked);
  // Bajo el negativo es una decisión (tesis rota u oportunidad): cuenta como importante. Alcanzar el base, no.
  out.live.sort((a, b) => (a.k === b.k ? (b.d.w || 0) - (a.d.w || 0) : a.k === 'bear' ? -1 : 1));
  out.count = out.live.filter((x) => x.k === 'bear').length + out.grave.length + out.sell.length + out.thesis.filter((x) => x.a.s === 'high').length + out.ideas.length + out.data.filter((x) => x.s === 'high').length;
  return out;
}

// ---------- distribución ----------
export const DIST = { ty: 'Tipo', strat: 'Estrategia', sec: 'Sector', ctry: 'País', cur: 'Moneda' };
export function distribution(M, by) {
  const g = {};
  M.pos.forEach((d) => {
    let k = by === 'cur' ? (SUB[d.p.cur] ? SUB[d.p.cur][0] : d.p.cur) : d.p[by];
    if (by === 'cur' && d.p.ty === 'Cripto') k = 'Cripto';
    k = k || (by === 'strat' ? 'Sin clasificar' : 'Sin dato');
    g[k] = (g[k] || 0) + d.val;
  });
  const tot = M.totals.value || 1;
  return Object.entries(g).map(([k, v]) => ({ k, v, w: v / tot })).sort((a, b) => b.v - a.v);
}

// ---------- series ----------
export const RANGES = [['1m', '1 mes'], ['3m', '3 meses'], ['ytd', 'Este año'], ['1y', '1 año'], ['all', 'Todo']];
function cutDate(r) {
  const d = new Date();
  if (r === 'ytd') return d.getFullYear() + '-01-01';
  if (r === 'all') return '0000';
  const n = { '1m': 1, '3m': 3, '1y': 12 }[r] || 12;
  d.setMonth(d.getMonth() - n);
  return d.toISOString().slice(0, 10);
}
// Patrimonio real (fotos diarias del escritorio) + el punto de hoy con los precios del móvil.
export function histSeries(pkg, M, r) {
  if (!pkg.hist || !pkg.hist.length) return null;
  const pts = pkg.hist.map(([d, v, inv]) => ({ d, v, inv }));
  const t = todayStr();
  const last = pts[pts.length - 1];
  const now = { d: t, v: M.totals.value, inv: M.totals.invested };
  if (last.d === t) pts[pts.length - 1] = now; else if (last.d < t) pts.push(now);
  const c = cutDate(r);
  let out = pts.filter((p) => p.d >= c);
  if (out.length < 2) out = pts.slice(-2);
  return out.length >= 2 ? out : null;
}
// Cartera (posiciones de hoy) frente al índice, rebasadas a 100 el primer día común del periodo.
export function vsBench(pkg, r) {
  if (!pkg.nav || !pkg.bench || !pkg.bench.s) return null;
  const b = new Map(pkg.bench.s.map(([d, v]) => [d, v]));
  const c = cutDate(r);
  const common = pkg.nav.filter(([d]) => d >= c && b.has(d)).map(([d, v]) => ({ d, a: v, b: b.get(d) }));
  if (common.length < 2) return null;
  const a0 = common[0].a, b0 = common[0].b;
  const pts = common.map((x) => ({ d: x.d, a: x.a / a0 * 100, b: x.b / b0 * 100 }));
  const L = pts[pts.length - 1];
  return { pts, port: L.a / 100 - 1, bench: L.b / 100 - 1 };
}

// ---------- v1.5: rentabilidad esperada de la cartera ----------
// TIR del caso base de cada posición (con el precio de ahora), media ponderada por valor; y las que quedan por
// debajo de tu listón (el del escritorio; 12 % si el paquete no lo trae).
export function bookReturn(pkg, M) {
  const h = pkg.hurdle && isNum(pkg.hurdle.h) ? pkg.hurdle.h : 0.12;
  const withIrr = M.pos.filter((d) => isNum(d.irr) && d.val > 0);
  const vw = withIrr.reduce((s, d) => s + d.val, 0);
  if (!vw) return null;
  const irr = withIrr.reduce((s, d) => s + d.val * d.irr, 0) / vw;
  const irr3 = withIrr.reduce((s, d) => s + d.val * d.irr3, 0) / vw;   // v1.8: el listón se compara con esta
  const below = withIrr.filter((d) => d.irr3 < h).sort((a, b) => a.irr3 - b.irr3);
  const noIrr = M.pos.filter((d) => !isNum(d.irr) && d.val > 0);
  return { irr, irr3, hurdle: h, market: pkg.hurdle && isNum(pkg.hurdle.m) ? pkg.hurdle.m : null, hurdleFromPkg: !!(pkg.hurdle && isNum(pkg.hurdle.h)),
    cover: M.totals.value > 0 ? vw / M.totals.value : null, below, belowW: M.totals.value > 0 ? below.reduce((s, d) => s + d.val, 0) / M.totals.value : null, noIrr };
}

// ---------- v1.7: de dónde sale tu resultado, sumado ----------
// Suma de las posiciones con más de un año y datos (lo calcula el escritorio por posición, en fracciones de lo invertido).
export function resultSplit(M) {
  const rows = M.pos.filter((d) => d.p.rd && d.p.rd.ok && !d.p.rd.early && isNum(d.p.rd.tot) && d.p.inv > 0);
  if (!rows.length) return M.pos.some((d) => d.p.rd && d.p.rd.ok) ? { rows: [], early: M.pos.filter((d) => d.p.rd && d.p.rd.ok && d.p.rd.early).length } : null;
  const inv = rows.reduce((s, d) => s + d.p.inv, 0), sum = (k) => rows.reduce((s, d) => s + (isNum(d.p.rd[k]) ? d.p.rd[k] * d.p.inv : 0), 0) / inv;
  const o = { rows, inv, s: sum('s'), m: sum('m'), x: sum('x'), fx: sum('fx'), dv: sum('dv'), tot: sum('tot'), early: M.pos.filter((d) => d.p.rd && d.p.rd.ok && d.p.rd.early).length,
    cover: M.totals.invested > 0 ? inv / M.totals.invested : null };
  const biz = o.s + o.m;
  o.t = o.x > 0 && o.x > Math.max(0, biz) ? 'El múltiplo aporta más que el negocio: buena parte del resultado depende de lo que el mercado esté dispuesto a pagar.'
    : biz > 0 && biz >= Math.abs(o.x) ? 'El resultado lo explica sobre todo el negocio (ventas y margen), no el múltiplo.'
    : biz > 0 && o.x < 0 ? 'El negocio ha crecido, pero el mercado paga hoy un múltiplo menor que cuando compraste.'
    : 'Ventas y margen restan: el resultado no viene del negocio.';
  return o;
}

// ---------- v1.5: dividendos ----------
// Renta anual estimada con el dividendo de cada tesis (en EUR al cambio de ahora) y próximos cobros.
export function dividends(pkg, M, days = 60) {
  const rows = [], next = [];
  let annual = 0;
  M.pos.forEach((d) => {
    const v = d.p.div;
    if (!v || !(d.p.sh > 0)) return;
    const r = M.rate(v.cur || d.p.cur);
    if (r == null) return;
    const a = isNum(v.a) ? d.p.sh * v.a * r : 0;
    annual += a;
    if (a > 0) rows.push({ d, a, y: d.val > 0 ? a / d.val : null });
    const when = v.pay && daysUntil(v.pay) >= 0 ? v.pay : v.ex && daysUntil(v.ex) >= 0 ? v.ex : null;
    const n = daysUntil(when);
    if (when && n != null && n <= days) next.push({ d, date: when, n, kind: when === v.pay ? 'pago' : 'ex', ex: v.ex, pay: v.pay, amt: isNum(v.x) ? d.p.sh * v.x * r : null, f: v.f });
  });
  rows.sort((a, b) => b.a - a.a);
  next.sort((a, b) => a.n - b.n);
  const ttm = pkg.divs && isNum(pkg.divs.ttm) ? pkg.divs : null;
  if (!annual && !next.length && !ttm) return null;
  return { annual, yld: M.totals.value > 0 && annual > 0 ? annual / M.totals.value : null, rows, next, ttm, n: rows.length };
}

