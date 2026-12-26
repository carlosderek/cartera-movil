// views.js — Las pantallas. Cada función devuelve HTML; app.js engancha los eventos por delegación.
import { eur, signedEur, pct, num, price, cls, date, dateTime, daysUntil, esc, paras, isNum, time, secret } from './format.js';
import { DEFAULT_PROXY } from './data.js';
import { DIST, RANGES, distribution, histSeries, vsBench, bookReturn, dividends, resultSplit, taxDates, priceFor, bearLimit } from './model.js';

const SCN = [['bear', 'Negativo'], ['conservative', 'Conservador'], ['base', 'Base'], ['bull', 'Optimista']];
const SCN_SHORT = { bear: 'neg.', conservative: 'cons.', base: 'base', bull: 'opt.' };
const TY = { all: 'Todas', 'Acción': 'Acciones', Cripto: 'Cripto', Fondo: 'Fondos' };
export const SORTS = [
  ['val', 'Valor'], ['chg', 'Día %'], ['dayPl', 'Día €'], ['plPct', 'Ganancia %'], ['pl', 'Ganancia €'],
  ['pot', 'Potencial al base'], ['irr', 'TIR anual (mín. 3 años)'], ['vsBuy', 'Precio frente a tu compra'], ['health', 'Salud'], ['name', 'Nombre'],
];

const cap = (t) => { t = String(t || ''); return t.charAt(0).toUpperCase() + t.slice(1); };
const prob = (x) => (isNum(x) ? (x > 1 ? x / 100 : x) : null);
const healthCls = (h) => (!isNum(h) ? 'na' : h >= 70 ? 'good' : h >= 40 ? 'mid' : 'bad');
const dayWord = (d) => (d.today ? 'hoy' : 'últ. sesión');
const chev = '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

function healthDot(h) {
  return '<span class="hdot ' + healthCls(h) + '" title="Salud ' + (isNum(h) ? Math.round(h) : '—') + '">' + (isNum(h) ? Math.round(h) : '–') + '</span>';
}
function chip(text, kind) { return '<span class="chip ' + (kind || '') + '">' + esc(text) + '</span>'; }

