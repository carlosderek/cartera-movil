# Sincronización con el móvil — formato del paquete

Contrato entre la app de escritorio (este proyecto, `src/mobile-sync.js`, desde la v12.77) y la app
del móvil (proyecto aparte). Si cambia algo de aquí, hay que cambiarlo en los dos lados y subir `schema`.

## Reglas

- **Un solo sentido:** escritorio → móvil. El móvil solo lee; nunca escribe en el gist.
- **Solo consulta:** el móvil no modifica posiciones, tesis ni liquidez.
- **Cifrado en el origen:** GitHub solo guarda el bloque cifrado. La contraseña la escribe el usuario
  en el escritorio y en el móvil; no viaja por ningún sitio.
- **Los precios no se sincronizan:** el móvil pide las cotizaciones por su cuenta. El paquete trae el
  último precio conocido por el escritorio solo para arrancar y para funcionar sin conexión.

## Dónde está

- Gist **secreto** de la cuenta de GitHub del usuario, con un único archivo: `cartera-movil.json`.
- El escritorio lo crea en la primera subida y enseña su identificador en «Sincronizar con el móvil».
- Lectura desde el móvil, sin credencial:
  `GET https://api.github.com/gists/<id>` → `files["cartera-movil.json"]`.
  Si `truncated` es `true` (más de ~1 MB), leer el contenido completo de `raw_url`.
  Sin credencial GitHub limita a 60 peticiones por hora y dirección IP: pedir el gist al abrir la app
  y al refrescar a mano, no en bucle.
- El móvil necesita dos datos del usuario: el **identificador del gist** y la **contraseña de cifrado**.

## Sobre cifrado (contenido del archivo)

```json
{
  "v": 1,
  "app": "cartera-movil",
  "alg": "AES-GCM-256",
  "kdf": "PBKDF2-SHA256",
  "iter": 310000,
  "salt": "<base64, 16 bytes>",
  "iv": "<base64, 12 bytes>",
  "ct": "<base64: texto cifrado + etiqueta GCM de 16 bytes al final>",
  "at": "2026-11-22T10:30:00.000Z"
}
```

Para descifrar (WebCrypto):

1. `clave = PBKDF2(contraseña en UTF-8, salt, iter, SHA-256) → AES-GCM de 256 bits`.
2. `texto = AES-GCM.decrypt({ iv }, clave, ct)`; el resultado es JSON en UTF-8.
3. Si la contraseña es incorrecta, `decrypt` lanza un error: mostrar «contraseña incorrecta», no un fallo genérico.

`salt` e `iv` cambian en cada subida. `iter` hay que leerlo del sobre, no darlo por fijo.

## Paquete descifrado (`schema: 1`)

Importes en euros salvo que se diga otra cosa. Porcentajes como fracción (0,05 = 5 %). `null` = sin dato.

```
{
  schema: 1, app: "cartera-movil", appVersion: "12.77",
  generatedAt: ISO,          // cuándo lo generó el escritorio: enseñarlo siempre
  clone: false,              // true si viene del clon de pruebas: avisar bien visible
  totals: { value, invested, pl, dayPl, dayPct, cash, grand },   // a fecha de generatedAt
  positions: [ {
    id, t (ticker), n (nombre), ty ("Acción" | "Cripto" | "Fondo"),
    cur (moneda de cotización; "GBX" o "GBp" = peniques), fx (EUR por unidad de cur, a generatedAt),
    sh (títulos), px (último precio en cur), chg (variación del día),
    buy (precio medio de compra en cur), inv (coste en EUR), val, pl, plPct,
    w (peso sobre la cartera sin liquidez), ctry, sec, lo / hi (mínimo y máximo de 52 semanas en cur),
    strat (estrategia DRACO, texto),
    q: { y (símbolo de Yahoo), cg (id de CoinGecko, solo cripto), ex (bolsa), isin },
    th: {
      conv (1–5), health (nota de salud 0–100), verdict (texto), status,
      cur (moneda de los escenarios),
      sc: { bear?, conservative?, base?, bull? → { p (precio), pr (probabilidad), d (fecha) } },
      text (tesis, recortada), cat (catalizadores), risks,
      sell: [ { t (texto), l (nivel), x (true = ya tocado) } ],
      ev:   [ { d (fecha), k (tipo), t (nota), ok (fecha confirmada) } ],   // solo futuras, máximo 6
      nextE (próximos resultados), review (fecha de revisión), updated,
      avisos: [ { s ("high" | "med"), t (título), d (detalle) } ]           // solo negativos, máximo 6
    }
  } ],                       // ordenadas por valor, de mayor a menor
  cash:  [ { n (cuenta), a (saldo) } ],
  ideas: [ { t, n, cur, px, chg, trg (precio de disparo), dir, conv, base (objetivo base), q: { y } } ],  // solo activas
  cycle: { phase (1–6), lbl, R (Rotation Score), next, nextLbl, p (probabilidad de cambio), week, prov,
           fga: { lbl, watch, date, stale } } | null
}
```

