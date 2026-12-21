/* ============================================================
   KOAPLIT v2 — interfaz: vistas, hojas y acciones
   ============================================================ */
'use strict';

/* ---------- constantes de UI ---------- */
const CATEGORIAS = [
  ['🛒', 'catSuper'], ['🍽️', 'catFuera'], ['🏠', 'catCasa'], ['🚗', 'catTransporte'],
  ['🎬', 'catOcio'], ['✈️', 'catViajes'], ['💊', 'catSalud'], ['🎁', 'catRegalos'], ['📦', 'catOtros']
];
const nombreCategoria = e => { const c = CATEGORIAS.find(x => x[0] === e); return c ? t(c[1]) : t('catOtros'); };

const EMOJIS_META = ['⛷️', '🏔️', '🏖️', '✈️', '🏠', '💍', '🚗', '🎸', '🐶', '🎓', '🛋️', '💆'];
const SUGERENCIAS_META = () => [
  { emoji: '⛷️', nombre: t('sugNieve'), meta: 90000 },
  { emoji: '🏖️', nombre: t('sugVerano'), meta: 120000 },
  { emoji: '🏔️', nombre: t('sugFinde'), meta: 30000 }
];
const EMOJIS_RETO = ['🎿', '☕', '🍕', '🧗', '🛒', '💪', '🚭', '🎮', '🍺', '✨'];
const PLANTILLAS_RETO = () => [
  { emoji: '🎿', nombre: t('plNieve'), desc: t('plNieveDesc'), importe: 500, checks: 20, modo: 'fijo' },
  { emoji: '☕', nombre: t('plCafe'), desc: t('plCafeDesc'), importe: 250, checks: 14, modo: 'fijo' },
  { emoji: '🍕', nombre: t('plDelivery'), desc: t('plDeliveryDesc'), importe: 1500, checks: 4, modo: 'fijo' },
  { emoji: '🧗', nombre: t('plEscalera'), desc: t('plEscaleraDesc'), importe: 100, checks: 15, modo: 'creciente' },
  { emoji: '🛒', nombre: t('plLista'), desc: t('plListaDesc'), importe: 400, checks: 10, modo: 'fijo' }
];
const EMOJIS_GRUPO = ['🏔️', '🍻', '🏡', '🚐', '⚽', '🎉', '💼', '🌊'];
const EMOJIS_PERSONA = ['🦊', '🐨', '🐻', '🦉', '🐺', '🐰', '🦝', '🐹', '🦌', '🐱', '🐭'];
const METODOS_PAGO = () => [['efectivo', t('efectivo')], ['bizum', t('bizum')], ['transferencia', t('transferencia')], ['paypal', t('paypal')], ['tarjeta', t('tarjeta')]];

/* ---------- estado de la interfaz ---------- */
let vistaActual = 'inicio';
let grupoActivo = 'pareja';
let mesBalance = null; // mes que se ve en el balance de Inicio (null = el actual)
let mesBalanceDesde = null; // mes actual en el último pintado (para soltar la elección si cambia el mes)
let busqueda = '';
let tmp = {};
let confirmCb = null;
let timerCierreSheet = null;
let sheetEnHistorial = false;
let csvFilas = null;
let promptInstalar = null;
let bannerInstalarOculto = false;

/* ---------- instalación (añadir a pantalla de inicio) ---------- */
function esStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches
    || window.matchMedia('(display-mode: fullscreen)').matches
    || window.navigator.standalone === true;
}
function esIOS() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent || '') && !window.MSStream;
}
function esSafari() {
  const ua = navigator.userAgent || '';
  return /safari/i.test(ua) && !/crios|fxios|edgios|chrome|android/i.test(ua);
}
function esNavegadorInApp() {
  return /FBAN|FBAV|FB_IAB|Instagram|Line\/|Twitter|TikTok|Snapchat|WhatsApp|Telegram|WeChat|MicroMessenger|GSA/i.test(navigator.userAgent || '');
}
function puedeMostrarInstalar() {
  return !esStandalone();
}

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  promptInstalar = e;
  if (typeof render === 'function' && hayPareja()) render();
});
window.addEventListener('appinstalled', () => {
  promptInstalar = null;
  toast('¡App instalada! Ábrela desde su icono 🎉');
  if (typeof render === 'function') render();
});

/* ---------- utilidades UI ---------- */
function toast(msg) {
  const c = $('#toasts');
  if (!c) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  c.appendChild(el);
  setTimeout(() => el.classList.add('saliendo'), 2400);
  setTimeout(() => el.remove(), 2750);
}
function vibrar(ms) { if (navigator.vibrate) try { navigator.vibrate(ms); } catch (_) {} }

function confeti() {
  const canvas = $('#confetti');
  canvas.hidden = false;
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const colores = ['#6FF5C8', '#FF9A7B', '#7FC4FF', '#FFD37A', '#F2F7FB', '#B89CFF'];
  const parts = Array.from({ length: 150 }, () => ({
    x: innerWidth / 2 + (Math.random() - .5) * 140, y: innerHeight * 0.45,
    vx: (Math.random() - .5) * 13, vy: -Math.random() * 14 - 5,
    w: 5 + Math.random() * 6, h: 8 + Math.random() * 7,
    rot: Math.random() * Math.PI, vr: (Math.random() - .5) * .3,
    color: colores[Math.floor(Math.random() * colores.length)]
  }));
  const inicio = performance.now();
  (function paso(t2) {
    const dt = (t2 - inicio) / 1000;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of parts) {
      p.x += p.vx; p.y += p.vy; p.vy += 0.42; p.vx *= 0.99; p.rot += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = Math.max(0, 1 - dt / 2.6);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    if (dt < 2.7) requestAnimationFrame(paso);
    else { ctx.clearRect(0, 0, innerWidth, innerHeight); canvas.hidden = true; }
  })(inicio);
}

/* ---------- hojas (sheets) ---------- */
function abrirSheet(html) {
  clearTimeout(timerCierreSheet);
  const velo = $('#velo');
  velo.classList.remove('cerrando');
  velo.style.pointerEvents = '';
  $('#sheet').innerHTML = '<div class="sheet-asa"></div>' + html;
  $('#sheet').scrollTop = 0;
  velo.hidden = false;
  if (!sheetEnHistorial) {
    try { history.pushState({ koaplitSheet: true }, ''); sheetEnHistorial = true; } catch (_) {}
  }
}
function cerrarSheet(desdeAtras) {
  const velo = $('#velo');
  if (velo.hidden) return;
  velo.style.pointerEvents = 'none'; // evita dobles taps durante la animación
  velo.classList.add('cerrando');
  clearTimeout(timerCierreSheet);
  timerCierreSheet = setTimeout(() => {
    velo.hidden = true;
    $('#sheet').innerHTML = '';
    velo.classList.remove('cerrando');
    velo.style.pointerEvents = '';
  }, 210);
  if (sheetEnHistorial && !desdeAtras) {
    sheetEnHistorial = false;
    try { history.back(); } catch (_) {}
  } else if (desdeAtras) {
    sheetEnHistorial = false;
  }
}
window.addEventListener('popstate', () => {
  if (!$('#velo').hidden) cerrarSheet(true);
});

function errorForm(msg) {
  const e = $('#error-form');
  if (e) { e.textContent = msg; e.hidden = false; }
  vibrar([30, 40, 30]);
}

const segmento = (id, opciones, activo, accion, coral) => `
  <div class="segmentos ${coral ? 'coralizado' : ''}" id="${id}">
    ${opciones.map(o => `<button type="button" data-action="${accion}" data-valor="${esc(o[0])}" class="${o[0] === activo ? 'activo' : ''}">${o[1]}</button>`).join('')}
  </div>`;

const segPersonas = (id, miembros, activo, accion) => segmento(
  id, miembros.map(pid => [pid, `${emojiDe(pid)} ${esc(nombre(pid))}`]), activo, accion
);

function marcarActivo(btn) {
  const grupoEl = btn.closest('.segmentos, .chips');
  if (grupoEl) grupoEl.querySelectorAll('button').forEach(x => x.classList.toggle('activo', x === btn));
}
function textoEmojiActivo(grupoNombre) {
  const raiz = !$('#velo').hidden ? '#sheet ' : '#onboarding ';
  const el = document.querySelector(`${raiz}.emojis[data-para="${grupoNombre}"] button.activo`);
  return el ? el.textContent : null;
}

/* ============================================================
   RENDER
   ============================================================ */
function render() {
  try { renderInterno(); } catch (err) {
    console.error('render:', err);
    try {
      vistaActual = 'inicio';
      renderInterno();
    } catch (_) {
      toast('⚠️ Error al pintar. Reinicia la app.');
    }
  }
}

function renderInterno() {
  const onb = $('#onboarding');
  const app = $('#app');
  onb.hidden = hayPareja();
  app.hidden = !hayPareja();
  actualizarTextosFijos();
  if (!hayPareja()) return;

  document.querySelectorAll('#navegacion button').forEach(b => b.classList.toggle('activo', b.dataset.vista === vistaActual));
  ['inicio', 'gastos', 'metas', 'retos'].forEach(v => { $('#vista-' + v).hidden = v !== vistaActual; });
  $('#vista-' + vistaActual).innerHTML = { inicio: vInicio, gastos: vGastos, metas: vMetas, retos: vRetos }[vistaActual]();
}

function actualizarTextosFijos() {
  const set = (sel, txt) => { const el = document.querySelector(sel); if (el) el.textContent = txt; };
  set('.onb-lema', t('lema'));
  document.querySelectorAll('#navegacion button span').forEach((s, i) => {
    s.textContent = [t('inicio'), t('gastos'), t('metas'), t('retos')][i];
  });
}

/* ============================================================
   VISTA: INICIO (la pareja)
   ============================================================ */
function mensajeKoala() {
  const neto = balanceParejaNetoA();
  const retosActivos = estado.retos.filter(r => r.estado === 'activo');
  const pendienteHoy = retosActivos.find(r => !yaCheckeoHoy(r, 'a') || !yaCheckeoHoy(r, 'b'));
  const metaCerca = estado.objetivos.find(o => !o.completadoEl && o.meta > 0 && aportadoMeta(o) / o.meta >= 0.75);
  if (metaCerca) return t('koalaMetaCerca', esc(metaCerca.nombre), Math.floor(aportadoMeta(metaCerca) / metaCerca.meta * 100), metaCerca.emoji);
  if (pendienteHoy) return t('koalaCheckPendiente', esc(pendienteHoy.nombre), pendienteHoy.emoji);
  if (neto !== 0) {
    const deudor = neto > 0 ? 'b' : 'a';
    return t('koalaDeuda', esc(nombre(deudor)), fmt(Math.abs(neto)));
  }
  const pend = mesesPendientes('pareja');
  if (pend.length) {
    const tr = pend[0].transferencias[0];
    return t('koalaMesPendiente', esc(nombre(tr.de)), fmt(tr.importe), mesBonito(pend[0].ym));
  }
  const total = ahorradoJuntos();
  if (total > 0) return t('koalaAhorro', fmt(total));
  return t('koalaHola', esc(nombre('a')), esc(nombre('b')));
}

/* ---------- avisos: prompt de permiso + banner de novedades ---------- */
function htmlPromptAvisos() {
  const soportado = 'Notification' in window;
  if (!soportado || Notification.permission !== 'default' || !disp.huboEventoDeFondo || disp.avisosOfrecidos) return '';
  return `<div class="carta prompt-avisos">
    <span class="prompt-avisos-emoji">🔔</span>
    <div class="prompt-avisos-texto">¿Avisos aunque no estés mirando la app?</div>
    <button class="btn-suave" data-action="ignorar-prompt-avisos">Ahora no</button>
    <button class="btn-principal prompt-avisos-btn" data-action="activar-avisos">Activar</button>
  </div>`;
}

function htmlBannerInstalar() {
  if (!puedeMostrarInstalar() || bannerInstalarOculto) return '';
  return `<div class="carta prompt-avisos" style="border-color:rgba(111,245,200,.35)">
    <span class="prompt-avisos-emoji">📲</span>
    <div class="prompt-avisos-texto">Instala KOAPLIT en tu móvil para tenerla como una app</div>
    <button class="btn-suave" data-action="descartar-instalar">Ahora no</button>
    <button class="btn-principal prompt-avisos-btn" data-action="instalar-app">Instalar</button>
  </div>`;
}

function sheetInstalar() {
  let pasos;
  if (esNavegadorInApp()) {
    pasos = `<div class="carta" style="padding:16px;margin-bottom:12px">
      <p style="font-size:14.5px;line-height:1.6">Estás abriendo KOAPLIT dentro de otra app (WhatsApp, Instagram…) y desde ahí no se puede instalar.</p>
      <p style="font-size:14.5px;line-height:1.6;margin-top:10px"><b>Ábrela en tu navegador:</b> toca el menú <b>⋮</b> (arriba a la derecha) → <b>"Abrir en Chrome"</b> (o en tu navegador). Luego vuelve a pulsar Instalar.</p>
    </div>
    <button class="btn-principal btn-bloque" data-action="copiar-enlace-app">📋 Copiar el enlace para abrirlo en el navegador</button>`;
  } else if (esIOS()) {
    pasos = `<div class="carta" style="padding:16px">
      <p style="font-size:14.5px;line-height:1.7">
        <b>1.</b> Asegúrate de estar en <b>Safari</b>.<br>
        <b>2.</b> Toca el botón <b>Compartir</b> (el cuadrado con la flecha ↑, abajo).<br>
        <b>3.</b> Baja y toca <b>"Añadir a pantalla de inicio"</b>.<br>
        <b>4.</b> Confirma con <b>"Añadir"</b>.
      </p>
    </div>`;
  } else {
    pasos = `<div class="carta" style="padding:16px">
      <p style="font-size:14.5px;line-height:1.7">
        <b>1.</b> Toca el menú <b>⋮</b> (arriba a la derecha).<br>
        <b>2.</b> Toca <b>"Instalar app"</b> o <b>"Añadir a pantalla de inicio"</b>.<br>
        <b>3.</b> Confirma.
      </p>
    </div>`;
  }
  abrirSheet(`
    <h3 class="sheet-titulo">📲 Instalar KOAPLIT
      <button class="btn-icono" data-action="cerrar-sheet" aria-label="✕">✕</button>
    </h3>
    ${pasos}
    <p style="color:var(--bruma);font-size:12.5px;text-align:center;margin-top:14px">Una vez instalada, ábrela siempre desde su icono 🐨 — así funciona a pantalla completa y sin conexión.</p>
  `);
}

function htmlBannerNovedades() {
  const lista = disp.novedadesPendientes || [];
  if (!lista.length) return '';
  const abierto = !!tmp.novedadesAbiertas;
  return `<div class="banner-novedades">
    <button type="button" class="banner-novedades-cab" data-action="alternar-novedades">
      <span>🔔 ${lista.length === 1 ? '1 novedad' : lista.length + ' novedades'} mientras no estabas</span>
      <span class="banner-flecha">${abierto ? '▴' : '▾'}</span>
    </button>
    ${abierto ? `<div class="banner-novedades-lista">
      ${[...lista].reverse().map(e => `<div class="banner-novedad-item">${e.texto}</div>`).join('')}
      <button type="button" class="btn-suave btn-bloque" data-action="descartar-novedades">Descartar</button>
    </div>` : ''}
  </div>`;
}

function vInicio() {
  const ymAct = mesActualYM();
  const cuentasP = cuentasPorMes('pareja');
  if (mesBalanceDesde && mesBalanceDesde !== ymAct) mesBalance = null; // cambió el mes con la app abierta
  if (!mesBalance || (mesBalance > ymAct && !cuentasP[mesBalance])) mesBalance = ymAct;
  mesBalanceDesde = ymAct;
  const ymB = mesBalance;
  const neto = balanceParejaNetoA(ymB);
  const pendientes = mesesPendientes('pareja').filter(m => m.ym !== ymB);
  const hayAnterior = Object.keys(cuentasP).some(m => m < ymB);
  const racha = rachaDias();
  const metasActivas = estado.objetivos.filter(o => !o.completadoEl).slice(0, 2);
  const retosActivos = estado.retos.filter(r => r.estado === 'activo');

  let centro;
  if (neto === 0) {
    centro = `<div class="balance-etiqueta">${t('balancePareja', esc(nombre('a')) + ' + ' + esc(nombre('b')))}</div>
      <div class="balance-cifra">🕊️</div><div class="balance-cero">${t('enPaz')}</div>`;
  } else {
    const deudor = neto > 0 ? 'b' : 'a';
    const acreedor = elOtro(deudor);
    centro = `<div class="balance-etiqueta">${t('balancePareja', esc(nombre('a')) + ' + ' + esc(nombre('b')))}</div>
      <div class="balance-cifra ${deudor === 'b' ? 'positivo' : 'negativo'}">${fmt(Math.abs(neto))}</div>
      <div class="balance-quien">${emojiDe(deudor)} ${t('leDebe', '<b>' + esc(nombre(deudor)) + '</b>', '<b>' + esc(nombre(acreedor)) + '</b>')} ${emojiDe(acreedor)}</div>`;
  }

  const navMes = `<div class="balance-mes">
      <button type="button" class="balance-flecha" data-action="mes-balance" data-delta="-1" aria-label="${esc(t('mesAnterior'))}"${hayAnterior ? '' : ' disabled'}>‹</button>
      <span class="balance-mes-nombre">${mesBonito(ymB)}</span>
      <button type="button" class="balance-flecha" data-action="mes-balance" data-delta="1" aria-label="${esc(t('mesSiguiente'))}"${ymB >= ymAct ? ' disabled' : ''}>›</button>
    </div>`;

  let h = htmlBannerInstalar() + htmlPromptAvisos() + htmlBannerNovedades();
  h += `<div class="saludo-koala"><span class="koala">🐨</span><div class="burbuja">${mensajeKoala()}</div></div>
    <div class="carta carta-balance">
      <div class="nieve-mini" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
      ${navMes}
      ${centro}
      <div class="balance-acciones">
        ${neto !== 0 ? `<button class="btn-suave" data-action="abrir-saldar" data-grupo="pareja" data-ym="${ymB}">${t('saldar')}</button>` : ''}
        <button class="btn-principal" data-action="nuevo-gasto" data-grupo="pareja">${t('anadirGasto')}</button>
      </div>
      <svg class="montes-mini" viewBox="0 0 480 54" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 54 L60 18 L110 42 L180 6 L250 44 L320 16 L390 46 L480 22 L480 54 Z" fill="rgba(127,196,255,.10)"/>
        <path d="M0 54 L90 32 L170 50 L250 20 L340 50 L430 30 L480 54 Z" fill="rgba(111,245,200,.12)"/>
      </svg>
    </div>
    ${pendientes.length ? `<div class="carta carta-pendientes">
      <div class="subtitulo" style="margin-top:0">${t('mesesPendientesTitulo')}</div>
      ${pendientes.slice(0, 6).map(m => {
        const tr = m.transferencias[0];
        return `<button type="button" class="pendiente-mes" data-action="mes-balance" data-ym="${m.ym}">
          <span class="pendiente-mes-nombre">📅 ${mesBonito(m.ym)}</span>
          <span class="pendiente-mes-deuda">${emojiDe(tr.de)} ${esc(nombre(tr.de))} ${t('debe')} <b>${fmt(tr.importe)}</b></span>
        </button>`;
      }).join('')}
    </div>` : ''}
    <div class="fila-stats">
      <div class="stat menta"><div class="stat-etq">${t('ahorradoJuntos')}</div><div class="stat-num">${fmt(ahorradoJuntos())}</div></div>
      <div class="stat oro"><div class="stat-etq">${t('rachaRetos')}</div><div class="stat-num">${racha} ${racha === 1 ? t('dia') : t('dias')}</div></div>
    </div>`;

  const pendientesLista = pendientesCompra('pareja');
  h += `<div class="fila-accesos">
    <button type="button" class="acceso-rapido" data-action="abrir-lista-compra">
      <span class="acceso-icono">🛒</span>
      <span class="acceso-texto">Lista de la compra</span>
      ${pendientesLista ? `<span class="acceso-badge">${pendientesLista}</span>` : ''}
    </button>
    <button type="button" class="acceso-rapido" data-action="abrir-resumen-ano">
      <span class="acceso-icono">🎁</span>
      <span class="acceso-texto">Resumen del año</span>
    </button>
    <button type="button" class="acceso-rapido" data-action="abrir-prestamos">
      <span class="acceso-icono">🪙</span>
      <span class="acceso-texto">${t('prestamos')}</span>
      ${prestamosAbiertos().length ? `<span class="acceso-badge">${prestamosAbiertos().length}</span>` : ''}
    </button>
  </div>`;

  h += `<div class="subtitulo">${t('metasEnMarcha')}</div>`;
  if (metasActivas.length) h += metasActivas.map(htmlCartaMeta).join('');
  else if (estado.objetivos.length) h += `<div class="vacio"><span class="vacio-emoji">🏆</span><p>${t('todoConseguido')}</p>
    <button class="btn-suave" data-action="nueva-meta">${t('nuevaMeta')}</button></div>`;
  else h += `<div class="vacio"><span class="vacio-emoji">🏔️</span><p>${t('sinMetas')}</p>
    <button class="btn-suave" data-action="nueva-meta">${t('crearPrimeraMeta')}</button></div>`;

  h += `<div class="subtitulo">${t('retosActivos')}</div>`;
  if (retosActivos.length) {
    h += retosActivos.map(r => {
      const listo = r.checks.length >= r.checksMeta;
      return `<div class="item-linea" role="button" tabindex="0" data-action="abrir-reto" data-id="${r.id}">
        <span class="item-icono">${r.emoji}</span>
        <span class="item-cuerpo">
          <span class="item-titulo">${esc(r.nombre)}</span>
          <span class="item-sub">${t('checksDe', r.checks.length, r.checksMeta)} · ${t('ahorrados', fmt(ahorroReto(r)))}</span>
        </span>
        <span class="pastilla ${listo ? 'oro' : 'menta'}">${listo ? t('listo') : (yaCheckeoHoy(r, 'a') && yaCheckeoHoy(r, 'b') ? t('hoyHecho') : t('checkHoy'))}</span>
      </div>`;
    }).join('');
  } else {
    h += `<div class="vacio"><span class="vacio-emoji">🔥</span><p>${t('sinRetos')}</p>
      <button class="btn-suave" data-action="ir" data-vista="retos">${t('verRetos')}</button></div>`;
  }

  const eventos = ultimaActividad(6);
  if (eventos.length) {
    h += `<div class="subtitulo">${t('ultimaActividad')}</div>` + eventos.map(e => `
      <div class="item-linea" ${e.accion ? `role="button" tabindex="0" data-action="${e.accion}" data-id="${e.id}"` : ''}>
        <span class="item-icono">${e.icono}</span>
        <span class="item-cuerpo"><span class="item-titulo">${e.titulo}</span><span class="item-sub">${e.sub}</span></span>
        <span class="item-importe ${e.clase || ''}">${e.importe}</span>
      </div>`).join('');
  }
  return h;
}

