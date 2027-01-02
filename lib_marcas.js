// ============================================================================
// Marcas que no se pueden nombrar en Mercado Libre (Hyundai, Kia, Iveco): el título va "Adaptable A <modelo>".
// Por cada publicación de LISTADOS_TODOS con la marca en el título:
//  1) si Mercado Libre deja cambiar el título (sin ventas): se cambia título y descripción en la misma publicación;
//  2) si no: se vuelve a publicar con el título nuevo (mismas fotos, atributos, precio, tipo y compatibilidades),
//     se deja en el mismo estado y se elimina la vieja.
// En los dos casos se actualiza la fila de LISTADOS_TODOS (item_id y títulos). Corre en el servidor y retoma si se reinicia.
// ============================================================================
const fs = require('fs');
const path = require('path');

module.exports = function montarMarcas(ctx) {
  const { route, requireAuth, parseBody, sendJSON, DATA_DIR, SP, LT_ID, ltQ, INTERNO_KEY, PORT } = ctx;
  const HOJAS = ['MARA', 'EXPRESS', 'MARCOS', 'DARIO', 'ANTO', 'JORGE'];
  const F = path.join(DATA_DIR, 'marcas_job.json');
  const admin = req => { const s = requireAuth(req); return s && s.role === 'admin' ? s : null };
  let J = null; try { J = JSON.parse(fs.readFileSync(F, 'utf8')) } catch (e) { }
  const guardar = () => { try { fs.writeFileSync(F, JSON.stringify(J)) } catch (e) { } };
  const api = async (u, b) => { for (let t = 0; t < 4; t++) { try { const r = await fetch('http://127.0.0.1:' + PORT + u, { method: 'POST', headers: { 'x-interno': INTERNO_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); if (r.status >= 500) throw new Error('http ' + r.status); return await r.json() } catch (e) { await new Promise(z => setTimeout(z, 6000)) } } throw new Error('sin respuesta ' + u) };
  const ml = async (cu, p) => { const j = await api('/api/pub/ml', { cuenta: cu, paths: [p] }); const o = (j.out || [])[0] || {}; if (o.error) throw new Error(o.error); return o.r };
  const RX = marcas => new RegExp('\\b(' + marcas.join('|') + ')\\b', 'i');
  const sinMarca = (s, marcas) => String(s || '').replace(new RegExp('\\b(' + marcas.join('|') + ')\\b\\s*[-–\\/]?\\s*', 'gi'), '').replace(/ {2,}/g, ' ');
  const sinT = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  function nuevoTitulo(t, marcas) {
    let n = String(t || '');
    n = /adaptable a/i.test(n) ? sinMarca(n, marcas) : n.replace(new RegExp('\\b(' + marcas.join('|') + ')\\b\\s*', 'i'), 'Adaptable A ');
    n = sinMarca(n, marcas).replace(/ {2,}/g, ' ').trim(); if (!/adaptable a/i.test(n)) return null;
    const pasos = [x => x.replace(/\b((?:19|20)\d\d)(?: (?:19|20)\d\d)+ ((?:19|20)\d\d)\b/g, '$1/$2'), x => x.replace(/\b(\d{4}) (?:\d{4} )*(?:Al|A) (\d{4})\b/gi, '$1/$2'), x => x.replace(/\b(\d{2}) (?:\d{2} )*(?:Al|A) (\d{2,4})\b/gi, '$1/$2'),
      x => x.replace(/\bDelantero\b/i, 'Del').replace(/\bDelantera\b/i, 'Del'), x => x.replace(/\bTrasero\b/i, 'Tras').replace(/\bTrasera\b/i, 'Tras'),
      x => x.replace(/\bIzquierdo\b/i, 'Izq').replace(/\bDerecho\b/i, 'Der'),
      x => x.replace(/\s*\b(Nuevo|Nueva|Importado|Importada|Original|Calidad|Premium|Primera)\b/gi, ''), x => x.replace(/\bExterior\b/i, 'Ext').replace(/\bExt\.(?=\s)/i, 'Ext'),
      x => x.replace(/\bIzquierda\b/i, 'Izq').replace(/\bDerecha\b/i, 'Der').replace(/\bEl[eé]ctric([oa])\b/i, 'Elect'),
      x => x.replace(/\s*\([^)]*\)/g, ''), x => x.replace(/\b(19|20)(\d\d)\/(19|20)(\d\d)\b/g, '$2/$4')];   // si aun así no entra, se saltea y queda en la lista para hacerla a mano
    for (const f of pasos) { if (n.length <= 60) break; n = f(n).replace(/ {2,}/g, ' ').trim() }
    return n.length <= 60 ? n : null;
  }
  async function candidatos(marcas) {
    const rx = RX(marcas), out = [];
    for (const h of HOJAS) { const v = (await SP.sheets(LT_ID + '/values/' + encodeURIComponent(ltQ(h) + '!A:F'))).values || [];
      v.forEach((r, i) => { if (i && /^MLA\d+$/.test(String(r[0] || '').trim()) && (rx.test(r[4] || '') || rx.test(r[5] || ''))) out.push({ cu: h, id: String(r[0]).trim(), t: r[4] || r[5] || '' }) }) }
    return out;
  }
  const REF = { ANTO: 'MLA2104884620' };   // ANTO: stock multiorigen
  async function una(x, marcas, i) {
    const { cu, id } = x; const rx = RX(marcas);
    const it = await ml(cu, '/items/' + id);
    if (!it || it.deleted || (it.sub_status || []).includes('deleted') || !['active', 'paused'].includes(it.status)) return { cu, id, res: 'saltada', motivo: 'no está activa ni pausada (' + (it && it.status) + ')' };
    const viejoT = it.family_name || it.title || x.t;
    const enc = (J.enCurso || {})[i]; if (enc && enc.nuevo) {   // se reinició en el medio: la nueva ya estaba creada, solo falta terminar
      let lt = null; try { lt = await api('/api/listado/cambiar-id', { hoja: cu, cambios: [{ viejo: id, nuevo: enc.nuevo, tc: enc.titulo }] }) } catch (e) { }
      const d = await api('/api/items/eliminar', { ids: [id], confirmar: true }); const de = ((d && d.resultados) || [])[0] || {}; delete J.enCurso[i];
      return { cu, id, res: 'republicada', nuevo: enc.nuevo, titulo: enc.titulo, vieja: de.estado || 'no se pudo eliminar', listado: lt && lt.cambiadas ? 'ok' : 'NO' } }
    if (!rx.test(it.title || '') && !rx.test(it.family_name || '')) { await api('/api/listado/cambiar-id', { hoja: cu, cambios: [{ viejo: id, nuevo: id, tc: it.title }] }); return { cu, id, res: 'ya estaba bien', titulo: it.title } }
    const nt = (x.forzado && x.forzado.length <= 60 && !rx.test(x.forzado)) ? x.forzado : nuevoTitulo(viejoT, marcas); if (!nt) return { cu, id, res: 'saltada', motivo: 'no entra "Adaptable A" en 60 letras: ' + viejoT };
    let desc = ''; try { desc = (await ml(cu, '/items/' + id + '/description')).plain_text || '' } catch (e) { }
    const desc2 = rx.test(desc) ? sinMarca(desc, marcas) : '';
    // 1) intentar cambiar el título en la misma publicación
    if (!(it.sold_quantity > 0) && !(it.variations || []).length) {
      const r = await api('/api/pub/item/texto', { id, titulo: nt, descripcion: desc2 || undefined, confirmar: true });
      const ahora = (r && r.ahora) || {};
      if (r && /^ok/.test(String(r.titulo || '')) && !rx.test(ahora.title || '')) {
        await api('/api/listado/cambiar-id', { hoja: cu, cambios: [{ viejo: id, nuevo: id, tc: ahora.title || nt }] });
        return { cu, id, res: 'título cambiado', titulo: ahora.title || nt };
      }
    }
    if ((it.variations || []).length) return { cu, id, res: 'saltada', motivo: 'tiene variantes y no se puede cambiar el título: hay que hacerla a mano' };
    // 2) volver a publicar con el título nuevo
    const ca = await ml(cu, '/categories/' + it.category_id + '/attributes'); const okA = new Map(ca.map(a => [a.id, a]));
    const attrs = (it.attributes || []).filter(a => okA.has(a.id) && !(okA.get(a.id).tags || {}).read_only && a.id !== 'ITEM_CONDITION' && (a.value_id || a.value_name))
      .map(a => { const def = okA.get(a.id), vs = def.values || [];
        if (a.value_id && vs.some(v => v.id === a.value_id)) return { id: a.id, value_id: a.value_id };
        if (vs.length && def.value_type === 'list') { const v = vs.find(v => sinT(v.name) === sinT(a.value_name)) || vs.find(v => sinT(v.name).startsWith(sinT(a.value_name).slice(0, 3))); return v ? { id: a.id, value_id: v.id } : null }
        return { id: a.id, value_name: sinMarca(a.value_name, marcas).trim() || a.value_name } }).filter(Boolean);
    for (const a of (it.attributes || [])) if (/^SELLER_PACKAGE_/.test(a.id) && a.value_name && !attrs.some(z => z.id === a.id)) attrs.push({ id: a.id, value_name: a.value_name });
    const item = { family_name: nt, category_id: it.category_id, price: it.price, currency_id: it.currency_id, available_quantity: Math.max(1, it.available_quantity || 1), buying_mode: it.buying_mode || 'buy_it_now',
      condition: it.condition || 'new', listing_type_id: it.listing_type_id, pictures: (it.pictures || []).slice(0, 12).map(p => ({ id: p.id })), attributes: attrs,
      sale_terms: (it.sale_terms || []).filter(s => ['WARRANTY_TYPE', 'WARRANTY_TIME'].includes(s.id)).map(s => s.value_id ? { id: s.id, value_id: s.value_id } : { id: s.id, value_name: s.value_name }),
      shipping: { mode: (it.shipping || {}).mode || 'me2', local_pick_up: !!(it.shipping || {}).local_pick_up, free_shipping: !!(it.shipping || {}).free_shipping } };
    if ((it.tags || []).includes('pcj-co-funded')) item.tags = ['pcj-co-funded'];
    const d2 = desc2 || desc;
    let c = await api('/api/items/crear', { cuenta: cu, item, descripcion: d2, aplicar: true });
    if (!c.id) { const er = String(c.error || ''); const sku = ((it.attributes || []).find(a => a.id === 'SELLER_SKU') || {}).value_name || '';
      const DEF = { BRAND: 'Genérica', PART_NUMBER: sku.replace(/_.*$/, '') || id, MODEL: nt.replace(/^.*Adaptable A\s*/i, '').split(' ')[0] || 'Universal', VALUE_ADDED_TAX: '21 %', IMPORT_DUTY: '0 %', IS_COMPLETE_SET: 'No', VEHICLE_TYPE: 'Auto/Camioneta' };
      let cambio = false; for (const m of er.matchAll(/\[([A-Z_,\s]+)\] (?:are|is) (?:conditionally )?required/g)) for (const a of m[1].split(',').map(z => z.trim())) if (DEF[a] && !item.attributes.some(z => z.id === a)) { item.attributes.push({ id: a, value_name: DEF[a] }); cambio = true }
      if (cambio) c = await api('/api/items/crear', { cuenta: cu, item, descripcion: d2, aplicar: true }) }
    if (!c.id) return { cu, id, res: 'error', motivo: String(c.error || 'Mercado Libre no aceptó la nueva').slice(0, 300) };
    J.enCurso = J.enCurso || {}; J.enCurso[i] = { nuevo: c.id, titulo: nt }; guardar();
    try { await api('/api/compat/copiar', { items: [{ a: c.id, de: [id] }], aplicar: true }) } catch (e) { }
    if (it.status === 'paused' && !REF[cu]) { try { await api('/api/pub/pausar', { ids: [c.id], confirmar: true }) } catch (e) { } }
    if (REF[cu] && it.status === 'active') { try { await api('/api/pub/stock', { ids: [c.id], qty: it.available_quantity || 20, confirmar: true, activar: true, ref: REF[cu] }) } catch (e) { } }
    let lt = null; try { lt = await api('/api/listado/cambiar-id', { hoja: cu, cambios: [{ viejo: id, nuevo: c.id, tc: nt }] }) } catch (e) { }
    const d = await api('/api/items/eliminar', { ids: [id], confirmar: true }); const de = ((d && d.resultados) || [])[0] || {};
    delete J.enCurso[i];
    return { cu, id, res: 'republicada', nuevo: c.id, titulo: nt, vieja: de.estado || 'no se pudo eliminar', listado: lt && lt.cambiadas ? 'ok' : 'NO' };
  }
  async function correr() {
    if (!J || J.corriendo === 'si' && J._vivo) return; J.corriendo = 'si'; J._vivo = true; guardar();
    const porCu = {}; J.lista.forEach((x, i) => { if (!J.hechos[i]) (porCu[x.cu] = porCu[x.cu] || []).push(i) });
    await Promise.all(Object.values(porCu).map(async L => { for (const i of L) { if (J.parar) break; let r; try { r = await una(J.lista[i], J.marcas, i) } catch (e) { r = { cu: J.lista[i].cu, id: J.lista[i].id, res: 'error', motivo: String(e.message || e).slice(0, 200) } } J.hechos[i] = r; J.n = Object.keys(J.hechos).length; guardar() } }));
    J.corriendo = J.parar ? 'detenido' : 'terminado'; J._vivo = false; J.fin = Date.now(); guardar();
  }
  if (J && J.corriendo === 'si') { J._vivo = false; setTimeout(() => correr().catch(e => console.error('[MARCAS]', e.message)), 60e3) }   // retoma después de un reinicio

  route('POST', '/api/marcas/iniciar', async (req, res) => {
    if (!admin(req)) return sendJSON(res, 403, { error: 'Solo admin' });
    const b = await parseBody(req); const marcas = (b.marcas || ['hyundai', 'kia', 'iveco', 'scania']).map(m => String(m).toLowerCase().replace(/[^a-z]/g, '')).filter(Boolean);
    if (J && J.corriendo === 'si' && J._vivo) return sendJSON(res, 409, { error: 'Ya está corriendo' });
    const lista = await candidatos(marcas); const por = {}; for (const x of lista) por[x.cu] = (por[x.cu] || 0) + 1;
    if (b.probar) return sendJSON(res, 200, { probar: true, total: lista.length, por_cuenta: por, ejemplos: lista.slice(0, 15).map(x => ({ ...x, nuevo: nuevoTitulo(x.t, marcas) })) });
    J = { marcas, lista, hechos: {}, n: 0, inicio: Date.now(), corriendo: 'no' }; guardar(); correr().catch(e => console.error('[MARCAS]', e.message));
    sendJSON(res, 200, { ok: true, total: lista.length, por_cuenta: por });
  });
  route('GET', '/api/marcas/estado', async (req, res) => {
    if (!admin(req)) return sendJSON(res, 403, { error: 'Solo admin' }); if (!J) return sendJSON(res, 200, { estado: 'sin correr' });
    const R = Object.values(J.hechos); const cuenta = {}; for (const r of R) cuenta[r.res] = (cuenta[r.res] || 0) + 1;
    const q = new URL(req.url, 'http://x').searchParams;
    sendJSON(res, 200, { estado: J.corriendo, total: J.lista.length, hechas: R.length, resultado: cuenta, inicio: J.inicio, fin: J.fin, detalle: q.get('detalle') ? R.filter(r => (!q.get('solo') || r.res === q.get('solo')) && (!q.get('pendientes') || r.res !== 'republicada' || (r.vieja !== 'eliminada' || r.listado !== 'ok'))).slice(0, 3000) : undefined });
  });
  // títulos cortos con IA para las que no entran en 60 letras (con el modelo de título de su cuenta)
  const MODELO = { MARA: 'años todos seguidos en rango corto (2014 2015 2016) o "2013 2014 Al 2023"', EXPRESS: 'años cortos con barra (14/16)', MARCOS: '"2014 Al 2016"', DARIO: 'detalle antes de los años y años con barra (2014/2016)', ANTO: 'años con guion (2014-2016)', JORGE: '"2014 A 2016"' };
  async function tituloIA(t, cu) {
    const key = process.env.ANTHROPIC_API_KEY; if (!key) throw new Error('falta ANTHROPIC_API_KEY');
    const prompt = `Reescribí este título de Mercado Libre de repuestos para que tenga COMO MÁXIMO 60 caracteres.\nReglas: sacá la marca ${J.marcas.join('/')} y poné "Adaptable A" delante del modelo (sin la marca); el nombre del producto tiene que quedar EXACTAMENTE igual (no cambies ni abrevies la palabra del producto, p. ej. "Maquina Levanta Cristal" queda así); mantené SIEMPRE el modelo y su versión o código (ej. Tector 170E24, Daily 35S14, Eurotech 450E37): es lo que diferencia una publicación de otra; mantené el lado (podés abreviar Izquierdo→Izq, Derecho→Der, Delantero→Del, Trasero→Tras) y el rango de años (nunca un solo año; preferí el modelo de años de la cuenta ${cu}: ${MODELO[cu] || 'rango'}, pero si no entra usá años cortos con barra, ej. 10/15); si el título tiene un número de modelo roto por Excel (con \"e+\", p. ej. \"1.7e+24\"), SACALO: no intentes adivinar el modelo real; podés sacar palabras de relleno (Nuevo, Importado, Original, Calidad, paréntesis) y detalles menores. Sin comillas ni explicación: devolvé solo el título.\nTítulo: ${t}`;
    const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' }, body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-6', max_tokens: 800, messages: [{ role: 'user', content: prompt }] }) });
    const j = await r.json(); if (!r.ok) throw new Error('IA ' + r.status + ' ' + JSON.stringify(j.error || j).slice(0, 150)); const out = String(((j.content || []).find(c => c.type === 'text') || {}).text || '').replace(/["\n]/g, ' ').replace(/\s+/g, ' ').trim();
    return out;
  }
  route('POST', '/api/marcas/titulos-largos', async (req, res) => {
    if (!admin(req)) return sendJSON(res, 403, { error: 'Solo admin' }); if (!J) return sendJSON(res, 404, { error: 'no hay tarea' });
    if (J.corriendo === 'si' && J._vivo) return sendJSON(res, 409, { error: 'ya está corriendo' });
    const b = await parseBody(req).catch(() => ({})); const rx = RX(J.marcas); const out = [];
    const L = Object.entries(J.hechos).filter(([k, r]) => r.res === 'saltada' && /60 letras/.test(r.motivo || '')).slice(0, b.max || 1000);
    for (const [k, r] of L) { const viejo = String(r.motivo).replace(/^.*60 letras: /, ''); let t = ''; try { t = await tituloIA(viejo, J.lista[k].cu) } catch (e) { t = ''; r._err = e.message }
      const vistos = out.filter(o => o.cu === J.lista[k].cu && o.ok).map(o => o.nuevo.toLowerCase());
      const ok = !!(t && t.length <= 60 && !rx.test(t) && /adaptable a/i.test(t) && !vistos.includes(t.toLowerCase())); out.push({ id: r.id, cu: r.cu, viejo, nuevo: t, ok, err: r._err });
      if (ok && !b.probar) { J.lista[k].forzado = t; delete J.hechos[k] } }
    if (!b.probar) { J.parar = false; guardar(); correr().catch(e => console.error('[MARCAS]', e.message)) }
    sendJSON(res, 200, { total: L.length, listos: out.filter(x => x.ok).length, ejemplos: out.slice(0, 12), malos: out.filter(x => !x.ok).slice(0, 20) });
  });
  route('POST', '/api/marcas/reintentar', async (req, res) => {   // vuelve a pasar las que quedaron por título largo o error
    if (!admin(req)) return sendJSON(res, 403, { error: 'Solo admin' }); if (!J) return sendJSON(res, 404, { error: 'no hay tarea' });
    const b = await parseBody(req).catch(() => ({})); let n = 0;
    for (const [k, r] of Object.entries(J.hechos)) if (r.res === 'error' || (r.res === 'saltada' && /60 letras/.test(r.motivo || '')) || (b.revision && r.res === 'saltada' && /under_review/.test(r.motivo || ''))) { delete J.hechos[k]; n++ }
    J.parar = false; guardar(); if (!(J.corriendo === 'si' && J._vivo)) correr().catch(e => console.error('[MARCAS]', e.message)); sendJSON(res, 200, { ok: true, vuelven: n });
  });
  route('POST', '/api/marcas/detener', async (req, res) => { if (!admin(req)) return sendJSON(res, 403, { error: 'Solo admin' }); if (J) { J.parar = true; guardar() } sendJSON(res, 200, { ok: true }) });
};