## Añadido en `schema: 2` (escritorio v12.78, móvil 1.2)

Campos nuevos al final del paquete. Todos pueden ser `null`; el móvil acepta también `schema: 1`.

```
{
  ...,
  hist:  [ [fecha "AAAA-MM-DD", valor de las posiciones en EUR, coste en EUR | null], … ],   // foto diaria real (PortSnapshot), hasta 400 días
  nav:   [ [fecha, nivel], … ],     // curva de la cartera con las posiciones de hoy (la de «Cómo va»), hasta 400 días
  bench: { name: "Compuesto (auto)", rebalance: "mensual", partial,
           legs: [ { k ("ACWI"|"WSML"|"STOXX"|"BTC"), n (nombre), w (peso, fracción), y ([símbolos de Yahoo] | null = pata cripto) } ],
           s: [ [fecha, nivel], … ] | null }   // índice compuesto en EUR con dividendos, hasta 400 días
}
```

- `nav` y `bench.s` son niveles: para comparar, rebasar las dos al primer día común del periodo.
- Variación del día del índice: media ponderada por `w` de la variación de cada pata. Para las patas
  con `y`, el primer símbolo que cotice; para la cripto (`y: null`), la variación ponderada de las
  posiciones cripto de la cartera (igual que el escritorio).
- `hist` no incluye la liquidez.

## Añadido en `schema: 3` (escritorio v13.35, móvil 1.4)

Campos nuevos dentro de cada tesis y de cada idea. Todos pueden faltar; el móvil acepta también `schema: 1` y `2`.
Un móvil anterior a la 1.4 no abre un paquete `schema: 3`: pide actualizarse.

```
positions[].th: {
  ...,
  sc:    { base: { p, pr, d, dv }, … },   // dv = dividendos por acción acumulados hasta la fecha del escenario (solo si > 0)
  rev:   [ { l ("w" atención | "i" informativo), c (código del aviso), t (texto, ≤ 420) } ],   // revisión automática del modelo, hasta 6, primero los de atención
  revN:  número total de avisos de la revisión en el escritorio,
  keys:  [ "texto", … ],   // claves de valoración ya redactadas (REIT: ecuación de rentabilidad, reparto del AFFO; mineras: precio normalizado e implícito), hasta 7
  kpis:  [ { n (nombre), op (">=", "<=", "cualitativo"…), th (umbral), v (último dato), tx (último dato en texto), u (unidad), per (periodo), at (fecha), ok ("cumple" | "no_cumple" | "neutral" | "sin_dato") } ]   // solo los críticos, hasta 3
}
ideas[]: {
  ...,
  st:   { l (estado), w (motivo), k ("r" revisar | "w" esperar) } | null,   // solo si algo impide comprarla aunque esté en precio
  by:   "regla" | "tir" | "rr" | "manual" | null,   // de dónde sale el disparo
  bear: escenario negativo | null,
  bd:   fecha del escenario base | null
}
```

- **TIR anual** (la calcula el móvil): `((p + dv) / precio de hoy) ^ (365,25 / días hasta d) − 1`. Sin dato si falta la
  fecha o quedan menos de 90 días. La ponderada usa `Σ pr × (p + dv)` y la fecha del base, y solo si las probabilidades suman 1.