function ultimaActividad(n) {
  const ev = [];
  for (const g of estado.gastos) {
    const gr = grupo(g.grupoId);
    ev.push({
      orden: g.mod, icono: g.categoria, titulo: esc(g.desc),
      sub: `${t('pago', esc(nombre(g.pagadoPor)))} · ${gr && gr.id !== 'pareja' ? esc(nombreGrupo(gr)) + ' · ' : ''}${fechaBonita(g.fecha)}`,
      importe: fmtMon(g.importe, gr ? gr.moneda : monedaPareja()), accion: 'abrir-gasto', id: g.id
    });
  }
  for (const p of estado.pagos) ev.push({
    orden: p.mod, icono: '🤝', titulo: t('cuentasSaldadas'),
    sub: `${esc(nombre(p.de))} → ${esc(nombre(p.para))} · ${fechaBonita(p.fecha)}`,
    importe: fmtMon(p.importe, (grupo(p.grupoId) || {}).moneda || monedaPareja()), clase: 'tinta-menta'
  });
  for (const o of estado.objetivos) for (const a of o.aportes) ev.push({
    orden: a.creadoEl, icono: o.emoji, titulo: `${t('aportar').replace('＋ ', '')} → ${esc(o.nombre)}`,
    sub: `${esc(nombre(a.miembro))}${a.origen ? ' · «' + esc(a.origen) + '»' : ''} · ${fechaBonita(a.fecha)}`,
    importe: '+' + fmt(a.importe), clase: 'tinta-menta', accion: 'abrir-meta', id: o.id
  });
  for (const r of estado.retos) if (r.estado === 'completado') ev.push({
    orden: r.finalizadoEl, icono: '🏆', titulo: `${t('completado')}: ${esc(r.nombre)}`,
    sub: fechaBonita((r.finalizadoEl || '').slice(0, 10)), importe: fmt(ahorroReto(r)), clase: 'tinta-oro'
  });
  return ev.sort((x, y) => String(y.orden || '').localeCompare(String(x.orden || ''))).slice(0, n);
}

/* ---------- portada de mes ---------- */
function sheetAjustarPortada(grupoId, ym) {
  const p = portadaMes(grupoId, ym);
  if (!p) return;
  tmp = { ajusteGrupo: grupoId, ajusteYm: ym, ajustePos: p.pos != null ? p.pos : 50 };
  abrirSheet(`
    <h3 class="sheet-titulo">🖼️ ${t('ajustarFoto')}
      <button class="btn-icono" data-action="cerrar-sheet" aria-label="✕">✕</button>
    </h3>
    <p class="nota-form">${t('ajustarFotoAyuda')}</p>
    <div id="ajuste-portada-prev" class="portada-mes portada-ajuste" style="background-image:url('${p.dataUrl}');background-position:center ${tmp.ajustePos}%"></div>
    <input id="ajuste-portada-rango" type="range" min="0" max="100" value="${tmp.ajustePos}" class="rango-ajuste" aria-label="${esc(t('ajustarFoto'))}">
    <div class="chips" style="justify-content:center;margin-top:4px">
      <button type="button" data-action="ajuste-portada-set" data-valor="0">${t('ajusteArriba')}</button>
      <button type="button" data-action="ajuste-portada-set" data-valor="50">${t('ajusteCentro')}</button>
      <button type="button" data-action="ajuste-portada-set" data-valor="100">${t('ajusteAbajo')}</button>
    </div>
    <button class="btn-principal btn-bloque" style="margin-top:14px" data-action="guardar-ajuste-portada">${t('guardar')}</button>
  `);
}
function pintarAjustePortada() {
  const prev = $('#ajuste-portada-prev');
  if (prev) prev.style.backgroundPosition = 'center ' + tmp.ajustePos + '%';
}

function htmlPortadaMes(grupoId, ym) {
  const p = portadaMes(grupoId, ym);
  if (p) {
    return `<div class="portada-mes" style="background-image:url('${p.dataUrl}');background-position:center ${p.pos != null ? p.pos : 50}%">
      <div class="portada-mes-velo"></div>
      <button type="button" class="portada-mes-ajustar" data-action="ajustar-portada" data-grupo="${grupoId}" data-ym="${ym}" aria-label="${esc(t('ajustarFoto'))}">⇅</button>
      <button type="button" class="portada-mes-quitar" data-action="quitar-portada-mes" data-grupo="${grupoId}" data-ym="${ym}" aria-label="Quitar foto">✕</button>
    </div>`;
  }
  return `<button type="button" class="portada-mes-vacia" data-action="subir-portada-mes" data-grupo="${grupoId}" data-ym="${ym}">
    🖼️ Poner una foto de este mes
  </button>`;
}

/* ============================================================
   VISTA: GASTOS (grupos, búsqueda, totales)
   ============================================================ */
function vGastos() {
  if (!grupo(grupoActivo)) grupoActivo = 'pareja';
  const g = grupo(grupoActivo);
  const ymAct = mesActualYM();
  const transferencias = simplificarDeudas(netoMes(grupoActivo, ymAct));

  let h = `<h2 class="titulo-vista">${t('gastos')}<small>${t('gastosLema')}</small></h2>`;

  // selector de grupos
  h += `<div class="chips chips-grupos">
    ${estado.grupos.map(gr => `<button type="button" class="${gr.id === grupoActivo ? 'activo' : ''}" data-action="elegir-grupo" data-id="${gr.id}">${gr.emoji} ${esc(nombreGrupo(gr))}</button>`).join('')}
    <button type="button" data-action="nuevo-grupo">＋</button>
    <button type="button" data-action="editar-grupo" data-id="${grupoActivo}" aria-label="${t('editarGrupo')}">⚙️</button>
  </div>`;

  // deudas del grupo
  if (transferencias.length) {
    h += `<div class="carta" style="padding:14px 16px">
      <div class="subtitulo" style="margin:0 0 6px">${t('esteMes')} · ${mesBonito(ymAct)}</div>
      ${transferencias.slice(0, 4).map(tr => `
        <div style="display:flex;align-items:center;gap:8px;font-size:14px;padding:3px 0">
          <span>${emojiDe(tr.de)}</span>
          <span style="flex:1;color:var(--bruma)"><b style="color:var(--nieve)">${esc(nombre(tr.de))}</b> ${t('debe')} <b class="tinta-coral" style="font-family:var(--fuente-num)">${fmtMon(tr.importe, g.moneda)}</b> → <b style="color:var(--nieve)">${esc(nombre(tr.para))}</b></span>
        </div>`).join('')}
      <button class="btn-suave" style="margin-top:8px" data-action="abrir-saldar" data-grupo="${grupoActivo}" data-ym="${ymAct}">${t('saldar')}</button>
    </div>`;
  } else if (gastosDe(grupoActivo).length) {
    h += `<div class="carta" style="display:flex;align-items:center;gap:10px;padding:13px 16px">
      <span style="font-size:22px">${mesesPendientes(grupoActivo).length ? '📅' : '🕊️'}</span><span style="color:var(--bruma);font-size:14px">${mesesPendientes(grupoActivo).length ? t('esteMesEnPaz') : t('sinDeudas')}</span>
    </div>`;
  }

  // subir capturas de la tarjeta: botón grande, que no se pierda
  h += `<button type="button" class="btn-suave btn-bloque boton-capturas" data-action="abrir-capturas">${t('capturasGrande')}</button>`;

  // barra de herramientas
  h += `<div class="chips" style="margin-top:12px">
    <button type="button" data-action="abrir-totales">${t('totales')}</button>
    <button type="button" data-action="abrir-recurrentes">${t('recurrentes')}</button>
    ${pagosDe(grupoActivo).length ? `<button type="button" data-action="abrir-pagos">${t('verPagos')}</button>` : ''}
    <button type="button" data-action="abrir-csv">${t('importarCSV')}</button>
  </div>`;

  // búsqueda
  h += `<div class="campo" style="margin:12px 0 0">
    <input id="buscador" type="text" placeholder="${t('buscar')}" value="${esc(busqueda)}" autocomplete="off">
  </div>`;

  const gastos = gastosDe(grupoActivo).filter(x => {
    if (!busqueda) return true;
    const q = busqueda.toLowerCase();
    return x.desc.toLowerCase().includes(q) || nombreCategoria(x.categoria).toLowerCase().includes(q)
      || nombre(x.pagadoPor).toLowerCase().includes(q) || x.categoria.includes(q);
  });

  if (!gastosDe(grupoActivo).length) {
    h += `<div class="vacio" style="margin-top:14px"><span class="vacio-emoji">🧾</span><p>${t('sinGastos')}</p>
      <button class="btn-suave" data-action="nuevo-gasto" data-grupo="${grupoActivo}">${t('primerGasto')}</button></div>`;
    return h;
  }
  if (!gastos.length) {
    h += `<div class="vacio" style="margin-top:14px"><span class="vacio-emoji">🔍</span><p>${t('sinResultados')}</p></div>`;
    return h;
  }

  const cuentasMes = cuentasPorMes(g.id); // se calcula una vez, no una por mes
  const orden = [...gastos].sort((a, b) => b.fecha.localeCompare(a.fecha) || String(b.mod).localeCompare(String(a.mod)));
  const grupos = {};
  for (const x of orden) (grupos[x.fecha.slice(0, 7)] = grupos[x.fecha.slice(0, 7)] || []).push(x);
  for (const ym of Object.keys(grupos)) {
    const gs = grupos[ym];
    const total = gs.reduce((s, x) => s + x.importe, 0);
    const porPersona = {};
    for (const x of gs) porPersona[x.pagadoPor] = (porPersona[x.pagadoPor] || 0) + x.importe;
    const liq = mesLiquidado(g.id, ym);
    const transM = simplificarDeudas(cuentasMes[ym] || {});
    h += `<section class="mes-grupo${liq ? ' mes-en-paz' : ''}">`;
    h += htmlPortadaMes(g.id, ym);
    h += `<div class="mes-cabecera">
      <span class="mes-nombre">${mesBonito(ym)}</span>
      <span class="mes-badge-total">${fmtMon(total, g.moneda)}${liq ? ` <span class="mes-liq-chip">✓ ${t('liquidado')}</span>` : ''}</span>
    </div>`;
    h += `<div class="mes-items">` + gs.map(x => `
      <div class="item-linea" role="button" tabindex="0" data-action="abrir-gasto" data-id="${x.id}">
        <span class="item-icono">${x.categoria}</span>
        <span class="item-cuerpo">
          <span class="item-titulo">${esc(x.desc)}</span>
          <span class="item-sub">${emojiDe(x.pagadoPor)} ${t('pago', esc(nombre(x.pagadoPor)))} · ${etiquetaReparto(x)} · ${fechaBonita(x.fecha)}</span>
          ${gastoApuntadoTarde(x) ? `<span class="chip-tarde">🕗 ${t('metidoEl', fechaBonita(x.creadoEl.slice(0, 10)))}</span>` : ''}
        </span>
        <span class="item-importe">${fmtMon(x.importe, g.moneda)}
          ${x.moneda !== g.moneda ? `<small>${fmtMon(x.importeOriginal, x.moneda)}</small>` : ''}
        </span>
      </div>`).join('') + `</div>`;
    // cierre del mes: total + quién pagó + deuda del mes + liquidación
    h += `<div class="mes-total">
      <div class="mes-total-fila">
        <span>Σ ${t('total')} · ${mesBonito(ym)}</span>
        <b>${fmtMon(total, g.moneda)}</b>
      </div>
      <div class="mes-total-personas">
        ${Object.entries(porPersona).map(([pid, v]) => `<span>${emojiDe(pid)} ${esc(nombre(pid))} <b>${fmtMon(v, g.moneda)}</b></span>`).join('')}
      </div>
      ${liq ? '' : `<button type="button" class="btn-suave btn-bloque mes-capturas" data-action="abrir-capturas" data-ym="${ym}">📸 ${t('capMesBtn')}</button>`}`;
    if (liq) {
      h += `<div class="mes-liq">
        <span class="mes-liq-badge">🕊️ ${t('enPazMes')} · ${fechaBonita(liq.fecha)}</span>
        <button type="button" class="mes-reabrir" data-action="reabrir-mes" data-grupo="${g.id}" data-ym="${ym}">↩️ ${t('reabrirMes')}</button>
      </div>`;
    } else if (transM.length) {
      h += `<div class="mes-deuda">
        ${transM.map(tr => `<span>${emojiDe(tr.de)} <b>${esc(nombre(tr.de))}</b> ${t('debe')} <b class="tinta-coral">${fmtMon(tr.importe, g.moneda)}</b> → <b>${esc(nombre(tr.para))}</b> ${emojiDe(tr.para)}</span>`).join('')}
      </div>
      <button type="button" class="btn-suave btn-bloque mes-saldar" data-action="abrir-saldar" data-grupo="${g.id}" data-ym="${ym}">${t('saldarMes')}</button>
      <button type="button" class="btn-suave btn-bloque mes-liquidar" data-action="liquidar-mes" data-grupo="${g.id}" data-ym="${ym}">🤝 ${t('liquidarMes')}</button>`;
    } else {
      h += `<div class="mes-deuda mes-deuda-cero">🕊️ ${t('enPazMes')}</div>`;
    }
    h += `</div></section>`;
  }
  return h;
}

/* ============================================================
   VISTA: METAS
   ============================================================ */
function htmlCartaMeta(o) {
  const ap = aportadoMeta(o);
  const pct = o.meta > 0 ? Math.min(100, ap / o.meta * 100) : 0;
  const completada = !!o.completadoEl;
  let fechaTxt = '';
  if (completada) fechaTxt = t('conseguida');
  else if (o.fechaLimite) {
    const d = diasRestantes(o.fechaLimite);
    fechaTxt = d > 1 ? t('quedanDias', d) : d === 1 ? t('esManana') : d === 0 ? t('esHoy') : t('pasoHace', -d);
  }
  return `<div class="carta carta-meta" role="button" tabindex="0" data-action="abrir-meta" data-id="${o.id}">
    <div class="meta-cab">
      <span class="meta-emoji">${o.emoji}</span>
      <div style="flex:1;min-width:0">
        <div class="meta-nombre">${esc(o.nombre)}</div>
        <div class="meta-fecha">${fechaTxt}</div>
      </div>
      ${completada ? `<span class="insignia-completada">${t('lograda')}</span>`
        : `<button class="btn-suave" data-action="abrir-aporte" data-id="${o.id}">${t('aportar')}</button>`}
    </div>
    <div class="meta-cifras"><span class="meta-actual">${fmt(ap)}</span><span class="meta-total">${t('de')} ${fmt(o.meta)}</span></div>
    <div class="barra ${completada ? 'oro' : ''}"><i style="width:${pct}%"></i></div>
    <div class="meta-pie">
      <span class="meta-porcentaje">${Math.floor(pct)}%</span>
      <span class="meta-aportes-mini">
        <span>${emojiDe('a')} <b class="tinta-menta">${fmt(aportadoMetaDe(o, 'a'))}</b></span>
        <span>${emojiDe('b')} <b class="tinta-coral">${fmt(aportadoMetaDe(o, 'b'))}</b></span>
      </span>
    </div>
  </div>`;
}

function vMetas() {
  let h = `<h2 class="titulo-vista">${t('metas')}<small>${t('metasLema')}</small></h2>`;
  const activas = estado.objetivos.filter(o => !o.completadoEl);
  const logradas = estado.objetivos.filter(o => o.completadoEl);
  if (!estado.objetivos.length) {
    h += `<div class="vacio"><span class="vacio-emoji">⛷️</span><p>${t('metasVacio')}</p>
      <button class="btn-suave" data-action="nueva-meta">${t('crearMeta')}</button></div>`;
    return h;
  }
  if (activas.length) h += activas.map(htmlCartaMeta).join('');
  else h += `<div class="vacio"><span class="vacio-emoji">🎯</span><p>${t('todoConseguido')}</p>
    <button class="btn-suave" data-action="nueva-meta">${t('nuevaMeta')}</button></div>`;
  if (logradas.length) h += `<div class="subtitulo">${t('conseguidas')}</div>` + logradas.map(htmlCartaMeta).join('');
  return h;
}

/* ============================================================
   VISTA: RETOS
   ============================================================ */
function htmlChecksGrid(r) {
  let celdas = '';
  for (let i = 0; i < r.checksMeta; i++) {
    const c = r.checks[i];
    celdas += `<i class="${c ? 'hecho' + (c.miembro === 'b' ? ' b' : '') : ''}"></i>`;
  }
  return `<div class="reto-checks">${celdas}</div>`;
}

function vRetos() {
  const racha = rachaDias();
  let h = `<h2 class="titulo-vista">${t('retos')}<small>${t('retosLema')}</small></h2>
    <div class="reto-racha"><span class="llama">🔥</span><div>
      <div class="racha-num">${t('diasRacha', racha, racha === 1 ? t('dia') : t('dias'))}</div>
      <div class="racha-etq">${racha > 0 ? t('rachaViva') : t('rachaApagada')}</div>
    </div></div>`;

  const activos = estado.retos.filter(r => r.estado === 'activo');
  if (activos.length) {
    h += activos.map(r => {
      const listo = r.checks.length >= r.checksMeta;
      const meta = r.objetivoId ? estado.objetivos.find(o => o.id === r.objetivoId) : null;
      return `<div class="carta carta-reto" role="button" tabindex="0" data-action="abrir-reto" data-id="${r.id}">
        <div class="meta-cab">
          <span class="meta-emoji">${r.emoji}</span>
          <div style="flex:1;min-width:0">
            <div class="meta-nombre">${esc(r.nombre)}</div>
            <div class="meta-fecha">${fmt(ahorroReto(r))} ${t('de')} ${fmt(metaAhorroReto(r))} · ${meta ? esc(meta.nombre) + ' ' + meta.emoji : t('huchaLibre')}</div>
          </div>
          <span class="pastilla ${listo ? 'oro' : 'menta'}">${r.checks.length}/${r.checksMeta}</span>
        </div>
        ${htmlChecksGrid(r)}
        <div class="acciones-sheet" style="margin-top:14px">
          ${listo
            ? `<button class="btn-principal btn-bloque" data-action="completar-reto" data-id="${r.id}">${t('completarReto')}</button>`
            : `<button class="btn-suave" style="flex:1" data-action="checkin" data-id="${r.id}" data-miembro="a" ${yaCheckeoHoy(r, 'a') ? 'disabled' : ''}>${yaCheckeoHoy(r, 'a') ? '✓ ' : ''}${emojiDe('a')} ${esc(nombre('a'))}</button>
               <button class="btn-suave" style="flex:1" data-action="checkin" data-id="${r.id}" data-miembro="b" ${yaCheckeoHoy(r, 'b') ? 'disabled' : ''}>${yaCheckeoHoy(r, 'b') ? '✓ ' : ''}${emojiDe('b')} ${esc(nombre('b'))}</button>`}
        </div>
      </div>`;
    }).join('');
  } else {
    h += `<div class="vacio"><span class="vacio-emoji">🧊</span><p>${t('retosVacio')}</p></div>`;
  }

  h += `<div class="subtitulo">${t('empezarReto')}</div>`;
  h += PLANTILLAS_RETO().map((p, i) => `
    <div class="item-linea plantilla-reto" role="button" tabindex="0" data-action="elegir-plantilla" data-idx="${i}">
      <span class="item-icono">${p.emoji}</span>
      <span class="item-cuerpo"><span class="item-titulo">${esc(p.nombre)}</span><span class="item-sub">${esc(p.desc)}</span></span>
      <span class="pastilla">${fmt(p.importe)}${p.modo === 'creciente' ? '↗' : ''}</span>
    </div>`).join('');
  h += `<div class="item-linea plantilla-reto" role="button" tabindex="0" data-action="nuevo-reto">
      <span class="item-icono">✨</span>
      <span class="item-cuerpo"><span class="item-titulo">${t('retoPersonalizado')}</span><span class="item-sub">${t('retoPersonalizadoDesc')}</span></span>
    </div>`;

  const historial = estado.retos.filter(r => r.estado !== 'activo');
  if (historial.length) {
    h += `<div class="subtitulo">${t('historial')}</div>` + historial.map(r => `
      <div class="item-linea">
        <span class="item-icono">${r.estado === 'completado' ? '🏆' : '🪦'}</span>
        <span class="item-cuerpo"><span class="item-titulo">${esc(r.nombre)}</span>
          <span class="item-sub">${r.estado === 'completado' ? t('completado') : t('abandonado')} · ${fechaBonita((r.finalizadoEl || r.mod || '').slice(0, 10))}</span></span>
        <span class="item-importe ${r.estado === 'completado' ? 'tinta-oro' : 'tinta-bruma'}">${fmt(ahorroReto(r))}</span>
      </div>`).join('');
  }
  return h;
}

/* ============================================================
   HOJA: GASTO (nuevo / editar)
   ============================================================ */