// ---------- gráficas ----------
function lineChart(lines, opt) {
  const W = 320, H = 150, P = { l: 4, r: 4, t: 8, b: 20 };
  const hl = (opt.hlines || []).filter((h) => isNum(h.v));
  const all = lines.flatMap((l) => l.v.filter(isNum));
  if (!all.length) return '';
  hl.forEach((h) => all.push(h.v));
  let lo = Math.min(...all), hi = Math.max(...all);
  if (hi - lo < 1e-9) { hi += 1; lo -= 1; }
  const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
  const n = lines[0].v.length;
  const x = (i) => P.l + (n > 1 ? i / (n - 1) : 0) * (W - P.l - P.r);
  const y = (v) => P.t + (1 - (v - lo) / (hi - lo)) * (H - P.t - P.b);
  let g = '';
  hl.forEach((h) => {
    const yy = y(h.v).toFixed(1);
    g += '<line class="hl ' + h.cls + '" x1="' + P.l + '" x2="' + (W - P.r) + '" y1="' + yy + '" y2="' + yy + '"/><text class="ax end hl ' + h.cls + '" x="' + (W - P.r) + '" y="' + (y(h.v) - 3).toFixed(1) + '">' + esc(h.l) + '</text>';
  });
  if (isNum(opt.ref)) g += '<line class="ref" x1="' + P.l + '" x2="' + (W - P.r) + '" y1="' + y(opt.ref).toFixed(1) + '" y2="' + y(opt.ref).toFixed(1) + '"/>';
  lines.forEach((l) => {
    let d = '', pen = false;
    l.v.forEach((v, i) => { if (!isNum(v)) { pen = false; return; } d += (pen ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); pen = true; });
    if (!d) return;
    if (l.fill) {
      const first = l.v.findIndex(isNum), last = l.v.length - 1 - [...l.v].reverse().findIndex(isNum);
      g += '<path class="area ' + l.cls + '" d="' + d + 'L' + x(last).toFixed(1) + ' ' + (H - P.b) + 'L' + x(first).toFixed(1) + ' ' + (H - P.b) + 'Z"/>';
    }
    g += '<path class="ln ' + l.cls + '" d="' + d + '"/>';
  });
  g += '<text class="ax" x="' + P.l + '" y="' + (H - 5) + '">' + esc(opt.from) + '</text><text class="ax end" x="' + (W - P.r) + '" y="' + (H - 5) + '">' + esc(opt.to) + '</text>';
  return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="' + esc(opt.label || 'Gráfica') + '">' + g + '</svg>';
}
function rangeChips(cur, attr) {
  return '<div class="chips">' + RANGES.map(([k, l]) => '<button data-' + attr + '="' + k + '" class="' + (cur === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>';
}
function histCard(S) {
  const pts = histSeries(S.pkg, S.M, S.ui.range);
  if (!pts) return '';
  const v0 = pts[0], v1 = pts[pts.length - 1];
  const gain0 = isNum(v0.inv) ? v0.v - v0.inv : null, gain1 = isNum(v1.inv) ? v1.v - v1.inv : null;
  const dg = isNum(gain0) && isNum(gain1) ? gain1 - gain0 : null;
  return '<section class="card"><h2>Evolución del patrimonio</h2>' + rangeChips(S.ui.range, 'range') +
    lineChart([{ v: pts.map((p) => p.inv), cls: 'inv' }, { v: pts.map((p) => p.v), cls: 'val', fill: true }], { from: date(v0.d), to: date(v1.d), label: 'Valor de las posiciones' }) +
    '<div class="legend"><span><i class="lg val"></i>Valor de las posiciones</span><span><i class="lg inv"></i>Coste</span></div>' +
    '<div class="kv"><span>Cambio del valor</span><b class="' + cls(v1.v - v0.v) + '">' + signedEur(v1.v - v0.v) + '</b></div>' +
    (isNum(dg) ? '<div class="kv"><span>Cambio de la ganancia <small class="muted">(descuenta aportaciones)</small></span><b class="' + cls(dg) + '">' + signedEur(dg) + '</b></div>' : '') +
    '<p class="foot">Fotos diarias del escritorio (solo los días que lo abriste) y el punto de hoy con los precios del móvil. No incluye la liquidez.</p></section>';
}
function benchCard(S) {
  const r = vsBench(S.pkg, S.ui.brange);
  const b = S.M.bench;
  if (!r && !b) return '';
  let h = '<section class="card"><h2>Frente al ' + esc((S.pkg.bench && S.pkg.bench.name) || 'índice') + '</h2>';
  if (b && isNum(b.chg)) {
    const me = S.M.totals.dayPct;
    const diff = isNum(me) ? me - b.chg : null;
    h += '<div class="vs"><div><span>Tu cartera</span><b class="' + cls(me) + '">' + pct(me) + '</b></div><div><span>Índice</span><b class="' + cls(b.chg) + '">' + pct(b.chg) + '</b></div>' +
      '<div><span>Diferencia</span><b class="' + cls(diff) + '">' + (isNum(diff) ? pct(diff).replace(' %', ' pp') : '—') + '</b></div></div>' +
      '<p class="foot">Variación ' + (S.M.anyToday ? 'de hoy' : 'de la última sesión') + '.' + (b.missing.length ? ' Sin dato: ' + esc(b.missing.join(', ')) + '.' : '') + '</p>';
  }
  if (r) {
    h += rangeChips(S.ui.brange, 'brange') +
      lineChart([{ v: r.pts.map((p) => p.b), cls: 'bench' }, { v: r.pts.map((p) => p.a), cls: 'port' }], { from: date(r.pts[0].d), to: date(r.pts[r.pts.length - 1].d), ref: 100, label: 'Cartera frente al índice' }) +
      '<div class="legend"><span><i class="lg port"></i>Tu cartera <b class="' + cls(r.port) + '">' + pct(r.port, 1) + '</b></span><span><i class="lg bench"></i>Índice <b class="' + cls(r.bench) + '">' + pct(r.bench, 1) + '</b></span></div>' +
      '<p class="foot">De cierre a cierre, con dividendos y sin que cuente cuándo entra o sale dinero: la misma curva de Inicio y Análisis en el escritorio. Índice en euros con dividendos, rebalanceo ' + esc((S.pkg.bench && S.pkg.bench.rebalance) || 'mensual') + '.</p>';
  } else if (S.pkg.schema >= 2) h += '<p class="foot">El escritorio aún no ha subido las series del periodo: se añaden cuando lo abres y carga «Cómo va».</p>';
  const legs = (S.pkg.bench && S.pkg.bench.legs) || [];
  if (legs.length) h += '<div class="legs">' + legs.map((l) => '<span>' + esc(l.n) + ' <b>' + pct(l.w, 0, false) + '</b></span>').join('') + '</div>';
  return h + '</section>';
}
function distCard(S) {
  const by = S.ui.dist;
  const rows = distribution(S.M, by);
  const show = rows.slice(0, 8), rest = rows.slice(8);
  if (rest.length) show.push({ k: 'Otros (' + rest.length + ')', v: rest.reduce((a, b) => a + b.v, 0), w: rest.reduce((a, b) => a + b.w, 0) });
  const max = Math.max(...show.map((r) => r.w), 0.0001);
  return '<section class="card"><h2>Distribución</h2><div class="chips">' + Object.entries(DIST).map(([k, l]) => '<button data-dist="' + k + '" class="' + (by === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>' +
    show.map((r) => '<div class="dbar"><div class="dlbl"><span>' + esc(r.k) + '</span><b>' + pct(r.w, 1, false) + ' <small class="muted">' + eur(r.v) + '</small></b></div><div class="dtrack"><i style="width:' + (r.w / max * 100).toFixed(1) + '%"></i></div></div>').join('') +
    '<p class="foot">Sobre el valor de las posiciones, sin liquidez.</p></section>';
}

function thesisCard(S) {
  const pos = S.M.pos, tot = S.M.totals.value || 1;
  let hw = 0, hs = 0, pw = 0, ps = 0;
  const band = { good: 0, mid: 0, bad: 0, na: 0 }, cnt = { good: 0, mid: 0, bad: 0, na: 0 };
  pos.forEach((d) => {
    const h = d.p.th && d.p.th.health, k = healthCls(h);
    band[k] += d.val; cnt[k]++;
    if (isNum(h)) { hw += d.val; hs += d.val * h; }
    if (isNum(d.pot)) { pw += d.val; ps += d.val * d.pot; }
  });
  if (!hw && !pw) return '';
  const touched = S.alerts ? S.alerts.sell.length : 0;
  const L = { good: 'Sanas (70+)', mid: 'A vigilar (40–69)', bad: 'Débiles (<40)', na: 'Sin nota' };
  const avg = hw ? hs / hw : null;
  return '<section class="card"><h2>Tus tesis</h2><div class="vs">' +
    '<div><span>Salud media</span><b class="h-' + healthCls(avg) + '">' + (isNum(avg) ? Math.round(avg) : '—') + '</b></div>' +
    '<div><span>Potencial al base</span><b class="' + cls(pw ? ps / pw : null) + '">' + (pw ? pct(ps / pw, 0) : '—') + '</b></div>' +
    '<div><span>Ventas tocadas</span><b class="' + (touched ? 'down' : '') + '">' + touched + '</b></div></div>' +
    '<div class="hbar">' + ['good', 'mid', 'bad', 'na'].filter((k) => band[k] > 0).map((k) => '<i class="' + k + '" style="width:' + (band[k] / tot * 100).toFixed(1) + '%"></i>').join('') + '</div>' +
    ['good', 'mid', 'bad', 'na'].filter((k) => cnt[k]).map((k) => '<div class="kv"><span><i class="sw ' + k + '"></i>' + L[k] + ' <small class="muted">· ' + cnt[k] + '</small></span><b>' + pct(band[k] / tot, 0, false) + '</b></div>').join('') +
    '<p class="foot">Medias ponderadas por valor. Potencial sobre el ' + pct(pw / tot, 0, false) + ' de la cartera que tiene escenario base. Notas del escritorio a fecha de ' + dateTime(S.pkg.generatedAt) + '.</p></section>';
}

// v1.5: TIR de la cartera frente a tu listón y las posiciones que no lo alcanzan
function returnCard(S) {
  const R = bookReturn(S.pkg, S.M);
  if (!R) return '';
  const open = S.ui.open.has('below'), list = open ? R.below : R.below.slice(0, 5);
  const row = (d) => '<a class="row" href="#/pos/' + encodeURIComponent(d.p.id) + '"><div class="row-l"><b>' + esc(d.p.t) + '</b><small>' + pct(d.w, 1, false) + ' de la cartera</small></div>' +
    '<div class="row-r"><b class="' + (d.irr3 < 0 ? 'down' : '') + '">' + pct(d.irr3, 1) + '</b><small class="muted">anual</small></div>' + chev + '</a>';
  return '<section class="card"><h2>Rentabilidad esperada</h2><div class="vs">' +
    '<div><span>TIR del base</span><b class="' + cls(R.irr3 - R.hurdle) + '">' + pct(R.irr3, 1) + '</b>' + (R.irr - R.irr3 > 0.0005 ? '<small class="muted">' + pct(R.irr, 1) + ' en su fecha</small>' : '') + '</div>' +
    '<div><span>Tu listón</span><b>' + pct(R.hurdle, 0, false) + '</b></div>' +
    '<div><span>Por debajo</span><b class="' + (R.below.length ? 'down' : '') + '">' + R.below.length + '</b><small class="muted">' + pct(R.belowW, 0, false) + ' del valor</small></div></div>' +
    (R.below.length ? '<h3>Por debajo de tu listón · candidatas a rotar</h3>' + list.map(row).join('') +
      (R.below.length > 5 ? '<button class="fold sub' + (open ? ' open' : '') + '" data-fold="below"><h3>' + (open ? 'Ver menos' : 'Ver las ' + R.below.length) + '</h3>' + chev + '</button>' : '')
      : '<p class="muted small">Todas las posiciones con escenario base superan tu listón.</p>') +
    '<p class="foot">TIR anual desde el precio de ahora hasta el escenario base, con dividendos y un mínimo de 3 años (una tesis a un año no gana a otra solo por tener la fecha más cerca); media ponderada por valor sobre el ' + pct(R.cover, 0, false) + ' de la cartera que la tiene' +
    (R.noIrr.length ? ' (' + R.noIrr.length + ' sin TIR: sin escenario base, sin fecha o a menos de tres meses)' : '') + '. Es el caso base, no el esperado.' +
    (R.hurdleFromPkg ? '' : ' Listón por defecto: el escritorio aún no lo envía.') + '</p></section>';
}

// v1.5: dividendos. Renta estimada con el dividendo de cada tesis; cobrados en 12 meses, del escritorio.
const FREQ = { mensual: 'mensual', trimestral: 'trimestral', semestral: 'semestral', anual: 'anual', extraordinario: 'extraordinario' };
function divCard(S) {
  const D = dividends(S.pkg, S.M);
  if (!D) return '';
  const open = S.ui.open.has('divs');
  const when = (n) => (n === 0 ? 'hoy' : n === 1 ? 'mañana' : 'en ' + n + ' días');
  return '<section class="card"><h2>Dividendos</h2><div class="vs two">' +
    '<div><span>Renta anual estimada</span><b>' + (D.annual > 0 ? eur(D.annual) : '—') + '</b>' + (isNum(D.yld) ? '<small class="muted">' + pct(D.yld, 1, false) + ' de la cartera</small>' : '') + '</div>' +
    '<div><span>Cobrado en 12 meses</span><b>' + (D.ttm ? eur(D.ttm.ttm) : '—') + '</b>' + (D.ttm ? '<small class="muted">' + D.ttm.n + ' cobros</small>' : '') + '</div></div>' +
    (D.next.length ? '<h3>Próximos 60 días</h3>' + D.next.map((x) => '<div class="date-row"><div class="date-d"><b>' + date(x.date) + '</b><small>' + when(x.n) + '</small></div><div><b><a href="#/pos/' + encodeURIComponent(x.d.p.id) + '">' + esc(x.d.p.t) + '</a> · ' + (x.kind === 'pago' ? 'pago' : 'ex-dividendo') + '</b>' +
      '<p>' + [isNum(x.amt) ? '≈ ' + eur(x.amt) : null, x.kind === 'pago' && x.ex ? 'ex ' + date(x.ex) : x.kind === 'ex' && x.pay ? 'pago ' + date(x.pay) : null, FREQ[x.f] || null].filter(Boolean).join(' · ') + '</p></div></div>').join('') : '') +
    (D.rows.length ? '<button class="fold sub' + (open ? ' open' : '') + '" data-fold="divs"><h3>Por posición · ' + D.rows.length + '</h3>' + chev + '</button>' +
      (open ? D.rows.map((r) => '<div class="kv"><span>' + esc(r.d.p.t) + (isNum(r.y) ? ' <small class="muted">' + pct(r.y, 1, false) + '</small>' : '') + '</span><b>' + eur(r.a) + '</b></div>').join('') : '') : '') +
    '<p class="foot">La renta estimada sale del dividendo que recoge cada tesis (' + D.n + (D.n === 1 ? ' posición' : ' posiciones') + '), al cambio de ahora y sin retenciones; las posiciones sin ese dato no cuentan. Los cobrados son los que tiene registrados el escritorio, ya en euros.</p></section>';
}

// v1.9: plazos de Hacienda (escritorio v17.30)
const taxWhen = (x) => (x.nc && !x.open ? 'se abre en abril, día sin confirmar' : (x.i === x.f ? '' : x.open ? 'acaba ' : 'se abre ') + (x.n === 0 ? 'hoy' : x.n === 1 ? 'mañana' : 'en ' + x.n + ' días'));
const taxRow = (x) => '<div class="date-row"><div class="date-d"><b>' + (x.nc && !x.open ? '¿abril?' : date(x.at)) + '</b><small>' + taxWhen(x) + '</small></div><div><b>' + esc(x.k) + ' · ' + esc(x.t) + '</b>' + (x.d ? '<p>' + esc(x.d) + '</p>' : '') + '</div></div>';
function taxDatesBlock(S) {
  const L = taxDates(S.pkg);
  return L.length ? '<h3>Plazos de Hacienda</h3>' + L.map(taxRow).join('') : '';
}

// v1.8: fin de año (escritorio v15.80): qué ganancia o pérdida lleva dentro cada posición para Hacienda y su efecto en la cuota
function closeBlock(S, C, yl) {
  const left = Math.max(0, daysUntil(C.y + '-12-31')), open = S.ui.open.has('tax'), now = new Date();
  const until = (w) => { const d = new Date(now.getFullYear(), now.getMonth() + w, 1), last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(now.getDate(), last)); d.setDate(d.getDate() + 1); return date(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')); };
  const row = (d) => { const y = d.p.yc; return '<a class="row" href="#/pos/' + encodeURIComponent(d.p.id) + '"><div class="row-l"><b>' + esc(d.p.t) + (y.ap ? ' <small class="muted">≈</small>' : '') + '</b><small>' + (y.u ? 'cripto: plazo sin criterio oficial' : 'sin recomprar hasta el ' + until(y.w)) + '</small>' + (y.df ? '<small class="warn-t">' + eur(y.df) + ' quedarían aplazados</small>' : '') + '</div>' +
    '<div class="row-r"><b class="down">' + signedEur(y.g) + '</b><small class="muted">cuota ' + signedEur(y.q) + '</small></div>' + chev + '</a>'; };
  return '<h3>Fin de año · ' + (left > 1 ? 'quedan ' + left + ' días' : left === 1 ? 'queda 1 día' : 'último día') + '</h3><div class="vs">' +
      '<div><span>Cuota si no vendes más</span><b>' + eur(C.cuota) + '</b><small class="muted">antes de deducciones y retenciones</small></div>' +
      '<div><span>Pérdida sin realizar</span><b class="down">' + signedEur(C.l) + '</b><small class="muted">' + C.nL + (C.nL === 1 ? ' posición' : ' posiciones') + '</small></div>' +
      '<div><span>Ganancia sin realizar</span><b class="up">' + signedEur(C.g) + '</b><small class="muted">' + C.nG + (C.nG === 1 ? ' posición' : ' posiciones') + '</small></div></div>' +
    (C.pend < -0.5 || C.pend > 0.5 ? '<p class="hint">Pérdidas de otros años por compensar: ' + eur(Math.abs(C.pend)) + (C.prop ? ' (propuestas por el escritorio, sin confirmar)' : '') + '.</p>' : '') +
    (C.cad && C.cad.length ? '<p class="hint warn-t">Las de ' + C.cad.map(esc).join(', ') + ' caducan con este ejercicio.</p>' : '') +
    (yl.length ? '<h3>Si vendieras hoy, posición a posición</h3>' + (open ? yl : yl.slice(0, 5)).map(row).join('') +
      (yl.length > 5 ? '<button class="fold sub' + (open ? ' open' : '') + '" data-fold="tax"><h3>' + (open ? 'Ver menos' : 'Ver las ' + yl.length) + '</h3>' + chev + '</button>' : '') : '') +
    '<p class="foot">Con el precio del escritorio del ' + date(String(S.pkg.generatedAt || '').slice(0, 10)) + ', FIFO y sin la comisión de venta. El efecto en la cuota es vendiendo solo esa posición entera: no se suman.' + (C.sin && C.sin.length ? ' Sin calcular: ' + C.sin.map(esc).join(', ') + '.' : '') + ' Son cifras para decidir, no un consejo.</p>';
}

// v1.6: fiscal del año (del escritorio, FIFO y regla de los dos meses) y pérdidas latentes con el precio de ahora
function taxCard(S) {
  const X = S.pkg.tax;
  const losers = S.M.pos.filter((d) => isNum(d.pl) && d.pl < -0.5 && d.p.ty !== 'Fondo').sort((a, b) => a.pl - b.pl);
  if (!X && !losers.length) return '';
  const open = S.ui.open.has('tax'), openS = S.ui.open.has('taxs'), lat = losers.reduce((s, d) => s + d.pl, 0);
  const net = X ? (X.val || 0) + (X.cr || 0) : null;
  const blocked = (d) => d.p.tax && d.p.tax.free && daysUntil(d.p.tax.free) > 0;
  const row = (d) => '<a class="row" href="#/pos/' + encodeURIComponent(d.p.id) + '"><div class="row-l"><b>' + esc(d.p.t) + '</b><small' + (blocked(d) ? ' class="warn-t"' : '') + '>' +
    (blocked(d) ? 'compra del ' + date(d.p.tax.lb) + ': la pérdida se difiere si vendes antes del ' + date(d.p.tax.free) : pct(d.plPct, 1) + ' sobre tu precio medio') + '</small></div>' +
    '<div class="row-r"><b class="down">' + signedEur(d.pl) + '</b></div>' + chev + '</a>';
  const C = S.pkg.close && S.pkg.close.y === String(new Date().getFullYear()) ? S.pkg.close : null;
  const yl = C ? S.M.pos.filter((d) => d.p.yc && d.p.yc.g < -0.5).sort((a, b) => a.p.yc.g - b.p.yc.g) : [];
  return '<section class="card"><h2>Fiscal ' + esc(X ? X.y : String(new Date().getFullYear())) + '</h2>' +
    (X ? '<div class="vs">' +
      '<div><span>Resultado computable</span><b class="' + cls(net) + '">' + signedEur(net) + '</b><small class="muted">' + X.n + (X.n === 1 ? ' venta' : ' ventas') + (X.cr != null ? ' · cripto ' + signedEur(X.cr) : '') + '</small></div>' +
      '<div><span>Dividendos cobrados</span><b>' + eur(X.div) + '</b><small class="muted">en el año, netos</small></div>' +
      '<div><span>Pérdidas diferidas</span><b class="' + (X.def > 0 ? 'down' : '') + '">' + (X.def > 0 ? eur(X.def) : '—') + '</b><small class="muted">regla de recompra</small></div></div>' : '') +
    (C ? closeBlock(S, C, yl) : losers.length ? '<h3>En pérdida con el precio de ahora · ' + signedEur(lat) + '</h3>' + (open ? losers : losers.slice(0, 5)).map(row).join('') +
      (losers.length > 5 ? '<button class="fold sub' + (open ? ' open' : '') + '" data-fold="tax"><h3>' + (open ? 'Ver menos' : 'Ver las ' + losers.length) + '</h3>' + chev + '</button>' : '') : '') +
    taxDatesBlock(S) +
    (X && X.top && X.top.length ? '<button class="fold sub' + (openS ? ' open' : '') + '" data-fold="taxs"><h3>Ventas del año que más pesan</h3>' + chev + '</button>' +
      (openS ? X.top.map((l) => '<div class="kv"><span>' + esc(l.t) + ' <small class="muted">' + date(l.d) + (l.df ? ' · ' + eur(l.df) + ' diferidos' : '') + '</small></span><b class="' + cls(l.v) + '">' + signedEur(l.v) + '</b></div>').join('') : '') : '') +
    (X && X.pend && X.pend.length ? '<p class="hint">Pérdidas diferidas que entrarán cuando vendas: ' + X.pend.map((x) => esc(x.t) + ' ' + eur(x.a)).join(' · ') + '</p>' : '') +
    '<p class="foot">' + (X ? 'Cálculo del escritorio: FIFO, euros al cambio de cada día y regla de recompra' + (X.inc ? '; ' + X.inc + (X.inc === 1 ? ' venta incompleta no cuenta' : ' ventas incompletas no cuentan') : '') + (X.fx ? '; ' + X.fx + ' con cambio provisional' : '') + '. ' : '') +
    (C ? '' : 'Las pérdidas latentes son con tu precio medio, no FIFO, y antes de comisiones. ') + 'Una pérdida no computa en la parte que recompres dentro del plazo: dos meses en mercados regulados de la UE y un año en el resto. Orientativo: el dato bueno es el del bróker.</p></section>';
}

// v1.8: salidas posibles de la fase, con sus señales, y qué parte de la cartera gana o pierde en cada una
function exitsBlock(c, ui) {
  // v1.9: cada señal con su valor, su umbral y si se acerca o se aleja
  const has = c.out.ex.some((e) => e.sig && e.sig.length), open = has && ui && ui.open.has('exits');
  const sig = (e) => (!open || !e.sig ? '' : '<div class="sigs">' + e.sig.map((s) => '<div class="' + (s.ok === 1 ? 'y' : s.ok === 0 ? 'n' : 'q') + '"><i>' + (s.ok === 1 ? '✓' : s.ok === 0 ? '✗' : '?') + '</i><span>' + esc(s.l) + (s.v ? '<small class="muted">' + esc(s.v) + ' (umbral ' + esc(s.th) + ')' + (s.ok === 0 ? ' · le falta ' + esc(s.g) : '') + (s.mv ? ' · ' + esc(s.mv) : '') + '</small>' : '') + '</span></div>').join('') + '</div>');
  const o = c.out, sp = (s) => (s ? '<span class="xs"><i class="g" style="width:' + (s[0] * 100).toFixed(1) + '%"></i><i class="x" style="width:' + ((1 - s[0] - s[1]) * 100).toFixed(1) + '%"></i><i class="p" style="width:' + (s[1] * 100).toFixed(1) + '%"></i></span><small><span class="up">' + pct(s[0], 0, false) + '</span> · <span class="down">' + pct(s[1], 0, false) + '</span></small>' : '');
  const row = (l, sub, s) => '<div class="xr"><div><b>' + l + '</b><small class="muted">' + sub + '</small></div><div class="xv">' + sp(s) + '</div></div>';
  return '<div class="xrs">' + row('Si sigue igual', o.stay ? o.stay[0] + ' de ' + o.stay[1] + ' señales' : 'fase actual', o.now) +
    o.ex.map((e) => row('→ ' + e.to + ' · ' + esc(e.l), (isNum(e.p) ? pct(e.p, 0, false) + ' · ' : '') + e.m + ' de ' + e.n + ' señales', e.s) + sig(e)).join('') +
    (has ? '<button class="fold sub' + (open ? ' open' : '') + '" data-fold="exits"><h3>' + (open ? 'Ocultar' : 'Ver') + ' las señales de cada salida</h3>' + chev + '</button>' : '') +
    '<p class="foot">Verde, la parte de tu cartera que gana en esa fase; rojo, la que pierde.' + (o.au ? ' Probabilidades del autor del modelo.' : '') + '</p></div>';
}

// v1.9: apartados de una pantalla larga. Los vacíos no salen; con uno solo, no hace falta la barra
function subTabs(key, cur, parts) {
  const P = parts.filter((x) => x[2]);
  if (!P.length) return '';
  const on = P.find((x) => x[0] === cur) || P[0];
  return (P.length > 1 ? '<div class="subtabs" role="tablist">' + P.map((x) => '<button role="tab" aria-selected="' + (x === on) + '" data-sub="' + key + ':' + x[0] + '" class="' + (x === on ? 'on' : '') + '">' + x[1] + '</button>').join('') + '</div>' : '') + on[2];
}

// v1.9: la conclusión de riesgo de Análisis en el escritorio (v17.70)
function riskSumCard(S) {
  const R = S.pkg.stress && S.pkg.stress.rk;
  if (!R) return '';
  const n1 = (x) => num(x, x < 10 ? 1 : 0), g = R.g, more = g ? g.n - Math.min(6, g.t.length) : 0;
  return '<section class="card"><h2>Cuánto depende de unas pocas</h2><ul class="must">' +
    '<li>Tienes ' + R.n + ' posiciones, pero por lo que pesan equivalen a <b>' + n1(R.eq) + '</b> iguales. ' + esc(R.a[0]) + ' es el ' + pct(R.a[1], 0, false) + ' y las cinco mayores, el ' + pct(R.c5, 0, false) + '. Si ' + esc(R.a[0]) + ' cayera a la mitad, la cartera perdería un <b class="down">' + pct(R.a[1] / 2, 0, false) + '</b>.</li>' +
    (isNum(R.ne) ? '<li>Por cómo se mueven son todavía menos: unas <b>' + n1(R.ne) + '</b> apuestas independientes.' + (g ? ' Van a la vez ' + g.t.slice(0, 6).map(esc).join(', ') + (more > 0 ? ' y ' + more + ' más' : '') + ': el ' + pct(g.w, 0, false) + ' de la cartera.' : '') + (R.rc ? ' ' + esc(R.rc[0]) + ' pone ella sola el ' + pct(R.rc[1], 0, false) + ' de los vaivenes.' : '') + '</li>' : '') + '</ul>' +
    '<p class="foot">Del escritorio, con los pesos del ' + date(String(S.pkg.generatedAt || '').slice(0, 10)) + (isNum(R.cov) && R.cov < 0.95 ? '. Los movimientos se miden en el ' + pct(R.cov, 0, false) + ' de la cartera, lo que tiene medio año de precios' : '') + '.</p></section>';
}

// v1.8: qué requiere tu atención. Las mismas filas y el mismo orden que Inicio en el escritorio (gravedad del motivo más peso).
function atenCard(S) {
  const A = S.pkg.aten;
  if (!A || !A.rows || !A.rows.length) return '';
  const open = S.ui.open.has('aten'), rows = open ? A.rows : A.rows.slice(0, 5);
  const why = (x) => { const d = String(x.d || ''); return d.toLowerCase().startsWith(x.l.toLowerCase() + ': ') ? cap(d.slice(x.l.length + 2)) : d; };
  const line = (x) => {
    const has = x.id != null && S.M.pos.some((d) => String(d.p.id) === String(x.id));
    return '<a class="at" href="' + (has ? '#/pos/' + encodeURIComponent(x.id) : '#/ideas') + '"><i class="dot ' + esc(x.tone || '') + '"></i><div><b>' + esc(x.t) + (isNum(x.w) ? ' <small class="muted">' + pct(x.w, 1, false) + '</small>' : '') + ' · ' + esc(x.l) + '</b>' +
      (x.d ? '<p>' + esc(why(x)) + '</p>' : '') + (x.more && x.more.length ? '<small class="muted">También: ' + x.more.map(esc).join(' · ') + '</small>' : '') + '</div>' + chev + '</a>';
  };
  return '<section class="card"><h2>Qué requiere tu atención</h2>' + rows.map(line).join('') +
    (A.rows.length > 5 ? '<button class="fold sub' + (open ? ' open' : '') + '" data-fold="aten"><h3>' + (open ? 'Ver solo las 5 primeras' : 'Ver ' + (A.rows.length - 5) + ' más') + '</h3>' + chev + '</button>' : '') +
    '<p class="foot">' + (A.n > A.rows.length ? 'Las ' + A.rows.length + ' primeras de ' + A.n + '. ' : '') + 'Del escritorio, a fecha de ' + dateTime(S.pkg.generatedAt) + (A.off ? '; sin ' + (A.off === 1 ? 'la que tienes pospuesta' : 'las ' + A.off + ' que tienes pospuestas') : '') + '.</p></section>';
}

// v1.8: prueba de resistencia del escritorio. Supuestos, no previsiones.
function stressCard(S) {
  const X = S.pkg.stress;
  if (!X || !X.rows) return '';
  const c = X.cfg, L = { idx: 'La bolsa cae un ' + c.idx + ' %', rate: 'Suben los tipos', usd: 'El dólar baja un ' + c.usd + ' %', cry: 'La cripto cae un ' + c.cry + ' %', todo: 'Todo a la vez', bear: 'Todas las tesis en su negativo' };
  const rows = X.rows.filter((r) => isNum(r.p)), mx = Math.max(0.01, ...rows.map((r) => -r.p)), open = S.ui.open.has('stress');
  return '<section class="card"><h2>Prueba de resistencia</h2>' + rows.map((r) => '<div class="dbar"><div class="dlbl"><span>' + esc(L[r.k] || r.k) + '</span><b class="down">' + pct(r.p, 1) + ' <small class="muted">' + signedEur(r.p * S.M.totals.value) + '</small></b></div><div class="dtrack neg"><i style="width:' + (Math.max(0, -r.p) / mx * 100).toFixed(1) + '%"></i></div>' +
      (open && r.top.length ? '<small class="muted">' + r.top.map((t) => esc(t[0]) + ' ' + pct(t[1], 0)).join(' · ') + '</small>' : '') + '</div>').join('') +
    '<button class="fold sub' + (open ? ' open' : '') + '" data-fold="stress"><h3>' + (open ? 'Ocultar' : 'Ver') + ' las posiciones que más pesan</h3>' + chev + '</button>' +
    '<p class="foot">Qué perdería la cartera de hoy si ocurriera; son supuestos, no previsiones. La bolsa actúa según la beta de cada posición' + (X.nb ? ' (' + X.nb + ' sin histórico, con beta 1)' : '') + ' y los tipos restan un ' + c.rate + ' % a las sensibles. Sin contar la liquidez. Los golpes se cambian en Análisis, en el escritorio.</p></section>';
}

// ---------- Resumen ----------
function cycleLine(c, ui) {
  if (!c || (!c.phase && !c.fga && !c.reg)) return '';
  let svg = '';
  if (isNum(c.phase)) {
    const W = 300, gap = 6, n = 6, w = (W - gap * (n - 1)) / n;
    for (let i = 1; i <= n; i++) {
      const x = (i - 1) * (w + gap);
      const k = i === c.phase ? 'cur' : i === c.next ? 'next' : i < c.phase ? 'past' : '';
      svg += '<rect class="seg ' + k + '" x="' + x + '" y="8" width="' + w + '" height="10" rx="3"/>' +
        '<text class="segn ' + k + '" x="' + (x + w / 2) + '" y="34">' + i + '</text>';
    }
    svg = '<svg class="cyc" viewBox="0 0 300 40" role="img" aria-label="Fase ' + c.phase + ' de 6">' + svg + '</svg>';
  }
  const tags = [];
  if (c.prov) tags.push(chip('provisional', 'warn'));
  if (isNum(c.week)) tags.push(chip('semana ' + c.week));
  let fga = '';
  if (c.fga) {
    fga = '<div class="cyc-fga">FGA: <b>' + esc(c.fga.lbl || '—') + '</b>' + (c.fga.watch ? ' ' + chip('vigilar', 'warn') : '') +
      (c.fga.stale ? ' ' + chip('lectura antigua', 'warn') : '') + (c.fga.date ? ' <span class="muted">· ' + date(c.fga.date) + '</span>' : '') + '</div>';
  }
  // v1.7: régimen de fondo (capa lenta): inflación media de 3 años y tipo real, y qué parte de tus acciones gana o pierde en el destino
  const g = c.reg;
  const reg = g ? '<div class="cyc-fga">Régimen de fondo: <b>' + esc(g.fromL || '—') + ' → ' + esc(g.toL || '—') + '</b> ' + (g.conf ? chip('confirmado', 'ok') : chip(g.q + ' de ' + g.need + ' trimestres', 'warn')) +
    '<div class="muted small">Inflación media de 3 años ' + (isNum(g.infl3) ? num(g.infl3, 1) + ' %' : '—') + ' · tipo real ' + (isNum(g.real) ? num(g.real, 1) + ' %' : '—') + (isNum(g.tips) ? ' · TIPS ' + num(g.tips, 1) + ' %' : '') +
    (g.conf || !g.confirm ? '' : ' · se confirma hacia el ' + date(g.confirm)) + (g.src === 'curso' ? ' · lectura del curso del ' + date(g.at) : ' · tus datos de FRED') + '</div>' +
    (isNum(g.wWin) || isNum(g.wLose) ? '<div class="reg-w"><span class="up">Ganan ' + pct(g.wWin || 0, 0, false) + '</span><span class="dn">Pierden ' + pct(g.wLose || 0, 0, false) + '</span><small class="muted">de tus acciones, en «' + esc(g.toL || '') + '»</small></div>' : '') +
    ((g.cancel || []).some((x) => x.hit) ? '<p class="hint warn-t">Se cumple lo que cancelaría el cambio: ' + g.cancel.filter((x) => x.hit).map((x) => esc(x.t)).join(' · ') + '.</p>' : '') + '</div>' : '';
  return '<section class="card"><h2>Ciclo</h2>' + svg +
    '<div class="cyc-txt">' + (isNum(c.phase) ? '<b>Fase ' + c.phase + '</b> · ' : '') + esc(c.lbl || '') +
    (isNum(c.R) ? ' <span class="muted">· Rotation Score ' + num(c.R, 0) + '/100</span>' : '') + '</div>' +
    (c.out && c.out.ex && c.out.ex.length ? exitsBlock(c, ui) : c.next ? '<div class="cyc-next">→ Fase ' + c.next + ' · ' + esc(c.nextLbl || '') + (isNum(c.p) ? ' <b>' + pct(c.p, 0, false) + '</b>' : '') + '</div>' : '') +
    (tags.length ? '<div class="tags">' + tags.join(' ') + '</div>' : '') + fga + reg + '</section>';
}

function moverRow(d) {
  return '<a class="row" href="#/pos/' + encodeURIComponent(d.p.id) + '"><div class="row-l"><b>' + esc(d.p.t) + '</b><small>' + esc(d.p.n) + '</small></div>' +
    '<div class="row-r"><span class="' + cls(d.chg) + '">' + pct(d.chg) + '</span><small class="' + cls(d.dayPl) + '">' + signedEur(d.dayPl) + '</small></div>' + chev + '</a>';
}

export function summary(S) {
  const { M, pkg, alerts } = S;
  const T = M.totals;
  const withChg = M.pos.filter((d) => isNum(d.chg));
  const up = withChg.filter((d) => d.chg > 0).sort((a, b) => b.chg - a.chg).slice(0, 3);
  const down = withChg.filter((d) => d.chg < 0).sort((a, b) => a.chg - b.chg).slice(0, 3);
  const noDay = !withChg.length;
  const movers = '<section class="card"><h2>Las que más suben</h2>' + (up.length ? up.map(moverRow).join('') : '<p class="empty">' + (noDay ? 'Esperando cotizaciones…' : 'Ninguna sube hoy.') + '</p>') + '</section>' +
    '<section class="card"><h2>Las que más bajan</h2>' + (down.length ? down.map(moverRow).join('') : '<p class="empty">' + (noDay ? 'Esperando cotizaciones…' : 'Ninguna baja hoy.') + '</p>') + '</section>';
  const cashCard = pkg.cash.length ? '<section class="card"><h2>Liquidez</h2>' + pkg.cash.map((c) => '<div class="kv"><span>' + esc(c.n) + '</span><b>' + eur(c.a) + '</b></div>').join('') + '</section>' : '';
  return '<section class="hero">' +
    '<div class="lbl">Patrimonio</div><div class="big">' + eur(T.grand) + '</div>' +
    '<div class="day ' + cls(T.dayPl) + '">' + (noDay ? '<span class="muted">Sin variación del día todavía</span>' : signedEur(T.dayPl) + ' · ' + pct(T.dayPct) + (M.anyToday ? ' hoy' : ' en la última sesión')) + '</div>' +
    (S.M.bench && isNum(S.M.bench.chg) ? '<div class="idx">Índice compuesto <b class="' + cls(S.M.bench.chg) + '">' + pct(S.M.bench.chg) + '</b></div>' : '') +
    '<div class="kv3">' +
      '<div><span>Posiciones</span><b>' + eur(T.value) + '</b></div>' +
      '<div><span>Ganancia</span><b class="' + cls(T.pl) + '">' + signedEur(T.pl) + '</b><small class="' + cls(T.pl) + '">' + pct(T.plPct, 1) + '</small></div>' +
      '<div><span>Liquidez</span><b>' + eur(T.cash) + '</b><small class="muted">' + (T.grand > 0 ? pct(T.cash / T.grand, 1, false) : '') + '</small></div>' +
    '</div></section>' +
    (alerts.count ? '<a class="card alert-link" href="#/avisos"><span class="badge">' + alerts.count + '</span> ' + (alerts.count === 1 ? 'aviso importante' : 'avisos importantes') + chev + '</a>' : '') +
    subTabs('st', S.ui.st, [
      ['hoy', 'Hoy', atenCard(S) + movers],
      ['rent', 'Rentabilidad', histCard(S) + benchCard(S) + rdSumCard(S) + returnCard(S) + thesisCard(S)],
      ['risk', 'Riesgo y ciclo', riskSumCard(S) + stressCard(S) + cycleLine(pkg.cycle, S.ui) + distCard(S)],
      ['eur', 'Dinero e impuestos', cashCard + divCard(S) + taxCard(S)],
    ]);
}

// ---------- Posiciones ----------
function sortVal(d, k) {
  switch (k) {
    case 'chg': return d.chg; case 'dayPl': return d.dayPl; case 'plPct': return d.plPct; case 'pl': return d.pl;
    case 'pot': return d.pot; case 'irr': return d.irr3; case 'vsBuy': return d.vsBuy;
    case 'health': return d.p.th && d.p.th.health; default: return d.val;
  }
}
export function positionsList(S) {
  const { M, ui } = S;
  let list = M.pos.slice();
  if (ui.filter !== 'all') list = list.filter((d) => d.p.ty === ui.filter);
  const q = (ui.q || '').trim().toLowerCase();
  if (q) list = list.filter((d) => [d.p.t, d.p.n, d.p.sec, d.p.ctry].some((x) => x && String(x).toLowerCase().includes(q)));
  const dir = ui.dir === 'asc' ? 1 : -1;
  if (ui.sort === 'name') list.sort((a, b) => dir * -1 * String(a.p.t).localeCompare(String(b.p.t), 'es'));
  else list.sort((a, b) => {
    const x = sortVal(a, ui.sort), y = sortVal(b, ui.sort);
    if (!isNum(x) && !isNum(y)) return 0; if (!isNum(x)) return 1; if (!isNum(y)) return -1;
    return dir * (x - y);
  });
  const total = list.reduce((s, d) => s + d.val, 0);
  const extra = (d) => ui.sort === 'pot' ? ' · potencial <b class="' + cls(d.pot) + '">' + pct(d.pot, 0) + '</b>'
    : ui.sort === 'irr' ? (isNum(d.irr3) ? ' · TIR <b class="' + cls(d.irr3) + '">' + pct(d.irr3, 1) + '</b> anual' : ' · sin TIR')
    : ui.sort === 'vsBuy' ? ' · <b class="' + cls(d.vsBuy) + '">' + pct(d.vsBuy, 1) + '</b> frente a tu compra' : '';
  return '<div class="list-head"><span>' + list.length + ' posiciones</span><span>' + eur(total) + '</span></div>' +
    (list.length ? '<section class="card flush">' + list.map((d) => {
      const p = d.p;
      return '<a class="prow" href="#/pos/' + encodeURIComponent(p.id) + '">' +
        healthDot(p.th && p.th.health) +
        '<div class="prow-l"><b>' + esc(p.t) + (d.isLive ? '' : ' <i class="stale" title="Precio del escritorio">•</i>') + (p.th && (p.th.rev || []).some((r) => r.g) ? ' <i class="grave" title="Fallo grave en la tesis">‼</i>' : '') + '</b><small>' + esc(p.n) + '</small><small class="muted">' + pct(d.w, 1, false) + ' de la cartera' + extra(d) + '</small></div>' +
        '<div class="prow-r"><b>' + eur(d.val) + '</b><span class="' + cls(d.chg) + '">' + (isNum(d.chg) ? pct(d.chg) + ' ' + dayWord(d) : '— hoy') + '</span><small class="' + cls(d.pl) + '">' + pct(d.plPct, 1) + ' · ' + signedEur(d.pl) + '</small></div></a>';
    }).join('') + '</section>' : '<p class="empty">Ninguna posición coincide.</p>') +
    '<p class="foot">• = sin cotización actual, valorada con el último precio del escritorio.' + (ui.sort === 'pot' ? ' Potencial: escenario base de la tesis frente al precio de hoy.' : ui.sort === 'irr' ? ' TIR: rentabilidad anual desde el precio de hoy hasta el escenario base, con dividendos y un mínimo de 3 años, para que no gane la tesis con la fecha más cercana. Sin dato si falta la fecha o quedan menos de tres meses.' : '') + '</p>';
}
export function positions(S) {
  const { M, ui } = S;
  const types = ['all', ...new Set(M.pos.map((d) => d.p.ty).filter(Boolean))];
  return '<div class="toolbar">' +
    '<input id="q" class="search" type="search" placeholder="Buscar ticker, nombre, sector o país" value="' + esc(ui.q || '') + '" autocomplete="off" spellcheck="false">' +
    '<div class="seg-ctl">' + types.map((t) => '<button data-filter="' + esc(t) + '" class="' + (ui.filter === t ? 'on' : '') + '">' + esc(TY[t] || t) + '</button>').join('') + '</div>' +
    '<div class="sort"><label>Ordenar <select id="sort">' + SORTS.map(([k, l]) => '<option value="' + k + '"' + (ui.sort === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>' +
    '<button id="sortdir" class="icon" aria-label="Cambiar sentido">' + (ui.dir === 'asc' ? '↑' : '↓') + '</button></div></div>' +
    '<div id="plist">' + positionsList(S) + '</div>';
}

// ---------- Ideas ----------
// Cifra de mercado (no es un importe tuyo: no se oculta)
const big = (v) => (v >= 1e6 ? num(v / 1e6, v >= 1e7 ? 0 : 1) + ' M€' : num(v >= 1000 ? Math.round(v / 1000) : v, 0) + (v >= 1000 ? ' mil €' : ' €'));
// v1.6: lo corrido (año y último mes, regla de la sesión 8), el origen y el filtro de entrada de cinco preguntas
function ideaMeta(i) {
  const r = i.run, bits = [];
  if (r && (isNum(r.ytd) || isNum(r.m1))) bits.push('<span class="' + (r.ran ? 'warn-t' : '') + '">' + (r.ran ? 'Ha corrido: ' : '') + [isNum(r.ytd) ? pct(r.ytd, 0) + ' en el año' : null, isNum(r.m1) ? pct(r.m1, 0) + ' en un mes' : null].filter(Boolean).join(' · ') + '</span>');
  if (Array.isArray(i.gate) && i.gate[1]) bits.push('<span class="' + (i.gate[2] ? 'warn-t' : '') + '">filtro ' + i.gate[0] + '/' + i.gate[1] + '</span>');
  if (isNum(i.liq)) bits.push('<span class="' + (i.liq < 25000 ? 'warn-t' : '') + '">tamaño máximo por liquidez ' + big(i.liq) + '</span>');
  if (i.org) bits.push('origen: ' + esc(i.org));
  return bits.length ? '<small class="muted wrap">' + bits.join(' · ') + '</small>' : '';
}
export function ideas(S) {
  // Arriba, las que están en precio y se pueden comprar; una idea bloqueada por el escritorio no salta al principio.
  const key = (x) => (x.hit && !x.blocked ? -1 : isNum(x.dist) ? Math.abs(x.dist) : 9);
  const list = S.M.ideas.slice().sort((a, b) => key(a) - key(b));
  if (!list.length) return '<div class="card"><p class="empty">No hay ideas activas en el escritorio.</p></div>';
  const BY = { regla: 'tu regla de compra', tir: 'el 15 % anual', rr: 'riesgo/recompensa', manual: 'fijado a mano' };
  return '<div class="list-head"><span>' + list.length + ' ideas activas</span><span>por cercanía al disparo</span></div><section class="card flush">' + list.map((x) => {
    const i = x.i, pot = isNum(i.base) && x.px > 0 ? i.base / x.px - 1 : null, st = i.st;
    const conv = isNum(i.conv) ? ' <span class="conv">' + [1, 2, 3, 4, 5].map((k) => '<i class="' + (k <= i.conv ? 'on' : '') + '"></i>').join('') + '</span>' : '';
    const trg = isNum(i.trg) ? 'Disparo ' + (i.dir === 'above' ? '≥ ' : '≤ ') + price(i.trg, i.cur) + (BY[i.by] ? ' (' + BY[i.by] + ')' : '') : 'Sin disparo';
    const state = st ? '<span class="chip ' + (st.k === 'r' ? 'bad' : 'warn') + '">' + esc(st.l) + '</span>'
      : x.hit ? '<span class="chip ok">en precio</span>' : isNum(x.dist) ? 'a ' + pct(Math.abs(x.dist), 1, false) + ' del disparo' : '—';
    return '<div class="prow idea' + (x.hit && !x.blocked ? ' hit' : '') + '"><div class="prow-l"><b>' + esc(i.t) + (x.isLive ? '' : ' <i class="stale" title="Precio del escritorio">•</i>') + conv + '</b><small>' + esc(i.n) + '</small>' +
      '<small class="muted wrap">' + trg + (isNum(i.base) ? ' · base ' + price(i.base, i.cur) : '') + (isNum(i.bear) ? ' · negativo ' + price(i.bear, i.cur) : '') + '</small>' +
      ideaMeta(i) +
      (st && st.w ? '<small class="why">' + esc(cap(st.w)) + (x.hit ? ' · cotiza en el disparo' : '') + '</small>' : '') + '</div>' +
      '<div class="prow-r"><b>' + price(x.px, i.cur) + '</b><span class="' + cls(x.chg) + '">' + (isNum(x.chg) ? pct(x.chg) : '—') + '</span>' +
      '<small>' + state + '</small>' +
      (isNum(pot) ? '<small class="' + cls(pot) + '">potencial ' + pct(pot, 0) + (isNum(x.irr3) ? ' · ' + pct(x.irr3, 0) + ' anual' : '') + '</small>' : '') + '</div></div>';
  }).join('') + '</section><p class="foot">• = sin cotización actual. La distancia al disparo se calcula con el precio de ahora; el estado en color (revisar, esperar, sin modelo) es el del escritorio a fecha del paquete. TIR anual con un mínimo de 3 años. El tamaño máximo es lo que podrías vender en cinco días sin pasar del 20 % del volumen.</p>';
}

// ---------- Ficha ----------
function rangeBar(lo, hi, marks) {
  if (!(isNum(lo) && isNum(hi) && hi > lo)) return '';
  const pos = (v) => Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100));
  return '<div class="rbar"><div class="rtrack"></div>' + marks.filter((m) => isNum(m.v)).map((m) =>
    '<div class="rmark ' + m.k + '" style="left:' + pos(m.v).toFixed(1) + '%"><span>' + esc(m.l) + '</span></div>').join('') + '</div>';
}

function scenarios(S, d) {
  const th = d.p.th || {}, sc = th.sc || {};
  const keys = SCN.filter(([k]) => sc[k] && isNum(sc[k].p));
  if (!keys.length) return '';
  const cur = th.cur || d.p.cur, now = d.priceIn(cur);
  let sw = 0, sp = 0;
  keys.forEach(([k]) => { const pr = prob(sc[k].pr); if (isNum(pr)) { sw += pr; sp += pr * sc[k].p; } });
  const ev = sw > 0 ? sp / sw : null;
  const vals = keys.map(([k]) => sc[k].p).concat(isNum(now) ? [now] : []);
  const lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi - lo) * 0.06 || hi * 0.05;
  const R = d.read, H = hurdleOf(S), one = (x) => pct(Math.abs(x), 0, false);
  const line = R && R.own ? '<p class="mo-h">' + [R.win ? 'Ganas con un ' + one(R.win.pr) + ' de probabilidad (de media, ' + pct(R.win.avg, 0) + ')' : null, R.lose ? (R.win ? 'pierdes' : 'Pierdes') + ' con un ' + one(R.lose.pr) + ' (' + pct(R.lose.avg, 0) + ')' : null].filter(Boolean).join(' y ') + '. Resultado medio, <b class="' + cls(R.ev) + '">' + pct(R.ev, 0) + '</b> hasta la fecha de cada escenario, con dividendos.</p>' : '';
  return '<section class="card"><h2>Escenarios</h2>' + line +
    rangeBar(lo - pad, hi + pad, keys.map(([k, l]) => ({ v: sc[k].p, k: 'sc-' + k, l: SCN_SHORT[k] })).concat([{ v: now, k: 'now', l: 'hoy' }])) +
    '<table class="tbl"><thead><tr><th></th><th>Precio</th><th>Potencial</th><th>Prob.</th></tr></thead><tbody>' +
    keys.map(([k, l]) => {
      const s = sc[k], up = isNum(now) && now > 0 ? s.p / now - 1 : null;
      return '<tr><td><span class="sw sc-' + k + '"></span>' + l + (s.d ? '<small>' + date(s.d) + '</small>' : '') + '</td><td>' + price(s.p, cur) + '</td><td class="' + cls(up) + '">' + pct(up, 0) + '</td><td>' + (isNum(prob(s.pr)) ? pct(prob(s.pr), 0, false) : '—') + '</td></tr>';
    }).join('') +
    (isNum(ev) ? '<tr class="ev"><td>Esperado</td><td>' + price(ev, cur) + '</td><td class="' + cls(isNum(now) ? ev / now - 1 : null) + '">' + (isNum(now) ? pct(ev / now - 1, 0) : '—') + '</td><td></td></tr>' : '') +
    '</tbody></table>' +
    // schema 3: el potencial no cuenta el tiempo; la TIR sí (y los dividendos del camino)
    (isNum(d.irr) || isNum(d.irrW) ? '<div class="grid2 irr">' +
      (isNum(d.irr) ? '<div><span>TIR anual al base</span><b class="' + cls(d.irr) + '">' + pct(d.irr, 1) + '</b><small class="muted">hasta ' + date(sc.base.d) + (sc.base.dv > 0 ? ' · con ' + num(sc.base.dv, 2) + ' de dividendos' : '') + '</small></div>' : '') +
      (isNum(d.irr3) && isNum(d.irr) && d.irr - d.irr3 > 0.0005 ? '<div><span>Si tarda 3 años</span><b class="' + cls(d.irr3) + '">' + pct(d.irr3, 1) + '</b><small class="muted">la que se compara con tu listón</small></div>' : '') +
      (isNum(d.irrW) ? '<div><span>TIR anual ponderada</span><b class="' + cls(d.irrW) + '">' + pct(d.irrW, 1) + '</b><small class="muted">con las probabilidades de la tesis' + (R && isNum(R.irrW3) && R.irrW - R.irrW3 > 0.0005 ? '; ' + pct(R.irrW3, 1) + ' con un mínimo de 3 años' : '') + '</small></div>' : '') + '</div>' : '') +
    (isNum(d.down) && d.down < 0 && isNum(d.pot) ? '<p class="small muted">En el negativo ' + (d.down <= -0.995 ? 'lo perderías todo' : 'perderías un ' + pct(-d.down, 0, false)) + '; ' + (d.pot > 0 ? 'el recorrido al base lo compensa ' + num(d.pot / -d.down, 1) + ' veces.' : 'ya no queda recorrido hasta el base.') + '</p>' : '') +
    (d.zone === 'bear' ? '<div class="aitem high zone"><b>Cotiza por debajo del escenario negativo</b><p>La tesis puede estar rota, o es una oportunidad si los supuestos del negativo siguen en pie. Revísala.</p></div>'
      : d.zone === 'base' ? '<div class="aitem med zone"><b>Ha alcanzado el escenario base</b><p>Sube el objetivo con razones nuevas o decide si vendes.</p></div>' : '') +
    (isNum(now) ? '' : '<p class="foot">No se puede comparar: falta el cambio a ' + esc(cur) + '.</p>') + '</section>' + worthCard(S, d, H, cur);
}
// v1.9: a qué precio compensa y cuánto aguanta la tesis si el negativo es más probable (escritorio v16.80), con el precio de ahora
function worthCard(S, d, H, cur) {
  const R = d.read, now = d.pxTh, B = R && R.base;
  if (!R || !B || !isNum(B.irr) || !(now > 0)) return '';
  const all = priceFor(R, d.dy, H.h), base = B.own ? (B.p + B.dv) / Math.pow(1 + H.h, B.y) : H.h > d.dy ? B.p / Math.pow(1 + H.h - d.dy, B.y) : null, lim = bearLimit(R, H.h), pr = R.bear && R.bear.pr;
  const row = (l, s, v) => '<div class="kv kt"><span>' + l + '<small class="muted">' + s + '</small></span><b>' + price(v, cur) + '<small class="' + (v >= now ? 'up' : 'down') + '">' + (Math.abs(now / v - 1) < 0.005 ? 'cotiza a ese precio' : v >= now ? 'cotiza un ' + pct(1 - now / v, 0, false) + ' por debajo' : 'tendría que caer un ' + pct(1 - v / now, 0, false)) + '</small></b></div>';
  return '<section class="card worth"><h2>¿A qué precio compensa?</h2>' +
    (all ? row('Contando todos los escenarios', 'da tu ' + num(H.h * 100, 0) + ' % anual con sus probabilidades', all) : '') + (base ? row('Solo con el caso base', 'da tu ' + num(H.h * 100, 0) + ' % si se cumple el base', base) : '') +
    (lim != null && isNum(pr) ? '<h3>¿Y si el negativo es más probable?</h3><p class="mo-h">' + (lim <= 0 ? 'A este precio no llega a tu listón ni quitando el escenario negativo.' : lim >= 1 ? 'Llega a tu listón incluso si ocurre el negativo.' : pr > lim ? 'La tesis le da un ' + pct(pr, 0, false) + ' y, para llegar a tu listón, no debería pasar del ' + pct(lim, 0, false) + '.' : 'La tesis le da un ' + pct(pr, 0, false) + ' y sigue llegando a tu listón hasta el ' + pct(lim, 0, false) + '.') + '</p>' : '') + '</section>';
}

// ---------- v1.9: lectura de la tesis ----------
const DOT = (t) => '<i class="dot ' + (t === 'neg' ? 'neg' : t === 'amb' ? 'amber' : t === 'pos' ? 'pos' : '') + '"></i>';
const hurdleOf = (S) => { const h = S.pkg.hurdle || {}; return { h: isNum(h.h) ? h.h : 0.12, m: isNum(h.m) ? h.m : 0.08 }; };
// Cómo está la tesis hoy: las cuatro preguntas de la ficha del escritorio. La del precio, con la cotización de ahora.
function howCard(S, d) {
  const L = (d.p.th && d.p.th.how) || [], Q = { biz: '¿Va bien el negocio?', sto: '¿Ha cambiado la historia?', dat: '¿Me puedo fiar de los datos?' }, H = hurdleOf(S);
  if (!L.length) return '';
  const R = d.read, i = R ? (isNum(R.irrW) ? R.irrW : d.irr) : null, rows = L.map((x) => ({ ...x, q: Q[x.k] || '' }));
  if (isNum(i)) { const b = R.bear && R.bear.tot < -0.005 ? '; en el negativo pierdes ' + (R.bear.tot <= -0.995 ? 'todo' : 'un ' + pct(-R.bear.tot, 0, false)) : '';
    rows.splice(Math.min(2, rows.length), 0, { q: '¿Compensa el precio?', v: pct(i, 1) + ' al año', t: i >= H.h ? 'pos' : i >= H.m ? 'amb' : 'neg', s: 'tu listón, ' + num(H.h * 100, 0) + ' %' + (isNum(R.irrW3) && R.irrW3 < H.h && i >= H.h ? '; si tarda 3 años, ' + pct(R.irrW3, 1) : '') + b }); }
  return '<section class="card how"><h2>Cómo está la tesis hoy</h2>' + rows.map((x) => '<button class="hw" data-sub="ft:' + (x.k === 'dat' ? 'tes' : x.k ? 'neg' : 'val') + '" data-go="1">' + DOT(x.t) + '<div><span>' + x.q + '</span><b>' + esc(x.v) + '</b><small class="muted">' + esc(cap(x.s)) + '</small></div>' + chev + '</button>').join('') + '</section>';
}
// Qué te toca hacer: lo que decides tú y lo que falta para ponerla al día. Se resuelve en el escritorio.
function todoCard(p) {
  const T = p.th && p.th.todo;
  if (!T) return '';
  return '<section class="card"><h2>Qué te toca hacer</h2><div class="alist">' +
    T.d.map((x) => '<div class="aitem high"><b>Decides tú</b><p>' + esc(x.t) + '</p>' + (x.f ? '<p class="hint">' + esc(x.f) + '</p>' : '') + '</div>').join('') +
    (T.f ? '<div class="aitem ' + (T.g ? 'high' : 'med') + '"><b>' + (T.f === 1 ? 'Un dato por corregir en la tesis' : T.f + ' datos por corregir en la tesis') + (T.g ? ' (' + T.g + (T.g === 1 ? ' grave' : ' graves') + ')' : '') + '</b><p>Están en Tesis › Revisión del modelo. En el escritorio se copian todos de una vez.</p></div>' : '') +
    T.k.map((x) => '<div class="aitem info"><b>' + esc(x.t) + '</b>' + (x.d ? '<p>' + esc(x.d) + '</p>' : '') + '</div>').join('') + '</div></section>';
}
// Riesgos por lo que está pasando. Los de un mismo racimo comparten causa y van juntos.
function riskCard(p, ui) {
  const R = p.th && p.th.rk;
  if (!R || !R.it.length) return '';
  const G = [['hit', 'Ya ha ocurrido'], ['sig', 'Da señales'], ['quiet', 'Sin señales'], ['off', 'Mitigados o descartados']], id = 'rk:' + p.id, open = ui.open.has(id);
  const one = (x) => '<div class="rk"><b>' + esc(x.t) + '</b><div class="tags">' + (x.k ? chip('invalidaría la tesis', x.s === 'hit' || x.s === 'sig' ? 'bad' : '') : '') + (x.p ? chip('resta ' + x.p + (x.p === 1 ? ' punto' : ' puntos'), 'bad') : '') + (x.pr ? chip('probabilidad ' + x.pr) : '') + '</div>' +
    [x.w ? 'No resta: ' + x.w : null, x.kpi, x.sl ? 'Criterio de venta: ' + x.sl : null].filter(Boolean).map((t) => '<small class="muted">' + esc(t) + '</small>').join('') + '</div>';
  const list = (L) => { let h = ''; for (let i = 0; i < L.length;) { let j = i + 1; while (L[i].c && j < L.length && L[j].c === L[i].c) j++; const box = L.slice(i, j); h += box.length > 1 ? '<div class="clus"><small>Misma causa · ' + box.length + ' riesgos, cuentan como 1</small>' + box.map(one).join('') + '</div>' : one(L[i]); i = j; } return h; };
  return '<section class="card"><h2>Riesgos</h2><p class="mo-h">' + esc(R.l) + '</p>' + G.map(([k, l]) => {
    const L = R.it.filter((x) => x.g === k), late = k === 'quiet' || k === 'off';
    return !L.length || (late && !open) ? '' : '<h3>' + l + '</h3>' + list(L);
  }).join('') + (R.it.some((x) => x.g === 'quiet' || x.g === 'off') ? '<button class="fold sub' + (open ? ' open' : '') + '" data-fold="' + esc(id) + '"><h3>' + (open ? 'Ocultar los que no dan señales' : 'Ver los que no dan señales · ' + R.it.filter((x) => x.g === 'quiet' || x.g === 'off').length) + '</h3>' + chev + '</button>' : '') + '</section>';
}
// Lo que queda de año para cumplir la guía
function guideCard(p) {
  const L = (p.th && p.th.gr) || [];
  if (!L.length) return '';
  const u = (v, x) => kpiVal(v, x.u) + (x.c && x.u !== '%' ? ' ' + esc(x.c) : '');
  return '<section class="card"><h2>Lo que queda de año para la guía</h2>' + L.map((x) => '<h3>' + esc(x.m) + ' · ' + x.y + '</h3><p class="mo-h">Lleva ' + u(x.v, x) + ' en ' + x.n + ' meses, el ' + pct(x.pct, 0, false) + ' de la parte media.</p>' +
    x.it.map((i) => '<div class="kv kt"><span>' + (i[0] === 'cifra' ? 'Guía' : 'Parte ' + i[0]) + ' <small class="muted">' + u(i[1], x) + '</small></span><b class="' + (i[2] ? 'up' : '') + '">' + (i[2] ? 'ya cumplida' : isNum(i[3]) ? (Math.abs(i[3]) < 0.005 ? 'al ritmo de ahora' : num(Math.abs(i[3]) * 100, 0) + ' % ' + (i[3] > 0 ? 'más' : 'menos') + ' ritmo') : '—') + (!i[2] && isNum(i[4]) ? '<small class="muted">' + pct(i[4], 0) + ' sobre el mismo tramo del año anterior</small>' : '') + '</b></div>').join('')).join('') +
    '<p class="foot">Ritmo mensual que hace falta en lo que queda de año, frente al que lleva.</p></section>';
}
// Por qué cambió el objetivo entre las dos últimas versiones de la tesis
function whyCard(p) {
  const w = p.th && p.th.why;
  if (!w) return '';
  const cur = p.th.cur || p.cur;
  return '<section class="card"><h2>Por qué cambia el objetivo</h2><p class="mo-h">De ' + price(w.a, cur) + ' a ' + price(w.b, cur) + ' desde el ' + date(w.d) + ': <b class="' + cls(w.tot) + '">' + pct(w.tot, 0) + '</b>. En puntos:</p>' + bars(w.st) +
    (w.m ? '<div class="aitem med"><p>Casi todo el cambio es múltiplo: la empresa no gana más, se supone que el mercado pagará más.</p></div>' : '') + '</section>';
}
function askCard(p, ui) {
  const L = (p.th && p.th.ask) || [];
  if (!L.length) return '';
  const id = 'ask:' + p.id, open = ui.open.has(id), n = p.th.askN || L.length;
  return '<section class="card"><button class="fold' + (open ? ' open' : '') + '" data-fold="' + esc(id) + '"><h2>Preguntas para la dirección · ' + n + '</h2>' + chev + '</button>' +
    (open ? '<ol class="must">' + L.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ol><p class="foot">Lo que la tesis sabe que falta: promesas sin cumplir, retrasos y datos que no se encontraron.' + (n > L.length ? ' Hay ' + (n - L.length) + ' más en el escritorio, en Seguimiento.' : '') + '</p>' : '') + '</section>';
}

// ---------- schema 3: claves de valoración, KPI críticos y revisión del modelo ----------
// v1.5: el día de resultados, qué mirar: los KPI críticos y su umbral
const isResults = (k) => /resultados|avance/i.test(String(k || ''));
function kpiHint(p) {
  const ks = (p.th && p.th.kpis) || [];
  if (!ks.length) return '';
  const sym = { '>=': '≥', '<=': '≤', '==': '=', '>': '>', '<': '<' };
  const one = (k) => { const th = kpiVal(k.th, k.u); return esc(k.n) + (th == null || !sym[k.op] ? '' : ' ' + sym[k.op] + ' ' + th); };
  return '<p class="hint">Mira: ' + ks.map(one).join(' · ') + '</p>';
}

// ---------- v1.7: de dónde sale tu resultado, revisión contable ----------
// Barras horizontales desde el centro: [etiqueta, valor en fracción, clase extra]
function bars(items) {
  const M = Math.max(0.01, ...items.map((x) => Math.abs(x[1])));
  return '<div class="mo">' + items.map((x) => {
    const w = Math.abs(x[1]) / M * 50;
    return '<div class="mo-r"><span>' + esc(x[0]) + '</span><div class="mo-b"><i class="' + (x[1] >= 0 ? 'up' : 'dn') + (x[2] ? ' ' + x[2] : '') + '" style="' + (x[1] >= 0 ? 'left:50%' : 'right:50%') + ';width:' + w.toFixed(1) + '%"></i></div><b class="' + cls(x[1]) + '">' + (x[1] >= 0 ? '+' : '−') + num(Math.abs(x[1] * 100), 0) + '</b></div>';
  }).join('') + '</div>';
}
const rdItems = (r) => [['Ventas' + (isNum(r.gS) ? ' ' + pct(r.gS - 1, 0) : ''), r.s], r.m != null ? ['Margen ' + (r.mk || ''), r.m] : null, ['Múltiplo', r.x], ['Divisa', r.fx, 'fx'], ['Dividendos', r.dv, 'dv']]
  .filter((x) => x && isNum(x[1]) && Math.abs(x[1]) >= 0.005);
const TONE = { pos: 'ok', neg: 'high', amber: 'med', muted: 'info' };
function rdCard(p, at) {
  const r = p.rd;
  if (!r) return '';
  if (!r.ok) return '<section class="card"><h2>De dónde sale tu resultado</h2><p class="muted small">Aún no se puede: ' + esc(r.why) + '.</p></section>';
  const it = rdItems(r);
  return '<section class="card"><h2>De dónde sale tu resultado</h2>' +
    '<p class="mo-h">Desde tu compra (' + date(r.since) + ') hasta el precio del escritorio del ' + date(String(at || '').slice(0, 10)) + ': <b class="' + cls(r.tot) + '">' + pct(r.tot, 0) + '</b> sobre lo invertido, con dividendos.' + (r.early ? '' : ' En puntos:') + '</p>' +
    (it.length && !r.early ? bars(it) : '') +
    (r.t ? '<div class="aitem ' + (TONE[r.tone] || 'info') + '"><p>' + esc(r.t) + '</p></div>' : '') +
    '<p class="foot">Precio de hoy ÷ tu coste medio = ventas × margen × múltiplo (' + esc(r.lbl || 'PER') + '), del ejercicio ' + esc(r.y0) + ' al ' + esc(r.y1) + ' de la tesis, más la divisa y los dividendos cobrados.' +
    (r.mw ? ' Sin margen aparte: ' + esc(r.mw) + '; va dentro del múltiplo.' : '') + ' Recompras y dilución van en el múltiplo. Cálculo del escritorio con su precio.</p></section>';
}
function rdSumCard(S) {
  const R = resultSplit(S.M);
  if (!R) return '';
  if (!R.rows.length) return '<section class="card"><h2>De dónde sale tu resultado</h2><p class="muted small">Ninguna posición con datos lleva aún un año en cartera: es pronto para leerlo.</p></section>';
  const open = S.ui.open.has('rd');
  return '<section class="card"><h2>De dónde sale tu resultado</h2>' +
    '<p class="mo-h">Posiciones con más de un año (' + R.rows.length + ', ' + pct(R.cover, 0, false) + ' de lo invertido): <b class="' + cls(R.tot) + '">' + pct(R.tot, 0) + '</b>. En puntos:</p>' +
    bars(rdItems({ s: R.s, m: R.m, x: R.x, fx: R.fx, dv: R.dv, mk: '' })) +
    '<div class="aitem info"><p>' + esc(R.t) + '</p></div>' +
    '<button class="fold sub' + (open ? ' open' : '') + '" data-fold="rd"><h3>Por posición</h3>' + chev + '</button>' +
    (open ? R.rows.slice().sort((a, b) => b.p.rd.tot - a.p.rd.tot).map((d) => { const r = d.p.rd, k = [['V', r.s], ['M', r.m], ['×', r.x]].filter((x) => isNum(x[1])).map((x) => x[0] + ' ' + (x[1] >= 0 ? '+' : '−') + num(Math.abs(x[1] * 100), 0)).join(' · ');
      return '<a class="row" href="#/pos/' + encodeURIComponent(d.p.id) + '"><div class="row-l"><b>' + esc(d.p.t) + '</b><small>' + k + '</small></div><div class="row-r"><b class="' + cls(r.tot) + '">' + pct(r.tot, 0) + '</b></div>' + chev + '</a>'; }).join('') : '') +
    '<p class="foot">V = ventas, M = margen, × = múltiplo, en puntos sobre lo invertido.' + (R.early ? ' ' + R.early + (R.early === 1 ? ' posición lleva' : ' posiciones llevan') + ' menos de un año: no cuentan.' : '') + ' Sin fondos ni cripto.</p></section>';
}
const ACCT = { neg: ['high', 'bad'], amb: ['med', 'warn'], dim: ['info', ''], pos: ['ok', 'ok'] };
function acctCard(p) {
  const a = p.th && p.th.acct;
  if (!a) return '';
  const k = ACCT[a.lv] || ACCT.dim;
  return '<section class="card"><h2>Revisión contable</h2><div class="aitem ' + k[0] + '"><b>' + esc(a.t) + '</b>' +
    (a.r && a.r.length ? '<ul class="must">' + a.r.map((x) => '<li>' + esc(x.t) + '</li>').join('') + '</ul>' : '') + '</div>' +
    (a.un && a.un.length ? '<p class="muted small">' + a.un.map(esc).join(' ') + '</p>' : '') +
    '<p class="foot">Resume lo que recoge la tesis con los cortes de la app; no es una opinión de auditoría.</p></section>';
}

// ---------- v1.6: la tesis en breve, valoración y KPI con historial ----------
const LV = { '✅': ['va bien', 'ok'], '➖': ['sin cambios', ''], '⚠️': ['a vigilar', 'warn'], '❌': ['rota', 'bad'] };
function sumCard(p) {
  const th = p.th || {}, must = th.must || [], lv = th.lv;
  const cond = th.cond || [];
  if (!th.head && !must.length && !lv) return '';
  const v = lv ? LV[lv.v] || [lv.v, ''] : null;
  return '<section class="card sum"><h2>La tesis en breve</h2>' +
    (th.head ? '<p class="head">' + esc(th.head) + '</p>' : '') +
    (cond.length ? '<h3>Qué tiene que pasar</h3>' + cond.map((c) => '<div class="cn">' + DOT(c.n) + '<div><span>' + esc(c.t) + '</span>' + (c.s ? '<small class="' + (c.n === 'neg' ? 'down' : c.n === 'pos' ? 'up' : c.n === 'amb' ? 'warn-t' : 'muted') + '">' + esc(cap(c.s)) + (c.d ? ' <span class="muted">· ' + esc(c.d) + '</span>' : '') + '</small>' : '<small class="muted">Sin KPI ni catalizador que lo mida</small>') + '</div></div>').join('') :
      must.length ? '<h3>Qué tiene que pasar</h3><ul class="must">' + must.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul>' : '') +
    (lv ? '<div class="lv"><div class="lv-h">' + chip('Último veredicto: ' + v[0], v[1]) + (lv.d ? ' <small class="muted">' + date(lv.d) + ' · ' + ago(lv.d) + '</small>' : '') + '</div><p>' + esc(lv.t) + '</p></div>' : '') +
    '</section>';
}
const ago = (s) => { const n = -daysUntil(s); return n == null || isNaN(n) ? '' : n <= 0 ? 'hoy' : n === 1 ? 'ayer' : n < 60 ? 'hace ' + n + ' días' : 'hace ' + Math.round(n / 30.4) + ' meses'; };

function valCard(d, ui) {
  const p = d.p, V = p.th && p.th.val;
  if (!V) return '';
  const mo = V.mo, cur = (p.th && p.th.cur) || p.cur, id = 'val:' + p.id, open = ui.open.has(id);
  let h = '';
  if (mo) {
    const items = mo.parts.concat(isNum(mo.dv) && mo.dv > 0.004 ? [['Dividendos', mo.dv]] : []);
    const M = Math.max(0.01, ...items.map((x) => Math.abs(x[1])));
    const label = (l) => (l === 'Ventas' && isNum(mo.sChg) ? 'Ventas ' + pct(mo.sChg, 0) : l === 'Márgenes' && isNum(mo.mg0) ? 'Margen ' + num(mo.mg0, 1) + '→' + num(mo.mg1, 1) + ' %' : l === 'Múltiplo' && isNum(mo.m0) ? 'Múltiplo ' + num(mo.m0, 1) + '→' + num(mo.m1, 1) + '×' : l);
    h += '<p class="mo-h">De ' + price(mo.px, cur) + ' a ' + price(mo.P1, cur) + ' en el base: <b class="' + cls(mo.tot) + '">' + pct(mo.tot, 0) + '</b>. En puntos de ese recorrido:</p>' +
      '<div class="mo">' + items.map((x) => {
        const w = Math.abs(x[1]) / M * 50;
        return '<div class="mo-r"><span>' + esc(label(x[0])) + '</span><div class="mo-b"><i class="' + (x[1] >= 0 ? 'up' : 'dn') + (x[0] === 'Dividendos' ? ' dv' : '') + '" style="' + (x[1] >= 0 ? 'left:50%' : 'right:50%') + ';width:' + w.toFixed(1) + '%"></i></div><b class="' + cls(x[1]) + '">' + (x[1] >= 0 ? '+' : '−') + num(Math.abs(x[1] * 100), 0) + '</b></div>';
      }).join('') + '</div>' +
      (isNum(mo.ms) && mo.ms > 0.5 ? '<div class="aitem med"><p>Más de la mitad del recorrido depende de que suba el múltiplo: el motor que menos controla la empresa.</p></div>'
        : items.some((x) => x[0] === 'Múltiplo' && x[1] < 0) ? '<p class="muted small">El base no cuenta con que suba el múltiplo: el recorrido sale del negocio y del balance.</p>' : '');
  }
  const t = V.t || [];
  if (t.length) h += mo ? '<button class="fold sub' + (open ? ' open' : '') + '" data-fold="' + esc(id) + '"><h3>Qué descuenta el precio' + (t.length > 1 ? ' · ' + t.length : '') + '</h3>' + chev + '</button>' + (open ? '<ul class="keys">' + t.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '')
    : '<ul class="keys">' + t.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>';
  return '<section class="card"><h2>' + (mo ? 'De dónde sale el recorrido' : 'Qué descuenta el precio') + '</h2>' + h +
    '<p class="foot">Cálculo del escritorio' + (isNum(V.px) ? ' con ' + price(V.px, cur) : '') + ', el precio del ' + date(String(d.pkgAt || '').slice(0, 10)) + '. Con otro precio cambian las cifras, no la lógica.</p></section>';
}

function kpiSpark(k) {
  const h = (k.h || []).filter((x) => isNum(x[1]));
  if (h.length < 2) return '';
  // Línea con un punto por periodo (verde cumple, rojo no cumple) y el umbral en discontinua. Escala ajustada a los datos.
  const W = 200, H = 40, P = 5, thOk = isNum(k.th) && ['>=', '<=', '>', '<', '=='].includes(k.op);
  const vals = h.map((x) => x[1]).concat(thOk ? [k.th] : []);
  let lo = Math.min(...vals), hi = Math.max(...vals); if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
  const x = (i) => P + i * (W - 2 * P) / (h.length - 1), y = (v) => H - P - (v - lo) / (hi - lo) * (H - 2 * P);
  const path = h.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p[1]).toFixed(1)).join('');
  const dots = h.map((p, i) => '<circle class="' + (p[2] === 'cumple' ? 'ok' : p[2] === 'no_cumple' ? 'bad' : 'na') + '" cx="' + x(i).toFixed(1) + '" cy="' + y(p[1]).toFixed(1) + '" r="3"><title>' + esc(p[0]) + ': ' + num(p[1], 2) + '</title></circle>').join('');
  const line = thOk ? '<line class="th" x1="0" x2="' + W + '" y1="' + y(k.th).toFixed(1) + '" y2="' + y(k.th).toFixed(1) + '"/>' : '';
  return '<div class="kspark"><svg viewBox="0 0 ' + W + ' ' + H + '">' + line + '<path class="ln" d="' + path + '"/>' + dots + '</svg><small class="muted">' + esc(h[0][0]) + ' → ' + esc(h[h.length - 1][0]) + ' · ' + h.length + ' datos' + (thOk ? ' · discontinua = umbral' : '') + '</small></div>';
}

function keysCard(p) {
  const k = (p.th && p.th.keys) || [];
  if (!k.length) return '';
  return '<section class="card"><h2>Claves de valoración</h2><ul class="keys">' + k.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul></section>';
}

const KPI_OK = { cumple: ['cumple', 'ok'], no_cumple: ['no cumple', 'bad'], neutral: ['neutral', 'warn'], sin_dato: ['sin dato', ''] };
function kpiVal(v, u) {
  if (!isNum(v)) return null;
  const n = num(v, Math.abs(v) < 10 && v % 1 ? 2 : Math.abs(v) < 100 && v % 1 ? 1 : 0);
  if (!u || u === 'unidad') return n;
  return u === '%' ? n + ' %' : u === 'x' ? n + '×' : n + ' ' + esc(u);
}
function kpiCard(p) {
  const ks = (p.th && p.th.kpis) || [];
  if (!ks.length) return '';
  return '<section class="card"><h2>KPI críticos</h2>' + ks.map((k) => {
    const soon = k.so && (!k.ok || k.ok === 'sin_dato'), ok = soon ? ['aún no toca', ''] : KPI_OK[k.ok] || null, last = k.tx ? esc(k.tx) : kpiVal(k.v, k.u), th = kpiVal(k.th, k.u);
    const op = k.op === 'cualitativo' ? 'hito' : k.op === 'creciente' ? 'debe crecer' : th != null ? esc(k.op === '>=' ? '≥' : k.op === '<=' ? '≤' : k.op === '==' ? '=' : k.op || '') + ' ' + th : null;
    return '<div class="kpi"><div><b>' + esc(k.n) + '</b><small class="muted">' + [last != null ? 'Último: ' + last + (k.per ? ' (' + esc(k.per) + ')' : '') : 'Sin dato todavía', op ? 'umbral ' + op : null].filter(Boolean).join(' · ') + '</small>' + (k.yy ? '<small class="' + (k.yy[1] === 1 ? 'up' : k.yy[1] === 0 ? 'down' : 'muted') + '">' + esc(k.yy[0]) + (k.yy[2] ? ' <span class="muted">· frente a ' + esc(k.yy[2]) + ' diría lo contrario</span>' : '') + '</small>' : '')+ (soon ? '<small class="muted">Se juzga ' + esc(k.so.w) + (k.so.v != null && last == null ? '; va por ' + kpiVal(k.so.v, k.u) + (k.so.p ? ' (' + esc(k.so.p) + ')' : '') : '') + '</small>' : '') +
      (k.go ? '<small class="' + (k.go.pct >= 1 ? 'up' : k.go.pct < 0.5 ? 'warn-t' : 'muted') + '">Meta ' + esc(k.go.op) + ' ' + kpiVal(k.go.v, k.u) + (k.go.pct >= 1 ? ' · alcanzada' : k.go.op === '>' ? ' · va por el ' + pct(k.go.pct, 0, false) : '') + '</small>' : '') + kpiSpark(k) + '</div>' +
      (ok ? chip(ok[0], ok[1]) : '') + '</div>';
  }).join('') + '</section>';
}

function reviewCard(p, ui) {
  const th = p.th || {}, rv = th.rev || [];
  if (!rv.length) return '';
  const grave = rv.filter((r) => r.g), warn = rv.filter((r) => r.l === 'w' && !r.g), info = rv.filter((r) => r.l !== 'w');
  const item = (r) => '<div class="aitem ' + (r.g ? 'high' : r.l === 'w' ? 'med' : 'info') + '">' + (r.g ? '<b>Fallo grave</b>' : '') + '<p>' + esc(r.t) + '</p>' + (r.fx ? '<p class="hint">' + esc(r.fx) + '</p>' : '') + '</div>';
  const id = 'rv:' + p.id, open = ui.open.has(id), more = isNum(th.revN) && th.revN > rv.length ? th.revN - rv.length : 0;
  return '<section class="card"><h2>Revisión del modelo</h2>' +
    (grave.length || warn.length ? '<div class="alist">' + grave.concat(warn).map(item).join('') + '</div>' : '<p class="muted small">Nada que pida atención.</p>') +
    (info.length ? '<button class="fold sub' + (open ? ' open' : '') + '" data-fold="' + esc(id) + '"><h3>' + info.length + (info.length === 1 ? ' dato informativo' : ' datos informativos') + '</h3>' + chev + '</button>' + (open ? '<div class="alist">' + info.map(item).join('') + '</div>' : '') : '') +
    (more ? '<p class="foot">Hay ' + more + ' más en el escritorio.</p>' : '') +
    '<p class="foot">Coherencia de la valoración, revisada por el escritorio. No cambia la nota de salud.</p></section>';
}

function healthCard(p) {
  const th = p.th || {}, h = th.health;
  const C = 2 * Math.PI * 26, f = isNum(h) ? Math.max(0, Math.min(100, h)) / 100 : 0;
  const conv = isNum(th.conv) ? '<div class="conv" aria-label="Convicción ' + th.conv + ' de 5">' + [1, 2, 3, 4, 5].map((i) => '<i class="' + (i <= th.conv ? 'on' : '') + '"></i>').join('') + '</div>' : '';
  return '<section class="card"><h2>Salud de la tesis</h2><div class="health">' +
    '<svg viewBox="0 0 64 64" class="ring ' + healthCls(h) + '"><circle cx="32" cy="32" r="26" class="bg"/><circle cx="32" cy="32" r="26" class="fg" stroke-dasharray="' + (C * f).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 32 32)"/>' +
    '<text x="32" y="37">' + (isNum(h) ? Math.round(h) : '—') + '</text></svg>' +
    '<div class="health-txt"><b>' + esc(th.verdict || 'Sin veredicto') + '</b>' +
    (th.status ? '<div>' + chip(th.status) + '</div>' : '') +
    (conv ? '<div class="muted small">Convicción ' + conv + '</div>' : '') +
    (th.updated ? '<div class="muted small">Notas actualizadas el ' + date(th.updated) + '</div>' : '') + '</div></div>' +
    ((th.avisos || []).length ? '<div class="alist">' + th.avisos.map((a) => '<div class="aitem ' + (a.s === 'high' ? 'high' : 'med') + '"><b>' + esc(a.t) + '</b>' + (a.d ? '<p>' + esc(a.d) + '</p>' : '') + '</div>').join('') + '</div>' : '') +
    '</section>';
}

const SELL_ST = { alcanzado: 'alcanzado', cerca: 'cerca', lejos: 'lejos', luego: 'se juzga más adelante' };
function sellCard(p) {
  const s = (p.th && p.th.sell) || [];
  if (!s.length) return '';
  return '<section class="card"><h2>Criterios de venta</h2><ul class="sell">' + s.map((c) =>
    '<li class="' + (c.x ? 'hit' : '') + '"><span class="mark">' + (c.x ? '!' : '') + '</span><div>' + esc(c.t) +
    '<div class="tags">' + (c.l ? chip(c.l) : '') + (c.x ? chip('tocado', 'bad') : SELL_ST[c.st] ? chip(SELL_ST[c.st], c.n === 'neg' ? 'bad' : c.n === 'amb' ? 'warn' : c.n === 'pos' ? 'ok' : '') : '') + (c.g && !c.x ? ' <small class="muted">' + esc(c.g) + '</small>' : '') + '</div></div></li>').join('') + '</ul></section>';
}

function datesCard(p) {
  const th = p.th || {}, rows = [];
  const when = (s) => { const n = daysUntil(s); return n == null ? '' : n === 0 ? 'hoy' : n === 1 ? 'mañana' : n < 0 ? 'hace ' + -n + ' días' : 'en ' + n + ' días'; };
  if (th.nextE) rows.push({ d: th.nextE, k: 'Próximos resultados', t: '' });
  (th.ev || []).forEach((e) => { if (e.d !== th.nextE || (e.t && e.t.trim())) rows.push({ d: e.d, k: e.k || 'Evento', t: e.t, ok: e.ok }); });
  const cats = th.cats || [], loose = cats.filter((c) => c.w || c.e);
  cats.filter((c) => !c.w && !c.e && !(th.ev || []).some((e) => e.d === c.d)).forEach((c) => rows.push({ d: c.d, k: 'Catalizador', t: c.t, late: c.o }));
  if (th.review) rows.push({ d: th.review, k: 'Revisión de la tesis', t: '' });
  const CS = th.catS, aft = th.aft || [];
  if (!rows.length && !loose.length && !CS && !aft.length) return '';
  rows.sort((a, b) => (a.d < b.d ? -1 : 1));
  return '<section class="card"><h2>Fechas y catalizadores</h2>' + (CS ? '<p class="mo-h">' + esc(CS.l) + (CS.h ? ' ' + esc(CS.h) : '') + '</p>' : '') + rows.map((r) =>
    '<div class="date-row"><div class="date-d"><b>' + date(r.d) + '</b><small>' + when(r.d) + '</small></div><div><b>' + esc(r.k) + '</b>' +
    (r.late ? ' ' + chip('vencido sin cerrar', 'warn') : '') + (r.ok === true ? ' ' + chip('confirmada', 'ok') : r.ok === false ? ' ' + chip('estimada') : '') + (r.t ? '<p>' + esc(r.t) + '</p>' : '') + (isResults(r.k) && daysUntil(r.d) >= 0 ? kpiHint(p) : '') + '</div></div>').join('') +
    (loose.length ? '<h3>Catalizadores sin día fijo</h3>' + loose.map((c) => '<div class="kv kt"><span>' + esc(c.t) + '</span><b class="' + (c.o ? 'warn-t' : 'muted') + '">' + (c.w ? esc(c.w) : '≈ ' + date(c.d)) + '</b></div>').join('') + (loose.some((c) => c.e) ? '<p class="foot">≈ = fecha que el escritorio deduce del texto de la tesis.</p>' : '') : '') +
    (CS && CS.dn.length ? '<h3>Catalizadores resueltos</h3>' + CS.dn.map((c) => '<div class="kv kt"><span>' + esc(c.t) + '</span><b class="' + (c.ok ? 'up' : 'down') + '">' + (c.ok ? 'cumplido' : 'ha fallado') + (c.p ? ' · ' + (c.p > 0 ? '+' : '−') + Math.abs(c.p) : '') + (c.d ? '<small class="muted">' + date(c.d) + '</small>' : '') + '</b></div>').join('') : '') +
    (aft.length ? '<h3>Ha pasado después del modelo</h3><p class="mo-h">La tesis se escribió antes: comprueba si cambian algo.</p>' + aft.map((x) => '<div class="kv kt"><span>' + esc(x.t) + '</span><b class="warn-t">' + date(x.d) + '</b></div>').join('') : '') + '</section>';
}

function textBlock(id, title, body, ui) {
  if (!body || !String(body).trim()) return '';
  const open = ui.open.has(id);
  return '<section class="card"><button class="fold' + (open ? ' open' : '') + '" data-fold="' + id + '"><h2>' + title + '</h2>' + chev + '</button>' + (open ? '<div class="prose">' + paras(body) + '</div>' : '') + '</section>';
}

function priceCard(S, d) {
  const h = S.hist[d.p.id], p = d.p;
  if (!h) return '';
  if (h.loading) return '<section class="card"><h2>Cotización · 1 año</h2><p class="empty">Descargando…</p></section>';
  if (!h.pts) return p.ty === 'Fondo' ? '' : '<section class="card"><h2>Cotización · 1 año</h2><p class="empty">No se pudo descargar el histórico.</p></section>';
  const nc = (c) => (c === 'GBp' ? 'GBX' : c);
  const vals = h.pts.map((x) => x[1]);
  if (isNum(d.px) && nc(d.cur) === h.cur) vals.push(d.px);
  const hlines = [];
  if (nc(p.cur) === h.cur && isNum(p.buy)) hlines.push({ v: p.buy, cls: 'buy', l: 'tu compra' });
  const base = p.th && p.th.sc && p.th.sc.base && p.th.sc.base.p;
  if (isNum(base) && nc((p.th && p.th.cur) || p.cur) === h.cur) hlines.push({ v: base, cls: 'base', l: 'base' });
  const perf = vals[vals.length - 1] / vals[0] - 1;
  const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
  return '<section class="card"><h2>Cotización · 1 año</h2>' +
    lineChart([{ v: vals, cls: 'port' }], { from: date(iso(h.pts[0][0])), to: 'hoy', hlines, label: 'Cotización de ' + p.t }) +
    '<div class="legend"><span>En un año <b class="' + cls(perf) + '">' + pct(perf, 1) + '</b></span><span>Mín. ' + price(Math.min(...vals), h.cur) + ' · Máx. ' + price(Math.max(...vals), h.cur) + '</span></div>' +
    '<p class="foot">Cierres diarios de ' + esc(h.src) + ', sin dividendos.</p></section>';
}

export function detail(S, id) {
  const d = S.M.pos.find((x) => String(x.p.id) === String(id));
  if (!d) return '<p class="empty">Esa posición ya no está en el paquete.</p><p><a class="btn" href="#/posiciones">Volver a posiciones</a></p>';
  const p = d.p, cur = p.cur;
  const now = d.priceIn(cur);
  const meta = [p.ty, p.ctry, p.sec, p.q && p.q.ex].filter(Boolean).map(esc).join(' · ');
  return '<a class="back" data-back href="#/posiciones">‹ Volver</a>' +
    '<section class="hero detail"><div class="lbl">' + esc(p.t) + (p.q && p.q.isin ? ' · ' + esc(p.q.isin) : '') + '</div>' +
    '<h1>' + esc(p.n) + '</h1><div class="muted small">' + meta + '</div>' +
    '<div class="big">' + price(d.px, d.cur) + '</div>' +
    '<div class="day ' + cls(d.chg) + '">' + (isNum(d.chg) ? pct(d.chg) + ' ' + (d.today ? 'hoy' : 'en la última sesión') + ' · ' + signedEur(d.dayPl) : '<span class="muted">Sin variación del día</span>') + '</div>' +
    '<div class="muted small">' + esc(d.src) + ' · ' + (d.isLive ? (d.today ? time(d.at) : dateTime(new Date(d.at).toISOString())) : 'precio del ' + dateTime(S.pkg.generatedAt)) + '</div>' +
    (p.strat ? '<div class="tags">' + chip(p.strat, 'accent') + '</div>' : '') + '</section>' +
    howCard(S, d) + subTabs('ft', S.ui.ft, [['res', 'Resumen', todoCard(p) +
    '<section class="card"><h2>Posición</h2><div class="grid2">' +
      '<div><span>Valor</span><b>' + eur(d.val) + '</b></div>' +
      '<div><span>Peso</span><b>' + pct(d.w, 1, false) + '</b></div>' +
      '<div><span>Ganancia</span><b class="' + cls(d.pl) + '">' + signedEur(d.pl) + '</b></div>' +
      '<div><span>Ganancia %</span><b class="' + cls(d.plPct) + '">' + pct(d.plPct, 1) + '</b></div>' +
      (p.dg ? '<div><span>Con dividendos</span><b class="' + cls(d.pl + p.dg.e) + '">' + signedEur(d.pl + p.dg.e) + '</b><small class="muted">' + eur(p.dg.e) + ' cobrados, brutos</small></div><div><span>Con dividendos %</span><b class="' + cls(d.pl + p.dg.e) + '">' + (p.inv > 0 ? pct((d.pl + p.dg.e) / p.inv, 1) : '—') + '</b></div>' : '') +
      '<div><span>Títulos</span><b>' + secret(num(p.sh, p.sh % 1 ? 4 : 0)) + '</b></div>' +
      '<div><span>Precio medio</span><b>' + price(p.buy, cur) + '</b></div>' +
      '<div><span>Invertido</span><b>' + eur(p.inv) + '</b></div>' +
      '<div><span>Moneda</span><b>' + esc(cur || '—') + '</b></div>' +
      (p.div && (isNum(p.div.a) || isNum(p.div.x)) ? '<div><span>Dividendo</span><b>' + ((v) => num(v, v < 1 ? 3 : 2))(isNum(p.div.a) && p.div.a > 0 ? p.div.a : p.div.x) + ' ' + esc(p.div.cur || '') + '</b><small class="muted">' + [isNum(p.div.a) && p.div.a > 0 ? 'al año' : 'por pago', FREQ[p.div.f] || null].filter(Boolean).join(' · ') + '</small></div>' +
        '<div><span>Próximo cobro</span><b>' + (p.div.pay ? date(p.div.pay) : p.div.ex ? date(p.div.ex) : '—') + '</b><small class="muted">' + (p.div.pay ? 'pago' + (p.div.ex ? ' · ex ' + date(p.div.ex) : '') : p.div.ex ? 'ex-dividendo' : 'sin fecha') + '</small></div>' : '') +
      (p.liq && isNum(p.liq.eur) ? '<div><span>Se negocia al día</span><b>' + big(p.liq.eur) + '</b>' + (p.liq.z ? '<small class="warn-t">' + p.liq.z[0] + ' de ' + p.liq.z[1] + ' sesiones sin operaciones</small>' : '') + '</div>' +
        '<div><span>Salir de tu posición</span><b class="' + (p.liq.lv === 2 ? 'down' : p.liq.lv === 1 ? 'warn-t' : '') + '">' + (p.liq.days <= 1 ? '1 día o menos' : num(Math.ceil(p.liq.days), 0) + ' días') + '</b><small class="muted">sin pasar del 20 % del volumen</small></div>' : '') +
    '</div>' +
    (isNum(p.lo) && isNum(p.hi) ? '<h3>Rango de 52 semanas</h3>' + rangeBar(Math.min(p.lo, now || p.lo), Math.max(p.hi, now || p.hi), [{ v: p.buy, k: 'buy', l: 'compra' }, { v: now, k: 'now', l: 'hoy' }]) +
      '<div class="rlbl"><span>' + price(p.lo, cur) + '</span><span>' + price(p.hi, cur) + '</span></div>' : '') +
    (isNum(d.pl) && d.pl < 0 && p.tax && p.tax.free && daysUntil(p.tax.free) > 0 ? '<p class="hint warn-t">Regla de recompra: compraste el ' + date(p.tax.lb) + '. Si vendes solo una parte con pérdida antes del ' + date(p.tax.free) + ', la de los títulos que sigas teniendo de esa compra se aplaza hasta que los vendas.</p>' : '') +
    '</section>' +
    priceCard(S, d) + sumCard(p) + datesCard(p)],
    ['val', 'Valoración', scenarios(S, d) + whyCard(p) + valCard(Object.assign({ pkgAt: S.pkg.generatedAt }, d), S.ui) + keysCard(p) + rdCard(p, S.pkg.generatedAt)],
    ['neg', 'Negocio', healthCard(p) + kpiCard(p) + guideCard(p) + riskCard(p, S.ui) + sellCard(p)],
    ['tes', 'Tesis', reviewCard(p, S.ui) + acctCard(p) + askCard(p, S.ui) +
    textBlock('t:' + p.id, 'Tesis', p.th && p.th.text, S.ui) +
    textBlock('c:' + p.id, 'Catalizadores', p.th && p.th.cat, S.ui) +
    textBlock('r:' + p.id, 'Riesgos', p.th && p.th.risks, S.ui)]]) +
    '<p class="foot">Salud, avisos, escenarios y criterios son del escritorio, a fecha de ' + dateTime(S.pkg.generatedAt) + '.</p>';
}

// ---------- Avisos ----------
export function alerts(S) {
  const A = S.alerts;
  const link = (p) => '<a href="#/pos/' + encodeURIComponent(p.id) + '">' + esc(p.t) + '</a>';
  const sec = (title, body) => '<section class="card"><h2>' + title + '</h2>' + body + '</section>';
  let h = '';
  if (A.data.length) h += sec('Estado de los datos', A.data.map((a) => '<div class="aitem ' + a.s + '"><b>' + esc(a.t) + '</b><p>' + esc(a.d) + '</p></div>').join(''));
  if (A.live.length) h += sec('Con el precio de ahora', A.live.map((x) => {
    const sc = x.p.th.sc, cur = x.p.th.cur || x.p.cur, ref = x.k === 'bear' ? sc.bear.p : sc.base.p;
    return '<div class="aitem ' + (x.k === 'bear' ? 'high' : 'med') + '"><b>' + link(x.p) + ' · ' + (x.k === 'bear' ? 'por debajo del escenario negativo' : 'ha alcanzado el escenario base') + '</b><p>' + price(x.d.pxTh, cur) + ' frente a ' + price(ref, cur) + ' (' + pct(x.d.pxTh / ref - 1, 1) + ')' + (x.d.isLive ? '' : ' · precio del escritorio') + '. ' +
      (x.k === 'bear' ? 'Revisa si la tesis sigue en pie.' : 'Sube el objetivo con razones nuevas o decide si vendes.') + '</p></div>';
  }).join('') + '<p class="foot">Lo calcula el móvil con la cotización de ahora frente a los escenarios de la tesis.</p>');
  if (A.grave.length) h += sec('Fallos graves en las tesis', A.grave.map((x) => '<div class="aitem high"><b>' + link(x.p) + '</b><p>' + esc(x.r.t) + '</p>' + (x.r.fx ? '<p class="hint">' + esc(x.r.fx) + '</p>' : '') + '</div>').join('') +
    '<p class="foot">Cambian la conclusión de la tesis (regla de compra, objetivo o deuda): corrígelos antes de decidir con ella.</p>');
  if (A.decide.length) h += sec('Te toca decidir', A.decide.map((x) => '<div class="aitem med"><b>' + link(x.p) + '</b>' + x.d.map((y) => '<p>' + esc(y.t) + '</p>').join('') + '</div>').join('') + '<p class="foot">La decisión se anota en el escritorio, en Avisos e historial de cada tesis.</p>');
  if (A.tax.length) h += sec('Plazos de Hacienda', A.tax.map(taxRow).join(''));
  if (A.sell.length) h += sec('Criterios de venta tocados', A.sell.map((x) => '<div class="aitem high"><b>' + link(x.p) + ' · ' + esc(x.s.t) + '</b>' + (x.s.l ? '<div class="tags">' + chip(x.s.l) + '</div>' : '') + '</div>').join(''));
  if (A.thesis.length) h += sec('Avisos de las tesis', A.thesis.map((x) => '<div class="aitem ' + (x.a.s === 'high' ? 'high' : 'med') + '"><b>' + link(x.p) + ' · ' + esc(x.a.t) + '</b>' + (x.a.d ? '<p>' + esc(x.a.d) + '</p>' : '') + '</div>').join(''));
  if (A.review.length) h += sec('Revisión del modelo', A.review.map((x) => '<div class="aitem med"><b>' + link(x.p) + '</b><p>' + esc(x.r.t) + '</p></div>').join('') + '<p class="foot">Avisos de coherencia de la valoración. No cuentan como avisos importantes ni cambian la nota de salud.</p>');
  if (A.ideasBlocked.length) h += sec('Ideas en precio, bloqueadas', A.ideasBlocked.map((x) => '<div class="aitem med"><b>' + esc(x.i.t) + ' · ' + esc(x.i.st.l) + '</b><p>' + price(x.px, x.i.cur) + ', en el disparo de ' + price(x.i.trg, x.i.cur) + '. ' + esc(cap(x.i.st.w)) + '.</p></div>').join(''));
  if (A.ideas.length) h += sec('Ideas en precio de compra', A.ideas.map((x) => '<div class="aitem ok"><b>' + esc(x.i.t) + ' · ' + esc(x.i.n) + '</b><p>' + price(x.px, x.i.cur) + ' ' + (x.i.dir === 'above' ? 'por encima de' : 'por debajo de') + ' ' + price(x.i.trg, x.i.cur) +
    (isNum(x.i.base) && x.px > 0 ? ' · objetivo base ' + price(x.i.base, x.i.cur) + ' (' + pct(x.i.base / x.px - 1, 0) + ')' : '') + (x.isLive ? '' : ' · precio del escritorio') + '</p></div>').join(''));
  if (A.dates.length) h += sec('Próximos 14 días', A.dates.map((x) => '<div class="date-row"><div class="date-d"><b>' + date(x.d) + '</b><small>' + (x.n === 0 ? 'hoy' : x.n < 0 ? 'vencida' : x.n === 1 ? 'mañana' : 'en ' + x.n + ' días') + '</small></div><div><b>' + link(x.p) + ' · ' + esc(x.k || 'Evento') + '</b>' + (x.ok === false ? ' ' + chip('estimada') : '') + (x.t ? '<p>' + esc(x.t) + '</p>' : '') + (isResults(x.k) && x.n >= 0 ? kpiHint(x.p) : '') + '</div></div>').join(''));
  if (A.later.length) {
    const open = S.ui.open.has('later');
    h += '<section class="card"><button class="fold' + (open ? ' open' : '') + '" data-fold="later"><h2>Más adelante · ' + A.later.length + ' fechas</h2>' + chev + '</button>' +
      (open ? '<div class="later">' + A.later.map((x) => '<div class="date-row"><div class="date-d"><b>' + date(x.d) + '</b><small>en ' + x.n + ' días</small></div><div><b>' + link(x.p) + ' · ' + esc(x.k || 'Evento') + '</b>' + (x.ok === false ? ' ' + chip('estimada') : '') + (x.t ? '<p>' + esc(x.t) + '</p>' : '') + '</div></div>').join('') + '</div>' : '') + '</section>';
  }
  const near = S.M.ideas.filter((x) => !x.hit && isNum(x.dist) && Math.abs(x.dist) <= 0.05);
  if (near.length) h += sec('Ideas cerca del disparo', near.map((x) => '<div class="kv"><span>' + esc(x.i.t) + ' <small class="muted">' + esc(x.i.n) + '</small></span><b>' + pct(x.dist, 1) + '</b></div>').join(''));
  if (!h) h = '<div class="card"><p class="empty">Sin avisos. Todo en orden a fecha de ' + dateTime(S.pkg.generatedAt) + '.</p></div>';
  return h;
}

// ---------- Configuración y acceso ----------
export function setup(cfg, msg) {
  return '<section class="card form"><h1>Conectar con el escritorio</h1>' +
    '<p class="muted">En la app de escritorio abre «Sincronizar con el móvil» y copia el identificador del gist. La contraseña es la misma que pusiste allí.</p>' +
    '<form id="f-setup" autocomplete="off">' +
    '<label>Identificador del gist<input name="gist" required value="' + esc(cfg.gistId || '') + '" placeholder="p. ej. 8f3c…e21a" autocapitalize="off" spellcheck="false"></label>' +
    '<label>Contraseña de cifrado<input name="pass" type="password" required autocomplete="current-password"></label>' +
    '<label class="check"><input name="remember" type="checkbox"> Recordar la contraseña en este móvil</label>' +
    '<p class="foot">Si la recuerdas, se guarda sin cifrar en el almacenamiento de esta app: quien tenga tu móvil desbloqueado podrá ver la cartera. Si no, te la pedirá cada vez que abras la app.</p>' +
    (msg ? '<p class="msg err">' + esc(msg) + '</p>' : '') +
    '<button class="btn primary" type="submit">Conectar</button></form></section>';
}

export function locked(cfg, msg, offline) {
  return '<section class="card form"><h1>Cartera bloqueada</h1>' +
    (cfg.bio || cfg.gate ? '<button class="btn primary bio" id="b-bio">' + FP + ' Desbloquear con huella</button><p class="muted center">o escribe la contraseña</p>'
      : '<p class="muted">Escribe la contraseña de cifrado para abrir la copia de la cartera.</p>') +
    '<form id="f-unlock" autocomplete="off">' +
    '<label>Contraseña<input name="pass" type="password" required autocomplete="current-password"' + (cfg.bio || cfg.gate ? '' : ' autofocus') + '></label>' +
    (cfg.bio || cfg.gate ? '' : '<label class="check"><input name="remember" type="checkbox"> Recordar en este móvil</label>') +
    (msg ? '<p class="msg err">' + esc(msg) + '</p>' : '') +
    (offline ? '<p class="msg">Sin conexión: se abrirá la última copia guardada.</p>' : '') +
    '<button class="btn primary" type="submit">Abrir</button></form>' +
    '<p class="foot">Gist ' + esc(cfg.gistId) + ' · <a href="#/ajustes">Ajustes</a></p></section>';
}

const FP = '<svg class="fp" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 11v3a8 8 0 0 1-1.5 4.7"/><path d="M8.5 9.5A4 4 0 0 1 16 11v1.5a12 12 0 0 1-.8 4.3"/><path d="M5.6 7.6A8 8 0 0 1 20 12v.5"/><path d="M4 12a8 8 0 0 1 .3-2.2"/><path d="M7.6 19.5A12 12 0 0 0 8 16v-5a4 4 0 0 1 .3-1.5"/><path d="M18.5 17.5c.3-1 .5-2 .5-3"/></svg>';
export function settings(cfg, info, bioOk, theme) {
  return '<a class="back" href="#/resumen">‹ Volver</a>' +
    '<section class="card"><h2>Tema</h2><div class="seg-ctl">' + [['dark', 'Oscuro'], ['light', 'Claro'], ['sys', 'El del móvil']].map(([k, l]) => '<button data-theme="' + k + '" class="' + ((theme || 'dark') === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div></section>' +
    '<section class="card form"><h1>Ajustes</h1><form id="f-settings" autocomplete="off">' +
    '<label>Identificador del gist<input name="gist" value="' + esc(cfg.gistId || '') + '" autocapitalize="off" spellcheck="false"></label>' +
    '<label>Clave de Twelve Data <small>(opcional: tiempo real para acciones de EE. UU.)</small><input name="td" type="password" value="' + esc(cfg.tdKey || '') + '" autocapitalize="off" spellcheck="false" placeholder="Sin clave: todo por Yahoo, ~15 min de retraso"></label>' +
    '<label>Intermediario para Yahoo y fondos<input name="proxy" value="' + esc(cfg.proxy || '') + '" placeholder="' + esc(DEFAULT_PROXY) + '" autocapitalize="off" spellcheck="false"></label>' +
    '<p class="foot">{url} se sustituye por la dirección de Yahoo tal cual; {urlenc}, codificada. Vacío = ' + esc(DEFAULT_PROXY) + '.</p>' +
    (cfg.bio || cfg.gate ? '' : '<label class="check"><input name="remember" type="checkbox"' + (cfg.pass ? ' checked' : '') + '> Recordar la contraseña en este móvil (sin cifrar)</label>') +
    '<label class="check"><input name="privStart" type="checkbox"' + (cfg.privStart ? ' checked' : '') + '> Abrir siempre con los importes ocultos</label>' +
    '<button class="btn primary" type="submit">Guardar</button></form></section>' +
    '<section class="card"><h2>Desbloqueo con huella</h2>' +
    (cfg.bio
      ? '<p>Activado desde el ' + dateTime(cfg.bio.at) + '. La contraseña se guarda cifrada y solo se abre con tu huella o el bloqueo de pantalla del móvil.</p><button class="btn" id="b-bio-off">Desactivar</button>'
      : cfg.gate
      ? '<p><b>Bloqueo simple activado</b> desde el ' + dateTime(cfg.gate.at) + '. La app pide la huella para abrirse y se vuelve a bloquear tras 5 minutos fuera de ella.</p>' +
        '<p class="msg warn">La contraseña sigue guardada <b>sin cifrar</b> en este navegador: la huella protege frente a quien coja el móvil desbloqueado, no frente a quien saque los datos del navegador con herramientas técnicas. Para cifrarla de verdad, usa la app desde Chrome.</p>' +
        '<button class="btn" id="b-bio-off">Desactivar</button>'
      : bioOk
        ? '<p class="muted">Guarda la contraseña cifrada con una llave de acceso de este móvil: abrirás la app con la huella y la contraseña deja de estar en claro.</p><button class="btn" id="b-bio-on">' + FP + ' Activar</button>'
        : '<p class="muted">Este navegador no permite llaves de acceso.</p>') +
    '<p class="msg" id="bio-msg"></p>' +
    (cfg.bio || cfg.gate ? '' : '<div id="gate-offer" hidden><p class="msg warn">Puedes usar el <b>bloqueo simple</b>: la app pedirá la huella para abrirse, pero la contraseña seguirá guardada sin cifrar en este navegador. Protege frente a quien coja el móvil desbloqueado, no frente a quien saque los datos del navegador con herramientas técnicas.</p><button class="btn" id="b-gate-on">' + FP + ' Usar el bloqueo simple</button></div>') +
    '</section>' +
    '<section class="card"><h2>Estado</h2>' + info.map(([k, v]) => '<div class="kv"><span>' + esc(k) + '</span><b>' + esc(v) + '</b></div>').join('') + '</section>' +
    '<section class="card"><h2>Este dispositivo</h2>' +
    '<button class="btn" id="b-lock">Bloquear ahora</button> ' +
    '<button class="btn danger" id="b-forget">Olvidar todo</button>' +
    '<p class="foot">«Olvidar todo» borra de este móvil el identificador, la contraseña, las claves y la copia cifrada. No toca el gist ni el escritorio.</p></section>';
}

export function loading(text) {
  return '<div class="loading"><div class="spin"></div><p>' + esc(text || 'Cargando…') + '</p></div>';
}

export function errorView(msg) {
  return '<section class="card"><h2>No se pudo abrir la cartera</h2><p class="msg err">' + esc(msg) + '</p><button class="btn" id="b-retry">Reintentar</button> <a class="btn" href="#/ajustes">Ajustes</a></section>';
}