- **`rev` y `keys`** llevan cifras calculadas con el precio del escritorio: valen a fecha de `generatedAt`.
- **`st`** no trae los estados que solo dependen del precio (comprar, cerca, lejos): esos los decide el móvil con su cotización.
  Una idea con `st` no cuenta como «en precio de compra» aunque toque el disparo.

### Añadido en el escritorio v13.70 (móvil 1.5), sin cambiar de `schema`

```
hurdle: { h (tu listón, fracción: 0.12), m (rentabilidad de mercado, fracción) } | null,
divs:   { ttm (dividendos cobrados en 12 meses, EUR), n (cobros), last (fecha del último) } | null,
positions[].div: { a (dividendo anual por acción, recurrente), x (importe de cada pago), cur, f (frecuencia),
                   ex (próxima fecha ex-dividendo), pay (próxima fecha de pago) } | null
```

- `div` sale del dividendo de la tesis. Si una tesis da el anual donde debería ir el de cada pago (un REIT que paga
  0,03 al mes y escribe 0,36), el escritorio lo detecta (la rentabilidad saldría por encima del 20 %) y lo corrige.
  Un dividendo `extraordinario` no cuenta en `a`.
- El móvil 1.4 ignora estos campos.
- El móvil calcula con ellos la TIR de la cartera frente al listón (media ponderada por valor de la TIR del base) y la
  renta anual estimada (`sh × a × cambio de ahora`), y avisa por su cuenta cuando el precio de ahora cae por debajo del
  escenario negativo o alcanza el base.

### Añadido en el escritorio v14.09 (móvil 1.6), sin cambiar de `schema`

```
positions[].th.head:  titular de la tesis (el suyo o su primera frase), ≤ 170 caracteres
positions[].th.headOwn: true si la tesis trae titular propio
positions[].th.must:  [≤ 4 textos] qué tiene que pasar (riskVerdict.conditions, o la sección, o los catalizadores de re-rating)
positions[].th.lv:    { v ('✅' | '➖' | '⚠️' | '❌'), d (fecha), t (nota ≤ 300) } | null   — último veredicto
positions[].th.kpis[].h: [[periodo, valor, veredicto]] los seis últimos datos del KPI
positions[].th.val:   { px (precio del escritorio), t: [≤ 3 textos de ValKit], mo: motores | null } | null
  mo: { px, P1 (precio del base), tot (recorrido, fracción), parts: [[etiqueta, puntos en fracción]], dv (dividendos/precio),
        ms (parte del recorrido que pone el múltiplo), m0, m1 (múltiplo de hoy y del base), what, sChg, mg0, mg1 }
positions[].tax:      { lb (última compra de los dos últimos meses), free (lb + 2 meses) } | null
ideas[].run:          { ytd, m1 (fracciones), ran (pasa del 50 % en el año o del 20 % en el mes), on } — solo si el escritorio ya lo midió
ideas[].org:          origen de la idea ('fuente · autor · postura')
ideas[].gate:         [contestadas, 5, en rojo]   — filtro de entrada
tax: { y, val (resultado computable de acciones y fondos, EUR), cr (cripto) | null, gain, loss, def (pérdidas diferidas por la regla
       de los dos meses), div (dividendos cobrados en el año), n (ventas), inc (incompletas), fx (con cambio provisional),
       top: [{ t, d, v, df }] (ventas que más pesan, agrupadas por valor y día), pend: [{ t, a }] (diferidas pendientes) } | null
```

- `val` se calcula con el precio de la subida: con otro precio cambian las cifras, no la lógica. El móvil no lo recalcula.
- `tax` sale del informe fiscal del escritorio (FIFO, euros al cambio de cada día). El móvil añade las pérdidas latentes de las
  posiciones abiertas con el precio de ahora y tu precio medio (no FIFO), y avisa con `tax.free` de la regla de los dos meses.
- El móvil 1.5 ignora estos campos.

### Añadido en el escritorio v14.72 (móvil 1.7), sin cambiar de `schema`

