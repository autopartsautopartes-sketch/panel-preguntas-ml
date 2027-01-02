// Publicador masivo: una "fila" por cuenta corriendo en paralelo. Retoma solo (no duplica) con /api/pub/lote/hechos.
window.PUBLICADOR = (() => {
  const post = (u, b) => fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(r => r.json());
  const esperar = ms => new Promise(r => setTimeout(r, ms));
  const REF_STOCK = { ANTO: 'MLA2104884620' };
  const TOPE = 9400;   // margen bajo el límite de 9.500 (cuenta también lo creado a mano o por otras herramientas solo si pasa por acá)
  async function contarHoy(dia) { const t = await (await fetch('/api/pub/lote/listados.csv?dia=' + dia)).text(); const o = {};
    for (const l of t.split('\n').slice(1)) { const cu = (l.split(';')[0] || '').replace(/"/g, ''); if (cu) o[cu] = (o[cu] || 0) + 1 } return o }
  const E = { hoy: {}, corriendo: false, parar: false, hechos: {}, ok: {}, err: {}, ultimo: {}, inicio: null };
  async function fotos(x, n) {   // solo la principal se aloja en el panel; el resto son las fotos originales y las placas
    const d = Object.assign({ delantero: x.del, cuenta: x.cu }, x.info);
    const main = await FOTOSML.subir(await FOTOSML.info(x.prod[0], x.otroFoto ? x.otroFoto[0] : null, d), 'L_' + n + '_0');
    let lad = []; try { const low = String(x.titulo || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); const pz = FOTOSML.piezaDe(low);
      let L = x.juego || /izquierd.*derech|derech.*izquierd|ambos lados/.test(low) ? null : /derech|acompan/.test(low) ? 'D' : /izquierd|conductor/.test(low) ? 'I' : null;
      if (pz || L) { const dl = /delanter/.test(low), tr = /traser/.test(low); const pos = pz === 'puerta' ? 'PUERTA' + (dl ? ' DELANTERA' : tr ? ' TRASERA' : '') : dl ? 'DELANTERO' : tr ? 'TRASERO' : '';
        const prod = ((x.info && (x.info.t1 + ' ' + (x.info.t2 || ''))) || '').trim() || low.split(' ').slice(0, 3).join(' ');
        lad = [await FOTOSML.subir(await FOTOSML.lado({ cuenta: x.cu, lado: L, pos, pieza: pz, trasera: tr, prod }), 'L_' + n + '_lado')] } } catch (e) { }
    return [main].concat(lad, x.juego ? x.prod : x.prod.slice(1)).slice(0, 12 - (x.placas || []).length).concat(x.placas || []).map(u => String(u).startsWith('/') ? location.origin + u : u);
  }
  const CATS = {};
  async function atributosCat(cu, cat) {
    if (CATS[cat]) return CATS[cat];
    try { const d = await post('/api/pub/ml', { cuenta: cu, paths: ['/categories/' + cat + '/attributes'] }); CATS[cat] = ((d.out && d.out[0] && d.out[0].r) || []).map(a => ({ id: a.id, name: a.name, value_type: a.value_type, values: (a.values || []).map(v => ({ id: v.id, name: v.name })) })) } catch (e) { CATS[cat] = [] }
    return CATS[cat];
  }
  async function una(x, key, n) {
    { const ov = (window.FOTO_OV || {})[x.cod]; if (ov && ov.length) x = Object.assign({}, x, { prod: ov }) }   // fotos propias cuando la de Cromosol no existe
    const r = { key, cu: x.cu, cod: x.cod, codigo: x.listado.codigo, proveedor: x.listado.proveedor, tipo: x.tipo === 'P' ? (x.juego ? 'Juego 3 cuotas' : '3 cuotas') : (x.juego ? 'Juego clásica' : 'Clásica'), titulo: x.titulo, sin_stock: x.sin_stock };
    try {
      const item = Object.assign({}, x.item, { pictures: (await fotos(x, n)).map(u => ({ source: u })) });
      if (!item.category_id) { try { const d = await post('/api/pub/ml', { cuenta: x.cu, paths: ['/sites/MLA/domain_discovery/search?limit=1&q=' + encodeURIComponent(x.titulo)] }); const z = (d.out && d.out[0] && d.out[0].r) || []; item.category_id = z[0] && z[0].category_id; r.categoria = item.category_id } catch (e) { } if (!item.category_id) { r.error = 'sin categoría'; return r } }
      let c;
      for (let k = 0; k < 4; k++) { c = await post('/api/items/crear', { cuenta: x.cu, item, descripcion: x.desc, flex: false, aplicar: true }); if (c.id || !/429|too many|timeout|ECONN|502|503/i.test(String(c.error))) break; await esperar(20000 * (k + 1)) }
      if (!(c.id || (c.item && c.item.id))) {   // arreglos automáticos según lo que pide ML, y un reintento
        const er = String(c.error || ''); const faltan = new Set(); let cambio = false;
        for (const m of er.matchAll(/attributes \[([A-Z_,]+)\] are required/g)) m[1].split(',').forEach(a => faltan.add(a));
        const NOMB = { 'Modelo': 'MODEL', 'Marca': 'BRAND', 'Tipo de vehículo': 'VEHICLE_TYPE' };
        for (const m of er.matchAll(/El campo \\?"([^"\\]+)\\?" es obligatorio/g)) if (NOMB[m[1]]) faltan.add(NOMB[m[1]]);
        const modelo = String((x.info && x.info.marca) || '').split(' ').slice(1).join(' ') || String((x.info && x.info.marca) || '') || x.cod;
        const pos = /tras/i.test(x.titulo) ? 'Trasero' : /del/i.test(x.titulo) ? 'Delantero' : null;
        const DEF = { VALUE_ADDED_TAX: '21 %', IMPORT_DUTY: '0 %', IS_COMPLETE_SET: 'No', MODEL: modelo, BRAND: 'Genérica', VEHICLE_TYPE: 'Auto/Camioneta', VEHICLE_PLACEMENT_SITE: pos };
        for (const m of er.matchAll(/\[([A-Z_,\s]+)\] (?:are|is) (?:conditionally )?required/g)) m[1].split(',').map(a => a.trim()).filter(Boolean).forEach(a => faltan.add(a));
        for (const a of faltan) if (DEF[a] && !item.attributes.some(z => z.id === a)) { item.attributes.push({ id: a, value_name: DEF[a] }); cambio = true }
        // lo que falta y no tiene valor fijo: se busca en la ficha de la categoría (valor que aparezca en el título, si no el más común)
        const nombres = [...er.matchAll(/El campo \\?['"]([^'"\\]+)\\?['"] es obligatorio/g)].map(m => m[1]);
        const resto = [...faltan].filter(a => !item.attributes.some(z => z.id === a));
        if ((resto.length || nombres.length) && item.category_id) {
          const A = await atributosCat(x.cu, item.category_id); const sinTilde = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
          const tit = sinTilde(x.titulo + ' ' + ((x.info && x.info.desc) || ''));
          const defs = A.filter(a => resto.includes(a.id) || nombres.some(n => sinTilde(n) === sinTilde(a.name)));
          for (const a of defs) {
            if (item.attributes.some(z => z.id === a.id)) continue; const vs = a.values || [];
            let v = vs.find(z => { const w = sinTilde(z.name); return w.length > 2 && (tit.includes(w) || (w.length > 5 && tit.includes(w.slice(0, 5)))) });
            if (!v && vs.length === 2 && vs.some(z => /^no$/i.test(z.name))) v = vs.find(z => /^no$/i.test(z.name));
            if (!v && a.id === 'MATERIAL') v = vs.find(z => /pl[aá]stico/i.test(z.name));
            if (!v) v = vs[0];
            if (v) { item.attributes.push({ id: a.id, value_id: v.id, value_name: v.name }); cambio = true; faltan.add(a.id) }
            else if (a.value_type === 'string') { item.attributes.push({ id: a.id, value_name: 'Genérico' }); cambio = true; faltan.add(a.id) }
          }
        }
        if (/condition mapping/i.test(er)) { item.attributes = item.attributes.filter(z => z.id !== 'ITEM_CONDITION').concat([{ id: 'ITEM_CONDITION', value_id: '2230284', value_name: 'Nuevo' }]); item.condition = 'new'; cambio = true }
        if (/\[available_quantity\]/.test(er) && !('available_quantity' in item)) { item.available_quantity = x.sin_stock ? 1 : 20; cambio = true }
        if (/multi warehouse/i.test(er) && 'available_quantity' in item) { delete item.available_quantity; cambio = true }
        if (/Oops|internal_error|timeout/i.test(er)) cambio = true;
        if (cambio) { await esperar(1500); c = await post('/api/items/crear', { cuenta: x.cu, item, descripcion: x.desc, flex: false, aplicar: true }); r.arreglado = [...faltan].join(',') || 'reintento' }
        if (cambio && !(c.id || (c.item && c.item.id)) && /\[available_quantity\]/.test(String(c.error)) && !('available_quantity' in item)) { item.available_quantity = x.sin_stock ? 1 : 20; await esperar(1500); c = await post('/api/items/crear', { cuenta: x.cu, item, descripcion: x.desc, flex: false, aplicar: true }) }
      }
      if (!(c.id || (c.item && c.item.id)) && /\[BRAND\] are required/.test(String(c.error))) {   // la ficha de Cromosol no trae fabricante: marca genérica
        item.attributes = item.attributes.filter(a => a.id !== 'BRAND').concat([{ id: 'BRAND', value_name: 'Genérica' }]); r.marca_generica = true;
        c = await post('/api/items/crear', { cuenta: x.cu, item, descripcion: x.desc, flex: false, aplicar: true }) }
      if (!(c.id || (c.item && c.item.id))) {   // ML pide atributos obligatorios que la ficha no trae: se completan (marca genérica, valor que coincida con el título o el primero)
        const m = String(c.error || '').match(/attributes \[([A-Z_,\s]+)\] (?:are|is) required/);
        if (m) { const defs = await atributosCat(x.cu, item.category_id); const T = String(item.title || item.family_name || '').toLowerCase(); let cambio = false;
          for (const id of m[1].split(',').map(z => z.trim())) { if (item.attributes.some(a => a.id === id)) continue; const d = defs.find(a => a.id === id);
            if (id === 'BRAND') { item.attributes.push({ id, value_name: 'Genérica' }); cambio = true; continue }
            if (d && d.values && d.values.length) { const v = d.values.find(v => T.includes(String(v.name).toLowerCase())) || d.values[0]; item.attributes.push({ id, value_id: v.id }); cambio = true }
            else if (d) { item.attributes.push({ id, value_name: id === 'MATERIAL' ? 'Plástico' : 'Genérico' }); cambio = true } }
          if (cambio) { await esperar(1200); c = await post('/api/items/crear', { cuenta: x.cu, item, descripcion: x.desc, flex: false, aplicar: true }) } }
      }
      r.id = c.id || (c.item && c.item.id);
      if (!r.id) { r.error = String(c.error || JSON.stringify(c)).slice(0, 400); return r }
      if (x.veh && x.veh.length) { try { const k = await post('/api/compat/cargar', { aplicar: true, items: [{ id: r.id, productos: x.veh }] }); const z = (k.resultados || [])[0] || {}; r.compat = z.despues || z.error || z.estado } catch (e) { r.compat = 'error' } }
      if (REF_STOCK[x.cu] && !x.sin_stock) { try { const s = await post('/api/pub/stock', { ids: [r.id], qty: 20, confirmar: true, activar: true, ref: REF_STOCK[x.cu] }); r.stock = (s.resultados[0] || {}).stock } catch (e) { r.stock = 'error' } }
      if (x.sin_stock && !REF_STOCK[x.cu]) { try { await post('/api/pub/pausar', { ids: [r.id], confirmar: true }); r.pausada = true } catch (e) { r.pausada = 'error' } }
    } catch (e) { r.error = String(e && e.message || e).slice(0, 300) }
    return r;
  }
  async function cuenta(cu, nLotes, pref) {
    E.ok[cu] = E.ok[cu] || 0; E.err[cu] = E.err[cu] || 0;
    for (let l = 0; l < nLotes && !E.parar; l++) {
      const nombre = (pref ? pref + '_' : '') + cu + '_' + String(l).padStart(3, '0'); let lote;
      for (let t = 0; t < 12 && !lote; t++) {   // si el panel se está reiniciando, espera y reintenta (antes salteaba el lote entero)
        try { const r = await fetch('/api/pub/lote?n=' + nombre); if (r.status === 404) break; lote = await r.json(); if (!Array.isArray(lote)) lote = null } catch (e) { }
        if (!lote) { E.ultimo[cu] = 'esperando para leer ' + nombre; await esperar(20000) }
      }
      if (!lote) { E.ultimo[cu] = 'no pude leer ' + nombre; continue }
      for (let i = 0; i < lote.length && !E.parar; i++) {
        const key = nombre + '|' + i; if (E.hechos[key] || (E.errados[key] && !E.reintentar)) continue; if ((window.PUB_SALTAR || []).includes(lote[i].cod)) continue;
        const hoy = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);   // tope de Mercado Libre: 9.500 por cuenta por día (hora Argentina)
        if (E.diaTope !== hoy) { E.diaTope = hoy; E.hoy = await contarHoy(hoy) }
        while ((E.hoy[cu] || 0) >= TOPE && !E.parar) { E.ultimo[cu] = 'tope diario alcanzado (' + TOPE + '), espero al día siguiente'; await esperar(10 * 60e3);
          const h2 = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10); if (h2 !== E.diaTope) { E.diaTope = h2; E.hoy = await contarHoy(h2) } }
        const r = await una(lote[i], key, nombre + '_' + i);
        try { await post('/api/pub/lote/resultado', r) } catch (e) { }
        if (r.id) { E.ok[cu]++; E.hechos[key] = r.id; E.hoy[cu] = (E.hoy[cu] || 0) + 1; E.seguidos = 0 } else { E.err[cu]++; E.seguidos = (E.seguidos || 0) + 1; if (E.seguidos > 25) { E.motivo = 'pausa de 5 min por errores seguidos (' + String(r.error).slice(0, 120) + ')'; E.seguidos = 0; E.pausas = (E.pausas || 0) + 1; if (E.pausas > 20) { E.parar = true; E.motivo = 'frenado: demasiados errores' } else await esperar(5 * 60e3) } }
        E.ultimo[cu] = nombre + ' #' + i + ' ' + (r.id || ('ERROR ' + r.error));
      }
    }
    E.ultimo[cu] = (E.ultimo[cu] || '') + ' | FIN';
  }
  async function iniciar(cuentas, pref) {
    if (E.corriendo) return 'ya está corriendo';
    E.corriendo = true; E.parar = false; E.motivo = null; E.seguidos = 0; E.inicio = Date.now(); E.ok = {}; E.err = {};
    E.hechos = Object.assign(await (await fetch('/api/pub/lote/hechos')).json(), window.HECHOS_EXTRA || {});
    E.errados = pref ? await (await fetch('/api/pub/lote/errores?pref=' + pref)).json() : {}; E.reintentar = !!window.PUB_REINTENTAR;
    const res = await (await fetch('/api/atributos/archivo?n=lotes_resumen' + (pref ? '_' + pref : ''))).json();
    const limpiar = setInterval(() => post('/api/pub/img/limpiar', { minutos: 12 }).then(j => E.disco = j).catch(() => { }), 2 * 60e3);
    await Promise.all((cuentas || Object.keys(res)).map(cu => cuenta(cu, res[cu], pref)));
    clearInterval(limpiar); E.corriendo = false; return 'terminado';
  }
  function estado() { const min = E.inicio ? (Date.now() - E.inicio) / 60e3 : 0, tot = Object.values(E.ok).reduce((a, b) => a + b, 0);
    return { hoy: E.hoy, motivo: E.motivo, corriendo: E.corriendo, ok: E.ok, errores: E.err, por_minuto: min ? Math.round(tot / min * 10) / 10 : 0, ultimo: E.ultimo, disco: E.disco } }
  return { iniciar, estado, parar: () => { E.parar = true }, E };
})();
'ok'