function sheetGasto(g, grupoId) {
  const gr = grupo(g ? g.grupoId : (grupoId || grupoActivo)) || grupoPareja();
  const def = !g && gr.repartoDef ? gr.repartoDef : null;
  tmp = {
    editando: g ? g.id : null,
    grupoId: gr.id,
    moneda: g ? g.moneda : gr.moneda,
    tasa: g ? g.tasa : 1,
    pagadoPor: g ? g.pagadoPor : (gr.miembros.includes(disp.yo) ? disp.yo : gr.miembros[0]),
    categoria: g ? g.categoria : '🛒',
    tipo: g ? g.reparto.tipo : (def ? def.tipo : 'mitad'),
    participantes: new Set(g ? g.reparto.participantes : (def && def.participantes.every(p => gr.miembros.includes(p)) ? def.participantes : gr.miembros)),
    datos: g ? Object.assign({}, g.reparto.datos) : (def ? Object.assign({}, def.datos) : {}),
    items: g ? (g.items || []).slice() : [],
    recurrente: false, frecuencia: 'mensual'
  };
  if (g && g.reparto.tipo === 'exacto') tmp.datos = Object.assign({}, g.partes);

  abrirSheet(`
    <h3 class="sheet-titulo">${g ? t('editarGasto') : t('nuevoGasto')}
      <button class="btn-icono" data-action="cerrar-sheet" aria-label="✕">✕</button>
    </h3>
    <div class="fila-importe-moneda">
      <div class="campo campo-importe" style="flex:1">
        <label for="imp-gasto">${t('importe')}</label>
        <input id="imp-gasto" type="text" inputmode="decimal" placeholder="0,00" autocomplete="off" value="${g ? aDecimalMon(g.importeOriginal, g.moneda) : ''}">
      </div>
      <div class="campo" style="width:104px">
        <label for="mon-gasto">${t('moneda')}</label>
        <select id="mon-gasto">${LISTA_MONEDAS.map(m => `<option value="${m}" ${m === tmp.moneda ? 'selected' : ''}>${m}</option>`).join('')}</select>
      </div>
    </div>
    <div id="zona-tasa">${htmlZonaTasa(gr)}</div>
    <button type="button" class="btn-suave btn-bloque" id="btn-ocr" data-action="escanear-ticket" style="margin-bottom:15px">${t('escanearTicket')}</button>
    <div id="zona-items">${htmlZonaItems()}</div>
    <div class="campo">
      <label for="desc-gasto">${t('enQue')}</label>
      <input id="desc-gasto" type="text" maxlength="60" placeholder="${t('descPlaceholder')}" autocomplete="off" value="${g ? esc(g.desc) : ''}">
    </div>
    <div class="campo">
      <label for="tienda-gasto">${t('tienda')}</label>
      <input id="tienda-gasto" type="text" maxlength="30" list="lista-tiendas" placeholder="${t('tiendaPlaceholder')}" autocomplete="off" value="${g ? esc(g.tienda || '') : ''}">
      <datalist id="lista-tiendas">${opcionesTiendas()}</datalist>
    </div>
    <div class="campo"><label>${t('categoria')}</label>
      <div class="chips" id="chips-cat">
        ${CATEGORIAS.map(c => `<button type="button" data-action="elegir-cat" data-valor="${c[0]}" class="${c[0] === tmp.categoria ? 'activo' : ''}">${c[0]} ${t(c[1])}</button>`).join('')}
      </div>
    </div>
    <div class="campo"><label>${t('quienPago')}</label>${segPersonas('seg-pagador', gr.miembros, tmp.pagadoPor, 'elegir-pagador')}</div>
    ${gr.miembros.length > 2 ? `<div class="campo"><label>${t('participantes')}</label>
      <div class="chips" id="chips-participantes">
        ${gr.miembros.map(pid => `<button type="button" data-action="alternar-participante" data-valor="${pid}" class="${tmp.participantes.has(pid) ? 'activo' : ''}">${emojiDe(pid)} ${esc(nombre(pid))}</button>`).join('')}
      </div></div>` : ''}
    <div class="campo"><label>${t('comoReparte')}</label>
      ${segmento('seg-tipo', [['mitad', t('repIgual')], ['exacto', t('repExacto')], ['porcentaje', t('repPorcentaje')], ['cuotas', t('repCuotas')], ['uno', t('repUno')]], tmp.tipo, 'elegir-tipo')}
    </div>
    <div id="zona-reparto">${htmlZonaReparto()}</div>
    <div class="campo">
      <label for="fecha-gasto">${t('fecha')}</label>
      <input id="fecha-gasto" type="date" value="${g ? g.fecha : hoyISO()}">
    </div>
    ${!g ? `<div class="campo">
      <label style="display:flex;align-items:center;gap:8px;cursor:pointer;text-transform:none;font-size:14px;letter-spacing:0">
        <input type="checkbox" id="chk-recurrente" style="width:18px;height:18px;accent-color:#6FF5C8"> ${t('repetirGasto')}
      </label>
      <div id="zona-frecuencia" hidden style="margin-top:10px">
        ${segmento('seg-frec', [['semanal', t('semanal')], ['quincenal', t('quincenal')], ['mensual', t('mensual')]], 'mensual', 'elegir-frecuencia')}
      </div>
    </div>` : ''}
    <p class="error-form" id="error-form" hidden></p>
    <div class="acciones-sheet">
      ${g ? `<button class="btn-suave btn-peligro" data-action="eliminar-gasto" data-id="${g.id}">🗑️</button>` : ''}
      <button class="btn-principal" data-action="guardar-gasto">${g ? t('guardarCambios') : t('anadirGastoBtn')}</button>
    </div>
    <input type="file" id="foto-ticket" accept="image/*" hidden>
  `);
  if (!g) setTimeout(() => { const el = $('#imp-gasto'); if (el) el.focus(); }, 350);
}

/* tiendas conocidas (cadenas, las de tus tickets y las de tus precios) para sugerir al escribir */
function opcionesTiendas() {
  const nombres = new Set(CADENAS.map(c => c[0]));
  estado.gastos.forEach(g => { if (g.tienda) nombres.add(g.tienda); });
  estado.precios.forEach(p => nombres.add(p.tienda));
  return [...nombres].sort((a, b) => a.localeCompare(b)).map(n => `<option value="${esc(n)}"></option>`).join('');
}

/* gasto nuevo de un comercio ya conocido: categoría y reparto como la última vez (si no lo has tocado tú) */
function pintarCategoriaForm() {
  document.querySelectorAll('#chips-cat button').forEach(b => b.classList.toggle('activo', b.dataset.valor === tmp.categoria));
}
function pintarRepartoForm() {
  document.querySelectorAll('#seg-tipo button').forEach(b => b.classList.toggle('activo', b.dataset.valor === tmp.tipo));
  document.querySelectorAll('#chips-participantes button').forEach(b => b.classList.toggle('activo', tmp.participantes.has(b.dataset.valor)));
  const z = $('#zona-reparto');
  if (z) z.innerHTML = htmlZonaReparto();
}
/* si cambias la descripción a algo sin regla, vuelve a lo que había antes de aplicar la anterior (salvo lo que tocaste tú) */
function revertirReglaForm() {
  const a = tmp.antesRegla;
  if (!a) return;
  tmp.antesRegla = null;
  if (!tmp.catManual) { tmp.categoria = a.categoria; pintarCategoriaForm(); }
  if (!tmp.repartoManual) {
    tmp.tipo = a.tipo; tmp.participantes = new Set(a.participantes); tmp.datos = Object.assign({}, a.datos);
    pintarRepartoForm();
  }
}
function aplicarReglaForm() {
  if (!tmp || tmp.editando || !tmp.grupoId || !$('#desc-gasto')) return;
  const de = $('#desc-gasto'), ti = $('#tienda-gasto');
  const texto = de.value.trim() || (ti && ti.value.trim()) || '';
  const r = texto ? reglaComercio(tmp.grupoId, texto) : null;
  if (!r) { revertirReglaForm(); return; }
  if (!tmp.antesRegla) {
    tmp.antesRegla = { categoria: tmp.categoria, tipo: tmp.tipo, participantes: new Set(tmp.participantes), datos: Object.assign({}, tmp.datos) };
  }
  let cambio = false;
  if (r.categoria && !tmp.catManual && r.categoria !== tmp.categoria) {
    tmp.categoria = r.categoria;
    pintarCategoriaForm();
    cambio = true;
  }
  if (r.reparto && !tmp.repartoManual) {
    const mismo = r.reparto.tipo === tmp.tipo && JSON.stringify([...tmp.participantes].sort()) === JSON.stringify(r.reparto.participantes.slice().sort())
      && JSON.stringify(r.reparto.datos) === JSON.stringify(tmp.datos);
    if (!mismo) {
      tmp.tipo = r.reparto.tipo;
      tmp.participantes = new Set(r.reparto.participantes);
      tmp.datos = Object.assign({}, r.reparto.datos);
      pintarRepartoForm();
      cambio = true;
    }
  } else if (!r.reparto && !tmp.repartoManual) {
    // la regla nueva no trae reparto (p. ej. solo una categoría por palabras): vuelve al de antes
    const a = tmp.antesRegla;
    if (a && (a.tipo !== tmp.tipo || JSON.stringify([...a.participantes].sort()) !== JSON.stringify([...tmp.participantes].sort()))) {
      tmp.tipo = a.tipo; tmp.participantes = new Set(a.participantes); tmp.datos = Object.assign({}, a.datos);
      pintarRepartoForm();
    }
  }
  if (cambio) toast(t(r.historial ? 'reglaAplicada' : 'reglaSugerida'));
}

function htmlZonaTasa(gr) {
  if (tmp.moneda === gr.moneda) return '';
  tmp.tasa = tmp.tasa && tmp.tasa !== 1 ? tmp.tasa : tasaCambio(tmp.moneda, gr.moneda);
  return `<div class="campo">
    <label for="tasa-gasto">${t('tasaCambio', gr.moneda)}</label>
    <input id="tasa-gasto" type="text" inputmode="decimal" autocomplete="off" value="${String(tmp.tasa.toFixed(4)).replace('.', ',')}">
    <p class="nota-form" style="margin:6px 0 0">${t('tasaAyuda', 1 + ' ' + tmp.moneda, tmp.tasa.toFixed(4).replace('.', ','), gr.moneda)}</p>
  </div>`;
}

function htmlZonaItems() {
  if (!tmp.itemsDetectados || !tmp.itemsDetectados.length) return '';
  const sel = tmp.itemsSeleccion || new Set();
  const suma = [...sel].reduce((s, i) => s + tmp.itemsDetectados[i].importe, 0);
  return `<div class="carta" style="padding:13px;margin-bottom:15px">
    <div style="font-size:12px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--bruma);margin-bottom:8px">${t('lineasDetectadas')}</div>
    <div style="max-height:180px;overflow-y:auto">
    ${tmp.itemsDetectados.map((it, i) => `
      <label style="display:flex;align-items:center;gap:9px;padding:5px 0;font-size:13.5px;cursor:pointer">
        <input type="checkbox" data-action-check="item-ticket" data-idx="${i}" ${sel.has(i) ? 'checked' : ''} style="width:17px;height:17px;accent-color:#6FF5C8">
        <span style="flex:1;color:var(--bruma);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(it.desc)}</span>
        <b style="font-family:var(--fuente-num);font-size:12.5px">${fmtMon(it.importe, tmp.moneda)}</b>
      </label>`).join('')}
    </div>
    <div class="chips" style="margin-top:9px">
      ${sel.size ? `<button type="button" data-action="usar-seleccion-ticket">${t('usarSeleccion', fmtMon(suma, tmp.moneda))}</button>` : ''}
      ${tmp.totalTicket ? `<button type="button" data-action="usar-total-ticket">${t('usarTotal', fmtMon(tmp.totalTicket, tmp.moneda))}</button>` : ''}
    </div>
  </div>`;
}

function htmlZonaReparto() {
  const parts = [...tmp.participantes];
  if (tmp.tipo === 'mitad') return `<p class="nota-form">${t('notaMitad')}</p>`;
  if (tmp.tipo === 'uno') {
    const quien = Object.keys(tmp.datos)[0] || parts[0];
    tmp.datos = { [quien]: 1 };
    return `<div class="campo"><label>${t('quienLoAsume')}</label>
      ${segPersonas('seg-deudor', parts, quien, 'elegir-deudor')}</div>
    <p class="nota-form">${t('notaUno')}</p>`;
  }
  const sufijo = tmp.tipo === 'porcentaje' ? '%' : tmp.tipo === 'cuotas' ? '×' : '';
  const filas = parts.map(pid => `
    <div class="campo" style="margin-bottom:9px">
      <label for="parte-${pid}">${t('parteDe', esc(nombre(pid)))} ${sufijo}</label>
      <input id="parte-${pid}" data-parte="${pid}" type="text" inputmode="decimal" placeholder="0" autocomplete="off"
        value="${valorParte(pid)}">
    </div>`).join('');
  const nota = tmp.tipo === 'exacto' ? t('notaExacto') : tmp.tipo === 'porcentaje' ? t('notaPorcentaje') : t('notaCuotas');
  return `<div class="fila-partes">${filas}</div><p class="nota-form">${nota}</p>`;
}
function valorParte(pid) {
  const v = tmp.datos[pid];
  if (v == null || v === 0) return '';
  if (tmp.tipo === 'exacto') return aDecimalMon(v, tmp.moneda);
  return String(v).replace('.', ',');
}

function guardarGasto() {
  const gr = grupo(tmp.grupoId);
  if (!gr) return;
  const importeOriginal = parseImporteMon($('#imp-gasto').value, tmp.moneda);
  if (!importeOriginal || importeOriginal <= 0) return errorForm(t('importeInvalido'));
  let tasa = 1, importe = importeOriginal;
  if (tmp.moneda !== gr.moneda) {
    const tEl = $('#tasa-gasto');
    tasa = tEl ? Number(String(tEl.value).replace(',', '.')) : tmp.tasa;
    if (!isFinite(tasa) || tasa <= 0) return errorForm(t('importeInvalido'));
    importe = convertir(importeOriginal, tmp.moneda, gr.moneda, tasa);
  }
  const parts = [...tmp.participantes].filter(p => gr.miembros.includes(p));
  if (!parts.length) return errorForm(t('eligeParticipantes'));

  // recolectar datos de reparto desde los inputs
  const datos = {};
  if (tmp.tipo === 'exacto' || tmp.tipo === 'porcentaje' || tmp.tipo === 'cuotas') {
    for (const pid of parts) {
      const el = $('#parte-' + pid);
      if (!el) continue;
      if (tmp.tipo === 'exacto') {
        const v = parseImporteMon(el.value || '0', gr.moneda);
        if (v == null || v < 0) return errorForm(t('rellenaPartes'));
        datos[pid] = v;
      } else {
        const v = Number(String(el.value || '0').replace(',', '.'));
        if (!isFinite(v) || v < 0) return errorForm(t('rellenaPartes'));
        datos[pid] = v;
      }
    }
  } else if (tmp.tipo === 'uno') {
    Object.assign(datos, tmp.datos);
  }

  const partes = calcularPartes(tmp.tipo, parts, datos, importe, tmp.pagadoPor);
  if (!partes) {
    if (tmp.tipo === 'exacto') {
      const suma = parts.reduce((s, p) => s + (datos[p] || 0), 0);
      return errorForm(t('partesNoSuman', fmtMon(suma, gr.moneda), fmtMon(importe, gr.moneda)));
    }
    if (tmp.tipo === 'porcentaje') {
      const suma = parts.reduce((s, p) => s + (datos[p] || 0), 0);
      return errorForm(t('pctNoSuma', String(Math.round(suma * 100) / 100)));
    }
    return errorForm(t('rellenaPartes'));
  }

  const desc = $('#desc-gasto').value.trim() || nombreCategoria(tmp.categoria);
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test($('#fecha-gasto').value) ? $('#fecha-gasto').value : hoyISO();
  const reparto = { tipo: tmp.tipo, participantes: parts, datos };
  const base = {
    grupoId: gr.id, desc, tienda: ($('#tienda-gasto') ? $('#tienda-gasto').value.trim().slice(0, 30) : ''), importe, moneda: tmp.moneda, importeOriginal, tasa,
    pagadoPor: tmp.pagadoPor, partes, reparto, categoria: tmp.categoria, fecha,
    items: (tmp.items || []).slice(0, 60), mod: ahora()
  };

  if (tmp.editando) {
    const g = estado.gastos.find(x => x.id === tmp.editando);
    if (g) Object.assign(g, base);
    toast(t('gastoActualizado'));
  } else {
    estado.gastos.push(Object.assign({ id: uid(), creadoEl: ahora() }, base));
    toast(t('gastoAnadido'));
    const chk = $('#chk-recurrente');
    if (chk && chk.checked) {
      estado.recurrentes.push({
        id: uid(), grupoId: gr.id,
        plantilla: { desc, importe, categoria: tmp.categoria, pagadoPor: tmp.pagadoPor, partes: Object.assign({}, partes), reparto },
        frecuencia: tmp.frecuencia, proxima: sumarFrecuencia(fecha, tmp.frecuencia), activo: true, mod: ahora()
      });
      toast(t('recurrenteCreado', t(tmp.frecuencia).toLowerCase()));
    }
  }
  gr.repartoDef = { tipo: tmp.tipo, participantes: parts, datos };
  gr.mod = ahora();
  guardar(); vibrar(12); cerrarSheet(); render();
  // aviso si el gasto no cambia lo que se debe: quien paga se lo queda entero (queda en cero)
  if ((partes[tmp.pagadoPor] || 0) === importe) toast(t('gastoNeutro'));
}

/* ---------- hoja: detalle gasto ---------- */
function sheetDetalleGasto(g) {
  const gr = grupo(g.grupoId) || grupoPareja();
  abrirSheet(`
    <h3 class="sheet-titulo">${g.categoria} ${esc(g.desc)}
      <button class="btn-icono" data-action="cerrar-sheet" aria-label="✕">✕</button>
    </h3>
    <div class="detalle-filas">
      <div class="detalle-fila"><span>${t('importe')}</span><b class="num">${fmtMon(g.importe, gr.moneda)}${g.moneda !== gr.moneda ? ' · ' + fmtMon(g.importeOriginal, g.moneda) : ''}</b></div>
      <div class="detalle-fila"><span>${t('pago', '')}</span><b>${emojiDe(g.pagadoPor)} ${esc(nombre(g.pagadoPor))}</b></div>
      <div class="detalle-fila"><span>${t('reparto')}</span><b>${etiquetaReparto(g)}</b></div>
      ${Object.entries(g.partes).map(([pid, parte]) => `
        <div class="detalle-fila"><span>· ${emojiDe(pid)} ${esc(nombre(pid))}</span><b class="num">${fmtMon(parte, gr.moneda)}</b></div>`).join('')}
      <div class="detalle-fila"><span>${t('fecha')}</span><b>${fechaBonita(g.fecha)}</b></div>
      ${g.creadoEl ? `<div class="detalle-fila${gastoApuntadoTarde(g) ? ' detalle-tarde' : ''}"><span>${t('metido')}</span><b>${fechaBonita(g.creadoEl.slice(0, 10))}${gastoApuntadoTarde(g) ? ' 🕗' : ''}</b></div>` : ''}
      <div class="detalle-fila"><span>${t('categoria')}</span><b>${g.categoria} ${nombreCategoria(g.categoria)}</b></div>
      ${gr.id !== 'pareja' ? `<div class="detalle-fila"><span>${t('grupo')}</span><b>${gr.emoji} ${esc(nombreGrupo(gr))}</b></div>` : ''}
      ${g.items && g.items.length ? `<div class="detalle-fila"><span>${t('recibo')}</span><b>${t('articulos', g.items.length)}</b></div>` : ''}
    </div>
    ${g.items && g.items.length ? g.items.map(it => `
      <div style="display:flex;justify-content:space-between;font-size:13px;color:var(--bruma);padding:2px 6px">
        <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(it.desc)}</span>
        <b style="font-family:var(--fuente-num)">${fmtMon(it.importe, g.moneda)}</b>
      </div>`).join('') : ''}
    <div class="acciones-sheet">
      <button class="btn-suave btn-peligro" data-action="eliminar-gasto" data-id="${g.id}">${t('eliminar')}</button>
      <button class="btn-principal" data-action="editar-gasto" data-id="${g.id}">${t('editar')}</button>
    </div>
  `);
}

/* ---------- hoja: saldar ---------- */
function sheetSaldar(grupoId, ym) {
  const gr = grupo(grupoId) || grupoPareja();
  ym = ym || mesActualYM();
  const transferencias = simplificarDeudas(netoMes(gr.id, ym));
  if (!transferencias.length) { toast(t('sinDeudas')); return; }
  tmp = { grupoId: gr.id, metodo: 'efectivo', ym };

  if (gr.miembros.length === 2 && transferencias.length === 1) {
    const tr = transferencias[0];
    tmp.de = tr.de; tmp.para = tr.para; tmp.max = tr.importe;
    const linkPaypal = estado.ajustes.paypal
      ? `<a class="btn-suave btn-bloque" style="margin-bottom:12px;text-decoration:none" target="_blank" rel="noopener"
           href="https://paypal.me/${encodeURIComponent(estado.ajustes.paypal)}/${(tr.importe / factorMoneda(gr.moneda)).toFixed(digitosMoneda(gr.moneda))}${esc(gr.moneda)}">${t('abrirPaypal', esc(estado.ajustes.paypal))}</a>` : '';
    abrirSheet(`
      <h3 class="sheet-titulo">${t('saldarCuentas')} · ${mesBonito(ym)}
        <button class="btn-icono" data-action="cerrar-sheet" aria-label="✕">✕</button>
      </h3>
      <p style="color:var(--bruma);font-size:14.5px;margin-bottom:16px">
        ${emojiDe(tr.de)} ${t('pagaA', '<b style="color:var(--nieve)">' + esc(nombre(tr.de)) + '</b>', '<b style="color:var(--nieve)">' + esc(nombre(tr.para)) + '</b>')} ${emojiDe(tr.para)}
      </p>
      <div class="campo campo-importe">
        <label for="imp-saldo">${t('importe')}</label>
        <input id="imp-saldo" type="text" inputmode="decimal" autocomplete="off" value="${aDecimalMon(tr.importe, gr.moneda)}">
      </div>
      <p class="nota-form">${t('ajustaParcial')}</p>
      <div class="campo"><label>${t('metodoPago')}</label>
        <div class="chips">${METODOS_PAGO().map(m => `<button type="button" data-action="elegir-metodo" data-valor="${m[0]}" class="${m[0] === 'efectivo' ? 'activo' : ''}">${m[1]}</button>`).join('')}</div>
      </div>
      ${linkPaypal}
      <p class="error-form" id="error-form" hidden></p>
      <button class="btn-principal btn-bloque" data-action="confirmar-saldar">${t('registrarPago')}</button>
    `);
  } else {
    abrirSheet(`
      <h3 class="sheet-titulo">${t('saldarCuentas')} · ${mesBonito(ym)}
        <button class="btn-icono" data-action="cerrar-sheet" aria-label="✕">✕</button>
      </h3>
      <div class="subtitulo" style="margin-top:0">${t('planOptimo', transferencias.length)} ✨</div>
      ${transferencias.map((tr, i) => `
        <div class="item-linea">
          <span class="item-icono">${emojiDe(tr.de)}</span>
          <span class="item-cuerpo">
            <span class="item-titulo">${esc(nombre(tr.de))} → ${esc(nombre(tr.para))}</span>
            <span class="item-sub">${fmtMon(tr.importe, gr.moneda)}</span>
          </span>
          <button class="btn-suave" data-action="registrar-transferencia" data-idx="${i}">${t('registrar')}</button>
        </div>`).join('')}
      <div class="campo" style="margin-top:14px"><label>${t('metodoPago')}</label>
        <div class="chips">${METODOS_PAGO().map(m => `<button type="button" data-action="elegir-metodo" data-valor="${m[0]}" class="${m[0] === 'efectivo' ? 'activo' : ''}">${m[1]}</button>`).join('')}</div>
      </div>
    `);
    tmp.transferencias = transferencias;
  }
}

function confirmarSaldar() {
  const gr = grupo(tmp.grupoId);
  const imp = parseImporteMon($('#imp-saldo').value, gr.moneda);
  if (!imp || imp <= 0) return errorForm(t('importeInvalido'));
  if (imp > tmp.max) return errorForm(t('deudaEs', fmtMon(tmp.max, gr.moneda)));
  estado.pagos.push({ id: uid(), grupoId: gr.id, de: tmp.de, para: tmp.para, importe: imp, metodo: tmp.metodo, fecha: hoyISO(), mes: tmp.ym, mod: ahora() });
  guardar(); vibrar(12); cerrarSheet(); render();
  toast(imp === tmp.max ? t('pazTotal') : t('pagoRegistrado'));
}

/* ---------- hoja: liquidar un mes (marcar en paz sin borrar nada) ---------- */
function sheetLiquidarMes(grupoId, ym) {
  const gr = grupo(grupoId) || grupoPareja();
  const transM = simplificarDeudas(netoMes(gr.id, ym));
  const total = gastosDe(gr.id).filter(x => x.fecha.slice(0, 7) === ym).reduce((s, x) => s + x.importe, 0);
  tmp = { liqGid: gr.id, liqYm: ym };
  abrirSheet(`
    <h3 class="sheet-titulo">🤝 ${t('liquidarMes')}
      <button class="btn-icono" data-action="cerrar-sheet" aria-label="✕">✕</button>
    </h3>
    <div class="subtitulo" style="margin-top:0">${mesBonito(ym)} · ${esc(nombreGrupo(gr))}</div>
    <p style="color:var(--bruma);font-size:14px;margin:6px 0 16px">${t('liquidarMesAyuda')}</p>
    ${transM.length ? transM.map(tr => `
      <div class="item-linea" style="margin-bottom:8px">
        <span class="item-icono">${emojiDe(tr.de)}</span>
        <span class="item-cuerpo">
          <span class="item-titulo">${esc(nombre(tr.de))} → ${esc(nombre(tr.para))}</span>
          <span class="item-sub">${t('debe')} ${fmtMon(tr.importe, gr.moneda)}</span>
        </span>
        <span class="item-importe tinta-coral">${fmtMon(tr.importe, gr.moneda)}</span>
      </div>`).join('') : `<div class="carta" style="display:flex;align-items:center;gap:10px;padding:13px 16px">
        <span style="font-size:22px">🕊️</span><span style="color:var(--bruma);font-size:14px">${t('enPazMes')}</span>
      </div>`}
    <div class="mes-total" style="margin-top:12px">
      <div class="mes-total-fila"><span>Σ ${t('total')} · ${mesBonito(ym)}</span><b>${fmtMon(total, gr.moneda)}</b></div>
    </div>
    <p class="nota-form" style="margin-top:14px">${t('liquidarMesNota')}</p>
    <button class="btn-principal btn-bloque" data-action="confirmar-liquidar-mes">✓ ${t('confirmarLiquidar')}</button>
  `);
}

