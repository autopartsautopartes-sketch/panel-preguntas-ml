// Publicaciones de STOCK: por cada código en stock crea N publicaciones en la cuenta, copiando una publicación existente del código
// (atributos, descripción, compatibilidades), con títulos distintos, mitad Clásica / mitad Premium y la foto principal con el sello "EN STOCK · ENTREGA INMEDIATA".
window.STOCKPUB = (() => {
  const E = { hechos: 0, total: 0, ok: [], err: [], saltadas: [], corriendo: false, parar: false, ultimo: '' };
  const post = async (u, b) => { for (let t = 0; t < 5; t++) { try { const r = await fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); if (r.status >= 500 || r.status === 404) throw new Error('http ' + r.status); return await r.json() } catch (e) { await new Promise(z => setTimeout(z, 8000 * (t + 1))) } } return { error: 'sin respuesta' } };
  const ml = async (cu, p) => { const j = await post('/api/pub/ml', { cuenta: cu, paths: [p] }); const o = (j.out || [])[0] || {}; if (o.error) throw new Error(o.error); return o.r };
  const sinT = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const M = { MARA: 1.0, EXPRESS: 1.004, MARCOS: .997, DARIO: 1.003, ANTO: .998, JORGE: 1.002 };
  const den = (cu, P) => 1 - .143 - (P ? .05 : 0) - .04 - .05 - (cu === 'MARCOS' || cu === 'DARIO' ? .18 : .17);
  const EXTRA = ['Nuevo', 'Primera Calidad', 'Excelente Calidad', 'Repuesto Nuevo', 'Alta Calidad', 'Con Garantia', 'Calidad Premium', 'Nueva Linea'];
  function titulos(T, n, evitar) {
    const out = [], usados = new Set((evitar || []).map(sinT));
    const fit = s => { s = s.replace(/\s+/g, ' ').trim(); while (s.length > 60) { const w = s.split(' '); if (w.length < 3) return s.slice(0, 60); w.splice(w.length - 2, 1); s = w.join(' ') } return s };
    const cand = [T, ...EXTRA.map(x => fit(T + ' ' + x)), ...EXTRA.map(x => fit(T.split(' ').slice(0, -1).join(' ') + ' ' + x))];
    for (const c of cand) { if (out.length >= n) break; const k = sinT(c); if (!usados.has(k)) { usados.add(k); out.push(c) } }
    while (out.length < n) out.push(fit(T + ' ' + (out.length + 1)));
    return out;
  }
  const SELLO = [['#ffd400', '#111'], ['#0a7d32', '#fff'], ['#d7191c', '#fff'], ['#111', '#ffd400']];
  const cacheFoto = new Map();
  async function sellada(picId, estilo) {
    const k = picId + '|' + estilo; if (cacheFoto.has(k)) return cacheFoto.get(k);
    const img = await new Promise((ok, er) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => er(new Error('foto ' + picId)); i.src = '/api/fotosml/mini?id=' + encodeURIComponent(picId) + '&t=O' });
    const c = document.createElement('canvas'); c.width = c.height = 1200; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1200, 1200);
    const s = Math.min(1200 / img.width, 1200 / img.height); const w = img.width * s, h = img.height * s; g.drawImage(img, (1200 - w) / 2, (1200 - h) / 2, w, h);
    const [bg, fg] = SELLO[estilo % SELLO.length]; const H = 118, y = estilo % 2 ? 0 : 1200 - H;
    g.fillStyle = bg; g.globalAlpha = .94; g.fillRect(0, y, 1200, H); g.globalAlpha = 1;
    g.fillStyle = fg; let fs = 64; do { g.font = '900 ' + fs + 'px Arial, sans-serif'; fs -= 2 } while (g.measureText('EN STOCK · ENTREGA INMEDIATA').width > 1080 && fs > 30); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('EN STOCK · ENTREGA INMEDIATA', 600, y + H / 2 + 2);
    const url = await FOTOSML.subir(c, 'STK_' + picId.replace(/[^A-Za-z0-9]/g, '') + '_' + estilo); cacheFoto.set(k, url); return url;
  }
  async function plantilla(t) {
    for (const [cu, id] of t.tpl) {
      try { const it = await ml(cu, '/items/' + id); if (!it || !it.id || it.deleted || (it.sub_status || []).includes('deleted') || !['active', 'paused'].includes(it.status)) continue;
        let desc = ''; try { desc = (await ml(cu, '/items/' + id + '/description')).plain_text || '' } catch (e) { }
        const ca = await ml(cu, '/categories/' + it.category_id + '/attributes'); return { cu, it, desc, ca } } catch (e) { }
    }
    return null;
  }
  async function una(t) {
    const P = await plantilla(t); if (!P) { E.saltadas.push([t.cu, t.cod, 'no hay publicación del código para copiar']); return }
    const { it, desc, ca } = P; if ((it.variations || []).length) { E.saltadas.push([t.cu, t.cod, 'la plantilla tiene variantes']); return }
    const okA = new Map(ca.map(a => [a.id, a]));
    const attrs = (it.attributes || []).filter(a => okA.has(a.id) && !(okA.get(a.id).tags || {}).read_only && (a.value_id || a.value_name))
      .map(a => { const d = okA.get(a.id), vs = d.values || []; if (a.value_id && vs.some(v => v.id === a.value_id)) return { id: a.id, value_id: a.value_id };
        if (vs.length && d.value_type === 'list') { const v = vs.find(v => sinT(v.name) === sinT(a.value_name)); return v ? { id: a.id, value_id: v.id } : null } return { id: a.id, value_name: a.value_name } }).filter(Boolean);
    const Tbase = String(it.title || it.family_name || '').replace(/\s*(Izq \+ Der)?$/, m => m);
    const tits = titulos(Tbase, t.n, t.evitar);
    const P0 = (it.tags || []).includes('pcj-co-funded'); const U = it.price / (M[P.cu] || 1) * den(P.cu, P0);
    const pics = (it.pictures || []).slice(0, 10).map(p => p.id);
    for (let i = 0; i < t.n; i++) {
      if (E.parar) return; const prem = (i + (t.k0 || 0)) % 2 === 1;
      let main; try { main = await sellada(pics[i % pics.length], i) } catch (e) { try { main = await sellada(pics[0], i) } catch (z) { E.err.push([t.cu, t.cod, 'foto: ' + e.message]); continue } }
      const orden = pics.slice(i % pics.length).concat(pics.slice(0, i % pics.length)).slice(1, 9);
      const item = { family_name: tits[i], category_id: it.category_id, price: Math.round(U / den(t.cu, prem) * (M[t.cu] || 1)), currency_id: 'ARS', available_quantity: Math.max(1, Math.round(t.q || 1)),
        buying_mode: 'buy_it_now', condition: 'new', listing_type_id: 'gold_special', pictures: [{ source: main }, ...orden.map(id => ({ id }))], attributes: attrs,
        sale_terms: (it.sale_terms || []).filter(s => ['WARRANTY_TYPE', 'WARRANTY_TIME'].includes(s.id)).map(s => s.value_id ? { id: s.id, value_id: s.value_id } : { id: s.id, value_name: s.value_name }),
        shipping: { mode: 'me2', local_pick_up: t.cu !== 'ANTO', free_shipping: true } };
      if (prem) item.tags = ['pcj-co-funded'];
      const c = await post('/api/items/crear', { cuenta: t.cu, item, descripcion: desc, aplicar: true }); const id = c.id || (c.item && c.item.id);
      if (!id) { E.err.push([t.cu, t.cod, String(c.error || 'error').slice(0, 300)]); continue }
      try { await post('/api/compat/copiar', { items: [{ a: id, de: [it.id] }], aplicar: true }) } catch (e) { }
      try { await post('/api/listado/agregar', { hoja: t.cu, filas: [[id, 'not_available', 'No', 'MERCADO ENVIO', tits[i], tits[i], ...t.filas]] }) } catch (e) { }
      E.ok.push([t.cu, t.cod, id, tits[i], prem ? 'P' : 'C']); E.ultimo = t.cu + ' ' + t.cod + ' ' + id;
      try { localStorage.setItem('stockpub_' + LISTA, JSON.stringify(E.ok.map(x => x[0] + '|' + x[1] + '|' + x[4] + '|' + x[3]))) } catch (e) { }
    }
  }
  let LISTA = '';
  async function iniciar(lista, cuentas) {
    LISTA = lista; E.parar = false; E.corriendo = true;
    let hechos = new Set(); try { hechos = new Set(JSON.parse(localStorage.getItem('stockpub_' + LISTA) || '[]').map(x => x.split('|').slice(0, 2).join('|'))) } catch (e) { }
    const T = (await (await fetch('/api/atributos/archivo?n=' + lista)).json()).filter(t => !cuentas || cuentas.includes(t.cu)).filter(t => !hechos.has(t.cu + '|' + t.cod));
    E.total = T.length;
    const porCu = {}; for (const t of T) (porCu[t.cu] = porCu[t.cu] || []).push(t);
    await Promise.all(Object.values(porCu).map(async L => { for (const t of L) { if (E.parar) break; try { await una(t) } catch (e) { E.err.push([t.cu, t.cod, String(e.message || e).slice(0, 200)]) } E.hechos++ } }));
    E.corriendo = false;
  }
  return { E, iniciar, parar: () => { E.parar = true }, titulos };
})();
