// Publicador masivo: una "fila" por cuenta corriendo en paralelo. Retoma solo (no duplica) con /api/pub/lote/hechos.
window.PUBLICADOR = (() => {
  const post = (u, b) => fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(r => r.json());
  const esperar = ms => new Promise(r => setTimeout(r, ms));
  const REF_STOCK = { ANTO: 'MLA2104884620' };
  const E = { corriendo: false, parar: false, hechos: {}, ok: {}, err: {}, ultimo: {}, inicio: null };
  async function fotos(x, n) {
    const base = 'L_' + n, urls = [];
    const d = Object.assign({ delantero: x.del, cuenta: x.cu }, x.info);
    urls.push(await FOTOSML.subir(await FOTOSML.info(x.prod[0], x.otroFoto ? x.otroFoto[0] : null, d), base + '_0'));
    let i = 1; for (const u of x.prod.slice(1)) { try { urls.push(await FOTOSML.subir(await FOTOSML.simple(u), base + '_' + i++)) } catch (e) { } }
    return urls.concat(x.placas || []);
  }
  async function una(x, key, n) {
    const r = { key, cu: x.cu, cod: x.cod, codigo: x.listado.codigo, proveedor: x.listado.proveedor, tipo: x.tipo === 'P' ? (x.juego ? 'Juego 3 cuotas' : '3 cuotas') : (x.juego ? 'Juego clásica' : 'Clásica'), titulo: x.titulo, sin_stock: x.sin_stock };
    try {
      const item = Object.assign({}, x.item, { pictures: (await fotos(x, n)).map(u => ({ source: u })) });
      let c;
      for (let k = 0; k < 4; k++) { c = await post('/api/items/crear', { cuenta: x.cu, item, descripcion: x.desc, flex: false, aplicar: true }); if (c.id || !/429|too many|timeout|ECONN|502|503/i.test(String(c.error))) break; await esperar(20000 * (k + 1)) }
      if (!(c.id || (c.item && c.item.id)) && /\[BRAND\] are required/.test(String(c.error))) {   // la ficha de Cromosol no trae fabricante: marca genérica
        item.attributes = item.attributes.filter(a => a.id !== 'BRAND').concat([{ id: 'BRAND', value_name: 'Genérica' }]); r.marca_generica = true;
        c = await post('/api/items/crear', { cuenta: x.cu, item, descripcion: x.desc, flex: false, aplicar: true }) }
      r.id = c.id || (c.item && c.item.id);
      post('/api/pub/img/limpiar', { prefijo: 'L_' + n + '_' }).catch(() => { });   // ML ya copió las fotos (o falló): se borran del panel para no llenar el disco
      if (!r.id) { r.error = String(c.error || JSON.stringify(c)).slice(0, 400); return r }
      if (x.veh && x.veh.length) { try { const k = await post('/api/compat/cargar', { aplicar: true, items: [{ id: r.id, productos: x.veh }] }); const z = (k.resultados || [])[0] || {}; r.compat = z.despues || z.error || z.estado } catch (e) { r.compat = 'error' } }
      if (REF_STOCK[x.cu] && !x.sin_stock) { try { const s = await post('/api/pub/stock', { ids: [r.id], qty: 20, confirmar: true, activar: true, ref: REF_STOCK[x.cu] }); r.stock = (s.resultados[0] || {}).stock } catch (e) { r.stock = 'error' } }
      if (x.sin_stock && !REF_STOCK[x.cu]) { try { await post('/api/pub/pausar', { ids: [r.id], confirmar: true }); r.pausada = true } catch (e) { r.pausada = 'error' } }
    } catch (e) { r.error = String(e && e.message || e).slice(0, 300) }
    return r;
  }
  async function cuenta(cu, nLotes) {
    E.ok[cu] = E.ok[cu] || 0; E.err[cu] = E.err[cu] || 0;
    for (let l = 0; l < nLotes && !E.parar; l++) {
      const nombre = cu + '_' + String(l).padStart(3, '0'); let lote;
      try { lote = await (await fetch('/api/pub/lote?n=' + nombre)).json() } catch (e) { E.ultimo[cu] = 'no pude leer ' + nombre; continue }
      for (let i = 0; i < lote.length && !E.parar; i++) {
        const key = nombre + '|' + i; if (E.hechos[key]) continue;
        const r = await una(lote[i], key, nombre + '_' + i);
        try { await post('/api/pub/lote/resultado', r) } catch (e) { }
        if (r.id) { E.ok[cu]++; E.hechos[key] = r.id; E.seguidos = 0 } else { E.err[cu]++; E.seguidos = (E.seguidos || 0) + 1; if (E.seguidos > 25) { E.parar = true; E.motivo = 'frenado: muchos errores seguidos (' + r.error + ')' } }
        E.ultimo[cu] = nombre + ' #' + i + ' ' + (r.id || ('ERROR ' + r.error));
      }
    }
    E.ultimo[cu] = (E.ultimo[cu] || '') + ' | FIN';
  }
  async function iniciar(cuentas) {
    if (E.corriendo) return 'ya está corriendo';
    E.corriendo = true; E.parar = false; E.motivo = null; E.seguidos = 0; E.inicio = Date.now(); E.ok = {}; E.err = {};
    E.hechos = Object.assign(await (await fetch('/api/pub/lote/hechos')).json(), window.HECHOS_EXTRA || {});
    const res = await (await fetch('/api/atributos/archivo?n=lotes_resumen')).json();
    const limpiar = setInterval(() => post('/api/pub/img/limpiar', { minutos: 15 }).then(j => E.disco = j).catch(() => { }), 5 * 60e3);
    await Promise.all((cuentas || Object.keys(res)).map(cu => cuenta(cu, res[cu])));
    clearInterval(limpiar); E.corriendo = false; return 'terminado';
  }
  function estado() { const min = E.inicio ? (Date.now() - E.inicio) / 60e3 : 0, tot = Object.values(E.ok).reduce((a, b) => a + b, 0);
    return { motivo: E.motivo, corriendo: E.corriendo, ok: E.ok, errores: E.err, por_minuto: min ? Math.round(tot / min * 10) / 10 : 0, ultimo: E.ultimo, disco: E.disco } }
  return { iniciar, estado, parar: () => { E.parar = true }, E };
})();
'ok'