```
positions[].rd: { ok: 1, early (menos de un año), since (primera compra), y0, y1 (ejercicios de la tesis),
                  s, m, x, fx, dv, tot (ventas, margen, múltiplo, divisa, dividendos y total, en fracción de lo invertido),
                  gS, gM, gX (cocientes), mk ('neto' | 'operativo' | null), lbl (PER, precio / EBIT o precio / ventas),
                  mw (por qué no hay margen aparte), t (lectura), tone ('pos' | 'neg' | 'amber' | 'muted'), ap }
              | { ok: 0, why } | null   — «De dónde sale tu resultado» (escritorio v14.69); sin fondos ni cripto
positions[].th.rev[].g: 1 si es un fallo grave (v14.32), con fx (la corrección). Los graves van primero y no se recortan.
positions[].th.acct: { lv ('neg' | 'amb' | 'dim' | 'pos'), t (conclusión), r: [{ k, t }] (motivos), un: [textos] (lo no leído) } | null
cycle.reg: { from, to, fromL, toL, drawnL, q (trimestres), need, conf, confirm, infl3, real, tips (en %), src ('fred' | 'curso'), at,
             stale, probs, win, lose (estrategias), wWin, wLose (fracción de tus acciones), cancel: [{ t, hit }] } | null
positions[].strat: ahora con window.dracoStrategyOf (ficha > corrección de Ciclo > tesis > lista fija > propuesta por sector)
```

- `rd` se calcula con el precio de la subida; el móvil no lo recalcula y lo dice.
- El móvil suma `rd` de las posiciones con más de un año ponderando por lo invertido (`inv`).
- Los fallos graves cuentan como avisos importantes en el móvil.
- El móvil 1.6 ignora estos campos.

### Añadido en el escritorio v16.50 (móvil 1.8), sin cambiar de `schema`

```
aten: { n (filas en total), off (pospuestas), wait, rows: [{ id (null si es una idea), t, w (peso), tone ('neg' | 'amber' | 'pos'),
        l (motivo), d (detalle), more: [otros motivos] }] } | null   — «Qué requiere tu atención» de Inicio, hasta 10 filas
close: { y, gp, rend, pend (pérdidas de otros años), prop (1 = propuestas, sin confirmar), cuota, g, l (ganancia y pérdida sin realizar),
         nG, nL, cad: [años que caducan], sin: [tickers sin calcular] } | null
positions[].yc: { g (ganancia o pérdida FIFO si se vende hoy), c (la que computa), df (aplazada), q (efecto en la cuota),
                  w (meses de recompra: 2 | 12), u (1 = cripto, plazo sin criterio oficial), ap (1 = aproximado) } | null
positions[].th.cats: [{ t, d, w (ventana si no hay día fijo), e (1 = fecha deducida del texto), o (1 = vencido sin cerrar) }]
positions[].th.fix: 1 = arbitraje: su plazo lo fija la operación y no se estira a 3 años
positions[].th.kpis[].yy: [texto interanual, 1 mejora | 0 empeora | null, periodo anterior si diría lo contrario]
positions[].liq: { eur (volumen diario), days (para salir), lv (0 | 1 | 2), z: [sesiones sin operaciones, sesiones] | null, max, on } | null
ideas[].liq: tamaño máximo por liquidez, en EUR
stress: { cfg: { idx, rate, usd, cry } (golpes en %), nb (posiciones con beta supuesta),
          rows: [{ k ('idx' | 'rate' | 'usd' | 'cry' | 'todo' | 'bear'), p (fracción de las posiciones), cov (cobertura), top: [[ticker, caída]] }] } | null
cycle.out: { au, now: [ganan, pierden], stay: [señales cumplidas, conocidas], tie, ex: [{ to, l, m, n, p, s: [ganan, pierden] }] } | null
```

- El móvil calcula él la TIR con un mínimo de 3 años (misma regla que `TesisV2.scenarioIRR`, `irr3`) y la caída hasta el bajista: usan el precio de ahora.
- La variación del día es la oficial de Yahoo; si falta, contra el cierre anterior declarado. Con un hueco en la serie no se da cifra.
- El móvil 1.7 ignora estos campos, y el 1.8 funciona con paquetes anteriores sin enseñar esas tarjetas.

