// Arreglos de publicaciones moderadas: fotos (sacar logos, portada limpia), portada con info corregida, clonar (título/categoría nueva)
window.ARR = (() => {
  const post = (u, b) => fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(r => r.json());
  const ml = async (cuenta, p) => { const j = await post('/api/pub/ml', { cuenta, paths: [p] }); const o = j.out[0]; if (o.error) throw new Error(p + ': ' + o.error); return o.r };
  const R = { log: [], nuevos: [] };
  // fotos: ids de ML a sacar (logos) y a mandar al final (placas con texto); fuentes nuevas al principio
  async function fotos(id, { sacar = new Set(), alFinal = new Set(), nuevas = [], simple = true, limpia = false, cuenta = 'JORGE' }) {
    const m = (await post('/api/pub/moderacion', { cuenta, ids: [id], urls: 1 })).resultados[0];
    const act = (m.purl || []).map(u => u.split(' ')[0]); const url = Object.fromEntries((m.purl || []).map(u => u.split(' ')));
    const prod = act.filter(p => !sacar.has(p) && !alFinal.has(p)); const fin = act.filter(p => alFinal.has(p));
    let pics = [...nuevas.map(s => ({ source: s })), ...prod.map(i => ({ id: i })), ...fin.map(i => ({ id: i }))].slice(0, 10);
    if (simple && pics.length && !alFinal.has(pics[0].id)) {   // portada nueva 1200x1200 fondo blanco con el producto centrado
      const src = pics[0].source || url[pics[0].id];
      const main = await FOTOSML.subir(await (limpia ? FOTOSML.limpia(src) : FOTOSML.simple(src)), 'L_F_' + id + '_' + Date.now());
      pics = [{ source: main }, ...pics.slice(pics[0].source ? 0 : 1)].slice(0, 10);
    }
    if (!pics.length) throw new Error('sin fotos');
    if (pics[0].id && alFinal.has(pics[0].id)) throw new Error('portada sería placa');
    const j = await post('/api/pub/item/fotos', { id, pictures: pics, confirmar: true });
    if (j.error) throw new Error(j.error + ' ' + (j.detalle || ''));
    return { antes: act.length, ahora: j.fotos, status: j.status };
  }
  // portada con info (carga masiva) regenerada sin los chips equivocados
  const lotes = {};
  async function lote(n) { if (!lotes[n]) lotes[n] = await (await fetch('/api/pub/lote?n=' + n)).json(); return lotes[n] }
  async function portada(id, key, quitar) {
    const [n, i] = key.split('|'); const x = (await lote(n))[+i];
    const info = JSON.parse(JSON.stringify(x.info)); info.chips = info.chips.filter(c => !quitar.includes(c.t));
    const d = Object.assign({ delantero: x.del, cuenta: x.cu }, info);
    const main = await FOTOSML.subir(await FOTOSML.info(x.prod[0], x.otroFoto ? x.otroFoto[0] : null, d), 'L_A_' + n + '_' + i);
    const m = (await post('/api/pub/moderacion', { cuenta: x.cu, ids: [id], urls: 1 })).resultados[0];
    const resto = (m.purl || []).slice(1).map(u => ({ id: u.split(' ')[0] }));
    const j = await post('/api/pub/item/fotos', { id, pictures: [{ source: main }, ...resto], confirmar: true });
    if (j.error) throw new Error(j.error + ' ' + (j.detalle || ''));
    return { ahora: j.fotos, status: j.status };
  }
  // clonar: misma publicación con otro título y/o categoría (para las que ML no deja corregir)
  async function clonar(cuenta, id, { titulo, categoria, compat, aplicar }) {
    const it = await ml(cuenta, '/items/' + id);
    let desc = ''; try { desc = (await ml(cuenta, '/items/' + id + '/description')).plain_text || '' } catch (e) { }
    const cat = categoria || it.category_id;
    const ca = await ml(cuenta, '/categories/' + cat + '/attributes');
    const ok = new Map(ca.map(a => [a.id, a]));
    const attrs = (it.attributes || []).filter(a => ok.has(a.id) && !(ok.get(a.id).tags || {}).read_only && a.id !== 'ITEM_CONDITION' && (a.value_id || a.value_name))
      .map(a => a.value_id && ok.get(a.id).values && ok.get(a.id).values.some(v => v.id === a.value_id) ? { id: a.id, value_id: a.value_id } : { id: a.id, value_name: a.value_name });
    for (const a of ca) if ((a.tags || {}).required && !attrs.some(x => x.id === a.id)) {
      if (a.id === 'BRAND') attrs.push({ id: 'BRAND', value_name: 'Genérica' });
      else if (a.id === 'PART_NUMBER') { const s = (it.attributes || []).find(x => x.id === 'SELLER_SKU'); attrs.push({ id: 'PART_NUMBER', value_name: (s && s.value_name) || 'S/N' }) }
    }
    const tags = (it.tags || []).includes('pcj-co-funded') ? ['pcj-co-funded'] : undefined;
    const item = { family_name: (titulo || it.family_name || it.title).slice(0, 60), category_id: cat, price: it.price, currency_id: it.currency_id, available_quantity: Math.max(1, it.available_quantity || 1), buying_mode: it.buying_mode, listing_type_id: it.listing_type_id, condition: it.condition || 'new',
      pictures: (it.pictures || []).slice(0, 10).map(p => ({ id: p.id })), attributes: attrs, sale_terms: (it.sale_terms || []).filter(s => ['WARRANTY_TYPE', 'WARRANTY_TIME'].includes(s.id)).map(s => s.value_id ? { id: s.id, value_id: s.value_id } : { id: s.id, value_name: s.value_name }),
      shipping: { mode: (it.shipping || {}).mode || 'me2', local_pick_up: !!(it.shipping || {}).local_pick_up, free_shipping: !!(it.shipping || {}).free_shipping } };
    if (tags) item.tags = tags;
    const v = await post('/api/items/crear', { cuenta, item, aplicar: false });
    if (!aplicar) return { valida: v };
    const c = await post('/api/items/crear', { cuenta, item, descripcion: desc, aplicar: true });
    if (!c.id) throw new Error('crear: ' + (c.error || '').slice(0, 400));
    let cp = null; if (compat && compat.length) { try { cp = (await post('/api/compat/cargar', { items: [{ id: c.id, productos: compat }], aplicar: true })).resultados[0].estado } catch (e) { cp = 'error' } }
    R.nuevos.push({ viejo: id, nuevo: c.id, cuenta, titulo: item.title, categoria: cat, status: c.status, compat: cp });
    return { nuevo: c.id, status: c.status, compat: cp };
  }
  async function correr(lista, fn, par = 3) {
    let k = 0; const E = { hechas: 0, err: 0, errs: [], fin: false }; R.ult = E;
    async function w() { while (k < lista.length) { const x = lista[k++]; try { const r = await fn(x); E.hechas++; R.log.push([x.id || x, 'ok', JSON.stringify(r).slice(0, 200)]) } catch (e) { E.err++; E.errs.push((x.id || x) + ' ' + String(e.message || e).slice(0, 300)); R.log.push([x.id || x, 'error', String(e.message || e).slice(0, 300)]) } } }
    await Promise.all(Array.from({ length: par }, w)); E.fin = true; return E;
  }
  return { fotos, portada, clonar, correr, R, ml, post };
})();
'ok'
