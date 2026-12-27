// Arreglo masivo en el SERVIDOR (no depende de Chrome): compatibilidades + volver a publicar las de categoría incorrecta.
// Se comunica con el propio panel por HTTP local con una sesión interna. Estado en DATA_DIR/masivo_estado.json; se retoma solo al reiniciar.
const fs = require('fs'), path = require('path');
module.exports = function (ctx) {
  const { PORT, KEY, dataPath, attrDir } = ctx;
  const EST = dataPath('masivo_estado.json');
  let S = (() => { try { return JSON.parse(fs.readFileSync(EST, 'utf8')) } catch (e) { return { corriendo: false } } })();
  const guardar = () => { try { fs.writeFileSync(EST, JSON.stringify(S)) } catch (e) { } };
  const espera = ms => new Promise(z => setTimeout(z, ms));
  async function api(p, body) {
    for (let t = 0; t < 6; t++) {
      try {
        const r = await fetch(`http://127.0.0.1:${PORT}${p}`, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', 'x-interno': KEY }, body: body ? JSON.stringify(body) : undefined });
        const txt = await r.text(); if (r.status >= 500 || r.status === 429) { await espera(15000); continue }
        return JSON.parse(txt);
      } catch (e) { await espera(15000) }
    }
    throw new Error('sin respuesta ' + p);
  }
  const ml = async (cu, p) => { const j = await api('/api/pub/ml', { cuenta: cu, paths: [p] }); const o = j.out[0]; if (o.error) throw new Error(o.error); return o.r };
  const leer = n => JSON.parse(fs.readFileSync(path.join(attrDir, n + '.json'), 'utf8'));
  const n = r => ((r.mod || [])[0] || {}).n;
  const CN = { RUIZDARIO20220906163653: 'DARIO', AUTOCHAPAUTOPARTES07: 'MARCOS', MARA_PRATO_8: 'MARA', REPUESTOSEXPRESS_1: 'EXPRESS' };

  async function familias(cu) {
    S.famDebug = S.famDebug || {};   // títulos (family_name) de lo que ya se volvió a publicar desde el 26/12 → no duplicar
    const set = new Set(S.fam[cu] || []);
    let L = []; try { L = fs.readFileSync(dataPath('items_creados.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l) } catch (e) { return null } }).filter(Boolean) } catch (e) { }
    const ids = L.filter(l => CN[l.cuenta] === cu && l.t > Date.parse('2026-12-26T19:00:00Z') && !(S.famIds || []).includes(l.id)).map(l => l.id);
    for (let i = 0; i < ids.length; i += 20) {
      const j = await api('/api/pub/ml', { cuenta: cu, paths: ids.slice(i, i + 20).map(id => '/items/' + id + '?attributes=id,family_name,title') });
      j.out.forEach(o => { if (o.r) set.add(((o.r.family_name || o.r.title) || '').trim().toLowerCase().slice(0, 60)) });
    }
    S.famDebug[cu] = { log: L.length, ids: ids.length, set: set.size, ej: [...set].slice(0, 3) };
    S.famIds = (S.famIds || []).concat(ids); S.fam[cu] = [...set]; guardar(); return set;
  }
  async function clonar(cu, r, cat, compat) {
    const it = await ml(cu, '/items/' + r.id);
    let desc = ''; try { desc = (await ml(cu, '/items/' + r.id + '/description')).plain_text || '' } catch (e) { }
    const ca = await ml(cu, '/categories/' + cat + '/attributes'); const ok = new Map(ca.map(a => [a.id, a]));
    const attrs = (it.attributes || []).filter(a => ok.has(a.id) && !(ok.get(a.id).tags || {}).read_only && a.id !== 'ITEM_CONDITION' && (a.value_id || a.value_name))
      .map(a => a.value_id && ok.get(a.id).values && ok.get(a.id).values.some(v => v.id === a.value_id) ? { id: a.id, value_id: a.value_id } : { id: a.id, value_name: a.value_name });
    for (const a of ca) if ((a.tags || {}).required && !attrs.some(x => x.id === a.id)) {
      if (a.id === 'BRAND') attrs.push({ id: 'BRAND', value_name: 'Genérica' });
      else if (a.id === 'PART_NUMBER') { const s = (it.attributes || []).find(x => x.id === 'SELLER_SKU'); attrs.push({ id: 'PART_NUMBER', value_name: (s && s.value_name) || 'S/N' }) }
    }
    const item = { family_name: (it.family_name || it.title).slice(0, 60), category_id: cat, price: it.price, currency_id: it.currency_id, available_quantity: Math.max(1, it.available_quantity || 1), buying_mode: it.buying_mode, listing_type_id: it.listing_type_id, condition: it.condition || 'new',
      pictures: (it.pictures || []).slice(0, 10).map(p => ({ id: p.id })), attributes: attrs, sale_terms: (it.sale_terms || []).filter(s => ['WARRANTY_TYPE', 'WARRANTY_TIME'].includes(s.id)).map(s => s.value_id ? { id: s.id, value_id: s.value_id } : { id: s.id, value_name: s.value_name }),
      shipping: { mode: (it.shipping || {}).mode || 'me2', local_pick_up: !!(it.shipping || {}).local_pick_up, free_shipping: !!(it.shipping || {}).free_shipping } };
    if ((it.tags || []).includes('pcj-co-funded')) item.tags = ['pcj-co-funded'];
    return { item, desc, valida: async () => (await api('/api/items/crear', { cuenta: cu, item, aplicar: false })).error || '',
      crear: async () => { const c = await api('/api/items/crear', { cuenta: cu, item, descripcion: desc, aplicar: true }); if (!c.id) throw new Error('crear: ' + String(c.error || '').slice(0, 200));
        if (compat && compat.length) { try { await api('/api/compat/cargar', { items: [{ id: c.id, productos: compat }], aplicar: true }) } catch (e) { } } return c.id } };
  }
  async function cuenta(cu, file) {
    const L = S.log[file] = S.log[file] || { fase: 'revisando', rev: 0, compat: { ok: 0, err: 0, hechos: 0 }, clon: { ok: 0, err: 0, skip: 0, hechos: 0, map: [], errs: [] } };
    const ids = leer(file + '_ids'); const co = leer(file + '_compat');
    // 1) revisar estado
    const M = [];
    for (let i = 0; i < ids.length; i += 100) { const j = await api('/api/pub/moderacion', { cuenta: cu, ids: ids.slice(i, i + 100) }); M.push(...(j.resultados || [])); L.rev = M.length; if (i % 1000 === 0) guardar(); if (!S.corriendo) return }
    const R = M.filter(r => r.st === 'under_review');
    const comp = R.filter(r => n(r) === 'WITHOUT_COMPATS' && co[r.id]);
    const seen = new Set(); const wc = R.filter(r => n(r) === 'DOMAIN_WRONG_CATEG_V2' && !seen.has(r.id) && seen.add(r.id));
    L.tot = { revisadas: M.length, en_revision: R.length, compat: comp.length, clon: wc.length }; L.fase = 'arreglando'; guardar();
    const fam = await familias(cu);
    const jC = (async () => { for (let i = 0; i < comp.length; i += 3) { if (!S.corriendo) return; const items = comp.slice(i, i + 3).map(r => ({ id: r.id, productos: co[r.id] }));
      try { const j = await api('/api/compat/cargar', { items, aplicar: true }); (j.resultados || []).forEach(x => /hecho|ya est/.test(x.estado) ? L.compat.ok++ : L.compat.err++) } catch (e) { L.compat.err += items.length }
      L.compat.hechos = i + items.length; if (i % 30 === 0) guardar() } })();
    const jW = (async () => { for (const r of wc) { if (!S.corriendo) return; L.clon.hechos++;
      try {
        const it = await ml(cu, '/items/' + r.id + '?attributes=family_name,title'); const f = ((it.family_name || it.title) || '').trim().toLowerCase().slice(0, 60);
        if (fam.has(f)) { L.clon.skip++; continue }
        const d = await ml(cu, '/sites/MLA/domain_discovery/search?limit=5&q=' + encodeURIComponent(r.t)); const cs = [...new Set(d.map(x => x.category_id))].filter(c => c !== r.cat);
        let cl = null; for (const c of cs) { const k = await clonar(cu, r, c, co[r.id]); const e = await k.valida(); if (/"type":"error"/.test(e) || /lost_me2/.test(e)) continue; cl = k; break }
        if (!cl) throw new Error('sin categoria con envios');
        fam.add(f); S.fam[cu] = [...fam]; const nuevo = await cl.crear(); L.clon.ok++; L.clon.map.push(r.id + '>' + nuevo);
      } catch (e) { L.clon.err++; L.clon.errs.push(r.id + ' ' + String(e.message || e).slice(0, 60)); if (L.clon.errs.length > 300) L.clon.errs.shift() }
      guardar() } })();
    await Promise.all([jC, jW]); L.fase = 'terminada'; guardar();
  }
  async function correr() {
    while (S.corriendo && S.cola.length) { const [cu, file] = S.cola[0]; await cuenta(cu, file); if (!S.corriendo) break; S.cola.shift(); S.hechas = (S.hechas || []).concat([[cu, file]]); guardar() }
    S.corriendo = false; S.fin = new Date().toISOString(); guardar();
  }
  function iniciar(cola) { if (S.corriendo) return { error: 'ya está corriendo' }; S = { corriendo: true, inicio: new Date().toISOString(), cola, log: {}, fam: S.fam || {}, famIds: S.famIds || [], hechas: [] }; guardar(); correr().catch(e => { S.corriendo = false; S.error = String(e); guardar() }); return { ok: true } }
  function retomar() { try { const pend = Object.entries(S.enr || {}).filter(([k, v]) => v.corriendo).map(([k]) => k); for (const k of pend) S.enr[k].vivo = false; if (pend.length) enriquecer(pend) } catch (e) { }
 if (S.corriendo && S.cola && S.cola.length) { const f = S.cola[0][1]; if (S.log[f]) { S.log[f].fase = 'retomando' } correr().catch(e => { S.corriendo = false; S.error = String(e); guardar() }) } }
  function detener() { S.corriendo = false; guardar(); return { ok: true } }
  function estado() { const o = JSON.parse(JSON.stringify(S)); o.famSize = Object.fromEntries(Object.entries(S.fam || {}).map(([k, v]) => [k, v.length])); o.famIds = (S.famIds || []).length; delete o.fam; for (const k in o.log || {}) { o.log[k].clon.map = o.log[k].clon.map.length; o.log[k].clon.errs = o.log[k].clon.errs.slice(-5) } return o }
  function reemplazos() { const out = {}; for (const [k, L] of Object.entries(S.log || {})) out[k] = L.clon.map; return out }
  // re-enriquecer costos reales de cuentas enteras (ids en attr/<cuenta>_todos_ids.json)
  const AID = { MARA: 1, EXPRESS: 2, MARCOS: 3, DARIO: 4, ANTO: 5, JORGE: 6 };
  function enriquecer(cuentas) {
    S.enr = S.enr || {};
    for (const cu of cuentas) { if (S.enr[cu] && S.enr[cu].vivo) continue;
      const ids = leer(cu.toLowerCase() + '_todos_ids'); const prev = S.enr[cu]; const desde = prev && prev.corriendo ? prev.hechas : 0;
      const E = S.enr[cu] = { total: ids.length, hechas: desde, ref: prev && prev.corriendo ? prev.ref : 0, err: 0, corriendo: true, vivo: true }; guardar();
      (async () => { for (let i = desde; i < ids.length; i += 100) { for (let t = 0; t < 6; t++) { try { const j = await api('/api/ads/estrategia/enrich-ids?account_id=' + AID[cu], { ids: ids.slice(i, i + 100) }); if (j.busy) { await espera(30000); continue } E.ref += (j.refined || 0); break } catch (e) { E.err++; await espera(20000) } }
        E.hechas = Math.min(ids.length, i + 100); if (i % 1000 === 0) guardar() } E.corriendo = false; E.vivo = false; E.fin = new Date().toISOString(); guardar() })();
    }
    return { ok: true, enr: S.enr };
  }
  return { iniciar, retomar, detener, estado, reemplazos, enriquecer, probarFam: async cu => { const st = await familias(cu); return S.famDebug[cu] } };
};
