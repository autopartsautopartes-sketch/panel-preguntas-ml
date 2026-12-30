// Hyundai: crear la publicación nueva con "Adaptable A <modelo>" (sin la marca) y después eliminar la vieja.
window.HYUNDAI = (() => {
  const E = { hechos: 0, ok: [], err: [], saltadas: [], corriendo: false };
  const post = async (u, b) => { for (let t = 0; t < 4; t++) { try { const r = await fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); if (r.status >= 500) throw new Error(r.status); return await r.json() } catch (e) { await new Promise(z => setTimeout(z, 8000)) } } throw new Error('sin respuesta ' + u) };
  const ml = async (cu, p) => { const j = await post('/api/pub/ml', { cuenta: cu, paths: [p] }); const o = j.out[0]; if (o.error) throw new Error(o.error); return o.r };
  const REF = { ANTO: 'MLA2104884620' };
  const sinHy = s => String(s || '').replace(/\bHYUNDAI\b\s*[-–\/]?\s*/gi, '').replace(/ {2,}/g, ' ');
  function nuevoTitulo(t) {
    let n = String(t || '').replace(/\bHyundai\b\s*/i, 'Adaptable A ').replace(/ {2,}/g, ' ').trim();
    if (!/adaptable a/i.test(n)) return null;
    const pasos = [x => x.replace(/\b(\d{4}) (?:\d{4} )*(?:Al|A) (\d{4})\b/gi, '$1/$2'), x => x.replace(/\b(\d{2}) (?:\d{2} )*(?:Al|A) (\d{2,4})\b/gi, '$1/$2'),
      x => x.replace(/\bDelantero\b/i, 'Del').replace(/\bDelantera\b/i, 'Del'), x => x.replace(/\bTrasero\b/i, 'Tras').replace(/\bTrasera\b/i, 'Tras'),
      x => x.replace(/\bIzquierdo\b/i, 'Izq').replace(/\bDerecho\b/i, 'Der')];
    for (const f of pasos) { if (n.length <= 60) break; n = f(n).replace(/ {2,}/g, ' ').trim() }
    return n.length <= 60 ? n : null;
  }
  async function una([cu, id]) {
    const it = await ml(cu, '/items/' + id);
    if (!it || it.status === 'closed' || it.deleted) { E.saltadas.push([cu, id, 'ya no está activa: ' + (it && it.status)]); return }
    if ((it.variations || []).length) { E.saltadas.push([cu, id, 'tiene variantes']); return }
    const fam = nuevoTitulo(it.family_name || it.title); if (!fam) { E.saltadas.push([cu, id, 'no entra "Adaptable A" en 60 letras: ' + (it.family_name || it.title)]); return }
    let desc = ''; try { desc = (await ml(cu, '/items/' + id + '/description')).plain_text || '' } catch (e) { }
    const ca = await ml(cu, '/categories/' + it.category_id + '/attributes'); const okA = new Map(ca.map(a => [a.id, a]));
    const attrs = (it.attributes || []).filter(a => okA.has(a.id) && !(okA.get(a.id).tags || {}).read_only && a.id !== 'ITEM_CONDITION' && (a.value_id || a.value_name))
      .map(a => a.value_id && okA.get(a.id).values && okA.get(a.id).values.some(v => v.id === a.value_id) ? { id: a.id, value_id: a.value_id } : { id: a.id, value_name: sinHy(a.value_name) || a.value_name });
    const item = { family_name: fam, category_id: it.category_id, price: it.price, currency_id: it.currency_id, available_quantity: Math.max(1, it.available_quantity || 1), buying_mode: it.buying_mode || 'buy_it_now',
      condition: it.condition || 'new', listing_type_id: it.listing_type_id, pictures: (it.pictures || []).slice(0, 10).map(p => ({ id: p.id })), attributes: attrs,
      sale_terms: (it.sale_terms || []).filter(s => ['WARRANTY_TYPE', 'WARRANTY_TIME'].includes(s.id)).map(s => s.value_id ? { id: s.id, value_id: s.value_id } : { id: s.id, value_name: s.value_name }),
      shipping: { mode: (it.shipping || {}).mode || 'me2', local_pick_up: !!(it.shipping || {}).local_pick_up, free_shipping: !!(it.shipping || {}).free_shipping } };
    if ((it.tags || []).includes('pcj-co-funded')) item.tags = ['pcj-co-funded'];
    const c = await post('/api/items/crear', { cuenta: cu, item, descripcion: sinHy(desc), aplicar: true });
    if (!c.id) { E.err.push([cu, id, String(c.error || '').slice(0, 300)]); return }
    // compatibilidades
    try { const cp = await ml(cu, '/items/' + id + '/compatibilities'); const L = ((cp && (cp.products || cp.compatibilities)) || []).map(x => x.catalog_product_id || x.product_id || x.id).filter(Boolean); if (L.length) await post('/api/compat/cargar', { items: [{ id: c.id, productos: L }], aplicar: true }) } catch (e) { }
    // mismo estado que la vieja
    if (it.status === 'paused' && !REF[cu]) { try { await post('/api/pub/pausar', { ids: [c.id], confirmar: true }) } catch (e) { } }
    if (REF[cu] && it.status === 'active') { try { await post('/api/pub/stock', { ids: [c.id], qty: it.available_quantity || 20, confirmar: true, activar: true, ref: REF[cu] }) } catch (e) { } }
    // recién ahora se elimina la vieja
    const d = await post('/api/items/eliminar', { ids: [id], confirmar: true }); const de = (d.resultados || [])[0] || {};
    E.ok.push([cu, id, c.id, fam, de.estado || 'error al eliminar', (it.attributes.find(a => a.id === 'SELLER_SKU') || {}).value_name || '']);
  }
  async function iniciar() {
    const L = await (await fetch('/api/atributos/archivo?n=hy649')).json(); E.total = L.length; E.corriendo = true;
    for (const x of L) { if (E.parar) break; try { await una(x) } catch (e) { E.err.push([x[0], x[1], String(e.message || e).slice(0, 200)]) } E.hechos++ }
    E.corriendo = false;
  }
  return { iniciar, E, parar: () => { E.parar = true } };
})();
