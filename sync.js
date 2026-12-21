/* ============================================================
   KOAPLIT — sincronización entre móviles por "sala"
   - Transporte: MQTT sobre WSS (brokers públicos) o Firestore
     si existe window.__firebase (firebase-config.js del usuario).
   - Privacidad: TODO el contenido viaja cifrado AES-GCM-256 con
     clave derivada del código de sala (PBKDF2). El broker solo
     ve bytes opacos.
   - Fusión: última escritura gana por entidad (campo mod) +
     lápidas para borrados + unión de checks y aportes.
   ============================================================ */
'use strict';

(function () {
  const BROKERS = [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt',
    'wss://test.mosquitto.org:8081/mqtt'
  ];
  const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

  let clientes = []; // un cliente por servidor, todos a la vez
  let fsUnsub = null;
  let claveCrypto = null;
  let timerEnvio = null;
  let ultimoHashRecibido = null;
  const dispId = (function () {
    if (!disp.dispId) { disp.dispId = uid(); guardarDisp(); }
    return disp.dispId;
  })();

  const SYNC = window.SYNC = {
    estado: 'sin-sala', // sin-sala | conectando | conectado | desconectado
    programarEnvio, crearSala, unirseSala, salirSala, iniciar,
    _interno: { fusionar: (...a) => fusionar(...a), aplicarRemoto: (...a) => aplicarRemoto(...a), hashEstado: e => hashEstado(e) }
  };

  function codigoNuevo() {
    let c = '';
    const arr = new Uint32Array(6);
    crypto.getRandomValues(arr);
    for (let i = 0; i < 6; i++) c += ALFABETO[arr[i] % ALFABETO.length];
    return c;
  }
  function normalizarCodigo(c) {
    return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  }

  /* ---------- criptografía ---------- */
  async function derivarClave(codigo) {
    const enc = new TextEncoder();
    const material = await crypto.subtle.importKey('raw', enc.encode('koaplit·' + codigo), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: enc.encode('koaplit-sala-v2'), iterations: 120000, hash: 'SHA-256' },
      material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
    );
  }
  async function cifrar(obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const datos = new TextEncoder().encode(JSON.stringify(obj));
    const caja = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, claveCrypto, datos);
    return b64(iv) + '.' + b64(new Uint8Array(caja));
  }
  async function descifrar(texto) {
    const [ivB, cajaB] = String(texto).split('.');
    if (!ivB || !cajaB) throw new Error('formato');
    const datos = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: deB64(ivB) }, claveCrypto, deB64(cajaB)
    );
    return JSON.parse(new TextDecoder().decode(datos));
  }
  function b64(u8) {
    let s = '';
    for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function deB64(s) {
    const bin = atob(s);
    const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return u8;
  }

  /* ---------- fusión de estados ---------- */
  /* Orden y claves canónicos: dos móviles con lo mismo pero en distinto orden (cada uno pone antes lo suyo)
     deben tener la misma huella; si no, cada uno cree que el otro va atrasado y se reenvían el estado sin fin. */
  function canon(v) {
    if (Array.isArray(v)) {
      const a = v.map(canon);
      if (a.length && a.every(x => x && typeof x === 'object' && typeof x.id === 'string')) {
        a.sort((p, q) => (p.id < q.id ? -1 : p.id > q.id ? 1 : 0));
      }
      return a;
    }
    if (v && typeof v === 'object') {
      const o = {};
      for (const k of Object.keys(v).sort()) o[k] = canon(v[k]);
      return o;
    }
    return v;
  }
  function hashEstado(e) {
    // huella barata y estable (sin el mod global)
    const copia = Object.assign({}, e, { mod: 0 });
    const s = JSON.stringify(canon(copia));
    let h = 0;
    for (let i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) | 0; }
    return h + ':' + s.length;
  }

  function fusionar(local, remotoBruto) {
    const remoto = sanearEstado(remotoBruto);
    const res = estadoInicial();

    // lápidas: unión, más nueva gana
    res.borrados = Object.assign({}, local.borrados);
    for (const [id, cuando] of Object.entries(remoto.borrados)) {
      if (!res.borrados[id] || res.borrados[id] < cuando) res.borrados[id] = cuando;
    }
    const borradoDespuesDe = (id, mod) => res.borrados[id] && res.borrados[id] > mod;

    // ajustes: gana el mod más nuevo
    res.ajustes = (remoto.ajustes.mod > local.ajustes.mod) ? remoto.ajustes : local.ajustes;

    const porId = lista => {
      const m = new Map();
      for (const x of lista) m.set(x.id, x);
      return m;
    };
    const fusionaColeccion = (clave, combinar) => {
      const a = porId(local[clave]), b = porId(remoto[clave]);
      const ids = new Set([...a.keys(), ...b.keys()]);
      const salida = [];
      for (const id of ids) {
        const x = a.get(id), y = b.get(id);
        let elegido;
        if (x && y) elegido = combinar ? combinar(x, y) : (y.mod > x.mod ? y : x);
        else elegido = x || y;
        if (!borradoDespuesDe(id, elegido.mod)) salida.push(elegido);
      }
      return salida;
    };

    const fusionaDiccionario = clave => {
      const salida = {};
      const claves = new Set([...Object.keys(local[clave] || {}), ...Object.keys(remoto[clave] || {})]);
      for (const k of claves) {
        const x = (local[clave] || {})[k], y = (remoto[clave] || {})[k];
        const elegido = x && y ? (y.mod > x.mod ? y : x) : (x || y);
        if (!borradoDespuesDe(k, elegido.mod)) salida[k] = elegido;
      }
      return salida;
    };

    res.personas = fusionaColeccion('personas');
    res.grupos = fusionaColeccion('grupos');
    res.gastos = fusionaColeccion('gastos');
    res.pagos = fusionaColeccion('pagos');
    res.recurrentes = fusionaColeccion('recurrentes');
    res.listaCompra = fusionaColeccion('listaCompra');
    res.precios = fusionaColeccion('precios');
    // préstamos: LWW de campos + unión de devoluciones por id (como los aportes de las metas)
    res.prestamos = fusionaColeccion('prestamos', (x, y) => {
      const base = y.mod > x.mod ? Object.assign({}, y) : Object.assign({}, x);
      const ids = new Set();
      base.devoluciones = [];
      for (const d of [...x.devoluciones, ...y.devoluciones]) {
        if (!ids.has(d.id)) { ids.add(d.id); base.devoluciones.push(d); }
      }
      base.devoluciones.sort((p, q) => String(p.creadoEl).localeCompare(String(q.creadoEl)) || String(p.id).localeCompare(String(q.id)));
      return base;
    });
    res.portadasMes = fusionaDiccionario('portadasMes');
    res.mesesLiquidados = fusionaDiccionario('mesesLiquidados');

    // objetivos: LWW de campos + unión de aportes por id. Un "volver a cero"
    // (reinicioEl) descarta los aportes anteriores a él, vengan del móvil que vengan.
    res.objetivos = fusionaColeccion('objetivos', (x, y) => {
      const base = y.mod > x.mod ? Object.assign({}, y) : Object.assign({}, x);
      const reinicio = [x.reinicioEl, y.reinicioEl].filter(Boolean).sort().pop() || null;
      base.reinicioEl = reinicio;
      const ids = new Set();
      base.aportes = [];
      for (const a2 of [...x.aportes, ...y.aportes]) {
        if (reinicio && a2.creadoEl <= reinicio) continue;
        if (!ids.has(a2.id)) { ids.add(a2.id); base.aportes.push(a2); }
      }
      // orden canónico: los dos móviles tienen que acabar con la lista idéntica, si no se reenvían el estado sin fin
      base.aportes.sort((p, q) => String(p.creadoEl).localeCompare(String(q.creadoEl)) || String(p.id).localeCompare(String(q.id)));
      // dos reinicios a la vez de la misma meta lograda son UN solo logro (misma fecha e importe)
      const vistos = new Set();
      const logros = [];
      for (const l of [...(x.logros || []), ...(y.logros || [])].sort((p, q) => String(p.id).localeCompare(String(q.id)))) {
        const k = l.el + '|' + l.importe;
        if (!vistos.has(k)) { vistos.add(k); logros.push(l); }
      }
      logros.sort((p, q) => String(p.el).localeCompare(String(q.el)) || String(p.id).localeCompare(String(q.id)));
      base.logros = logros.slice(-50);
      if (base.completadoEl && reinicio && base.completadoEl <= reinicio) base.completadoEl = null;
      if (base.completadoEl && aportadoMeta(base) < base.meta) base.completadoEl = null;
      if (!base.completadoEl && aportadoMeta(base) >= base.meta) base.completadoEl = ahora();
      return base;
    });

    // retos: LWW de campos + unión de checks por (fecha,miembro)
    res.retos = fusionaColeccion('retos', (x, y) => {
      const base = y.mod > x.mod ? Object.assign({}, y) : Object.assign({}, x);
      const vistos = new Set();
      const checks = [];
      for (const c of [...x.checks, ...y.checks]) {
        const k = c.fecha + '·' + c.miembro;
        if (!vistos.has(k)) { vistos.add(k); checks.push(c); }
      }
      checks.sort((p, q) => p.fecha.localeCompare(q.fecha));
      base.checks = checks.slice(0, 400);
      return base;
    });

    res.mod = local.mod > remoto.mod ? local.mod : remoto.mod;
    return sanearEstado(res);
  }

  function aplicarRemoto(remotoBruto) {
    try {
      const estadoAntes = estado; // referencia al estado local previo, para diff de avisos
      const antes = hashEstado(estadoAntes);
      const remotoSaneado = sanearEstado(remotoBruto);
      const fusionado = fusionar(estadoAntes, remotoBruto);
      const despues = hashEstado(fusionado);
      const hashRemoto = hashEstado(remotoSaneado);
      ultimoHashRecibido = hashRemoto;
      if (despues !== antes) {
        estado = fusionado;
        try { localStorage.setItem(CLAVE, JSON.stringify(estado)); } catch (_) {}
        if (window.NOTIF) {
          try {
            const eventos = window.NOTIF.detectarEventos(estadoAntes, estado, remotoSaneado);
            window.NOTIF.procesarEventosRemotos(eventos);
          } catch (_) {}
        }
        if (typeof render === 'function') render();
      }
      // si tras fusionar tenemos algo que el remoto no tiene, publicamos
      if (despues !== hashRemoto) programarEnvio();
    } catch (_) {}
  }

  /* ---------- publicación ---------- */
  function programarEnvio() {
    if (!disp.sala || SYNC.estado === 'sin-sala') return;
    clearTimeout(timerEnvio);
    timerEnvio = setTimeout(publicar, 900);
  }

  async function publicar() {
    if (!disp.sala || !claveCrypto) return;
    try {
      const sobre = await cifrar({ origen: dispId, enviado: ahora(), estado });
      if (window.__firebase) {
        const db = window.__firebase.db;
        await db.collection('salas').doc(disp.sala).set({ datos: sobre, mod: estado.mod });
      } else {
        for (const c of clientes) {
          if (c.connected) c.publish(topic(), sobre, { retain: true, qos: 0 });
        }
      }
    } catch (_) {}
  }

  const topic = () => 'koaplit/v2/' + disp.sala;

  /* ---------- conexión ---------- */
  function ponerEstado(s) {
    SYNC.estado = s;
    const el = document.getElementById('syncStatus');
    if (!el) return;
    el.classList.remove('verde', 'amarillo', 'rojo');
    if (s === 'conectado') { el.hidden = false; el.classList.add('verde'); el.title = t('sincronizado'); }
    else if (s === 'conectando') { el.hidden = false; el.classList.add('amarillo'); el.title = t('conectando'); }
    else if (s === 'desconectado') { el.hidden = false; el.classList.add('rojo'); el.title = t('sinConexion'); }
    else { el.hidden = true; el.title = ''; } // sin sala: nada que sincronizar, ocultamos el punto
  }

  async function conectar(codigo) {
    desconectar();
    disp.sala = codigo;
    guardarDisp();
    ponerEstado('conectando');
    claveCrypto = await derivarClave(codigo);

    if (window.__firebase) {
      const db = window.__firebase.db;
      fsUnsub = db.collection('salas').doc(codigo).onSnapshot(async snap => {
        ponerEstado('conectado');
        const d = snap.data();
        if (d && d.datos) {
          try {
            const sobre = await descifrar(d.datos);
            if (sobre.origen !== dispId) aplicarRemoto(sobre.estado);
          } catch (_) {}
        }
      }, () => ponerEstado('desconectado'));
      programarEnvio();
      return;
    }

    if (!window.mqtt) { ponerEstado('desconectado'); return; }
    // Nos conectamos a TODOS los servidores a la vez: antes cada móvil elegía uno
    // por su cuenta y, si uno saltaba a otro, dejaban de verse. Fusionar es
    // idempotente, así que recibir el mismo estado por varios sitios no molesta.
    const lista = BROKERS.map(url => {
      const c = window.mqtt.connect(url, {
        clientId: 'koaplit_' + dispId + '_' + Math.random().toString(16).slice(2, 8),
        clean: true, connectTimeout: 8000, reconnectPeriod: 4000, keepalive: 45
      });
      c.__fallo = false;
      c.on('connect', () => {
        if (clientes.indexOf(c) < 0) return;
        c.__fallo = false;
        c.subscribe(topic(), { qos: 0 });
        evaluarConexion();
        programarEnvio();
      });
      c.on('message', async (top, mensaje) => {
        if (clientes.indexOf(c) < 0 || top !== topic()) return;
        try {
          const sobre = await descifrar(mensaje.toString());
          if (sobre.origen !== dispId) aplicarRemoto(sobre.estado);
        } catch (_) {}
      });
      const caido = () => {
        if (clientes.indexOf(c) < 0) return;
        c.__fallo = true;
        evaluarConexion();
      };
      c.on('close', caido);
      c.on('offline', caido);
      c.on('error', caido);
      return c;
    });
    clientes = lista;
  }

  // verde si al menos un servidor responde; rojo solo si fallan todos
  function evaluarConexion() {
    if (!disp.sala) return;
    if (clientes.some(c => c.connected)) ponerEstado('conectado');
    else if (clientes.length && clientes.every(c => c.__fallo)) ponerEstado('desconectado');
    else ponerEstado('conectando');
  }

  function desconectar() {
    const viejos = clientes; clientes = [];
    for (const c of viejos) { try { c.end(true); } catch (_) {} }
    if (fsUnsub) { try { fsUnsub(); } catch (_) {} fsUnsub = null; }
  }

  /* ---------- API pública ---------- */
  async function crearSala() {
    const codigo = codigoNuevo();
    await conectar(codigo);
    return codigo;
  }
  async function unirseSala(codigoBruto) {
    const codigo = normalizarCodigo(codigoBruto);
    if (codigo.length !== 6) return null;
    await conectar(codigo);
    return codigo;
  }
  function salirSala() {
    desconectar();
    disp.sala = null;
    guardarDisp();
    ponerEstado('sin-sala');
  }
  // Los móviles duermen los sockets al bloquear la pantalla: al volver, o cada
  // 30 s con la app abierta, republicamos para que el otro móvil nos vea.
  function alVolver() { if (disp.sala) programarEnvio(); }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') alVolver();
  });
  window.addEventListener('online', alVolver);
  setInterval(() => { if (document.visibilityState === 'visible') alVolver(); }, 30000);

  function iniciar() {
    if (disp.sala) conectar(disp.sala);
    else ponerEstado('sin-sala');
  }
})();