/* ---------- hoja: totales ---------- */
function sheetTotales() {
  const gr = grupo(grupoActivo) || grupoPareja();
  const tot = totalesGrupo(gr.id);
  const filasPersona = Object.keys(tot.porPersona).length || Object.keys(tot.parteJusta).length
    ? [...new Set([...Object.keys(tot.porPersona), ...Object.keys(tot.parteJusta)])].map(pid => `
      <div class="detalle-fila"><span>${emojiDe(pid)} ${esc(nombre(pid))}</span>
        <b class="num">${fmtMon(tot.porPersona[pid] || 0, gr.moneda)} <small style="color:var(--bruma);font-family:var(--fuente-texto)">· ${t('parteJusta').toLowerCase()}: ${fmtMon(tot.parteJusta[pid] || 0, gr.moneda)}</small></b>
      </div>`).join('') : '';
  abrirSheet(`
    <h3 class="sheet-titulo">${t('totalesTitulo', esc(nombreGrupo(gr)))}
      <button class="btn-icono" data-action="cerrar-sheet" aria-label="✕">✕</button>
    </h3>
    <div class="fila-stats" style="margin:0 0 14px">
      <div class="stat menta"><div class="stat-etq">${t('esteMes')}</div><div class="stat-num">${fmtMon(tot.mesActual, gr.moneda)}</div></div>
      <div class="stat"><div class="stat-etq">${t('mesAnterior')}</div><div class="stat-num">${fmtMon(tot.mesPrevio, gr.moneda)}</div></div>
    </div>
    <div class="carta" style="text-align:center;padding:18px;margin-bottom:14px">
      <div class="stat-etq">📅 Total de ${tot.anoActual}</div>
      <div class="stat-num tinta-menta" style="font-size:26px;margin-top:4px">${fmtMon(tot.totalAnual, gr.moneda)}</div>
      <div style="font-size:12px;color:var(--bruma);margin-top:4px">Se mantiene aunque saldéis las cuentas — nada se borra nunca.</div>
    </div>
    ${Object.keys(tot.porAno).filter(a => a !== tot.anoActual).length ? `
    <div class="detalle-filas" style="margin-bottom:14px">
      ${Object.entries(tot.porAno).filter(([a]) => a !== tot.anoActual).sort((a, b) => b[0].localeCompare(a[0])).map(([a, v]) => `
        <div class="detalle-fila"><span>📅 ${a}</span><b class="num">${fmtMon(v, gr.moneda)}</b></div>`).join('')}
    </div>` : ''}
    <div class="subtitulo" style="margin-top:0">${t('evolucion')}</div>
    <div class="carta" style="padding:14px">${graficoBarrasMeses(tot.porMes, gr.moneda)}</div>
    <div class="subtitulo">${t('porCategoria')}</div>
    <div class="carta" style="padding:14px">${graficoDonutCategorias(tot.porCategoria, gr.moneda, nombreCategoria) || '<p style="color:var(--bruma);font-size:14px">—</p>'}</div>
    <div class="subtitulo">${t('porPersona')}</div>
    <div class="detalle-filas">${filasPersona || ''}
      <div class="detalle-fila"><span><b>${t('total')}</b></span><b class="num tinta-menta">${fmtMon(tot.total, gr.moneda)}</b></div>
    </div>
  `);
}

/* ---------- hoja: recurrentes ---------- */
function sheetRecurrentes() {
  const lista = estado.recurrentes.filter(r => grupo(r.grupoId));
  abrirSheet(`
    <h3 class="sheet-titulo">${t('recurrentesTitulo')}
      <button class="btn-icono" data-action="cerrar-sheet" aria-label="✕">✕</button>
    </h3>
    ${!lista.length ? `<p style="color:var(--bruma);font-size:14.5px">${t('sinRecurrentes')}</p>` : lista.map(r => `
      <div class="item-linea">
        <span class="item-icono">${r.plantilla.categoria}</span>
        <span class="item-cuerpo">
          <span class="item-titulo">${esc(r.plantilla.desc)} · ${fmtMon(r.plantilla.importe, (grupo(r.grupoId) || {}).moneda || 'EUR')}</span>
          <span class="item-sub">${t(r.frecuencia)} · ${r.activo ? t('proxima', fechaBonita(r.proxima)) : '⏸️'}</span>
        </span>
        <button class="btn-suave" data-action="alternar-recurrente" data-id="${r.id}">${r.activo ? t('pausar') : t('reanudar')}</button>
        <button class="btn-icono" data-action="eliminar-recurrente" data-id="${r.id}" aria-label="🗑">🗑️</button>
      </div>`).join('')}
  `);
}

/* ---------- hoja: lista de la compra ---------- */
/* ---------- hoja: préstamos (dinero que uno le deja a otro, aparte de los gastos) ---------- */
function sheetPrestamos() {
  const neto = netoPrestamosA();
  const abiertos = prestamosAbiertos().sort((a, b) => String(b.mod).localeCompare(String(a.mod)));
  const saldados = estado.prestamos.filter(prestamoSaldado).sort((a, b) => String(b.mod).localeCompare(String(a.mod))).slice(0, 10);
  let resumen;
  if (neto === 0) resumen = `<div class="balance-cifra">🕊️</div><div class="balance-cero">${t('prestEnPaz')}</div>`;
  else {
    const deudor = neto > 0 ? 'b' : 'a', acreedor = elOtro(deudor);
    resumen = `<div class="balance-cifra ${deudor === 'b' ? 'positivo' : 'negativo'}">${fmt(Math.abs(neto))}</div>
      <div class="balance-quien">${emojiDe(deudor)} ${t('leDebe', '<b>' + esc(nombre(deudor)) + '</b>', '<b>' + esc(nombre(acreedor)) + '</b>')} ${emojiDe(acreedor)}</div>`;
  }
  const filaPrestamo = p => {
    const pend = pendientePrestamo(p), dev = devueltoPrestamo(p);
    return `<div class="item-linea item-prestamo">
      ${p.foto ? `<img class="prestamo-thumb" src="${p.foto}" data-action="ver-foto-prestamo" data-id="${p.id}" alt="foto">` : `<span class="item-icono">🪙</span>`}
      <span class="item-cuerpo">
        <span class="item-titulo">${emojiDe(p.de)} ${esc(nombre(p.de))} → ${esc(nombre(p.para))} ${emojiDe(p.para)}</span>
        <span class="item-sub">${p.nota ? esc(p.nota) + ' · ' : ''}${fechaBonita(p.fecha)}${dev > 0 ? ' · ' + t('prestDevuelto', fmt(dev), fmt(p.importe)) : ''}</span>
      </span>
      <span class="item-importe">${fmt(pend)}</span>
    </div>
    <div class="prestamo-acciones">
      <button class="btn-suave" data-action="devolver-prestamo" data-id="${p.id}">${t('prestDevolver')}</button>
      <button class="btn-suave" data-action="foto-prestamo-exist" data-id="${p.id}">📷 ${p.foto ? t('prestCambiarFoto') : t('prestAnadirFoto')}</button>
      <button class="btn-suave btn-peligro" data-action="eliminar-prestamo" data-id="${p.id}" aria-label="${esc(t('eliminar'))}">🗑️</button>
    </div>`;
  };
  abrirSheet(`
    <h3 class="sheet-titulo">🪙 ${t('prestamos')}
      <button class="btn-icono" data-action="cerrar-sheet" aria-label="✕">✕</button>
    </h3>
    <div class="carta carta-balance" style="margin-bottom:14px">
      <div class="balance-etiqueta">${t('prestamos')}</div>${resumen}
    </div>
    <button class="btn-principal btn-bloque" data-action="nuevo-prestamo">＋ ${t('prestNuevo')}</button>
    <input type="file" id="foto-prestamo-exist" accept="image/*" hidden>
    ${abiertos.length ? `<div class="subtitulo">${t('prestAbiertos')}</div>` + abiertos.map(filaPrestamo).join('') : `<p class="nota-form" style="margin-top:14px">${t('prestVacio')}</p>`}
    ${saldados.length ? `<div class="subtitulo">${t('prestSaldados')}</div>` + saldados.map(p => `
      <div class="item-linea">
        <span class="item-icono">✅</span>
        <span class="item-cuerpo"><span class="item-titulo tachado">${emojiDe(p.de)} ${esc(nombre(p.de))} → ${esc(nombre(p.para))}</span>
          <span class="item-sub">${p.nota ? esc(p.nota) + ' · ' : ''}${fmt(p.importe)} · ${fechaBonita(p.fecha)}</span></span>
        <button class="btn-icono" data-action="eliminar-prestamo" data-id="${p.id}" aria-label="${esc(t('eliminar'))}">✕</button>
      </div>`).join('') : ''}
    <p class="nota-form" style="margin-top:14px">${t('prestNota')}</p>
  `);
}

function sheetNuevoPrestamo() {
  tmp = { de: disp.yo || 'a' };
  abrirSheet(`
    <h3 class="sheet-titulo">🪙 ${t('prestNuevo')}
      <button class="btn-icono" data-action="cerrar-sheet" aria-label="✕">✕</button>
    </h3>
    <div class="campo"><label>${t('prestQuienPresta')}</label>${segPersonas('seg-presta', ['a', 'b'], tmp.de, 'elegir-prestador')}</div>
    <div class="campo campo-importe">
      <label for="imp-prestamo">${t('importe')}</label>
      <input id="imp-prestamo" type="text" inputmode="decimal" placeholder="0,00" autocomplete="off">
    </div>
    <div class="campo">
      <label for="nota-prestamo">${t('prestConcepto')}</label>
      <input id="nota-prestamo" type="text" maxlength="60" placeholder="${esc(t('prestConceptoEj'))}" autocomplete="off">
    </div>
    <div class="campo"><label for="fecha-prestamo">${t('fecha')}</label>
      <input id="fecha-prestamo" type="date" value="${hoyISO()}"></div>
    <div class="campo">
      <label>${t('prestFoto')}</label>
      <div id="prestamo-foto-prev"></div>
      <button type="button" class="btn-suave btn-bloque" data-action="elegir-foto-prestamo">📷 ${t('prestAnadirFoto')}</button>
    </div>
    <p class="error-form" id="error-form" hidden></p>
    <button class="btn-principal btn-bloque" data-action="guardar-prestamo">${t('prestNuevo')} ✓</button>
    <input type="file" id="foto-prestamo-nueva" accept="image/*" hidden>
  `);
  setTimeout(() => { const el = $('#imp-prestamo'); if (el) el.focus(); }, 350);
}
function pintarFotoPrestamoPrev() {
  const z = $('#prestamo-foto-prev');
  if (!z) return;
  z.innerHTML = tmp.fotoPrestamo
    ? `<div class="prestamo-foto-wrap"><img src="${tmp.fotoPrestamo}" alt="foto"><button type="button" class="prestamo-foto-x" data-action="quitar-foto-nueva" aria-label="Quitar">✕</button></div>`
    : '';
}
function guardarPrestamo() {
  const imp = parseImporteMon($('#imp-prestamo').value, monedaPareja());
  if (!imp || imp <= 0) return errorForm(t('importeInvalido'));
  const de = tmp.de === 'b' ? 'b' : 'a';
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test($('#fecha-prestamo').value) ? $('#fecha-prestamo').value : hoyISO();
  estado.prestamos.push({
    id: uid(), de, para: elOtro(de), importe: imp, fecha,
    nota: $('#nota-prestamo').value.trim().slice(0, 60), foto: tmp.fotoPrestamo || '', devoluciones: [], creadoEl: ahora(), mod: ahora()
  });
  guardar(); vibrar(12); sheetPrestamos();
  toast(t('prestCreado'));
}

/* comprime y guarda la foto de un préstamo (nuevo = en tmp; existente = en el préstamo) */
async function procesarFotoPrestamo(archivo, destino) {
  toast('Preparando la foto… 🖼️');
  try {
    const dataUrl = await comprimirImagen(archivo);
    if (destino === 'nueva') {
      tmp.fotoPrestamo = dataUrl;
      pintarFotoPrestamoPrev();
    } else {
      const p = estado.prestamos.find(x => x.id === destino);
      if (!p) return;
      p.foto = dataUrl; p.mod = ahora();
      guardar(); sheetPrestamos();
    }
    toast(t('prestFotoPuesta'));
  } catch (_) {
    toast(t('prestFotoError'));
  }
}
function sheetVerFotoPrestamo(id) {
  const p = estado.prestamos.find(x => x.id === id);
  if (!p || !p.foto) return;
  abrirSheet(`
    <h3 class="sheet-titulo">🪙 ${esc(p.nota || fmt(p.importe))}
      <button class="btn-icono" data-action="cerrar-sheet" aria-label="✕">✕</button>
    </h3>
    <img class="prestamo-foto-full" src="${p.foto}" alt="foto del préstamo">
    <div class="acciones-sheet" style="margin-top:12px">
      <button class="btn-suave btn-peligro" data-action="quitar-foto-prestamo" data-id="${p.id}">🗑️ ${t('prestQuitarFoto')}</button>
      <button class="btn-principal" data-action="foto-prestamo-exist" data-id="${p.id}">📷 ${t('prestCambiarFoto')}</button>
    </div>
    <input type="file" id="foto-prestamo-exist" accept="image/*" hidden>
  `);
}

function sheetDevolver(id) {
  const p = estado.prestamos.find(x => x.id === id);
  if (!p) return;
  const pend = pendientePrestamo(p);
  tmp = { devPrestamoId: id };
  abrirSheet(`
    <h3 class="sheet-titulo">↩️ ${t('prestDevolver')}
      <button class="btn-icono" data-action="cerrar-sheet" aria-label="✕">✕</button>
    </h3>
    <p style="color:var(--bruma);font-size:14.5px;margin-bottom:14px">
      ${emojiDe(p.para)} <b style="color:var(--nieve)">${esc(nombre(p.para))}</b> ${t('prestDevuelveA')} <b style="color:var(--nieve)">${esc(nombre(p.de))}</b> ${emojiDe(p.de)} · ${t('falta')}: <b class="tinta-coral">${fmt(pend)}</b>
    </p>
    <div class="campo campo-importe">
      <label for="imp-devolucion">${t('importe')}</label>
      <input id="imp-devolucion" type="text" inputmode="decimal" value="${aDecimalMon(pend, monedaPareja())}" autocomplete="off">
    </div>
    <div class="campo"><div class="chips">
      <button type="button" data-action="devolucion-todo" data-valor="${pend}">${t('prestTodo', fmt(pend))}</button>
    </div></div>
    <p class="error-form" id="error-form" hidden></p>
    <button class="btn-principal btn-bloque" data-action="guardar-devolucion">${t('prestDevolver')} ✓</button>
  `);
  setTimeout(() => { const el = $('#imp-devolucion'); if (el) el.focus(); }, 350);
}
function guardarDevolucion() {
  const p = estado.prestamos.find(x => x.id === tmp.devPrestamoId);
  if (!p) return;
  const pend = pendientePrestamo(p);
  let imp = parseImporteMon($('#imp-devolucion').value, monedaPareja());
  if (!imp || imp <= 0) return errorForm(t('importeInvalido'));
  if (imp > pend) imp = pend; // no se puede devolver más de lo que falta
  p.devoluciones.push({ id: uid(), importe: imp, fecha: hoyISO(), creadoEl: ahora() });
  p.mod = ahora();
  const saldado = prestamoSaldado(p);
  guardar(); vibrar(12); sheetPrestamos();
  toast(saldado ? t('prestSaldado') : t('prestDevolucionHecha', fmt(imp)));
}

function sheetListaCompra(grupoId) {
  const gid = grupoId || 'pareja';
  tmp.compraGrupoId = gid;
  tmp.compraCategoria = tmp.compraCategoria || '🛒';
  const lista = listaCompraDe(gid);
  const pendientes = lista.filter(it => !it.hecho).sort((a, b) => a.mod.localeCompare(b.mod));
  const comprados = lista.filter(it => it.hecho).sort((a, b) => b.mod.localeCompare(a.mod));
  abrirSheet(`
    <h3 class="sheet-titulo">🛒 Lista de la compra
      <button class="btn-icono" data-action="cerrar-sheet" aria-label="✕">✕</button>
    </h3>
    <div class="campo-compra">
      <input id="texto-item-compra" type="text" maxlength="60" placeholder="Leche, papel higiénico, café…" autocomplete="off">
      <button class="btn-principal" style="padding:11px 16px" data-action="anadir-item-compra">＋</button>
    </div>
    <div class="chips" id="chips-cat-compra" style="margin-bottom:14px">
      ${CATEGORIAS.map(c => `<button type="button" data-action="elegir-cat-compra" data-valor="${c[0]}" class="${c[0] === tmp.compraCategoria ? 'activo' : ''}">${c[0]} ${t(c[1])}</button>`).join('')}
    </div>
    ${!pendientes.length && !comprados.length ? `<div class="vacio"><span class="vacio-emoji">🛒</span><p>Aún no hay nada en la lista. Añadid lo primero que os haga falta.</p></div>` : ''}
    ${pendientes.length ? pendientes.map(it => `
      <div class="item-linea item-compra" role="button" tabindex="0" data-action="marcar-item-compra" data-id="${it.id}">
        <span class="check-compra" aria-hidden="true"></span>
        <span class="item-icono">${it.categoria}</span>
        <span class="item-cuerpo">
          <span class="item-titulo">${esc(it.texto)}</span>
          ${htmlPistaPrecio(it)}
        </span>
        <button class="btn-icono" data-action="precios-item" data-id="${it.id}" aria-label="Precios">💶</button>
        <button class="btn-icono" data-action="eliminar-item-compra" data-id="${it.id}" aria-label="Eliminar">✕</button>
      </div>`).join('') : ''}
    ${comprados.length ? `<div class="subtitulo">Comprado ✓</div>` + comprados.map(it => `
      <div class="item-linea item-compra hecho" role="button" tabindex="0" data-action="marcar-item-compra" data-id="${it.id}">
        <span class="check-compra marcado" aria-hidden="true">✓</span>
        <span class="item-icono">${it.categoria}</span>
        <span class="item-cuerpo">
          <span class="item-titulo tachado">${esc(it.texto)}</span>
          <span class="item-sub">${it.hechoPor ? 'Compró ' + esc(nombre(it.hechoPor)) : ''}</span>
        </span>
        <button class="btn-icono" data-action="eliminar-item-compra" data-id="${it.id}" aria-label="Eliminar">✕</button>
      </div>`).join('') : ''}
    ${comprados.length ? `<button class="btn-suave btn-bloque" style="margin-top:14px" data-action="limpiar-comprados">🗑️ Vaciar comprados</button>` : ''}
  `);
  setTimeout(() => { const el = $('#texto-item-compra'); if (el) el.focus(); }, 350);
}

/* debajo de cada artículo: dónde os ha salido más barato (de vuestros tickets y precios anotados) */
function htmlPistaPrecio(it) {
  const mp = mejoresPrecios(it.texto);
  if (!mp.length) return `<span class="item-sub">Añadió ${esc(nombre(it.creadoPor))}</span>`;
  const kg = o => (o.peso ? '/kg' : '');
  const otros = mp.slice(1, 3).map(o => `${esc(o.tienda)} ${fmt(o.importe)}${kg(o)}`).join(' · ');
  // el nombre del producto que se comparó, para que se vea si es el mismo que buscas
  return `<span class="item-sub precio-pista">💡 <b>${esc(mp[0].tienda)} ${fmt(mp[0].importe)}${kg(mp[0])}</b> <i>${esc(mp[0].nombre.slice(0, 26))}</i>${otros ? ' · ' + otros : ''}</span>`;
}

/* ---------- hoja: precios de un artículo de la lista ---------- */
function sheetPreciosItem(id) {
  const it = estado.listaCompra.find(x => x.id === id);
  if (!it) return;
  tmp.preciosItemId = id;
  const mejores = mejoresPrecios(it.texto);
  const manuales = estado.precios.filter(p => coincideProducto(it.texto, p.nombre)).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 6);
  const q = encodeURIComponent(it.texto);
  abrirSheet(`
    <h3 class="sheet-titulo">💶 ${esc(it.texto)}
      <button class="btn-icono" data-action="cerrar-sheet" aria-label="✕">✕</button>
    </h3>
    ${mejores.length ? `<div class="subtitulo" style="margin-top:0">Lo último que habéis visto en cada tienda</div>
      ${mejores.map((o, i) => `<div class="item-linea oferta${i === 0 ? ' oferta-mejor' : ''}">
        <span class="item-icono">${i === 0 ? '🏆' : '🏪'}</span>
        <span class="item-cuerpo"><span class="item-titulo">${esc(o.tienda)}</span>
          <span class="item-sub">${esc(o.nombre)} · ${fechaBonita(o.fecha)}${o.origen === 'ticket' ? ' · ticket' : ''}</span></span>
        <span class="item-importe">${fmt(o.importe)}${o.peso ? '/kg' : ''}</span>
      </div>`).join('')}
      <p class="nota-form" style="margin-top:10px">Mira que sea el mismo producto y tamaño: el nombre sale tal cual en el ticket. Sale de vuestros tickets (precio por unidad si lo traen) y de lo que anotéis aquí.</p>`
      : `<p class="nota-form" style="margin:0 0 14px">Aún no sé dónde es más barato. Anota un precio aquí abajo, o escanea un ticket al añadir un gasto: la tienda se pone sola y yo me quedo con los precios.</p>`}
    <div class="subtitulo">Anotar un precio</div>
    <div class="fila-2">
      <div class="campo"><label for="precio-tienda">Tienda</label>
        <input id="precio-tienda" type="text" maxlength="30" list="lista-tiendas" placeholder="Lidl" autocomplete="off">
        <datalist id="lista-tiendas">${opcionesTiendas()}</datalist></div>
      <div class="campo"><label for="precio-importe">Precio</label>
        <input id="precio-importe" type="text" inputmode="decimal" placeholder="0,89" autocomplete="off"></div>
    </div>
    <p class="error-form" id="error-form" hidden></p>
    <button class="btn-principal btn-bloque" data-action="guardar-precio">Guardar precio</button>
    ${manuales.length ? `<div class="subtitulo">Anotados a mano</div>` + manuales.map(p => `
      <div class="item-linea">
        <span class="item-icono">✍️</span>
        <span class="item-cuerpo"><span class="item-titulo">${esc(p.tienda)} · ${fmt(p.importe)}</span><span class="item-sub">${fechaBonita(p.fecha)}</span></span>
        <button class="btn-icono" data-action="eliminar-precio" data-id="${p.id}" aria-label="Eliminar">✕</button>
      </div>`).join('') : ''}
    <div class="subtitulo">Buscar en internet</div>
    <a class="btn-suave btn-bloque" style="text-decoration:none;margin-bottom:8px" target="_blank" rel="noopener noreferrer"
       href="https://www.google.com/search?q=${encodeURIComponent('precio ' + it.texto + ' supermercado')}">🔎 Precio de «${esc(it.texto)}» en Google</a>
    <a class="btn-suave btn-bloque" style="text-decoration:none" target="_blank" rel="noopener noreferrer"
       href="https://www.google.com/search?tbm=shop&q=${q}">🛍️ Ver en Google Shopping</a>
    <button class="btn-suave btn-bloque" style="margin-top:14px" data-action="abrir-lista-compra">‹ Volver a la lista</button>
  `);
}

