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
    if (!attrs.some(a => a.id === 'SELLER_PACKAGE_HEIGHT')) {   // ML pide medidas del paquete: por rubro (tabla del catálogo) según el título
      let D = null; try { D = leer('dims_rubro') } catch (e) { D = {} }
      const nt = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ');
      const t = ' ' + nt(it.family_name || it.title) + ' '; let best = null, bl = 0;
      for (const [rub, v] of Object.entries(D)) { const ws = nt(rub).split(/\s+/).filter(w => w.length > 2); if (ws.length && ws.every(w => t.includes(' ' + w + ' ')) && ws.join(' ').length > bl) { best = v; bl = ws.join(' ').length } }
      const [h, l_, w, g] = best || [35, 15, 25, 1000];
      attrs.push({ id: 'SELLER_PACKAGE_HEIGHT', value_name: h + ' cm' }, { id: 'SELLER_PACKAGE_LENGTH', value_name: l_ + ' cm' }, { id: 'SELLER_PACKAGE_WIDTH', value_name: w + ' cm' }, { id: 'SELLER_PACKAGE_WEIGHT', value_name: Math.round(g) + ' g' });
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
  function detener() { S.corriendo = false; guardar(); try { MJ.vivo = false; mjG(); PARAR0 = true; for (const k in C0) C0[k].vivo = false; g0() } catch (e) { } return { ok: true } }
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
  // ---------- DEJAR EN 0 la solapa "Con infracciones y moderadas" de cada cuenta ----------
  // forbidden: categoría incorrecta → si ya tiene reemplazo se elimina; si no, se vuelve a publicar en la categoría correcta (con envíos) y se elimina la vieja;
  //            el resto de forbidden (duplicadas, marca, falsificación, etc.: ML ya las finalizó) → se elimina.
  // waiting_for_patch: sin compatibilidades → se cargan (si hay datos); sin posición → se carga por el título; fotos → quedan para el navegador; otras → lista para decidir.
  const C0 = (() => { try { return JSON.parse(fs.readFileSync(dataPath('cero_estado.json'), 'utf8')) } catch (e) { return {} } })();
  const g0 = () => { try { fs.writeFileSync(dataPath('cero_estado.json'), JSON.stringify(C0)) } catch (e) { } };
  const FOTOS = ['MULTIPLE', 'PICTURE_WATERMARK_ERROR', 'POOR_QUALITY_THUMBNAIL'];
  function posDe(t) { const juego = /juego|\bpar\b|kit|x2|x 2|ambos|combo/i.test(t); if (!juego && /izq/i.test(t) && !/der/i.test(t)) return 'Izquierda'; if (!juego && /der/i.test(t) && !/izq/i.test(t)) return 'Derecha'; if (/tras/i.test(t) && !/del/i.test(t)) return 'Trasera'; if (/espejo/i.test(t)) return 'Externo'; if (/del|radiador/i.test(t)) return 'Delantera'; return null }
  async function ponerPos(id, t) {
    const p = posDe(t); if (!p) return 'sin posición en el título';
    const v0 = await api('/api/compat/posicion', { id }); const vals = ((v0.valores && v0.valores.attributes_values) || []).flatMap(a => a.values || []); const pos = vals.find(v => v.value_name === p); if (!pos) return 'no hay ' + p;
    const R = [{ attribute_id: 'POSITION', attribute_values: [{ values: [{ value_id: pos.value_id, value_name: pos.value_name }] }] }];
    for (let d = 0; d < (v0.n || 0); d += 100) { for (let k = 0; k < 6; k++) { await espera(3000); const r = await api('/api/compat/posicion', { id, aplicar: true, restr: 1, todo: true, desde: d, hasta: d + 100, forma: 'put', raw: { domain_id: 'MLA-CARS_AND_VANS', update: { products: [] } }, expand: { id: '__P__', restrictions: R }, expandPath: 'update.products' }); const e = (r.intentos || [])[0] || {}; if (e.err && /429/.test(e.err)) { await espera(20000); continue } if (e.err) return 'error ' + e.err.slice(0, 60); break } }
    return 'ok ' + p;
  }
  async function cero1(cu, aplicar) {
    const E = C0[cu] = { vivo: true, inicio: new Date().toISOString(), fase: 'listando', aplicar, cuentas: {}, hechos: {}, pend: {} }; g0();
    const lista = await api('/api/pub/moderadas?cuenta=' + cu + '&status=pending'); const ids = lista.ids || []; E.total = ids.length; E.fase = 'revisando'; g0();
    const M = []; for (let i = 0; i < ids.length; i += 100) { const j = await api('/api/pub/moderacion', { cuenta: cu, ids: ids.slice(i, i + 100) }); M.push(...(j.resultados || [])) }
    let co = {}; const quiero = new Set(M.map(r => r.id)); try { const txt = require('zlib').gunzipSync(fs.readFileSync(path.join(attrDir, cu.toLowerCase() + '_todas_compat.jsonl.gz'))).toString(); let a = 0; while (a < txt.length) { let b = txt.indexOf('\n', a); if (b < 0) b = txt.length; const t = txt.indexOf('\t', a); if (t > a && t < b) { const id = txt.slice(a, t); if (quiero.has(id)) co[id] = txt.slice(t + 1, b).split(',') } a = b + 1 } } catch (e) { } for (const f of [cu.toLowerCase() + '_compat', cu.toLowerCase() + '2_compat']) { try { Object.assign(co, leer(f)) } catch (e) { } }
    const fam = await familias(cu); const cnt = (o, k) => o[k] = (o[k] || 0) + 1;
    const grupos = { eliminar: [], recategorizar: [], compat: [], pos: [], fotos: [], decidir: [] };
    for (const r of M) { if (r.st !== 'under_review') continue; const m = n(r) || '?', forb = /forbidden/.test(r.sub || ''); cnt(E.cuentas, m + (forb ? ' (finalizada)' : ''));
      if (forb && m === 'DOMAIN_WRONG_CATEG_V2') grupos.recategorizar.push(r);
      else if (forb) grupos.eliminar.push(r);
      else if (m === 'WITHOUT_COMPATS') (co[r.id] ? grupos.compat : grupos.decidir).push(r);
      else if (m === 'COMPATS_WITHOUT_POSITIONS') grupos.pos.push(r);
      else if (FOTOS.includes(m)) grupos.fotos.push(r);
      else grupos.decidir.push(r) }
    E.grupos = Object.fromEntries(Object.entries(grupos).map(([k, v]) => [k, v.length])); E.pend.fotos = grupos.fotos.map(r => r.id); E.pend.decidir = grupos.decidir.map(r => r.id + ' ' + n(r) + ' ' + String(r.t || '').slice(0, 50)); g0();
    if (!aplicar) { E.fase = 'solo revisión'; g0(); return }
    E.fase = 'arreglando'; const borrar = [];
    for (const r of grupos.eliminar) borrar.push(r.id);
    for (const r of grupos.recategorizar) { if (!C0[cu].vivo) break; try {
      const it = await ml(cu, '/items/' + r.id + '?attributes=family_name,title'); const f = ((it.family_name || it.title) || '').trim().toLowerCase().slice(0, 60);
      if (fam.has(f)) { borrar.push(r.id); cnt(E.hechos, 'ya tenía reemplazo → eliminar'); continue }
      const d = await ml(cu, '/sites/MLA/domain_discovery/search?limit=5&q=' + encodeURIComponent(r.t)); const cs = [...new Set(d.map(x => x.category_id))].filter(c => c !== r.cat);
      let cl = null, sinEnv = null; for (const c of cs) { const k = await clonar(cu, r, c, co[r.id]); const e = await k.valida(); if (/"type":"error"/.test(e)) continue; if (/lost_me2/.test(e)) { sinEnv = sinEnv || k; continue } cl = k; break }
      if (!cl && sinEnv && SIN_ENV) { cl = sinEnv; cnt(E.hechos, 'publicada sin Mercado Envíos') }   // Daniel: si no hay categoría con envíos, se publica igual sin envíos
      if (!cl) { cnt(E.hechos, 'sin categoría con envíos'); (E.pend.sin_envios = E.pend.sin_envios || []).push(r.id + ' ' + String(r.t).slice(0, 50)); continue }
      fam.add(f); S.fam[cu] = [...fam]; const nuevo = await cl.crear(); (E.reemplazos = E.reemplazos || []).push(r.id + '>' + nuevo); borrar.push(r.id); cnt(E.hechos, 'vuelta a publicar');
    } catch (e) { cnt(E.hechos, 'error recategorizar') } g0() }
    for (let i = 0; i < grupos.compat.length; i += 3) { if (!C0[cu].vivo) break; const items = grupos.compat.slice(i, i + 3).map(r => ({ id: r.id, productos: co[r.id] })); try { const j = await api('/api/compat/cargar', { items, aplicar: true }); (j.resultados || []).forEach(x => cnt(E.hechos, /hecho|ya est/.test(x.estado) ? 'compat cargadas' : 'compat error')) } catch (e) { } if (i % 30 === 0) g0() }
    for (const r of grupos.pos) { if (!C0[cu].vivo) break; try { const x = await ponerPos(r.id, String(r.t || '')); cnt(E.hechos, x.startsWith('ok') ? 'posición cargada' : 'posición: ' + x) } catch (e) { cnt(E.hechos, 'posición error') } g0() }
    E.fase = 'eliminando'; g0();
    for (let i = 0; i < borrar.length; i += 12) { if (!C0[cu].vivo) break; try { const j = await api('/api/items/eliminar', { ids: borrar.slice(i, i + 12), confirmar: true }); (j.resultados || []).forEach(x => cnt(E.hechos, x.error ? 'error al eliminar' : 'eliminadas')) } catch (e) { } g0() }
    E.fase = 'terminada'; E.fin = new Date().toISOString(); g0();
  }
  let PARAR0 = false, SIN_ENV = false; function cero(cuentas, aplicar, sinEnvios) { PARAR0 = false; SIN_ENV = !!sinEnvios; (async () => { for (const cu of cuentas) { if (PARAR0) break; try { await cero1(cu, aplicar) } catch (e) { C0[cu].error = String(e) } C0[cu].vivo = false; g0() } })(); return { ok: true } }
  function ceroEstado(det) { const o = {}; for (const [k, v] of Object.entries(C0)) { o[k] = Object.assign({}, v); if (!det) { o[k].pend = Object.fromEntries(Object.entries(v.pend || {}).map(([a, b]) => [a, b.length])); o[k].reemplazos = (v.reemplazos || []).length } } return o }
  // ---------- MEJORA de publicaciones que estaban fuera del LISTADOS (28/12): una cuenta por vez ----------
  // pasos: compat (attr/mejora_<cu>_compat.json). Se van sumando descripción, atributos y fotos.
  const MJ = (() => { try { return JSON.parse(fs.readFileSync(dataPath('mejora_estado.json'), 'utf8')) } catch (e) { return { cuentas: {} } } })();
  const mjG = () => { try { fs.writeFileSync(dataPath('mejora_estado.json'), JSON.stringify(MJ)) } catch (e) { } };
  async function mejoraCuenta(cu) {
    const E = MJ.cuentas[cu] = MJ.cuentas[cu] || { hechos: {}, cnt: {} }; E.inicio = E.inicio || new Date().toISOString(); MJ.actual = cu; mjG();
    let co = {}; try { co = leer('mejora_' + cu.toLowerCase() + '_compat') } catch (e) { }
    const ids = Object.keys(co).filter(i => !E.hechos[i + ':compat']); E.compat_total = Object.keys(co).length;
    for (let i = 0; i < ids.length && MJ.vivo; i += 3) {
      const items = ids.slice(i, i + 3).map(id => ({ id, productos: co[id] }));
      try { const j = await api('/api/compat/cargar', { items, aplicar: true }); (j.resultados || []).forEach(x => { const ok = /hecho|ya est/.test(x.estado || ''); E.cnt[ok ? 'compat ok' : 'compat error'] = (E.cnt[ok ? 'compat ok' : 'compat error'] || 0) + 1; E.hechos[x.id + ':compat'] = ok ? 1 : 'x' }) } catch (e) { }
      if (i % 30 === 0) mjG();
    }
    // paso 2: descripción nueva con el formato de la cuenta (desc/mejora_<cu>.json.gz); si es pieza sola sin lado, va la nota POR UNIDAD
    let ds = {}; try { ds = JSON.parse(require('zlib').gunzipSync(fs.readFileSync(path.join(__dirname, 'desc', 'mejora_' + cu + '.json.gz'))).toString()) } catch (e) { }
    const NOTA = 'IMPORTANTE: EL PRECIO ES POR UNIDAD. Incluye 1 (una) sola pieza, no el par. Si necesitás ambos lados, comprá 2 unidades.';
    const juego = t => /\bjuegos?\b|\bpar(es)?\b|\bkits?\b|\bx\s?2\b|\bambos\b|\bcombo\b|\bset\b/i.test(String(t || ''));
    const dids = Object.keys(ds).filter(i => !E.hechos[i + ':desc']); E.desc_total = Object.keys(ds).length;
    for (let i = 0; i < dids.length && MJ.vivo; i++) { const id = dids[i]; let txt = ds[id];
      try { const it = await ml(cu, '/items/' + id + '?attributes=id,title,family_name,attributes,status'); if (!it || /closed/.test(it.status || '')) { E.hechos[id + ':desc'] = 'x'; continue }
        const sp = (it.attributes || []).find(a => a.id === 'SIDE_POSITION'); if (sp && String(sp.value_id) === '-1' && !juego(it.family_name || it.title)) { const L = txt.split('\n'); const k = L.findIndex((l, j) => j < 12 && /^[A-ZÁÉÍÓÚÑ0-9][A-ZÁÉÍÓÚÑ0-9 \/\-\.\(\)]{8,}$/.test(l.trim()) && !/AUTOCHAP/.test(l)); if (k >= 0) L.splice(k + 1, 0, '', NOTA); else L.unshift(NOTA, ''); txt = L.join('\n') }
        const j = await api('/api/pub/item/texto', { id, descripcion: txt, confirmar: true }); const ok = j && j.descripcion === 'ok'; E.cnt[ok ? 'desc ok' : 'desc error'] = (E.cnt[ok ? 'desc ok' : 'desc error'] || 0) + 1; E.hechos[id + ':desc'] = ok ? 1 : 'x' } catch (e) { E.cnt['desc error'] = (E.cnt['desc error'] || 0) + 1 }
      if (i % 30 === 0) mjG() }
    if (MJ.vivo) E.fin = new Date().toISOString(); mjG();
  }
  function mejora(cuentas) { if (MJ.vivo) return { ya: true }; MJ.vivo = true; MJ.cola = cuentas; mjG(); (async () => { for (const cu of cuentas) { if (!MJ.vivo) break; if (MJ.cuentas[cu] && MJ.cuentas[cu].fin && MJ.cuentas[cu].paso2) continue; if (MJ.cuentas[cu]) MJ.cuentas[cu].paso2 = true; try { await mejoraCuenta(cu) } catch (e) { MJ.error = String(e) } } MJ.vivo = false; MJ.actual = null; mjG() })(); return { ok: true } }
  function mejoraEstado() { return { vivo: MJ.vivo, actual: MJ.actual, cola: MJ.cola, cuentas: Object.fromEntries(Object.entries(MJ.cuentas).map(([k, v]) => [k, { inicio: v.inicio, fin: v.fin, compat_total: v.compat_total, desc_total: v.desc_total, cnt: v.cnt }])) } }
  function mejoraRetomar() { if (MJ.vivo) { MJ.vivo = false; mejora(MJ.cola || []) } }
  return { iniciar, retomar, detener, estado, reemplazos, enriquecer, cero, ceroEstado, mejora, mejoraEstado, mejoraRetomar, probarFam: async cu => { const st = await familias(cu); return S.famDebug[cu] } };
};
