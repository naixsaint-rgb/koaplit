/* ============================================================
   KOAPLIT — lectura de tickets y facturas (OCR en el móvil)
   Tesseract.js servido en local (vendor/) — nada sale del
   dispositivo. Carga perezosa: solo al escanear el primero.
   ============================================================ */
'use strict';

(function () {
  let workerPromesa = null;
  let progresoActual = null; // callback de la lectura en curso

  function cargarScript(src) {
    return new Promise((ok, ko) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = ok;
      s.onerror = ko;
      document.head.appendChild(s);
    });
  }

  async function obtenerWorker() {
    if (!workerPromesa) {
      workerPromesa = (async () => {
        if (!window.Tesseract) await cargarScript('vendor/tesseract/tesseract.min.js');
        const worker = await window.Tesseract.createWorker('spa', 1, {
          workerPath: 'vendor/tesseract/worker.min.js',
          corePath: 'vendor/tesseract/tesseract-core-simd.wasm.js',
          langPath: 'vendor/tesseract/tessdata',
          gzip: true,
          logger: m => {
            if (m.status === 'recognizing text' && progresoActual) progresoActual(Math.round(m.progress * 100));
          }
        });
        return worker;
      })();
      workerPromesa.catch(() => { workerPromesa = null; });
    }
    return workerPromesa;
  }

  /* reduce la foto para acelerar el OCR */
  function prepararImagen(archivo) {
    return new Promise((ok, ko) => {
      const url = URL.createObjectURL(archivo);
      const img = new Image();
      img.onload = () => {
        const MAX = 1600;
        let { width: w, height: h } = img;
        if (Math.max(w, h) > MAX) {
          const f = MAX / Math.max(w, h);
          w = Math.round(w * f); h = Math.round(h * f);
        }
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const ctx = c.getContext('2d');
        // escala de grises + contraste ligero: mejora el OCR de tickets
        ctx.filter = 'grayscale(1) contrast(1.25)';
        ctx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        ok(c);
      };
      img.onerror = () => { URL.revokeObjectURL(url); ko(new Error('imagen')); };
      img.src = url;
    });
  }

  /* extrae líneas con importe y el total del texto OCR */
  function analizarTexto(texto, moneda) {
    const lineas = [];
    let total = null, fecha = null;
    const reImporte = /(\d{1,5}[.,]\d{2})(?!\d)/g;
    const reTotal = /(total|importe|a\s*pagar|suma|amount|totale|gesamt)/i;
    const reDescartar = /\b(cambio|entregado|efectivo|iva|tarjeta|cash|change)\b|devoluci/i; // «iva» solo como palabra: OLIVA no
    // descuentos y promociones: restan, no son un precio de producto
    const reDescuento = /\b(dto|dcto|descuento|promo|promocion|ahorro|cupon|bonificacion|rebaja)\b|(^|\s)[-\u2212]\d{1,5}[.,]\d{2}|\d[.,]\d{2}-(\s|$)/i;

    for (const cruda of texto.split(/\n/)) {
      const linea = cruda.trim();
      if (!linea) continue;
      if (!fecha) {
        const f = /(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/.exec(linea);
        if (f) {
          let año = f[3].length === 2 ? '20' + f[3] : f[3];
          const d = +f[1], m = +f[2];
          if (m >= 1 && m <= 12 && d >= 1 && d <= 31 && +año >= 2000 && +año <= 2100) {
            fecha = año + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
          }
        }
      }
      const importes = [...linea.matchAll(reImporte)].map(m2 => m2[1]);
      if (!importes.length) continue;
      const bruto = importes[importes.length - 1];
      const minor = parseImporteMon(bruto, moneda);
      if (minor == null || minor <= 0 || minor > 100000000) continue;
      if (reDescuento.test(linea.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))) continue;

      if (reTotal.test(linea) && !reDescartar.test(linea)) {
        if (total == null || minor > total) total = minor;
        continue;
      }
      if (reDescartar.test(linea)) continue;
      const desc = linea.replace(reImporte, '').replace(/[€$*·:_|-]+/g, ' ').replace(/\s+/g, ' ').trim();
      if (desc.length >= 2 && !/^\d+$/.test(desc)) {
        const item = { desc: desc.slice(0, 40), importe: minor };
        // «2 LECHE 0,89 1,78»: el último importe es el total de la línea; el anterior, el precio por unidad (o por kilo)
        if (importes.length >= 2) {
          const u = parseImporteMon(importes[importes.length - 2], moneda);
          if (u > 0 && u <= minor) {
            item.unit = u;
            if (/\bkg\b|\/\s*kg|\bkilo/i.test(linea)) item.peso = true;
          }
        }
        lineas.push(item);
      }
    }
    // sin "TOTAL" explícito: el importe más alto suele ser el total
    if (total == null && lineas.length) {
      total = Math.max(...lineas.map(l => l.importe));
    }
    return { total, fecha, lineas: lineas.slice(0, 40) };
  }

  /* ---------- capturas de la app de la tarjeta (listado de movimientos) ---------- */

  /* captura de pantalla: se deja a tamaño real (el texto ya es nítido) y, si la app
     está en modo oscuro, se invierte a texto oscuro sobre fondo claro. Se hace a mano
     píxel a píxel para que funcione también donde canvas no admite filtros (Safari). */
  function prepararCaptura(archivo) {
    return new Promise((ok, ko) => {
      const url = URL.createObjectURL(archivo);
      const img = new Image();
      img.onload = () => {
        const MAX = 3200, MIN = 1500;
        let { width: w, height: h } = img;
        let escala = 1;
        if (Math.max(w, h) > MAX) escala = MAX / Math.max(w, h);
        // ampliar las capturas pequeñas (la app de la tarjeta o el envío encogen la imagen y
        // la coma de «2,80» desaparece): con más píxeles el OCR la conserva mejor
        else if (Math.max(w, h) < MIN) escala = Math.min(2.4, MIN / Math.max(w, h));
        w = Math.round(w * escala); h = Math.round(h * escala);
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        const px = ctx.getImageData(0, 0, w, h);
        const d = px.data;
        let suma = 0, n = 0;
        for (let i = 0; i < d.length; i += 4 * 97) { suma += d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114; n++; }
        const oscura = n && suma / n < 128;
        for (let i = 0; i < d.length; i += 4) {
          let l = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
          if (oscura) l = 255 - l;
          l = Math.max(0, Math.min(255, (l - 128) * 1.25 + 128));
          d[i] = d[i + 1] = d[i + 2] = l;
        }
        ctx.putImageData(px, 0, 0);
        ok(c);
      };
      img.onerror = () => { URL.revokeObjectURL(url); ko(new Error('imagen')); };
      img.src = url;
    });
  }

  const MESES_TXT = {
    ene: 1, jan: 1, feb: 2, mar: 3, abr: 4, apr: 4, may: 5, jun: 6, jul: 7, ago: 8, aug: 8,
    sep: 9, set: 9, oct: 10, nov: 11, dic: 12, dec: 12
  };
  const sinTildes = x => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const iso2 = (a, m, d) => a + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');

  /* una fecha con día y mes (y año opcional) → ISO; sin año, el más reciente que no sea futuro */
  function fechaDeParte(d, m, a, hoy) {
    d = +d; m = +m;
    if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
    let anio;
    if (a != null && a !== '') {
      anio = String(a).length === 2 ? 2000 + +a : +a;
      if (anio < 2000 || anio > 2100) return null;
    } else {
      anio = +hoy.slice(0, 4);
      if (iso2(anio, m, d) > hoy) anio--;
    }
    const f = iso2(anio, m, d);
    const prueba = new Date(anio, m - 1, d);
    return prueba.getMonth() === m - 1 && prueba.getDate() === d ? f : null;
  }

  function restarDias(iso, n) {
    const [a, m, d] = iso.split('-').map(Number);
    const x = new Date(a, m - 1, d - n);
    return iso2(x.getFullYear(), x.getMonth() + 1, x.getDate());
  }

  /* busca una fecha dentro de una línea; devuelve { fecha, resto } o null */
  function extraerFecha(linea, hoy) {
    // (sin «lookbehind»: Safari antiguo no lo entiende y rompería todo el fichero)
    let m = /(^|[^\d,])(\d{1,2})\s*[\/-]\s*(\d{1,2})(?:\s*[\/-]\s*(\d{2,4}))?(?![\d,])/.exec(linea)
      || /(^|[^\d,])(\d{1,2})\.(\d{1,2})\.(\d{2,4})(?![\d,])/.exec(linea);
    if (m) {
      const f = fechaDeParte(m[2], m[3], m[4], hoy);
      if (f) return { fecha: f, resto: linea.replace(m[0], m[1] + ' ') };
    }
    const re = /(^|[^\d])(\d{1,2})\s*(?:de\s+)?([A-Za-zÀ-ÿ]{3,10})\.?(?:\s*(?:de\s+)?(\d{4}))?(?!\d)/g;
    for (const t2 of linea.matchAll(re)) {
      const mes = MESES_TXT[sinTildes(t2[3].toLowerCase()).slice(0, 3)];
      if (!mes) continue;
      const f = fechaDeParte(t2[2], mes, t2[4], hoy);
      if (f) return { fecha: f, resto: linea.replace(t2[0], t2[1] + ' ') };
    }
    const rel = /\b(hoy|ayer|today|yesterday)\b/i.exec(linea);
    if (rel) {
      const f = /^(hoy|today)$/i.test(rel[1]) ? hoy : restarDias(hoy, 1);
      return { fecha: f, resto: linea.replace(rel[0], ' ') };
    }
    return null;
  }

  const SIGNO = '[-+\u2212\u2013\u2014]';
  const NUM = '(\\d[\\d.,\\u00a0\\u202f]*?\\d|\\d)';
  // importe con el símbolo de moneda DETRÁS: lo más fiable en una app de tarjeta (acepta enteros «50 €»)
  const RE_CON_SIMBOLO = new RegExp(`(${SIGNO}?)\\s*${NUM}\\s*(?:€|eur\\b|euros?\\b|\\$|£)`, 'gi');
  // símbolo DELANTE del número: «€3,40», «-€50» (algunas apps lo ponen así). Número ávido: no hay
  // símbolo detrás que lo cierre, así que debe tomar todas las cifras («3,40», no «3,4»).
  const RE_SIMBOLO_ANTES = new RegExp(`(?:€|\\$|£)\\s*(${SIGNO}?)\\s*(\\d[\\d.,\\u00a0\\u202f]*\\d|\\d)`, 'gi');
  // respaldo: importe con 2 decimales aunque no haya símbolo (algunos listados)
  const RE_DECIMAL = new RegExp(`(${SIGNO}?)\\s*(\\d{1,3}(?:[.\\u00a0\\u202f]\\d{3})+[.,]\\d{2}|\\d+[.,]\\d{2})(?!\\d)`, 'g');
  const RE_NO_MOVIMIENTO = /\b(saldo|balance|disponible|l[ií]mite|total|resumen|dispuesto|gastado|este mes|pendiente de|ingresos del|gastos del|movimientos)\b/i;
  const RE_INGRESO = /\b(n[oó]mina|abono|ingreso|reembolso|devoluci[oó]n|transferencia recibida|recibido)\b/i;
  // traspasos entre cuentas PROPIAS: no son un gasto compartido (el «+» se pierde a veces en la foto).
  // Solo señales específicas: una «transferencia» o «tarjeta» sueltas pueden ser un gasto real, no un traspaso.
  const RE_TRASPASO = /[\u2192\u2794\u27a4\u279c]|(^|\s)>(\s|$)|\btraspaso\b|\bentre cuentas\b/i;

  /* importe europeo de una cadena a céntimos: «1.234,56»→123456, «4,760»→476 (decimal con ruido),
     «1.234»→123400 (miles), «150»→15000, «2, 98»→298. El punto con 3 cifras es miles; la coma, decimales. */
  function valorEuropeo(bruto, factor) {
    const s = String(bruto).replace(/[\s\u00a0\u202f]/g, '');
    if (!/\d/.test(s)) return null;
    const m = s.match(/[.,](\d+)$/);
    if (!m) { const n = parseInt(s.replace(/[.,]/g, ''), 10); return isFinite(n) ? n * factor : null; }
    const sep = s.charAt(s.length - m[0].length);
    const tail = m[1];
    const ent = s.slice(0, s.length - m[0].length).replace(/[.,]/g, '') || '0';
    if (tail.length === 3 && sep === '.') { const n = parseInt(ent + tail, 10); return isFinite(n) ? n * factor : null; }
    const cent = tail.length === 1 ? parseInt(tail, 10) * 10 : parseInt(tail.slice(0, 2), 10);
    const n = parseInt(ent, 10);
    return isFinite(n) ? n * factor + Math.round(cent / 100 * factor) : null;
  }

  /* limpia el nombre del comercio: quita la basura del logo al principio («S Suma»→«Suma»,
     «(a) Mercadona»→«Mercadona») y los tokens repetidos seguidos. */
  function limpiarComercio(desc) {
    let toks = desc.replace(/[€$£*·:_|]+/g, ' ').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
    while (toks.length > 1) {
      const t = toks[0].replace(/[^A-Za-zÀ-ÿ0-9]/g, '');
      const quedaReal = toks.slice(1).some(x => /[A-Za-zÀ-ÿ]{3,}/.test(x));
      // quita una letra suelta o un token sin letras (basura del logo), pero conserva palabras reales
      // de 2 letras («Go Fit», «La Tagliatella», «Oh My Cut»)
      if (quedaReal && (t.length <= 1 || !/[A-Za-zÀ-ÿ]/.test(toks[0]))) toks.shift();
      else break;
    }
    const salida = [];
    for (const w of toks) if (salida[salida.length - 1] !== w) salida.push(w); // «Plenergy Plenergy»→«Plenergy»
    return salida.join(' ').replace(/^[\s\-\u2013\u2014+.,]+|[\s\-\u2013\u2014+.,]+$/g, '').trim();
  }

  /* texto OCR del listado de movimientos → [{ desc, importe (céntimos), fecha|null, ingreso }]
     Las cabeceras de fecha («12 octubre», «Hoy») valen para los movimientos que siguen. */
  function analizarMovimientos(texto, moneda, hoy) {
    if (!hoy) {
      const d0 = new Date();
      hoy = iso2(d0.getFullYear(), d0.getMonth() + 1, d0.getDate());
    }
    const factor = typeof factorMoneda === 'function' ? factorMoneda(moneda) : 100;
    const movs = [];
    let fechaActual = null;
    let descPendiente = null;

    for (const cruda of String(texto).split(/\n/)) {
      let linea = cruda.replace(/[|_]/g, ' ').replace(/[ \t]+/g, ' ').trim();
      if (!linea) continue;
      linea = linea.replace(/([.,])\s+(?=\d{2}(?!\d))/g, '$1'); // «2, 98 €» → «2,98 €» (espacio que mete el OCR)

      const f = extraerFecha(linea, hoy);
      let fechaLinea = null;
      if (f) { fechaLinea = f.fecha; linea = f.resto.replace(/\s+/g, ' ').trim(); }

      let importes = [...linea.matchAll(RE_CON_SIMBOLO)];
      if (!importes.length) importes = [...linea.matchAll(RE_SIMBOLO_ANTES)];
      if (!importes.length) importes = [...linea.matchAll(RE_DECIMAL)];
      if (!importes.length) {
        // sin importe: cabecera de fecha, o nombre del comercio con el importe en otra línea
        if (fechaLinea && !/[A-Za-zÀ-ÿ]{3,}/.test(linea)) fechaActual = fechaLinea;
        else if (/[A-Za-zÀ-ÿ]{3,}/.test(linea)) {
          if (fechaLinea) fechaActual = fechaLinea;
          descPendiente = linea;
        }
        continue;
      }

      const im = importes[importes.length - 1];
      const importe = valorEuropeo(im[2], factor);
      if (!(importe > 0) || importe > 100000000) continue;
      // importe sin decimales: puede ser real («50 €») o una coma perdida por la foto («7,14»→«714»);
      // se marca como dudoso para que en la revisión no entre solo y se vea de otro color
      const entero = !/[.,]/.test(im[2]);

      // la descripción es la línea sin el importe
      let desc = limpiarComercio((linea.slice(0, im.index) + ' ' + linea.slice(im.index + im[0].length)));
      if (desc.length < 2 && descPendiente) desc = limpiarComercio(descPendiente);
      descPendiente = null;
      if (desc.length < 2 || /^\d+$/.test(desc) || RE_NO_MOVIMIENTO.test(desc)) continue;

      const signo = im[1];
      const ingreso = signo === '+' || (!signo && RE_INGRESO.test(desc)) || RE_TRASPASO.test(desc);
      movs.push({ desc: desc.slice(0, 60), importe, fecha: fechaLinea || fechaActual, ingreso, entero });
      if (movs.length >= 200) break;
    }
    return movs;
  }

  window.OCR = {
    async leerTicket(archivo, moneda, onProgreso) {
      const worker = await obtenerWorker();
      progresoActual = onProgreso || null;
      const canvas = await prepararImagen(archivo);
      const { data } = await worker.recognize(canvas);
      const res = analizarTexto(data.text || '', moneda);
      // la cadena suele salir en la cabecera; si no, en cualquier parte del ticket
      const txt = data.text || '';
      res.tienda = typeof detectarCadena === 'function'
        ? (detectarCadena(txt.split('\n').slice(0, 12).join('\n')) || detectarCadena(txt)) : '';
      return res;
    },
    async leerMovimientos(archivo, moneda, onProgreso) {
      const worker = await obtenerWorker();
      progresoActual = onProgreso || null;
      const canvas = await prepararCaptura(archivo);
      const { data } = await worker.recognize(canvas);
      return { texto: data.text || '', movimientos: analizarMovimientos(data.text || '', moneda) };
    },
    analizarMovimientos,
    analizarTicket: analizarTexto
  };
})();