function guardarPrecio() {
  const it = estado.listaCompra.find(x => x.id === tmp.preciosItemId);
  if (!it) return;
  const tienda = $('#precio-tienda').value.trim().slice(0, 30);
  const imp = parseImporteMon($('#precio-importe').value, monedaPareja());
  if (!tienda) return errorForm('Pon la tienda');
  if (!imp || imp <= 0 || imp > 10000000) return errorForm(t('importeInvalido'));
  estado.precios.push({ id: uid(), nombre: it.texto.slice(0, 60), tienda, importe: imp, fecha: hoyISO(), creadoPor: disp.yo, mod: ahora() });
  if (estado.precios.length > 500) estado.precios.sort((a, b) => b.fecha.localeCompare(a.fecha)).length = 500;
  guardar(); vibrar(10);
  sheetPreciosItem(it.id);
  toast(`💶 ${tienda}: ${fmt(imp)}`);
}

function anadirItemCompra() {
  const inp = $('#texto-item-compra');
  const texto = inp ? inp.value.trim() : '';
  if (!texto) return;
  estado.listaCompra.push({
    id: uid(), grupoId: tmp.compraGrupoId, texto: texto.slice(0, 60), categoria: tmp.compraCategoria,
    hecho: false, creadoPor: disp.yo, hechoPor: null, mod: ahora()
  });
  guardar(); vibrar(10);
  sheetListaCompra(tmp.compraGrupoId);
  render();
}

/* ---------- hoja: resumen del año ---------- */
function sheetResumenAno(grupoId) {
  const gr = grupo(grupoId || grupoActivo) || grupoPareja();
  const tot = totalesGrupo(gr.id);
  const gastosAno = gastosDe(gr.id).filter(g => g.fecha.slice(0, 4) === tot.anoActual);
  const catTop = Object.entries(tot.porCategoria).sort((a, b) => b[1] - a[1])[0];
  const porMesAno = {};
  for (const g of gastosAno) porMesAno[g.fecha.slice(0, 7)] = (porMesAno[g.fecha.slice(0, 7)] || 0) + g.importe;
  const mesesOrdenados = Object.entries(porMesAno).sort((a, b) => b[1] - a[1]);
  const mesTop = mesesOrdenados[0];
  const metasLogradasAno = estado.objetivos.filter(o => o.completadoEl && o.completadoEl.slice(0, 4) === tot.anoActual);
  const logrosAno = estado.objetivos.flatMap(o => o.logros || []).filter(l => l.el.slice(0, 4) === tot.anoActual);
  const retosCompletadosAno = estado.retos.filter(r => r.estado === 'completado' && r.finalizadoEl && r.finalizadoEl.slice(0, 4) === tot.anoActual);
  const racha = rachaDias();
  const ahorroTotalAno = metasLogradasAno.reduce((s, o) => s + aportadoMeta(o), 0) + logrosAno.reduce((s, l) => s + l.importe, 0)
    + retosCompletadosAno.reduce((s, r) => s + ahorroReto(r), 0);

  // agenda: cada mes del año con su foto, su total y si está liquidado
  const agendaHtml = Object.keys(porMesAno).sort((a, b) => b.localeCompare(a)).map(ym => {
    const foto = portadaMes(gr.id, ym);
    const liqm = mesLiquidado(gr.id, ym);
    return `<div class="agenda-mes" role="button" tabindex="0" data-action="ir-mes" data-grupo="${gr.id}" data-ym="${ym}">
      <div class="agenda-mes-foto"${foto ? ` style="background-image:url('${foto.dataUrl}')"` : ''}>${foto ? '' : '📅'}</div>
      <div class="agenda-mes-cuerpo">
        <div class="agenda-mes-nombre">${mesBonito(ym)}</div>
        <div class="agenda-mes-estado">${liqm ? `<span class="mes-liq-chip">✓ ${t('liquidado')}</span>` : `<span style="color:var(--bruma)">${t('verMes')} →</span>`}</div>
      </div>
      <div class="agenda-mes-total">${fmtMon(porMesAno[ym], gr.moneda)}</div>
    </div>`;
  }).join('');

  abrirSheet(`
    <h3 class="sheet-titulo">🎁 Vuestro ${tot.anoActual}
      <button class="btn-icono" data-action="cerrar-sheet" aria-label="✕">✕</button>
    </h3>
    <div class="carta resumen-hero">
      <div class="resumen-hero-etq">Habéis gastado juntos</div>
      <div class="resumen-hero-cifra">${fmtMon(tot.totalAnual, gr.moneda)}</div>
      <div class="resumen-hero-sub">en ${esc(nombreGrupo(gr))} durante ${tot.anoActual}</div>
    </div>
    <div class="fila-stats" style="margin:12px 0">
      <div class="stat menta"><div class="stat-etq">🏆 Metas logradas</div><div class="stat-num">${metasLogradasAno.length + logrosAno.length}</div></div>
      <div class="stat oro"><div class="stat-etq">🔥 Racha actual</div><div class="stat-num">${racha} ${racha === 1 ? 'día' : 'días'}</div></div>
    </div>
    ${catTop ? `<div class="carta" style="display:flex;align-items:center;gap:12px;padding:14px 16px">
      <span style="font-size:26px">${catTop[0]}</span>
      <div style="flex:1"><div style="font-size:12px;color:var(--bruma)">Vuestra categoría estrella</div>
        <div style="font-weight:700">${nombreCategoria(catTop[0])} · ${fmtMon(catTop[1], gr.moneda)}</div></div>
    </div>` : ''}
    ${mesTop ? `<div class="carta" style="display:flex;align-items:center;gap:12px;padding:14px 16px;margin-top:10px">
      <span style="font-size:26px">📅</span>
      <div style="flex:1"><div style="font-size:12px;color:var(--bruma)">El mes que más gastasteis</div>
        <div style="font-weight:700">${mesBonito(mesTop[0])} · ${fmtMon(mesTop[1], gr.moneda)}</div></div>
    </div>` : ''}
    ${ahorroTotalAno > 0 ? `<div class="carta" style="display:flex;align-items:center;gap:12px;padding:14px 16px;margin-top:10px">
      <span style="font-size:26px">💰</span>
      <div style="flex:1"><div style="font-size:12px;color:var(--bruma)">Ahorrado en metas y retos completados</div>
        <div style="font-weight:700 tinta-menta">${fmt(ahorroTotalAno)}</div></div>
    </div>` : ''}
    <div class="carta" style="display:flex;align-items:center;gap:12px;padding:14px 16px;margin-top:10px">
      <span style="font-size:26px">🧾</span>
      <div style="flex:1"><div style="font-size:12px;color:var(--bruma)">Gastos anotados este año</div>
        <div style="font-weight:700">${gastosAno.length}</div></div>
    </div>
    ${agendaHtml ? `<h4 class="agenda-titulo">${t('agendaAno')}</h4>
    <div class="agenda-lista">${agendaHtml}</div>` : ''}
    <p style="text-align:center;color:var(--bruma);font-size:12.5px;margin-top:16px">Se mantiene aunque saldéis las cuentas — nada se borra nunca. 🐨</p>
  `);
}

/* ---------- hoja: CSV ---------- */
function sheetCSV() {
  csvFilas = null;
  const gr = grupo(grupoActivo) || grupoPareja();
  tmp = { grupoId: gr.id, pagadoPor: gr.miembros[0] };
  abrirSheet(`
    <h3 class="sheet-titulo">${t('csvTitulo')}
      <button class="btn-icono" data-action="cerrar-sheet" aria-label="✕">✕</button>
    </h3>
    <p class="nota-form">${t('csvAyuda')}</p>
    <button class="btn-suave btn-bloque" data-action="elegir-csv">${t('csvElegir')}</button>
    <div id="csv-vista" style="margin-top:14px"></div>
    <input type="file" id="archivo-csv" accept=".csv,text/csv,text/plain" hidden>
  `);
}
function pintarVistaCSV() {
  const zona = $('#csv-vista');
  if (!zona) return;
  if (!csvFilas || !csvFilas.length) { zona.innerHTML = `<p class="error-form">${t('csvVacio')}</p>`; return; }
  const gr = grupo(tmp.grupoId);
  zona.innerHTML = `
    <div class="subtitulo" style="margin-top:0">${t('csvVista', csvFilas.length)}</div>
    ${csvFilas.slice(0, 5).map(f => `
      <div style="display:flex;justify-content:space-between;gap:10px;font-size:13px;color:var(--bruma);padding:3px 2px">
        <span>${fechaBonita(f.fecha)}</span>
        <span style="flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(f.desc)}</span>
        <b style="font-family:var(--fuente-num)">${fmtMon(f.importe, gr.moneda)}</b>
      </div>`).join('')}
    ${csvFilas.length > 5 ? `<p style="color:var(--bruma);font-size:12px;text-align:center">… +${csvFilas.length - 5}</p>` : ''}
    <div class="campo" style="margin-top:12px"><label>${t('quienPago')}</label>${segPersonas('seg-csv-pagador', gr.miembros, tmp.pagadoPor, 'elegir-csv-pagador')}</div>
    <button class="btn-principal btn-bloque" data-action="importar-csv-confirmar">${t('csvImportar', csvFilas.length)}</button>`;
}
function importarCSVConfirmar() {
  const gr = grupo(tmp.grupoId);
  if (!gr || !csvFilas) return;
  for (const f of csvFilas) {
    const partes = calcularPartes('mitad', gr.miembros, {}, f.importe, tmp.pagadoPor);
    estado.gastos.push({
      id: uid(), grupoId: gr.id, desc: f.desc, importe: f.importe, moneda: gr.moneda,
      importeOriginal: f.importe, tasa: 1, pagadoPor: tmp.pagadoPor, partes,
      reparto: { tipo: 'mitad', participantes: gr.miembros.slice(), datos: {} },
      categoria: '📦', fecha: f.fecha, items: [], creadoEl: ahora(), mod: ahora()
    });
  }
  const n = csvFilas.length;
  csvFilas = null;
  guardar(); cerrarSheet(); render();
  toast(t('csvImportado', n));
}

/* ---------- hoja: pagos registrados (deshacer un "saldar") ---------- */
function sheetPagos(grupoId) {
  const gr = grupo(grupoId || grupoActivo) || grupoPareja();
  tmp = { pagosGrupoId: gr.id };
  const pagos = pagosDe(gr.id).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || String(b.mod).localeCompare(String(a.mod)));
  abrirSheet(`
    <h3 class="sheet-titulo">${t('pagosTitulo')}
      <button class="btn-icono" data-action="cerrar-sheet" aria-label="✕">✕</button>
    </h3>
    ${!pagos.length ? `<div class="vacio"><span class="vacio-emoji">🤝</span><p>${t('pagosVacio')}</p></div>` : pagos.map(p => `
      <div class="item-linea">
        <span class="item-icono">🤝</span>
        <span class="item-cuerpo">
          <span class="item-titulo">${emojiDe(p.de)} ${esc(nombre(p.de))} → ${esc(nombre(p.para))} ${emojiDe(p.para)}</span>
          <span class="item-sub">${fechaBonita(p.fecha)}${p.mes ? ' · ' + mesBonito(p.mes) : ''}</span>
        </span>
        <span class="item-importe tinta-menta">${fmtMon(p.importe, gr.moneda)}</span>
        <button class="btn-suave btn-peligro" style="padding:8px 12px;margin-left:8px" data-action="deshacer-pago" data-id="${p.id}">${t('deshacerPago')}</button>
      </div>`).join('')}
  `);
}

/* ---------- hoja: importar movimientos desde capturas de la tarjeta ---------- */
function sheetCapturas(ym) {
  const gr = grupo(grupoActivo) || grupoPareja();
  tmp = {
    grupoId: gr.id, ym: ym || mesActualYM(), ymFijo: !!ym,
    pagadoPor: gr.miembros.includes(disp.yo) ? disp.yo : gr.miembros[0],
    capMovs: [], capLeido: false
  };
  abrirSheet(`
    <h3 class="sheet-titulo">${t('capTitulo')}
      <button class="btn-icono" data-action="cerrar-sheet" aria-label="✕">✕</button>
    </h3>
    <p class="nota-form">${t('capAyuda')}</p>
    <div class="campo"><label for="mes-captura">${t('capMes')}</label>
      <input id="mes-captura" type="month" value="${tmp.ym}" max="${mesActualYM()}"></div>
    <div class="campo"><label>${t('quienPago')}</label>${segPersonas('seg-cap-pagador', gr.miembros, tmp.pagadoPor, 'elegir-cap-pagador')}</div>
    <button type="button" class="btn-suave btn-bloque" id="btn-captura" data-action="elegir-capturas">${t('capElegir')}</button>
    <div id="zona-captura" style="margin-top:14px"></div>
    <input type="file" id="fotos-captura" accept="image/*" multiple hidden>
  `);
}

/* ¿ya hay un gasto igual anotado? (misma cantidad el mismo día, o ese mes si la captura no trae fecha) */
function capturaYaAnotada(gr, m) {
  return gastosDe(gr.id).some(g => g.importe === m.importe && (m.fecha ? g.fecha === m.fecha : g.fecha.slice(0, 7) === tmp.ym));
}
/* se marcan solos los gastos (no ingresos) de ese mes que aún no están anotados */
/* importe dudoso: entero y GRANDE (≥100 €) — una coma perdida en la foto («7,14»→«714»→714,00).
   Los redondos pequeños (10, 20, 50 €) son normales en la tarjeta y sí se marcan solos. */
const capDudoso = m => m.entero && !m.ingreso && m.importe >= 10000;
function preseleccionarCaptura(lista) {
  const gr = grupo(tmp.grupoId);
  for (const m of (lista || tmp.capMovs)) {
    m.dup = capturaYaAnotada(gr, m);
    m.sel = !m.ingreso && !m.dup && !capDudoso(m) && (!m.fecha || m.fecha.slice(0, 7) === tmp.ym);
  }
}
/* categoría y reparto que se aplicarán a un movimiento: lo de la última vez con ese comercio, o la categoría por palabras */
function enriquecerCaptura(m, gr) {
  const r = reglaComercio(gr.id, m.desc);
  m.cat = (r && r.categoria) || '📦';
  // al importar la tarjeta en bloque, SIEMPRE a medias por defecto: nunca «todo para uno»,
  // porque un gasto «pagó X · todo para X» da cero y parecería que no cuenta. La categoría sí se aprende.
  m.reparto = r && r.reparto && r.reparto.tipo !== 'uno' ? r.reparto : null;
}
function etiquetaRepartoCaptura(m, gr) {
  const r = m.reparto;
  if (!r) return '';
  if (r.tipo === 'mitad') return r.participantes.length < gr.miembros.length ? 'entre ' + r.participantes.map(nombre).join(', ') : '';
  if (r.tipo === 'uno') return t('todoPara', nombre(Object.keys(r.datos)[0] || r.participantes[0]));
  return r.tipo === 'porcentaje' ? t('porcentaje') : t('cuotas');
}
function etiquetasCaptura(m, gr) {
  const otroMes = m.fecha && m.fecha.slice(0, 7) !== tmp.ym;
  return [m.fecha ? fechaBonita(m.fecha) : t('capSinFecha'), m.ingreso ? t('capIngreso') : '',
    m.dup ? t('capYaEsta') : '', otroMes ? t('capOtroMes') : '',
    capDudoso(m) ? t('capRevisaImporte') : '', etiquetaRepartoCaptura(m, gr)].filter(Boolean).join(' · ');
}
function htmlFilaCaptura(m, i, gr) {
  const etiquetas = etiquetasCaptura(m, gr);
  const dudoso = capDudoso(m);
  return `<div class="cap-fila${m.sel ? '' : ' cap-off'}${dudoso ? ' cap-dudoso' : ''}">
    <input type="checkbox" class="cap-check" data-action-check="mov-captura" data-idx="${i}" ${m.sel ? 'checked' : ''} aria-label="${esc(m.desc)}">
    <span class="cap-cuerpo">
      <input type="text" class="cap-desc" data-cap="desc" data-idx="${i}" maxlength="60" value="${esc(m.desc)}" autocomplete="off">
      <small>${esc(etiquetas)}</small>
    </span>
    <select class="cap-cat" data-cap="cat" data-idx="${i}" aria-label="${esc(t('categoria'))}">${CATEGORIAS.map(c => `<option value="${c[0]}"${c[0] === m.cat ? ' selected' : ''}>${c[0]}</option>`).join('')}</select>
    <input type="text" class="cap-imp${dudoso ? ' cap-imp-dudoso' : ''}" data-cap="imp" data-idx="${i}" inputmode="decimal" value="${aDecimalMon(m.importe, gr.moneda)}" autocomplete="off">
  </div>`;
}
function pintarCapturas() {
  const zona = $('#zona-captura');
  if (!zona) return;
  const gr = grupo(tmp.grupoId);
  const movs = tmp.capMovs || [];
  if (!movs.length) { zona.innerHTML = tmp.capLeido ? `<p class="error-form">${t('capVacio')}</p>` : ''; return; }
  zona.innerHTML = `
    <div class="cap-cab"><span>${t('capDetectados', movs.length)}</span>
      <span><button type="button" class="cap-mini" data-action="cap-todos">${t('capTodos')}</button><button type="button" class="cap-mini" data-action="cap-ninguno">${t('capNinguno')}</button></span>
    </div>
    ${movs.map((m, i) => htmlFilaCaptura(m, i, gr)).join('')}
    <p class="nota-form" style="margin-top:10px">${t('capNota')}</p>
    <button type="button" class="btn-principal btn-bloque" id="btn-cap-anadir" data-action="cap-anadir"></button>`;
  actualizarPieCaptura();
}
function actualizarPieCaptura() {
  const b = $('#btn-cap-anadir');
  if (!b) return;
  const gr = grupo(tmp.grupoId);
  const sel = (tmp.capMovs || []).filter(m => m.sel);
  const total = sel.reduce((x, m) => x + m.importe, 0);
  b.disabled = !sel.length;
  b.textContent = sel.length ? t('capAnadir', sel.length, mesBonito(tmp.ym), fmtMon(total, gr.moneda)) : t('capAnadirNada');
}

/* ¿ya salió este movimiento en otra captura? (mismo importe y nombre; la fecha puede faltar si la captura
   empezaba más abajo y no traía la cabecera del día) */
function capturaRepetida(m, lista) {
  const d = m.desc.toLowerCase();
  return lista.some(x => x.importe === m.importe && x.desc.toLowerCase() === d && (!x.fecha || !m.fecha || x.fecha === m.fecha));
}

async function procesarCapturas(archivos) {
  const gr = grupo(tmp.grupoId);
  const btn = $('#btn-captura');
  if (!gr || !btn || !archivos.length) return;
  btn.disabled = true;
  btn.textContent = t('cargandoOCR');
  const nuevos = [];
  const previos = (tmp.capMovs || []).slice(); // lo leído antes, en esta tanda o en otra
  let fallos = 0;
  try {
    for (let i = 0; i < archivos.length; i++) {
      let res;
      try {
        res = await window.OCR.leerMovimientos(archivos[i], gr.moneda, p => {
          if (btn.isConnected) btn.textContent = t('capLeyendo', i + 1, archivos.length, p);
        });
      } catch (_) { fallos++; continue; } // una captura mala no tira las demás
      if (!btn.isConnected) return; // la hoja se cerró mientras tanto
      // capturas que se solapan: lo que ya salió en otra captura no se repite
      // (dentro de una misma captura sí puede haber dos compras iguales)
      const deEsta = res.movimientos.filter(m => !capturaRepetida(m, previos));
      deEsta.forEach(m => enriquecerCaptura(m, gr));
      nuevos.push(...deEsta);
      previos.push(...deEsta);
    }
    tmp.capLeido = true;
    tmp.capMovs = (tmp.capMovs || []).concat(nuevos);
    const ymAntes = tmp.ym;
    if (!tmp.ymFijo) {
      // si no se pidió un mes concreto, se propone el que más sale en las fechas leídas
      const cuenta = {};
      for (const m of tmp.capMovs) if (m.fecha) cuenta[m.fecha.slice(0, 7)] = (cuenta[m.fecha.slice(0, 7)] || 0) + 1;
      const top = Object.entries(cuenta).sort((a, b) => b[1] - a[1])[0];
      if (top && top[0] <= mesActualYM()) {
        tmp.ym = top[0];
        const inp = $('#mes-captura');
        if (inp) inp.value = tmp.ym;
      }
    }
    preseleccionarCaptura(tmp.ym !== ymAntes ? null : nuevos); // al cambiar de mes se rehace todo; si no, no se pisa lo que ya marcaste
    pintarCapturas();
    if (fallos) toast(nuevos.length || tmp.capMovs.length ? t('capParcial', fallos) : t('capError'));
  } catch (err) {
    toast(t('capError'));
  } finally {
    if (btn.isConnected) { btn.disabled = false; btn.textContent = t('capElegir'); }
  }
}

function anadirCapturas() {
  const gr = grupo(tmp.grupoId);
  if (!gr || !tmp.capMovs) return;
  if (mesLiquidado(gr.id, tmp.ym)) { toast(t('capMesLiquidado')); return; }
  // por si algún campo se editó y aún no se soltó
  document.querySelectorAll('#zona-captura .cap-fila').forEach(fila => {
    const m = tmp.capMovs[+fila.querySelector('.cap-check').dataset.idx];
    if (!m) return;
    m.desc = fila.querySelector('.cap-desc').value.trim().slice(0, 60);
    m.cat = fila.querySelector('.cap-cat').value;
    const v = parseImporteMon(fila.querySelector('.cap-imp').value, gr.moneda);
    if (v && v > 0) m.importe = v;
  });
  const elegidos = tmp.capMovs.filter(m => m.sel && m.importe > 0);
  if (!elegidos.length) return;
  for (const m of elegidos) {
    const fecha = m.fecha && m.fecha.slice(0, 7) === tmp.ym ? m.fecha : tmp.ym + '-01';
    // el reparto de la última vez con ese comercio; si no hay (o no cuadra), a medias
    let reparto = m.reparto && m.reparto.participantes.every(p => gr.miembros.includes(p)) ? m.reparto : null;
    let partes = reparto ? calcularPartes(reparto.tipo, reparto.participantes, reparto.datos, m.importe, tmp.pagadoPor) : null;
    // si no cuadra, o si deja al que paga con todo (no contaría), se reparte a medias
    if (!partes || (partes[tmp.pagadoPor] || 0) === m.importe) {
      reparto = { tipo: 'mitad', participantes: gr.miembros.slice(), datos: {} };
      partes = calcularPartes('mitad', gr.miembros, {}, m.importe, tmp.pagadoPor);
    }
    estado.gastos.push({
      id: uid(), grupoId: gr.id, desc: m.desc || nombreCategoria('📦'), tienda: detectarCadena(m.desc), importe: m.importe, moneda: gr.moneda,
      importeOriginal: m.importe, tasa: 1, pagadoPor: tmp.pagadoPor, partes, reparto,
      categoria: m.cat || '📦', fecha, items: [], creadoEl: ahora(), mod: ahora()
    });
  }
  const ym = tmp.ym;
  guardar(); vibrar(12); cerrarSheet(); render();
  toast(t('capAnadidos', elegidos.length, mesBonito(ym)));
}