### Añadido en el escritorio v18.10 (móvil 1.9), sin cambiar de `schema`

```
positions[].th.how: [{ k ('biz' | 'sto' | 'dat'), v, s, t ('pos' | 'neg' | 'amb' | 'dim') }] — «Cómo está la tesis hoy»; la pregunta del precio la responde el móvil
positions[].th.rk: { l (frase), it: [{ t, g ('hit' | 'sig' | 'quiet' | 'off'), s, c (racimo: misma causa), p (puntos que resta), w (por qué no resta),
                     k (1 = invalidaría la tesis), pr, kpi, sl (criterio de venta) }] } | null
positions[].th.cond: [{ t, s (estado), n (tono), d (dato y umbral) }] — «Qué tiene que pasar»
positions[].th.catS: { l, h (de qué depende la subida), dn: [{ t, ok, d, p }] } | null
positions[].th.todo: { d: [{ t, f }] (decides tú), f (datos por corregir), g (graves), k: [{ t, d }] } | null
positions[].th.gr: [{ m, y, n (meses), v, u, c, pct, it: [[parte, guía, cumplida, ritmo frente al que lleva, frente al año anterior]] }]
positions[].th.why: { a, b, d, tot, st: [[causa, fracción]], m (1 = casi todo es múltiplo) } | null
positions[].th.ask: [preguntas], th.askN (cuántas hay); th.aft: [{ d, t }] (fechas pasadas después del modelo)
positions[].th.kpis[].so: { w (cuándo se juzga), v, p } — «aún no toca»; .go: { v, op, pct } — meta en cripto
positions[].th.sell[].st | n | g: estado, tono y cuánto falta
positions[].dg: { e (EUR cobrados por los títulos que siguen, brutos), y (último año) } | null
tdates: [{ k, t, d, i (se abre), f (acaba), nc (1 = día sin confirmar) }] — plazos de Hacienda, próximos 200 días
stress.rk: { n, eq, a: [ticker, peso], c5, ne, cov, g: { t, n, w }, rc: [ticker, parte] } | null
cycle.out.ex[].sig: [{ l, ok (1 | 0 | null), v, th, g (cuánto falta), mv }]
```

- Los precios de los escenarios son los de la ficha: si editas uno, manda sobre el de la tesis. Un escenario a 0 se envía y cuenta como perderlo todo.
- El móvil calcula con el precio de ahora las probabilidades de ganar y perder, el precio que da el listón y hasta qué probabilidad del negativo aguanta la tesis (mismas reglas que `TesisV2.scenarioRead`).
- El móvil 1.8 ignora estos campos, y el 1.9 funciona con paquetes anteriores sin enseñar esas tarjetas.

## Qué calcula el móvil y qué no

- **Calcula** con los precios que descarga: valor de cada posición (`sh × precio × tipo de cambio`),
  variación del día, ganancia frente a `inv`, pesos y patrimonio (posiciones + `totals.cash`).
- **No recalcula:** nota de salud, avisos, escenarios ni fase del ciclo. Son del escritorio y valen a
  fecha de `generatedAt`. Si han pasado varios días, decirlo.
- **Tipo de cambio:** `fx` es el del escritorio en el momento de generar. Para valorar al momento hay
  que pedir el cambio actual; si no se puede, usar `fx` y avisar.

## Fuentes de precios que usa el escritorio (para repetirlas en el móvil)

- Acciones de EE. UU.: Twelve Data, tiempo real, con clave propia del usuario.
- Resto de bolsas: Yahoo, con unos 15 minutos de retraso, a través de un intermediario (Yahoo no admite
  peticiones directas desde un navegador).
- Cripto: CoinGecko, por `q.cg`.
- Fondos: valor liquidativo diario; no tienen cotización intradía.

La clave de Twelve Data **no** va en el paquete: el móvil pide la suya en sus ajustes.

## Lo que el paquete no lleva

Operaciones, dividendos, histórico de patrimonio, posiciones cerradas, guías y KPI no críticos de las tesis,
tesis completas (solo un recorte), lecturas FGA, datos de FRED, claves de fuentes de datos ni la
credencial de GitHub.