/* ---------- hoja: grupo (crear / editar) ---------- */
function sheetGrupo(g) {
  tmp = {
    editando: g ? g.id : null,
    emoji: g ? g.emoji : '🏔️',
    miembros: new Set(g ? g.miembros : ['a', 'b'])
  };
  const esPareja = g && g.id === 'pareja';
  abrirSheet(`
    <h3 class="sheet-titulo">${g ? t('editarGrupo') : t('nuevoGrupo').replace('＋ ', '')}
      <button class="btn-icono" data-action="cerrar-sheet" aria-label="✕">✕</button>
    </h3>
    ${esPareja ? '' : `<div class="campo">
      <label for="nombre-grupo">${t('nombreGrupo')}</label>
      <input id="nombre-grupo" type="text" maxlength="30" autocomplete="off" value="${g ? esc(g.nombre) : ''}">
    </div>
    <div class="campo"><label>${t('emoji')}</label>
      <div class="chips">${EMOJIS_GRUPO.map(e => `<button type="button" data-action="elegir-emoji-grupo" data-valor="${e}" class="${e === tmp.emoji ? 'activo' : ''}">${e}</button>`).join('')}</div>
    </div>`}
    <div class="campo"><label>${t('monedaBase')}</label>
      <select id="moneda-grupo">${LISTA_MONEDAS.map(m => `<option value="${m}" ${m === (g ? g.moneda : monedaPareja()) ? 'selected' : ''}>${m} — ${esc(nombreMoneda(m))}</option>`).join('')}</select>
    </div>
    ${esPareja ? '' : `<div class="campo"><label>${t('miembros')}</label>
      <div class="chips" id="chips-miembros">
        ${estado.personas.map(p => `<button type="button" data-action="alternar-miembro" data-valor="${p.id}" class="${tmp.miembros.has(p.id) ? 'activo' : ''}" ${g && (p.id === 'a' || p.id === 'b') && g.id === 'pareja' ? 'disabled' : ''}>${p.emoji} ${esc(p.nombre)}</button>`).join('')}
      </div>
    </div>
    <div class="campo">
      <label for="nuevo-amigo">${t('nuevoAmigo')}</label>
      <div style="display:flex;gap:8px">
        <input id="nuevo-amigo" type="text" maxlength="20" placeholder="${t('nombreAmigo')}" autocomplete="off" style="flex:1">
        <button class="btn-suave" data-action="crear-amigo">＋</button>
      </div>
    </div>`}
    <p class="error-form" id="error-form" hidden></p>
    <div class="acciones-sheet">
      ${g && !esPareja ? `<button class="btn-suave btn-peligro" data-action="eliminar-grupo" data-id="${g.id}">🗑️</button>` : ''}
      <button class="btn-principal" data-action="guardar-grupo">${g ? t('guardarCambios') : t('grupoCreado').replace(' 🎉', '') + ' ✓'}</button>
    </div>
  `);
}

function guardarGrupo() {
  const esPareja = tmp.editando === 'pareja';
  const moneda = $('#moneda-grupo') ? $('#moneda-grupo').value : 'EUR';
  if (esPareja) {
    const gr = grupoPareja();
    gr.moneda = sMoneda(moneda);
    gr.mod = ahora();
    estado.ajustes.moneda = gr.moneda;
    estado.ajustes.mod = ahora();
    guardar(); cerrarSheet(); render();
    toast(t('grupoGuardado'));
    return;
  }
  const nom = $('#nombre-grupo').value.trim();
  if (!nom) return errorForm(t('nombreObligatorio'));
  const miembros = [...tmp.miembros];
  if (miembros.length < 2) return errorForm(t('minDosMiembros'));
  if (tmp.editando) {
    const gr = grupo(tmp.editando);
    if (gr) Object.assign(gr, { nombre: nom, emoji: tmp.emoji, miembros, moneda: sMoneda(moneda), mod: ahora() });
    toast(t('grupoGuardado'));
  } else {
    const id = uid();
    estado.grupos.push({ id, nombre: nom, emoji: tmp.emoji, miembros, moneda: sMoneda(moneda), repartoDef: null, mod: ahora() });
    grupoActivo = id;
    toast(t('grupoCreado'));
  }
  guardar(); cerrarSheet(); render();
}

/* ---------- hoja: meta ---------- */
function sheetMeta(o) {
  tmp = { editando: o ? o.id : null, emoji: o ? o.emoji : '⛷️' };
  abrirSheet(`
    <h3 class="sheet-titulo">${o ? t('editar') + ' 🎯' : t('crearMeta')}
      <button class="btn-icono" data-action="cerrar-sheet" aria-label="✕">✕</button>
    </h3>
    ${o ? '' : `<div class="campo"><label>${t('ideasRapidas')}</label><div class="chips">
      ${SUGERENCIAS_META().map((s, i) => `<button type="button" data-action="sugerencia-meta" data-idx="${i}">${s.emoji} ${esc(s.nombre)}</button>`).join('')}
    </div></div>`}
    <div class="campo">
      <label for="nombre-meta">${t('nombreMeta')}</label>
      <input id="nombre-meta" type="text" maxlength="40" placeholder="${esc(t('sugNieve'))}" autocomplete="off" value="${o ? esc(o.nombre) : ''}">
    </div>
    <div class="campo"><label>${t('emoji')}</label>
      <div class="chips" id="chips-emoji-meta">
        ${EMOJIS_META.map(e => `<button type="button" data-action="elegir-emoji-meta" data-valor="${e}" class="${e === tmp.emoji ? 'activo' : ''}">${e}</button>`).join('')}
      </div>
    </div>
    <div class="fila-2">
      <div class="campo">
        <label for="imp-meta">${t('objetivo')}</label>
        <input id="imp-meta" type="text" inputmode="decimal" placeholder="900" autocomplete="off" value="${o ? aDecimal(o.meta) : ''}">
      </div>
      <div class="campo">
        <label for="fecha-meta">${t('fechaLimite')}</label>
        <input id="fecha-meta" type="date" value="${o && o.fechaLimite ? o.fechaLimite : ''}">
      </div>
    </div>
    <p class="error-form" id="error-form" hidden></p>
    <div class="acciones-sheet">
      ${o ? `<button class="btn-suave btn-peligro" data-action="eliminar-meta" data-id="${o.id}">🗑️</button>` : ''}
      <button class="btn-principal" data-action="guardar-meta">${o ? t('guardarCambios') : t('crearMeta') + ' ✓'}</button>
    </div>
  `);
}

function guardarMeta() {
  const nom = $('#nombre-meta').value.trim();
  if (!nom) return errorForm(t('nombreMetaFalta'));
  const meta = parseImporte($('#imp-meta').value);
  if (!meta || meta <= 0) return errorForm(t('importeMetaFalta'));
  const fechaLimite = /^\d{4}-\d{2}-\d{2}$/.test($('#fecha-meta').value) ? $('#fecha-meta').value : null;
  if (tmp.editando) {
    const o = estado.objetivos.find(x => x.id === tmp.editando);
    if (o) {
      Object.assign(o, { nombre: nom, emoji: tmp.emoji, meta, fechaLimite, mod: ahora() });
      const ap = aportadoMeta(o);
      if (o.completadoEl && ap < meta) o.completadoEl = null;
      if (!o.completadoEl && ap >= meta) { guardar(); cerrarSheet(); celebrarMeta(o); return; }
    }
    toast(t('metaActualizada'));
  } else {
    estado.objetivos.push({ id: uid(), nombre: nom, emoji: tmp.emoji, meta, fechaLimite, aportes: [], completadoEl: null, mod: ahora() });
    toast(t('metaCreada'));
  }
  guardar(); vibrar(12); cerrarSheet(); render();
}

function sheetDetalleMeta(o) {
  const ap = aportadoMeta(o);
  const restante = Math.max(0, o.meta - ap);
  const pct = o.meta > 0 ? Math.min(100, ap / o.meta * 100) : 0;
  const aportes = [...o.aportes].sort((x, y) => String(y.creadoEl || '').localeCompare(String(x.creadoEl || ''))).slice(0, 12);
  abrirSheet(`
    <h3 class="sheet-titulo">${o.emoji} ${esc(o.nombre)}
      <button class="btn-icono" data-action="cerrar-sheet" aria-label="✕">✕</button>
    </h3>
    <div class="barra ${o.completadoEl ? 'oro' : ''}" style="margin-bottom:8px"><i style="width:${pct}%"></i></div>
    <div class="detalle-filas">
      <div class="detalle-fila"><span>${t('ahorrado')}</span><b class="num tinta-menta">${fmt(ap)}</b></div>
      <div class="detalle-fila"><span>${t('objetivo')}</span><b class="num">${fmt(o.meta)}</b></div>
      <div class="detalle-fila"><span>${t('falta')}</span><b class="num ${restante === 0 ? 'tinta-oro' : ''}">${restante === 0 ? t('nadaFalta') : fmt(restante)}</b></div>
      <div class="detalle-fila"><span>${emojiDe('a')} ${esc(nombre('a'))}</span><b class="num tinta-menta">${fmt(aportadoMetaDe(o, 'a'))}</b></div>
      <div class="detalle-fila"><span>${emojiDe('b')} ${esc(nombre('b'))}</span><b class="num tinta-coral">${fmt(aportadoMetaDe(o, 'b'))}</b></div>
      ${o.fechaLimite ? `<div class="detalle-fila"><span>${t('fechaLimite').replace(' (opcional)', '').replace(' (optional)', '')}</span><b>${fechaBonita(o.fechaLimite)}</b></div>` : ''}
    </div>
    ${aportes.length ? `<div class="subtitulo" style="margin-top:4px">${t('ultimosAportes')}</div>` + aportes.map(a => `
      <div class="item-linea">
        <span class="item-icono">${emojiDe(a.miembro)}</span>
        <span class="item-cuerpo"><span class="item-titulo">${esc(nombre(a.miembro))}</span>
          <span class="item-sub">${a.origen ? '«' + esc(a.origen) + '» · ' : ''}${fechaBonita(a.fecha)}</span></span>
        <span class="item-importe tinta-menta">+${fmt(a.importe)}</span>
      </div>`).join('') : ''}
    <div class="acciones-sheet">
      <button class="btn-suave" data-action="editar-meta" data-id="${o.id}">✏️</button>
      ${!o.completadoEl ? `<button class="btn-principal" data-action="abrir-aporte" data-id="${o.id}">${t('aportarA').split(' ')[0]} ${t('aportar').replace('＋ ', '')}</button>`
        : `<span class="insignia-completada" style="flex:1;justify-content:center;padding:12px">${t('metaConseguidaSheet')}</span>`}
    </div>
    ${o.completadoEl ? `<div class="acciones-sheet" style="margin-top:10px">
      <button class="btn-principal" data-action="reiniciar-meta" data-id="${o.id}">${t('reiniciarMeta')}</button>
      <button class="btn-suave btn-peligro" data-action="eliminar-meta" data-id="${o.id}" aria-label="${esc(t('eliminar'))}">🗑️</button>
    </div>` : (o.aportes.length ? `<div class="acciones-sheet" style="margin-top:10px">
      <button class="btn-suave" data-action="reiniciar-meta" data-id="${o.id}">${t('ponerACero')}</button>
    </div>` : '')}
  `);
}

function sheetAporte(o) {
  tmp = { metaId: o.id, miembro: 'a' };
  const restante = Math.max(0, o.meta - aportadoMeta(o));
  abrirSheet(`
    <h3 class="sheet-titulo">${t('aportarA')} ${o.emoji} ${esc(o.nombre)}
      <button class="btn-icono" data-action="cerrar-sheet" aria-label="✕">✕</button>
    </h3>
    <div class="campo"><label>${t('quienAporta')}</label>${segPersonas('seg-aporta', ['a', 'b'], 'a', 'elegir-aportador')}</div>
    <div class="campo campo-importe">
      <label for="imp-aporte">${t('importe')}</label>
      <input id="imp-aporte" type="text" inputmode="decimal" placeholder="0,00" autocomplete="off">
    </div>
    <div class="campo"><div class="chips">
      ${[500, 1000, 2000, 5000].map(c => `<button type="button" data-action="importe-rapido" data-valor="${c}">+${fmt(c).replace(/[.,]00/, '')}</button>`).join('')}
      ${restante > 0 ? `<button type="button" data-action="importe-rapido" data-valor="${restante}">${t('loQueFalta', fmt(restante))}</button>` : ''}
    </div></div>
    <p class="error-form" id="error-form" hidden></p>
    <button class="btn-principal btn-bloque" data-action="guardar-aporte">${t('aportar').replace('＋ ', '')} ✓</button>
  `);
  setTimeout(() => { const el = $('#imp-aporte'); if (el) el.focus(); }, 350);
}

function guardarAporte() {
  const o = estado.objetivos.find(x => x.id === tmp.metaId);
  if (!o) return;
  const imp = parseImporte($('#imp-aporte').value);
  if (!imp || imp <= 0) return errorForm(t('importeInvalido'));
  o.aportes.push({ id: uid(), miembro: tmp.miembro, importe: imp, fecha: hoyISO(), origen: null, creadoEl: ahora() });
  o.mod = ahora();
  const lograda = !o.completadoEl && aportadoMeta(o) >= o.meta;
  guardar(); vibrar(12); cerrarSheet(); render();
  if (lograda) celebrarMeta(o);
  else toast(t('aporteHecho', fmt(imp), o.nombre));
}

function celebrarMeta(o) {
  o.completadoEl = ahora();
  o.mod = ahora();
  guardar(); render();
  confeti();
  vibrar([40, 60, 40, 60, 120]);
  toast(t('metaConseguida', o.emoji + ' ' + o.nombre));
}

/* ---------- hoja: reto ---------- */
function sheetReto(plantilla) {
  tmp = { emoji: plantilla ? plantilla.emoji : '✨', modo: plantilla ? plantilla.modo : 'fijo' };
  const metasActivas = estado.objetivos.filter(o => !o.completadoEl);
  abrirSheet(`
    <h3 class="sheet-titulo">${t('nuevoReto')}
      <button class="btn-icono" data-action="cerrar-sheet" aria-label="✕">✕</button>
    </h3>
    <div class="campo">
      <label for="nombre-reto">${t('nombreReto')}</label>
      <input id="nombre-reto" type="text" maxlength="40" autocomplete="off" value="${plantilla ? esc(plantilla.nombre) : ''}">
    </div>
    <div class="campo"><label>${t('emoji')}</label>
      <div class="chips" id="chips-emoji-reto">
        ${EMOJIS_RETO.map(e => `<button type="button" data-action="elegir-emoji-reto" data-valor="${e}" class="${e === tmp.emoji ? 'activo' : ''}">${e}</button>`).join('')}
      </div>
    </div>
    <div class="fila-2">
      <div class="campo">
        <label for="imp-reto">${t('porCheck', monedaPareja())}</label>
        <input id="imp-reto" type="text" inputmode="decimal" placeholder="2,50" autocomplete="off" value="${plantilla ? aDecimal(plantilla.importe) : ''}">
      </div>
      <div class="campo">
        <label for="checks-reto">${t('numChecks')}</label>
        <input id="checks-reto" type="number" min="1" max="200" inputmode="numeric" placeholder="14" value="${plantilla ? plantilla.checks : ''}">
      </div>
    </div>
    <div class="campo"><label>${t('modo')}</label>
      ${segmento('seg-modo', [['fijo', t('fijo')], ['creciente', t('creciente')]], tmp.modo, 'elegir-modo')}
    </div>
    <p class="nota-form">${t('notaModo')}</p>
    <div class="campo">
      <label for="meta-reto">${t('paraQueMeta')}</label>
      <select id="meta-reto">
        <option value="">${t('huchaLibre')}</option>
        ${metasActivas.map(o => `<option value="${o.id}">${o.emoji} ${esc(o.nombre)}</option>`).join('')}
      </select>
    </div>
    <p class="nota-form">${t('notaDestino')}</p>
    <p class="error-form" id="error-form" hidden></p>
    <button class="btn-principal btn-bloque" data-action="guardar-reto">${t('empezarRetoBtn')}</button>
  `);
}

function guardarReto() {
  const nom = $('#nombre-reto').value.trim();
  if (!nom) return errorForm(t('nombreRetoFalta'));
  const imp = parseImporte($('#imp-reto').value);
  if (!imp || imp <= 0) return errorForm(t('importeCheckFalta'));
  const checks = parseInt($('#checks-reto').value, 10);
  if (!checks || checks < 1 || checks > 200) return errorForm(t('checksRango'));
  const objetivoId = $('#meta-reto').value || null;
  estado.retos.push({
    id: uid(), nombre: nom, emoji: tmp.emoji, importePorCheck: imp, checksMeta: checks,
    modo: tmp.modo, checks: [], objetivoId, estado: 'activo', finalizadoEl: null, mod: ahora()
  });
  guardar(); vibrar(12); cerrarSheet(); vistaActual = 'retos'; render();
  toast(t('retoEnMarcha'));
}

function sheetDetalleReto(r) {
  const meta = r.objetivoId ? estado.objetivos.find(o => o.id === r.objetivoId) : null;
  const listo = r.checks.length >= r.checksMeta;
  abrirSheet(`
    <h3 class="sheet-titulo">${r.emoji} ${esc(r.nombre)}
      <button class="btn-icono" data-action="cerrar-sheet" aria-label="✕">✕</button>
    </h3>
    ${htmlChecksGrid(r)}
    <div class="detalle-filas" style="margin-top:14px">
      <div class="detalle-fila"><span>${t('progreso')}</span><b class="num">${r.checks.length} / ${r.checksMeta}</b></div>
      <div class="detalle-fila"><span>${t('ahorrado')}</span><b class="num tinta-menta">${fmt(ahorroReto(r))}</b></div>
      <div class="detalle-fila"><span>${t('metaDelReto')}</span><b class="num">${fmt(metaAhorroReto(r))}</b></div>
      <div class="detalle-fila"><span>${emojiDe('a')} ${esc(nombre('a'))}</span><b class="num tinta-menta">${fmt(ahorroRetoDe(r, 'a'))}</b></div>
      <div class="detalle-fila"><span>${emojiDe('b')} ${esc(nombre('b'))}</span><b class="num tinta-coral">${fmt(ahorroRetoDe(r, 'b'))}</b></div>
      <div class="detalle-fila"><span>${t('destino')}</span><b>${meta ? meta.emoji + ' ' + esc(meta.nombre) : t('huchaLibre')}</b></div>
      ${r.modo === 'creciente' && !listo ? `<div class="detalle-fila"><span>${t('proximoCheck')}</span><b class="num">${fmt(importeCheck(r, r.checks.length + 1))}</b></div>` : ''}
    </div>
    ${r.estado === 'activo' ? `
      ${listo
        ? `<button class="btn-principal btn-bloque" data-action="completar-reto" data-id="${r.id}">${t('completarReto')}</button>`
        : `<div class="acciones-sheet" style="margin-top:0">
            <button class="btn-suave" style="flex:1" data-action="checkin" data-id="${r.id}" data-miembro="a" ${yaCheckeoHoy(r, 'a') ? 'disabled' : ''}>${yaCheckeoHoy(r, 'a') ? t('hechoHoy') : t('checkDe', esc(nombre('a')))}</button>
            <button class="btn-suave" style="flex:1" data-action="checkin" data-id="${r.id}" data-miembro="b" ${yaCheckeoHoy(r, 'b') ? 'disabled' : ''}>${yaCheckeoHoy(r, 'b') ? t('hechoHoy') : t('checkDe', esc(nombre('b')))}</button>
          </div>`}
      <button class="btn-suave btn-peligro btn-bloque" style="margin-top:10px" data-action="abandonar-reto" data-id="${r.id}">${t('abandonarReto')}</button>
    ` : ''}
  `);
}

function hacerCheckin(id, miembro) {
  const r = estado.retos.find(x => x.id === id);
  if (!r || r.estado !== 'activo') return;
  if (yaCheckeoHoy(r, miembro)) { toast(t('yaCheckeo', nombre(miembro))); return; }
  if (r.checks.length >= r.checksMeta) { toast(t('retoCompleto')); return; }
  r.checks.push({ fecha: hoyISO(), miembro });
  r.mod = ahora();
  guardar(); vibrar(20);
  const completo = r.checks.length >= r.checksMeta;
  render();
  if (!$('#velo').hidden) sheetDetalleReto(r);
  toast(completo ? t('ultimoCheck') : t('checkHecho', fmt(importeCheck(r, r.checks.length)), rachaDias()));
}

function completarReto(id) {
  const r = estado.retos.find(x => x.id === id);
  if (!r || r.estado !== 'activo') return;
  const total = ahorroReto(r);
  r.estado = 'completado';
  r.finalizadoEl = ahora();
  r.mod = ahora();
  const meta = r.objetivoId ? estado.objetivos.find(o => o.id === r.objetivoId) : null;
  if (meta) {
    for (const m of ['a', 'b']) {
      const parte = ahorroRetoDe(r, m);
      if (parte > 0) meta.aportes.push({ id: uid(), miembro: m, importe: parte, fecha: hoyISO(), origen: r.nombre, creadoEl: ahora() });
    }
    meta.mod = ahora();
  }
  guardar(); cerrarSheet(); render();
  confeti();
  vibrar([40, 60, 40, 60, 120]);
  if (meta && !meta.completadoEl && aportadoMeta(meta) >= meta.meta) celebrarMeta(meta);
  else toast(meta ? t('retoCompletadoMeta', fmt(total), meta.emoji + ' ' + meta.nombre) : t('retoCompletadoLibre', fmt(total)));
}

/* ---------- hoja: ajustes ---------- */
function sheetAjustes() {
  const salaTxt = disp.sala ? t('salaActiva', disp.sala) : t('sinSala');
  const permiso = ('Notification' in window) ? Notification.permission : 'no-soportado';
  const etiquetaAvisos = permiso === 'granted' ? 'Activados ✓'
    : permiso === 'denied' ? 'Bloqueados — actívalos desde los ajustes del navegador'
    : permiso === 'no-soportado' ? 'No disponible en este navegador'
    : 'Desactivados';
  abrirSheet(`
    <h3 class="sheet-titulo">${t('ajustes')}
      <button class="btn-icono" data-action="cerrar-sheet" aria-label="✕">✕</button>
    </h3>
    ${puedeMostrarInstalar() ? `<div class="ajuste-fila">
      <div class="aj-texto"><b>📲 Instalar en el móvil</b><span>Tenerla como una app, a pantalla completa y offline</span></div>
      <button class="btn-principal" style="padding:9px 16px" data-action="instalar-app">Instalar</button>
    </div>` : ''}
    <div class="ajuste-fila">
      <div class="aj-texto"><b>${emojiDe('a')} ${esc(nombre('a'))} + ${emojiDe('b')} ${esc(nombre('b'))}</b><span>${t('vosotrosDos')}</span></div>
      <button class="btn-suave" data-action="editar-pareja">✏️</button>
    </div>
    <div class="ajuste-fila">
      <div class="aj-texto"><b>🔔 Avisos de la pareja</b><span>${etiquetaAvisos}</span></div>
      ${permiso === 'default' ? `<button class="btn-suave" data-action="activar-avisos">Activar</button>` : ''}
    </div>
    <div class="ajuste-fila">
      <div class="aj-texto"><b>${t('idioma')} 🌍</b></div>
      <select id="sel-idioma" class="select-mini">
        ${IDIOMAS.map(i => `<option value="${i[0]}" ${window.idiomaActual === i[0] ? 'selected' : ''}>${i[1]}</option>`).join('')}
      </select>
    </div>
    <div class="ajuste-fila" style="flex-direction:column;align-items:stretch;gap:10px">
      <div class="aj-texto"><b>🎨 Tema visual</b><span>Solo en este móvil, no se comparte con tu pareja</span></div>
      <div class="grid-temas">
        ${TEMAS.map(([clave, nombreTema, emoji]) => `
          <button type="button" class="chip-tema tema-${clave} ${disp.tema === clave ? 'activo' : ''}" data-action="elegir-tema" data-valor="${clave}">
            <span class="chip-tema-muestra"></span>
            <span class="chip-tema-emoji">${emoji}</span>
            <span class="chip-tema-nombre">${nombreTema}</span>
          </button>`).join('')}
      </div>
    </div>
    <div class="ajuste-fila">
      <div class="aj-texto"><b>${t('monedaAjuste')}</b><span>${esc(nombreMoneda(monedaPareja()))}</span></div>
      <select id="sel-moneda" class="select-mini">
        ${LISTA_MONEDAS.map(m => `<option value="${m}" ${monedaPareja() === m ? 'selected' : ''}>${m}</option>`).join('')}
      </select>
    </div>
    <div class="ajuste-fila">
      <div class="aj-texto"><b>🅿️ ${t('paypalUsuario')}</b></div>
      <input id="inp-paypal" type="text" maxlength="30" placeholder="usuario" value="${esc(estado.ajustes.paypal)}" class="select-mini" style="width:120px" autocomplete="off">
    </div>
    <div class="ajuste-fila">
      <div class="aj-texto"><b>📡 ${t('sala')}</b><span>${esc(salaTxt)}</span></div>
      ${disp.sala
        ? `<button class="btn-suave" data-action="sala-desde-ajustes">📤 Invitar</button>
           <button class="btn-icono" data-action="salir-sala" aria-label="${t('salirSala')}">🚪</button>`
        : `<button class="btn-suave" data-action="sala-desde-ajustes">➕</button>`}
    </div>
    <div class="ajuste-fila">
      <div class="aj-texto"><b>${t('copiaSeguridad')}</b><span>${t('copiaDesc')}</span></div>
      <button class="btn-suave" data-action="exportar-datos">${t('exportar')}</button>
    </div>
    <div class="ajuste-fila">
      <div class="aj-texto"><b>${t('restaurarCopia')}</b><span>${t('restaurarDesc')}</span></div>
      <button class="btn-suave" data-action="importar-datos">${t('importar')}</button>
    </div>
    <div class="ajuste-fila">
      <div class="aj-texto"><b>${t('empezarDeCero')}</b><span>${t('borrarDesc')}</span></div>
      <button class="btn-suave btn-peligro" data-action="borrar-todo">${t('borrar')}</button>
    </div>
    <p class="version-app">KOAPLIT v${VERSION_APP} · ${t('hechoCon')}</p>
  `);
}

function sheetEditarPareja() {
  const pa = persona('a'), pb = persona('b');
  abrirSheet(`
    <h3 class="sheet-titulo">${t('vosotros')}
      <button class="btn-icono" data-action="cerrar-sheet" aria-label="✕">✕</button>
    </h3>
    <div class="campo-persona menta" style="margin-bottom:10px">
      <label for="edit-nombre-a">${t('persona1')}</label>
      <input id="edit-nombre-a" type="text" maxlength="20" value="${esc(pa.nombre)}">
      <div class="emojis" data-para="emoji-a">
        ${EMOJIS_PERSONA.map(e => `<button type="button" class="${pa.emoji === e ? 'activo' : ''}">${e}</button>`).join('')}
      </div>
    </div>
    <div class="campo-persona coral">
      <label for="edit-nombre-b">${t('persona2')}</label>
      <input id="edit-nombre-b" type="text" maxlength="20" value="${esc(pb.nombre)}">
      <div class="emojis" data-para="emoji-b">
        ${EMOJIS_PERSONA.map(e => `<button type="button" class="${pb.emoji === e ? 'activo' : ''}">${e}</button>`).join('')}
      </div>
    </div>
    <p class="error-form" id="error-form" hidden></p>
    <button class="btn-principal btn-bloque" style="margin-top:18px" data-action="guardar-pareja-edit">${t('guardado').replace(' ✓', '')} ✓</button>
  `);
}

function sheetConfirmar(titulo, texto, etiqueta, cb) {
  confirmCb = cb;
  abrirSheet(`
    <h3 class="sheet-titulo">${titulo}</h3>
    <p style="color:var(--bruma);font-size:15px;margin-bottom:20px">${texto}</p>
    <div class="acciones-sheet" style="margin-top:0">
      <button class="btn-suave" style="flex:1" data-action="cerrar-sheet">${t('mejorNo')}</button>
      <button class="btn-principal" style="flex:1;background:linear-gradient(115deg,#FF7B8A,#FF9A7B);box-shadow:0 10px 26px -10px rgba(255,123,138,.45)" data-action="confirmar-si">${etiqueta}</button>
    </div>
  `);
}

/* ---------- exportar / importar ---------- */
function exportarDatos() {
  const datos = JSON.stringify(estado, null, 2);
  const blob = new Blob([datos], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'koaplit-copia-' + hoyISO() + '.json';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 60000);
  toast(t('copiaExportada'));
}

function importarDatos(archivo) {
  const lector = new FileReader();
  lector.onload = () => {
    try {
      const e = JSON.parse(lector.result);
      if (!e || typeof e !== 'object' || !('version' in e) || !('gastos' in e)) throw new Error('formato');
      sheetConfirmar(t('restaurarCopia'), t('seguroRestaurar'), t('siRestaurar'), () => {
        estado = sanearEstado(e);
        guardar(); render();
        toast(t('copiaRestaurada'));
      });
    } catch (_) {
      toast(t('archivoInvalido'));
    }
  };
  lector.readAsText(archivo);
}

/* ---------- OCR ---------- */
async function procesarTicket(archivo) {
  const btn = $('#btn-ocr');
  if (!btn) return;
  btn.disabled = true;
  btn.textContent = t('cargandoOCR');
  try {
    const res = await window.OCR.leerTicket(archivo, tmp.moneda, p => {
      if (btn.isConnected) btn.textContent = t('escaneando', p);
    });
    if (!btn.isConnected) return; // la hoja se cerró mientras tanto
    tmp.itemsDetectados = res.lineas;
    tmp.itemsSeleccion = new Set();
    tmp.totalTicket = res.total;
    if (res.total) {
      const imp = $('#imp-gasto');
      if (imp && !imp.value) imp.value = aDecimalMon(res.total, tmp.moneda);
      toast(t('ticketLeido', fmtMon(res.total, tmp.moneda)));
    } else {
      toast(t('ticketSinTotal'));
    }
    if (res.fecha) { const f = $('#fecha-gasto'); if (f) f.value = res.fecha; }
    if (res.tienda) {
      const ti = $('#tienda-gasto'), de = $('#desc-gasto');
      // se rellena si está vacío o si lo puso el escáner con otro ticket; lo escrito por ti no se toca
      if (ti && (!ti.value || ti.value === tmp.tiendaAuto)) ti.value = res.tienda;
      if (de && (!de.value || de.value === tmp.tiendaAuto)) de.value = res.tienda;
      tmp.tiendaAuto = res.tienda;
      aplicarReglaForm();
    }
    tmp.items = res.lineas.slice(0, 60);
    const zona = $('#zona-items');
    if (zona) zona.innerHTML = htmlZonaItems();
  } catch (err) {
    toast(t('ticketError'));
  } finally {
    if (btn.isConnected) { btn.disabled = false; btn.textContent = t('escanearTicket'); }
  }
}

async function procesarPortadaMes(archivo) {
  const grupoId = tmp.portadaGrupoId, ym = tmp.portadaYm;
  if (!grupoId || !ym) return;
  toast('Preparando la foto… 🖼️');
  try {
    const dataUrl = await comprimirImagen(archivo);
    guardarPortadaMes(grupoId, ym, dataUrl, disp.yo);
    guardar(); render();
    toast('¡Foto puesta! 🖼️');
  } catch (_) {
    toast('No pude procesar esa foto 🙈');
  }
}

/* ============================================================
   ACCIONES
   ============================================================ */
const acciones = {
  'ir': b => { vistaActual = b.dataset.vista; busqueda = ''; cerrarSheet(); render(); window.scrollTo({ top: 0 }); },
  'ir-mes': b => {
    if (b.dataset.grupo && grupo(b.dataset.grupo)) grupoActivo = b.dataset.grupo;
    vistaActual = 'gastos'; busqueda = ''; cerrarSheet(); render(); window.scrollTo({ top: 0 });
  },
  'fab': () => {
    if (vistaActual === 'metas') sheetMeta(null);
    else if (vistaActual === 'retos') sheetReto(null);
    else sheetGasto(null, vistaActual === 'gastos' ? grupoActivo : 'pareja');
  },
  'cerrar-sheet': () => cerrarSheet(),
  'abrir-ajustes': () => sheetAjustes(),

  // gastos
  'nuevo-gasto': b => sheetGasto(null, b.dataset.grupo || grupoActivo),
  'abrir-gasto': b => { const g = estado.gastos.find(x => x.id === b.dataset.id); if (g) sheetDetalleGasto(g); },
  'editar-gasto': b => { const g = estado.gastos.find(x => x.id === b.dataset.id); if (g) sheetGasto(g); },
  'guardar-gasto': () => guardarGasto(),
  'eliminar-gasto': b => {
    const id = b.dataset.id;
    sheetConfirmar(t('eliminarGasto'), t('seguroEliminarGasto'), t('siEliminar'), () => {
      estado.gastos = estado.gastos.filter(x => x.id !== id);
      marcarBorrado(id);
      guardar(); render(); toast(t('gastoEliminado'));
    });
  },
  'elegir-cat': b => { tmp.categoria = b.dataset.valor; tmp.catManual = true; marcarActivo(b); },
  'elegir-pagador': b => { tmp.pagadoPor = b.dataset.valor; marcarActivo(b); },
  'elegir-deudor': b => { tmp.datos = { [b.dataset.valor]: 1 }; tmp.repartoManual = true; marcarActivo(b); },
  'elegir-tipo': b => {
    tmp.tipo = b.dataset.valor; tmp.repartoManual = true; marcarActivo(b);
    const z = $('#zona-reparto');
    if (z) z.innerHTML = htmlZonaReparto();
  },
  'alternar-participante': b => {
    const pid = b.dataset.valor;
    tmp.repartoManual = true;
    if (tmp.participantes.has(pid)) { if (tmp.participantes.size > 1) tmp.participantes.delete(pid); }
    else tmp.participantes.add(pid);
    b.classList.toggle('activo', tmp.participantes.has(pid));
    const z = $('#zona-reparto');
    if (z) z.innerHTML = htmlZonaReparto();
  },
  'elegir-frecuencia': b => { tmp.frecuencia = b.dataset.valor; marcarActivo(b); },
  'escanear-ticket': () => { const f = $('#foto-ticket'); if (f) f.click(); },
  'usar-total-ticket': () => {
    const imp = $('#imp-gasto');
    if (imp && tmp.totalTicket) imp.value = aDecimalMon(tmp.totalTicket, tmp.moneda);
  },
  'usar-seleccion-ticket': () => {
    const sel = tmp.itemsSeleccion || new Set();
    const suma = [...sel].reduce((s, i) => s + tmp.itemsDetectados[i].importe, 0);
    const imp = $('#imp-gasto');
    if (imp && suma > 0) {
      imp.value = aDecimalMon(suma, tmp.moneda);
      tmp.items = [...sel].map(i => tmp.itemsDetectados[i]);
    }
  },

  // grupos
  'elegir-grupo': b => { grupoActivo = b.dataset.id; busqueda = ''; render(); },
  'nuevo-grupo': () => sheetGrupo(null),
  'editar-grupo': b => { const g = grupo(b.dataset.id); if (g) sheetGrupo(g); },
  'guardar-grupo': () => guardarGrupo(),
  'eliminar-grupo': b => {
    const id = b.dataset.id;
    if (id === 'pareja') { toast(t('noEliminarPareja')); return; }
    sheetConfirmar(t('eliminarGrupo'), t('seguroEliminarGrupo'), t('siEliminar'), () => {
      for (const g of estado.gastos.filter(x => x.grupoId === id)) marcarBorrado(g.id);
      for (const p of estado.pagos.filter(x => x.grupoId === id)) marcarBorrado(p.id);
      for (const r of estado.recurrentes.filter(x => x.grupoId === id)) marcarBorrado(r.id);
      estado.gastos = estado.gastos.filter(x => x.grupoId !== id);
      estado.pagos = estado.pagos.filter(x => x.grupoId !== id);
      estado.recurrentes = estado.recurrentes.filter(x => x.grupoId !== id);
      estado.grupos = estado.grupos.filter(x => x.id !== id);
      marcarBorrado(id);
      grupoActivo = 'pareja';
      guardar(); render(); toast(t('grupoEliminado'));
    });
  },
  'alternar-miembro': b => {
    const pid = b.dataset.valor;
    if (tmp.miembros.has(pid)) tmp.miembros.delete(pid);
    else tmp.miembros.add(pid);
    b.classList.toggle('activo', tmp.miembros.has(pid));
  },
  'elegir-emoji-grupo': b => { tmp.emoji = b.dataset.valor; marcarActivo(b); },
  'crear-amigo': () => {
    const inp = $('#nuevo-amigo');
    const nom = inp ? inp.value.trim() : '';
    if (!nom) return;
    const id = uid();
    estado.personas.push({ id, nombre: nom.slice(0, 20), emoji: EMOJIS_PERSONA[Math.floor(Math.random() * EMOJIS_PERSONA.length)], mod: ahora() });
    tmp.miembros.add(id);
    guardar();
    const chips = $('#chips-miembros');
    if (chips) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.action = 'alternar-miembro';
      btn.dataset.valor = id;
      btn.className = 'activo';
      btn.textContent = emojiDe(id) + ' ' + nom;
      chips.appendChild(btn);
    }
    inp.value = '';
    toast(t('amigoAnadido', nom));
  },

  // saldar
  'abrir-saldar': b => sheetSaldar(b.dataset.grupo || grupoActivo, b.dataset.ym),
  'confirmar-saldar': () => confirmarSaldar(),

  // liquidar un mes (marcar en paz; nunca borra gastos)
  'liquidar-mes': b => sheetLiquidarMes(b.dataset.grupo || grupoActivo, b.dataset.ym),
  'confirmar-liquidar-mes': () => {
    if (!tmp.liqGid || !tmp.liqYm) return;
    liquidarMes(tmp.liqGid, tmp.liqYm, disp.yo || 'a');
    guardar(); vibrar(16); cerrarSheet(); render(); confeti();
    toast(t('mesLiquidadoOk'));
  },
  'reabrir-mes': b => {
    reabrirMes(b.dataset.grupo || grupoActivo, b.dataset.ym);
    guardar(); vibrar(10); render();
    toast(t('mesReabierto'));
  },
  'mes-balance': b => {
    const ymAct = mesActualYM();
    if (b.dataset.ym) mesBalance = b.dataset.ym;
    else {
      const [a, m] = (mesBalance || ymAct).split('-').map(Number);
      const d = new Date(a, m - 1 + (+b.dataset.delta), 1);
      mesBalance = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
      if (mesBalance > ymAct) mesBalance = ymAct;
    }
    render();
  },
  'elegir-metodo': b => { tmp.metodo = b.dataset.valor; marcarActivo(b); },
  'registrar-transferencia': b => {
    const tr = tmp.transferencias && tmp.transferencias[+b.dataset.idx];
    const gr = grupo(tmp.grupoId);
    if (!tr || !gr) return;
    const ym = tmp.ym;
    estado.pagos.push({ id: uid(), grupoId: gr.id, de: tr.de, para: tr.para, importe: tr.importe, metodo: tmp.metodo || 'efectivo', fecha: hoyISO(), mes: ym, mod: ahora() });
    guardar(); vibrar(12); render();
    if (simplificarDeudas(netoMes(gr.id, ym)).length) { sheetSaldar(gr.id, ym); toast(t('pagoRegistrado')); }
    else { cerrarSheet(); toast(t('pazTotal')); }
  },

  // herramientas
  'abrir-totales': () => sheetTotales(),
  'abrir-recurrentes': () => sheetRecurrentes(),
  'abrir-pagos': () => sheetPagos(grupoActivo),
  'deshacer-pago': b => {
    const id = b.dataset.id;
    const p = estado.pagos.find(x => x.id === id);
    if (!p) return;
    sheetConfirmar('↩️ ' + t('confirmarDeshacer'), t('confirmarDeshacerSub', fmtMon(p.importe, (grupo(p.grupoId) || {}).moneda || monedaPareja())), t('deshacerPago'), () => {
      estado.pagos = estado.pagos.filter(x => x.id !== id);
      marcarBorrado(id); // lápida: también se borra en el otro móvil al sincronizar
      guardar(); vibrar(12); render();
      sheetPagos(tmp.pagosGrupoId);
      toast(t('pagoDeshecho'));
    });
  },
  'alternar-recurrente': b => {
    const r = estado.recurrentes.find(x => x.id === b.dataset.id);
    if (r) { r.activo = !r.activo; r.mod = ahora(); guardar(); sheetRecurrentes(); }
  },
  'eliminar-recurrente': b => {
    const id = b.dataset.id;
    estado.recurrentes = estado.recurrentes.filter(x => x.id !== id);
    marcarBorrado(id);
    guardar(); sheetRecurrentes();
  },
  'abrir-csv': () => sheetCSV(),
  'abrir-capturas': b => sheetCapturas(b && b.dataset ? b.dataset.ym : null),
  'elegir-capturas': () => { const f = $('#fotos-captura'); if (f) f.click(); },
  'elegir-cap-pagador': b => { tmp.pagadoPor = b.dataset.valor; marcarActivo(b); },
  'cap-todos': () => { (tmp.capMovs || []).forEach(m => { m.sel = true; }); pintarCapturas(); },
  'cap-ninguno': () => { (tmp.capMovs || []).forEach(m => { m.sel = false; }); pintarCapturas(); },
  'cap-anadir': () => anadirCapturas(),
  'elegir-csv': () => { const f = $('#archivo-csv'); if (f) f.click(); },
  'elegir-csv-pagador': b => { tmp.pagadoPor = b.dataset.valor; marcarActivo(b); },
  'importar-csv-confirmar': () => importarCSVConfirmar(),

  // lista de la compra
  'abrir-lista-compra': () => sheetListaCompra('pareja'),
  'abrir-prestamos': () => sheetPrestamos(),
  'nuevo-prestamo': () => sheetNuevoPrestamo(),
  'elegir-prestador': b => { tmp.de = b.dataset.valor; marcarActivo(b); },
  'guardar-prestamo': () => guardarPrestamo(),
  'devolver-prestamo': b => sheetDevolver(b.dataset.id),
  'devolucion-todo': b => { const el = $('#imp-devolucion'); if (el) el.value = aDecimalMon(+b.dataset.valor, monedaPareja()); },
  'guardar-devolucion': () => guardarDevolucion(),
  'elegir-foto-prestamo': () => { tmp.fotoDestino = 'nueva'; const f = $('#foto-prestamo-nueva'); if (f) f.click(); },
  'quitar-foto-nueva': () => { tmp.fotoPrestamo = ''; pintarFotoPrestamoPrev(); },
  'foto-prestamo-exist': b => { tmp.fotoDestino = b.dataset.id; const f = $('#foto-prestamo-exist'); if (f) f.click(); },
  'ver-foto-prestamo': b => sheetVerFotoPrestamo(b.dataset.id),
  'quitar-foto-prestamo': b => {
    const p = estado.prestamos.find(x => x.id === b.dataset.id);
    if (!p) return;
    p.foto = ''; p.mod = ahora();
    guardar(); sheetPrestamos();
    toast(t('prestFotoQuitada'));
  },
  'eliminar-prestamo': b => {
    const id = b.dataset.id;
    sheetConfirmar('🗑️ ' + t('prestEliminar'), t('prestEliminarSub'), t('eliminar'), () => {
      estado.prestamos = estado.prestamos.filter(x => x.id !== id);
      marcarBorrado(id);
      guardar(); render(); sheetPrestamos();
      toast(t('prestEliminado'));
    });
  },
  'anadir-item-compra': () => anadirItemCompra(),
  'precios-item': b => sheetPreciosItem(b.dataset.id),
  'guardar-precio': () => guardarPrecio(),
  'eliminar-precio': b => {
    const id = b.dataset.id;
    estado.precios = estado.precios.filter(x => x.id !== id);
    marcarBorrado(id);
    guardar();
    sheetPreciosItem(tmp.preciosItemId);
  },
  'elegir-cat-compra': b => { tmp.compraCategoria = b.dataset.valor; marcarActivo(b); },
  'marcar-item-compra': b => {
    const it = estado.listaCompra.find(x => x.id === b.dataset.id);
    if (!it) return;
    it.hecho = !it.hecho;
    it.hechoPor = it.hecho ? disp.yo : null;
    it.mod = ahora();
    guardar(); vibrar(10);
    sheetListaCompra(tmp.compraGrupoId);
    render();
  },
  'eliminar-item-compra': b => {
    const id = b.dataset.id;
    estado.listaCompra = estado.listaCompra.filter(x => x.id !== id);
    marcarBorrado(id);
    guardar();
    sheetListaCompra(tmp.compraGrupoId);
    render();
  },
  'limpiar-comprados': () => {
    const idsFuera = estado.listaCompra.filter(it => it.grupoId === tmp.compraGrupoId && it.hecho).map(it => it.id);
    estado.listaCompra = estado.listaCompra.filter(it => !idsFuera.includes(it.id));
    idsFuera.forEach(marcarBorrado);
    guardar();
    sheetListaCompra(tmp.compraGrupoId);
    render();
    toast('Comprados eliminados 🗑️');
  },

  // resumen del año
  'abrir-resumen-ano': () => sheetResumenAno('pareja'),

  // portada de mes
  'ajustar-portada': b => sheetAjustarPortada(b.dataset.grupo, b.dataset.ym),
  'ajuste-portada-set': b => {
    tmp.ajustePos = +b.dataset.valor;
    const r = $('#ajuste-portada-rango'); if (r) r.value = tmp.ajustePos;
    pintarAjustePortada();
  },
  'guardar-ajuste-portada': () => {
    ajustarPortadaMes(tmp.ajusteGrupo, tmp.ajusteYm, tmp.ajustePos);
    guardar(); cerrarSheet(); render(); toast(t('fotoAjustada'));
  },
  'subir-portada-mes': b => {
    tmp.portadaGrupoId = b.dataset.grupo;
    tmp.portadaYm = b.dataset.ym;
    const f = $('#foto-portada-mes');
    if (f) f.click();
  },
  'quitar-portada-mes': b => {
    const grupoId = b.dataset.grupo, ym = b.dataset.ym;
    sheetConfirmar('🗑️ Quitar foto', '¿Seguro? Se quitará para los dos.', 'Sí, quitar', () => {
      quitarPortadaMes(grupoId, ym);
      guardar(); render(); toast('Foto quitada 🗑️');
    });
  },

  // metas
  'nueva-meta': () => sheetMeta(null),
  'abrir-meta': b => { const o = estado.objetivos.find(x => x.id === b.dataset.id); if (o) sheetDetalleMeta(o); },
  'editar-meta': b => { const o = estado.objetivos.find(x => x.id === b.dataset.id); if (o) sheetMeta(o); },
  'guardar-meta': () => guardarMeta(),
  'reiniciar-meta': b => {
    const o = estado.objetivos.find(x => x.id === b.dataset.id);
    if (!o) return;
    const id = o.id;
    sheetConfirmar('🔄 ' + t('reiniciarTitulo'), o.completadoEl ? t('reiniciarLograda') : t('reiniciarActiva'), t('siReiniciar'), () => {
      const actual = estado.objetivos.find(x => x.id === id); // por si una sincronización la cambió mientras tanto
      if (!actual) return;
      reiniciarMeta(actual);
      guardar(); vibrar(12); render();
      toast(t('metaReiniciada', actual.emoji + ' ' + actual.nombre));
    });
  },
  'eliminar-meta': b => {
    const id = b.dataset.id;
    sheetConfirmar(t('eliminarMeta'), t('seguroEliminarMeta'), t('siEliminar'), () => {
      estado.objetivos = estado.objetivos.filter(x => x.id !== id);
      estado.retos.forEach(r => { if (r.objetivoId === id) { r.objetivoId = null; r.mod = ahora(); } });
      marcarBorrado(id);
      guardar(); render(); toast(t('metaEliminada'));
    });
  },
  'elegir-emoji-meta': b => { tmp.emoji = b.dataset.valor; marcarActivo(b); },
  'sugerencia-meta': b => {
    const s = SUGERENCIAS_META()[+b.dataset.idx];
    $('#nombre-meta').value = s.nombre;
    $('#imp-meta').value = aDecimal(s.meta);
    tmp.emoji = s.emoji;
    document.querySelectorAll('#chips-emoji-meta button').forEach(x => x.classList.toggle('activo', x.dataset.valor === s.emoji));
  },
  'abrir-aporte': b => { const o = estado.objetivos.find(x => x.id === b.dataset.id); if (o) sheetAporte(o); },
  'guardar-aporte': () => guardarAporte(),
  'elegir-aportador': b => { tmp.miembro = b.dataset.valor; marcarActivo(b); },
  'importe-rapido': b => { const inp = $('#imp-aporte'); if (inp) { inp.value = aDecimal(+b.dataset.valor); inp.focus(); } },

  // retos
  'nuevo-reto': () => sheetReto(null),
  'elegir-plantilla': b => sheetReto(PLANTILLAS_RETO()[+b.dataset.idx]),
  'guardar-reto': () => guardarReto(),
  'abrir-reto': b => { const r = estado.retos.find(x => x.id === b.dataset.id); if (r) sheetDetalleReto(r); },
  'checkin': b => hacerCheckin(b.dataset.id, b.dataset.miembro),
  'completar-reto': b => completarReto(b.dataset.id),
  'abandonar-reto': b => {
    const id = b.dataset.id;
    sheetConfirmar(t('abandonarReto'), t('seguroAbandonar'), t('siAbandonar'), () => {
      const r = estado.retos.find(x => x.id === id);
      if (r) { r.estado = 'cancelado'; r.finalizadoEl = ahora(); r.mod = ahora(); }
      guardar(); render(); toast(t('retoAbandonado'));
    });
  },
  'elegir-emoji-reto': b => { tmp.emoji = b.dataset.valor; marcarActivo(b); },
  'elegir-modo': b => { tmp.modo = b.dataset.valor; marcarActivo(b); },

  // ajustes
  'editar-pareja': () => sheetEditarPareja(),
  'guardar-pareja-edit': () => {
    const na = $('#edit-nombre-a').value.trim();
    const nb = $('#edit-nombre-b').value.trim();
    if (!na || !nb) return errorForm(t('nombresFaltan'));
    const pa = persona('a'), pb = persona('b');
    pa.nombre = na; pb.nombre = nb;
    pa.emoji = textoEmojiActivo('emoji-a') || pa.emoji;
    pb.emoji = textoEmojiActivo('emoji-b') || pb.emoji;
    pa.mod = pb.mod = ahora();
    guardar(); cerrarSheet(); render(); toast(t('guardado'));
  },
  'exportar-datos': () => exportarDatos(),
  'importar-datos': () => $('#importador').click(),
  'borrar-todo': () => {
    sheetConfirmar(t('empezarDeCero') + ' 🗑️', t('seguroBorrarTodo'), t('borrarTodo'), () => {
      estado = estadoInicial();
      try { localStorage.removeItem(CLAVE_V1); } catch (_) {}
      guardar(); render(); toast(t('todoBorrado'));
    });
  },
  'salir-sala': () => { window.SYNC.salirSala(); sheetAjustes(); toast(t('sinSala')); },
  'compartir-invitacion': b => compartirInvitacion(b.dataset.codigo),
  'elegir-tema': b => {
    disp.tema = b.dataset.valor;
    guardarDisp();
    aplicarTema();
    sheetAjustes();
    const nombreTema = (TEMAS.find(t => t[0] === disp.tema) || [])[1];
    toast(`${(TEMAS.find(t => t[0] === disp.tema) || [])[2] || ''} Tema ${nombreTema} activado`);
  },
  'sala-desde-ajustes': () => {
    // reemplaza la hoja actual en el sitio (NO cerrarSheet + abrir: eso dispara
    // un history.back() asíncrono que cerraría la hoja recién abierta un instante después)
    sheetSala();
  },
  'crear-sala-sheet': async () => {
    const codigo = await window.SYNC.crearSala();
    if (codigo) { sheetSala(codigo); toast(t('salaCreada', codigo)); }
  },
  'unirse-sala-sheet': async () => {
    const inp = $('#codigo-sala-sheet');
    const codigo = await window.SYNC.unirseSala(inp ? inp.value : '');
    if (!codigo) return errorForm(t('salaInvalida'));
    cerrarSheet();
    toast(t('salaUnida', codigo));
  },
  'confirmar-si': () => { const cb = confirmCb; confirmCb = null; cerrarSheet(); if (cb) cb(); },

  // avisos
  'activar-avisos': async () => {
    disp.avisosOfrecidos = true;
    guardarDisp();
    if ('Notification' in window) {
      try {
        const permiso = await Notification.requestPermission();
        toast(permiso === 'granted' ? '🔔 Avisos activados' : 'Vale, sin avisos del sistema');
      } catch (_) {}
    }
    render();
  },
  'ignorar-prompt-avisos': () => { disp.avisosOfrecidos = true; guardarDisp(); render(); },
  'instalar-app': async () => {
    if (promptInstalar) {
      try {
        promptInstalar.prompt();
        const res = await promptInstalar.userChoice;
        promptInstalar = null;
        if (res && res.outcome === 'accepted') toast('Instalando… 📲');
        render();
      } catch (_) { sheetInstalar(); }
      return;
    }
    sheetInstalar();
  },
  'descartar-instalar': () => { bannerInstalarOculto = true; render(); },
  'copiar-enlace-app': async () => {
    const limpio = location.origin + location.pathname;
    try { await navigator.clipboard.writeText(limpio); toast('Enlace copiado — ábrelo en Chrome 📋'); }
    catch (_) { toast(limpio); }
  },
  'alternar-novedades': () => { tmp.novedadesAbiertas = !tmp.novedadesAbiertas; render(); },
  'descartar-novedades': () => {
    disp.novedadesPendientes = [];
    disp.ultimaVista = ahora();
    guardarDisp();
    render();
  }
};

function enlaceInvitacion(codigo) {
  const url = new URL(location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('sala', codigo);
  return url.toString();
}

function svgQR(texto) {
  try {
    const qr = window.qrcode(0, 'M');
    qr.addData(texto);
    qr.make();
    return qr.createSvgTag(5, 8);
  } catch (_) {
    return '';
  }
}

async function compartirInvitacion(codigo) {
  const enlace = enlaceInvitacion(codigo);
  const texto = `¡Te invito a KOAPLIT! 🐨 Abre este enlace, pon tu nombre y pulsa "Unirse" — el código ya viene puesto solo.\n${enlace}`;
  if (navigator.share) {
    try { await navigator.share({ title: 'KOAPLIT', text: texto }); } catch (_) {}
    return;
  }
  try {
    await navigator.clipboard.writeText(texto);
    toast('Copiado — pégalo donde quieras 📋');
  } catch (_) {
    toast('No pude copiar. Enlace: ' + enlace);
  }
}

function sheetSala(codigoNuevo) {
  const codigo = codigoNuevo || disp.sala;
  if (codigo) {
    const qr = svgQR(enlaceInvitacion(codigo));
    abrirSheet(`
      <h3 class="sheet-titulo">📡 ${t('sala')}
        <button class="btn-icono" data-action="cerrar-sheet" aria-label="✕">✕</button>
      </h3>
      <div class="carta" style="text-align:center;padding:22px;margin-bottom:14px">
        <div style="font-family:var(--fuente-num);font-size:34px;letter-spacing:.3em;color:var(--menta)">${esc(codigo)}</div>
        <p style="color:var(--bruma);font-size:13px;margin-top:8px">${codigoNuevo ? t('salaCreada', esc(codigo)) : 'Comparte esto con tu pareja para que se conecte'}</p>
      </div>
      <button class="btn-principal btn-bloque" data-action="compartir-invitacion" data-codigo="${esc(codigo)}">📤 Invitar a tu pareja</button>
      ${qr ? `<div class="carta qr-carta">
        <div class="qr-envoltorio">${qr}</div>
        <p style="color:var(--bruma);font-size:12.5px;text-align:center;margin-top:10px">O que escaneen este código con la cámara</p>
      </div>` : ''}
    `);
    return;
  }
  abrirSheet(`
    <h3 class="sheet-titulo">📡 ${t('sala')}
      <button class="btn-icono" data-action="cerrar-sheet" aria-label="✕">✕</button>
    </h3>
    <div class="campo">
      <label for="codigo-sala-sheet">${t('codigoSala')}</label>
      <input id="codigo-sala-sheet" type="text" maxlength="6" placeholder="${t('seisDigitos')}" autocomplete="off"
        style="text-align:center;font-size:22px;letter-spacing:.25em;text-transform:uppercase;font-family:var(--fuente-num)">
    </div>
    <p class="error-form" id="error-form" hidden></p>
    <div class="acciones-sheet" style="margin-top:0">
      <button class="btn-suave" style="flex:1" data-action="crear-sala-sheet">${t('crearSala')}</button>
      <button class="btn-principal" style="flex:1" data-action="unirse-sala-sheet">${t('unirseSala')}</button>
    </div>
  `);
}

/* ============================================================
   LISTENERS
   ============================================================ */
document.addEventListener('click', e => {
  const em = e.target.closest('.emojis button');
  if (em) {
    em.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('activo', x === em));
    return;
  }
  const btn = e.target.closest('[data-action]');
  if (!btn || btn.disabled) return;
  const fn = acciones[btn.dataset.action];
  if (fn) {
    if (btn.tagName === 'BUTTON' || btn.getAttribute('role') === 'button') e.preventDefault();
    fn(btn, e);
  }
});

// accesibilidad: Enter/Espacio sobre tarjetas con role=button
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { cerrarSheet(); return; }
  if (e.key === 'Enter' && e.target.id === 'texto-item-compra') { e.preventDefault(); anadirItemCompra(); return; }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.getAttribute && e.target.getAttribute('role') === 'button') {
    e.preventDefault();
    const fn = acciones[e.target.dataset.action];
    if (fn) fn(e.target, e);
  }
});

document.addEventListener('input', e => {
  const el = e.target;
  if (el.id === 'ajuste-portada-rango') { tmp.ajustePos = +el.value; pintarAjustePortada(); return; }
  if (el.id === 'buscador') {
    busqueda = el.value;
    // repinta solo la lista sin perder el foco
    const vista = $('#vista-gastos');
    if (vista && !vista.hidden) {
      const pos = el.selectionStart;
      vista.innerHTML = vGastos();
      const nuevo = $('#buscador');
      if (nuevo) { nuevo.focus(); nuevo.setSelectionRange(pos, pos); }
    }
    return;
  }
  if (el.dataset && el.dataset.parte !== undefined && tmp) tmp.repartoManual = true; // lo escrito a mano no se pisa
  // autocompletar la última parte en reparto exacto (solo con 2 participantes)
  if (el.dataset && el.dataset.parte && tmp.tipo === 'exacto' && tmp.participantes && tmp.participantes.size === 2) {
    const gr = grupo(tmp.grupoId);
    const importeTxt = $('#imp-gasto');
    const total = importeTxt ? parseImporteMon(importeTxt.value, gr ? gr.moneda : 'EUR') : null;
    if (total == null) return;
    const v = parseImporteMon(el.value, gr ? gr.moneda : 'EUR');
    if (v == null) return;
    const otroPid = [...tmp.participantes].find(p => p !== el.dataset.parte);
    const otro = $('#parte-' + otroPid);
    if (otro) otro.value = aDecimalMon(Math.max(0, total - v), gr ? gr.moneda : 'EUR');
  }
});

document.addEventListener('change', e => {
  const el = e.target;
  if (el.id === 'sel-moneda') {
    const gr = grupoPareja();
    gr.moneda = sMoneda(el.value);
    gr.mod = ahora();
    estado.ajustes.moneda = gr.moneda;
    estado.ajustes.mod = ahora();
    guardar(); render();
    toast(t('monedaActualizada'));
  }
  if (el.id === 'sel-idioma') {
    window.idiomaActual = el.value;
    estado.ajustes.idioma = el.value;
    estado.ajustes.mod = ahora();
    guardar(); render();
    sheetAjustes();
    toast(t('idiomaActualizado'));
  }
  if (el.id === 'inp-paypal') {
    estado.ajustes.paypal = el.value.trim().replace(/[^\w.-]/g, '').slice(0, 30);
    estado.ajustes.mod = ahora();
    guardar();
  }
  if (el.id === 'importador') {
    const f = el.files[0];
    el.value = '';
    if (f) importarDatos(f);
  }
  if (el.id === 'archivo-csv') {
    const f = el.files[0];
    el.value = '';
    if (f) {
      const lector = new FileReader();
      lector.onload = () => {
        try {
          const gr = grupo(tmp.grupoId);
          csvFilas = parsearCSV(String(lector.result), gr ? gr.moneda : 'EUR');
          pintarVistaCSV();
        } catch (_) { toast(t('csvError')); }
      };
      lector.readAsText(f);
    }
  }
  if (el.id === 'foto-ticket') {
    const f = el.files[0];
    el.value = '';
    if (f) procesarTicket(f);
  }
  if (el.id === 'foto-portada-mes') {
    const f = el.files[0];
    el.value = '';
    if (f) procesarPortadaMes(f);
  }
  if (el.id === 'foto-prestamo-nueva') {
    const f = el.files[0];
    el.value = '';
    if (f) procesarFotoPrestamo(f, 'nueva');
  }
  if (el.id === 'foto-prestamo-exist') {
    const f = el.files[0];
    el.value = '';
    if (f && tmp.fotoDestino && tmp.fotoDestino !== 'nueva') procesarFotoPrestamo(f, tmp.fotoDestino);
  }
  if (el.id === 'fotos-captura') {
    const fs = [...el.files];
    el.value = '';
    if (fs.length) procesarCapturas(fs);
  }
  if (el.id === 'desc-gasto' || el.id === 'tienda-gasto') aplicarReglaForm();
  if (el.id === 'mes-captura') {
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(el.value)) {
      tmp.ym = el.value;
      tmp.ymFijo = true;
      if ((tmp.capMovs || []).length) { preseleccionarCaptura(); pintarCapturas(); }
    }
  }
  if (el.dataset && el.dataset.actionCheck === 'mov-captura') {
    const m = (tmp.capMovs || [])[+el.dataset.idx];
    if (m) {
      m.sel = el.checked;
      const fila = el.closest('.cap-fila');
      if (fila) fila.classList.toggle('cap-off', !el.checked);
      actualizarPieCaptura();
    }
  }
  if (el.dataset && el.dataset.cap) {
    const m = (tmp.capMovs || [])[+el.dataset.idx];
    const gr = grupo(tmp.grupoId);
    if (m && gr) {
      if (el.dataset.cap === 'desc') {
        m.desc = el.value.trim().slice(0, 60);
        if (!m.catManual) {
          // al corregir el nombre se vuelve a buscar la categoría y el reparto del comercio nuevo
          enriquecerCaptura(m, gr);
          const fila = el.closest('.cap-fila');
          if (fila) { fila.querySelector('.cap-cat').value = m.cat; fila.querySelector('small').textContent = etiquetasCaptura(m, gr); }
        }
      } else if (el.dataset.cap === 'cat') { m.cat = el.value; m.catManual = true; }
      else {
        const v = parseImporteMon(el.value, gr.moneda);
        if (v && v > 0) {
          m.importe = v;
          // al corregir tú el importe deja de ser dudoso: quita el aviso y el color
          if (capDudoso(m) && /[.,]/.test(el.value)) { m.entero = false; pintarCapturas(); }
        } else el.value = aDecimalMon(m.importe, gr.moneda);
      }
      actualizarPieCaptura();
    }
  }
  if (el.id === 'mon-gasto') {
    tmp.moneda = el.value;
    const gr = grupo(tmp.grupoId);
    tmp.tasa = tasaCambio(tmp.moneda, gr.moneda);
    const z = $('#zona-tasa');
    if (z) z.innerHTML = htmlZonaTasa(gr);
    const zr = $('#zona-reparto');
    if (zr) zr.innerHTML = htmlZonaReparto();
  }
  if (el.id === 'chk-recurrente') {
    const z = $('#zona-frecuencia');
    if (z) z.hidden = !el.checked;
  }
  if (el.dataset && el.dataset.actionCheck === 'item-ticket') {
    const i = +el.dataset.idx;
    tmp.itemsSeleccion = tmp.itemsSeleccion || new Set();
    if (el.checked) tmp.itemsSeleccion.add(i);
    else tmp.itemsSeleccion.delete(i);
    const zona = $('#zona-items');
    if (zona) zona.innerHTML = htmlZonaItems();
  }
});

// cerrar hoja al tocar el velo
$('#velo').addEventListener('click', e => { if (e.target.id === 'velo') cerrarSheet(); });

/* ---------- onboarding y emparejamiento ---------- */
const MOD_ANTIGUO = '1970-01-01T00:00:00.000Z';

function msgPairing(txt) {
  const el = $('#pairingMsg');
  if (el) el.textContent = txt;
}
function crearPersonaYo(id, nombre, emoji) {
  estado.personas.push({ id, nombre, emoji, mod: ahora() });
}
function crearPersonaPendiente(id, emoji) {
  // pareja aún desconocida: nombre-marcador + mod antiquísimo, para que el nombre real
  // de la pareja gane siempre al sincronizar (LWW por fecha de modificación)
  estado.personas.push({ id, nombre: 'Tu pareja', emoji, mod: MOD_ANTIGUO });
}
function asegurarGrupoPareja() {
  if (!grupoPareja()) estado.grupos.unshift(grupoParejaNuevo(estado.ajustes.moneda));
}

// conmutar entre "crear" y "unirse"
document.querySelectorAll('#onbModo button').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('#onbModo button').forEach(x => x.classList.toggle('activo', x === b));
  const modo = b.dataset.modo;
  $('#form-crear').hidden = modo !== 'crear';
  $('#form-unirse').hidden = modo !== 'unirse';
  msgPairing('');
}));

// CREAR: pongo solo mi nombre; la pareja se añade cuando se una
$('#form-crear').addEventListener('submit', async e => {
  e.preventDefault();
  const na = $('#nombre-a').value.trim();
  if (!na) { $('#nombre-a').focus(); return; }
  disp.yo = 'a'; guardarDisp();
  crearPersonaYo('a', na, textoEmojiActivo('emoji-a') || '🦊');
  crearPersonaPendiente('b', '🐰');
  asegurarGrupoPareja();
  guardar(); render();
  const codigo = await window.SYNC.crearSala();
  if (codigo) sheetSala(codigo); // muestra el código + QR para compartir de inmediato
});

// solo en este móvil (sin sala)
const btnSolo = $('#btnSolo');
if (btnSolo) btnSolo.addEventListener('click', () => {
  const na = $('#nombre-a').value.trim();
  if (!na) { $('#nombre-a').focus(); msgPairing('Pon tu nombre primero 😊'); return; }
  disp.yo = 'a'; guardarDisp();
  crearPersonaYo('a', na, textoEmojiActivo('emoji-a') || '🦊');
  crearPersonaPendiente('b', '🐰');
  asegurarGrupoPareja();
  guardar(); render();
  toast('Podéis conectaros luego desde Ajustes 📡');
});

// UNIRSE: código de la pareja + mi nombre
$('#form-unirse').addEventListener('submit', async e => {
  e.preventDefault();
  const codigo = ($('#roomCodeInput').value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  if (codigo.length !== 6) { msgPairing(t('salaInvalida')); return; }
  const nb = $('#nombre-b').value.trim();
  if (!nb) { $('#nombre-b').focus(); msgPairing('Pon tu nombre 😊'); return; }
  disp.yo = 'b'; guardarDisp();
  crearPersonaYo('b', nb, textoEmojiActivo('emoji-b') || '🐰');
  crearPersonaPendiente('a', '🦊');
  asegurarGrupoPareja();
  guardar();
  const ok = await window.SYNC.unirseSala(codigo);
  if (!ok) { msgPairing(t('salaInvalida')); return; }
  render();
  toast(t('salaUnida', codigo));
});

/* ---------- arranque ---------- */
const salaInvitacion = new URLSearchParams(location.search).get('sala');
if (salaInvitacion && !hayPareja()) {
  // llega por un enlace de invitación: abrir directamente la vista "unirse" con el código puesto
  const btnUnirseModo = document.querySelector('#onbModo button[data-modo="unirse"]');
  if (btnUnirseModo) btnUnirseModo.click();
  const inp = $('#roomCodeInput');
  if (inp) inp.value = salaInvitacion.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  msgPairing('👋 Te han invitado. Pon tu nombre y pulsa "Unirme".');
}

const generados = materializarRecurrentes();
render();
if (generados) toast(t('recurrenteGenerado', generados));
window.SYNC.iniciar();
if (navigator.onLine) refrescarTasas();

if ('serviceWorker' in navigator && !location.search.includes('dev')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}
