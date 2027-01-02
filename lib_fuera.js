// ============================================================================
// Publicaciones "fuera de listado" ya revisadas por Daniel (attr/fuera_rev3.json, exportadas del artefacto):
//  1) ANALIZAR (no toca nada): estado en vivo y decisión por publicación
//     - finalizada → eliminar · repetida (misma cuenta, mismo código y mismo título) → eliminar la que menos vendió
//     - código que no está en ningún proveedor → va a LISTADOS y se pausa (re-codificar)
//     - Hyundai / Kia / Iveco en el título → va a LISTADOS y después se pasa a "Adaptable A"
//     - el resto → va a LISTADOS y se mejora (atributos, descripción con el formato de la cuenta, compatibilidades y fotos)
//  2) APLICAR: LISTADOS + pausas + atributos + descripción + compatibilidades (servidor). Las fotos las arma el navegador
//     con STOCKPUB.completar('api/fuera/completar.json'). Las eliminaciones van aparte y solo con confirmación.
// ============================================================================
const fs = require('fs');
const path = require('path');

module.exports = function montarFuera(ctx) {
  const { route, requireAuth, parseBody, sendJSON, DATA_DIR, mlGet, INTERNO_KEY, PORT } = ctx;
  const A = () => global.ASIS;
  const admin = req => { const s = requireAuth(req); return s && s.role === 'admin' ? s : null };
  const FE = path.join(DATA_DIR, 'fuera_rev3_estado.json');
  let E = null; try { E = JSON.parse(fs.readFileSync(FE, 'utf8')) } catch (e) { }
  const guardar = () => { try { fs.writeFileSync(FE, JSON.stringify(E)) } catch (e) { } };
  const api = async (u, b) => { for (let t = 0; t < 4; t++) { try { const r = await fetch('http://127.0.0.1:' + PORT + u, { method: 'POST', headers: { 'x-interno': INTERNO_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); if (r.status >= 500) throw new Error('http ' + r.status); return await r.json() } catch (e) { await new Promise(z => setTimeout(z, 5000)) } } throw new Error('sin respuesta ' + u) };
  const N = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const MARCAS = /\b(hyundai|kia|iveco|scania)\b/i;
  const PROVS = ['DM', 'CROMOSOL', 'OTERO', 'BBA'];

  // código: simple o combo ("A - B", "A + B", "819/I 819/d", "135/D-I + 136/D -I")
  function piezas(c) {
    c = String(c || '').replace(/\s+/g, ' ').trim(); if (!c) return [];
    let P = /\s[-+]\s|\s\+|\+\s|\+/.test(c) ? c.split(/\s*[+]\s*|\s+-\s+/) : c.split(' ').length === 2 && c.split(' ').every(x => /\d/.test(x) && /\//.test(x)) ? c.split(' ') : [c];
    const out = []; for (let x of P) { x = x.trim().replace(/\s+/g, ''); if (!x) continue; const m = x.match(/^(.*\/)([DI])-([DI])$/i); if (m) { out.push(m[1] + m[2].toUpperCase(), m[1] + m[3].toUpperCase()) } else out.push(x.replace(/([a-z])$/, l => l.toUpperCase())) }
    return out;
  }
  function codigoListado(r) {   // [codigo, proveedor] para LISTADOS y el costo
    const ps = piezas(r.c); if (!ps.length) return null; const cc = A().costos();
    if (ps.length === 1) { const k = A().costoCodigo(ps[0], r.p, cc); return { cod: ps[0], prov: r.p || (k && k.prov) || '', costo: k, piezas: ps } }
    const partes = []; let tot = 0, ok = true; for (const x of ps) { const k = A().costoCodigo(x, PROVS.includes(r.p) ? r.p : null, cc); if (!k) { ok = false; partes.push(x + '_' + (PROVS.includes(r.p) ? r.p : 'CROMOSOL') + ' x1') } else { tot += k.cost; partes.push(x + '_' + k.prov + ' x1') } }
    return { cod: partes.join(' + '), prov: 'COMBOS', costo: ok ? { cost: tot } : null, piezas: ps, combo: true };
  }
  const tokenCu = cu => A().tokenDe(cu);
  async function vivos(cu, ids) { const out = {}; const tk = await tokenCu(cu);
    for (let i = 0; i < ids.length; i += 20) { try { const r = await mlGet('https://api.mercadolibre.com/items?ids=' + ids.slice(i, i + 20).join(',') + '&attributes=id,title,status,sub_status,sold_quantity,available_quantity,category_id,variations', tk); for (const x of r || []) if (x && x.body && x.body.id) out[x.body.id] = x.body } catch (e) { } }
    return out }

  async function analizar() {
    const F = JSON.parse(fs.readFileSync(path.join(__dirname, 'attr', 'fuera_rev3.json'), 'utf8'));
    const porCu = {}; for (const r of F) (porCu[r.cu] = porCu[r.cu] || []).push(r);
    const V = {}; for (const cu of Object.keys(porCu)) Object.assign(V, await vivos(cu, porCu[cu].map(r => r.id)));
    const L = await A().listados(); const yaEn = new Set(L.map(x => x.id));
    const R = [];
    for (const r of F) {
      const v = V[r.id]; const cl = codigoListado(r); const o = { cu: r.cu, id: r.id, titulo: (v && v.title) || r.tl || r.tc, codigo: cl ? cl.cod : r.c, proveedor: cl ? cl.prov : r.p, estado: v ? v.status : 'no existe', vendidas: v ? v.sold_quantity : 0 };
      if (!v || (v.sub_status || []).includes('deleted')) o.decision = 'ya no existe';
      else if (v.status === 'closed') o.decision = 'eliminar (finalizada)';
      else if (!cl) o.decision = 'revisar código';
      else if (!cl.costo) o.decision = 'LISTADOS + pausar (el código no está en ningún proveedor: re-codificar)';
      else if (MARCAS.test(o.titulo)) o.decision = 'LISTADOS + pasar a "Adaptable A"';
      else o.decision = 'LISTADOS + mejorar';
      if (yaEn.has(r.id) && /^LISTADOS/.test(o.decision)) o.decision = o.decision.replace(/^LISTADOS/, 'ya en LISTADOS');
      o._cl = cl; o._r = r; R.push(o);
    }
    // repetidas dentro de la misma cuenta (mismo código y mismo título): queda la que más vendió
    const grupos = {}; for (const o of R) if (/LISTADOS/.test(o.decision)) { const k = o.cu + '|' + N(o.codigo) + '|' + N(o.titulo); (grupos[k] = grupos[k] || []).push(o) }
    for (const g of Object.values(grupos)) if (g.length > 1) { g.sort((a, b) => (b.vendidas || 0) - (a.vendidas || 0) || (a.estado === 'active' ? -1 : 1)); for (const o of g.slice(1)) { o.decision = 'eliminar (repetida de ' + g[0].id + ')' } }
    // repetidas contra lo que ya está en LISTADOS de la misma cuenta
    const idx = {}; for (const x of L) { const k = A().alias(x.cuenta === 'RUIZ' ? 'DARIO' : x.cuenta) + '|' + N(x.c[0]) + '|' + N(x.titulo); idx[k] = x.id }
    for (const o of R) if (/LISTADOS/.test(o.decision)) { const k = o.cu + '|' + N(o.codigo) + '|' + N(o.titulo); if (idx[k] && idx[k] !== o.id) o.decision = 'eliminar (repetida de ' + idx[k] + ', que ya está en LISTADOS)' }
    E = { analizado: Date.now(), filas: R.map(({ _cl, _r, ...o }) => Object.assign(o, { _r, combo: !!(_cl && _cl.combo), piezas: _cl ? _cl.piezas : [] })), aplicado: {} }; guardar();
    return resumen();
  }
  function resumen() { const c = {}; for (const o of E.filas) { const k = o.decision.replace(/ de MLA\d+.*\)$/, ')'); c[k] = (c[k] || 0) + 1 } return { total: E.filas.length, decisiones: c, analizado: E.analizado, aplicado: E.aplicado } }

  // ---------- aplicar: LISTADOS + pausas + atributos + descripción + compatibilidades ----------
  async function mejorar(o) {
    const r = o._r; const res = [];
    const ps = await Promise.all((o.piezas || []).map(x => A().prodDe(x))); const p0 = ps.find(Boolean);
    const tk = await tokenCu(o.cu);
    // atributos: marca del proveedor, número de pieza (OEM o código), lado
    if (p0) { const attrs = []; const cod0 = (o.piezas || [])[0]; const v = (p0.codigos || []).find(x => N(x.cod) === N(cod0)) || (p0.codigos || [])[0];
      if (v && v.marca) attrs.push({ id: 'BRAND', value_name: v.marca }); attrs.push({ id: 'PART_NUMBER', value_name: p0.oem || cod0 });
      const L = o.combo ? 'Ambos lados' : (A().ladoDe(p0.lado || '', '') === 'D' ? 'Derecho' : A().ladoDe(p0.lado || '', '') === 'I' ? 'Izquierdo' : null); if (L) attrs.push({ id: 'SIDE_POSITION', value_name: L });
      for (const a of attrs) { const j = await api('/api/pub/item/put', { id: o.id, confirmar: true, body: { attributes: [a] } }).catch(() => null); res.push(a.id + (j && j.ok ? ' ok' : ' no')) } }
    // descripción con el formato de la cuenta
    const titulo = o.titulo; const d = A().descCuenta(o.cu, titulo, A().datosDesc(titulo, ps, o.combo), o.combo ? null : await A().linkOtroLado(o.cu, (o.piezas || [])[0]).catch(() => null));
    const jd = await api('/api/pub/item/texto', { id: o.id, descripcion: d, confirmar: true }).catch(() => null); res.push('descripción ' + (jd && jd.descripcion === 'ok' ? 'ok' : 'no'));
    o._desc = d;
    // compatibilidades: se copian de otra publicación del mismo código que ya las tenga
    let hecho = false; const L = await A().listados(); const gem = L.filter(x => x.id !== o.id && [x.c[0], x.c[2], x.c[4]].some(c => N(c) === N(o.codigo))).slice(0, 6).map(x => x.id);
    if (gem.length) { const j = await api('/api/compat/copiar', { items: [{ a: o.id, de: gem }], aplicar: true }).catch(() => null); hecho = !!j; res.push('compatibilidades ' + (j ? JSON.stringify((j.resultados || j.out || [])[0] || {}).slice(0, 60) : 'no')) } else res.push('compatibilidades: no hay otra publicación del código para copiar');
    return res.join(' · ');
  }
  async function aplicar() {
    if (!E) throw new Error('primero analizar'); E.corriendo = true; guardar();
    // 1) LISTADOS por cuenta
    const porCu = {}; for (const o of E.filas) if (/^LISTADOS/.test(o.decision) && !E.aplicado[o.id + ':lt']) (porCu[o.cu] = porCu[o.cu] || []).push(o);
    for (const [cu, L] of Object.entries(porCu)) { for (let i = 0; i < L.length; i += 100) { const filas = L.slice(i, i + 100).map(o => { const r = o._r; return [o.id, r.fx, r.pk, r.sh, r.tc, r.tl, o.codigo, o.proveedor, r.c2, r.p2, r.c3, r.p3] });
      const j = await api('/api/listado/agregar', { hoja: cu, filas }).catch(e => ({ error: e.message })); for (const o of L.slice(i, i + 100)) E.aplicado[o.id + ':lt'] = j && j.ok ? 'ok' : 'error: ' + String((j && j.error) || '').slice(0, 80) } guardar() }
    A().olvidarListados();
    // 2) pausar las que no tienen proveedor
    const pau = E.filas.filter(o => /pausar/.test(o.decision) && o.estado === 'active' && !E.aplicado[o.id + ':pausa']).map(o => o.id);
    for (let i = 0; i < pau.length; i += 20) { const j = await api('/api/pub/pausar', { ids: pau.slice(i, i + 20), confirmar: true }).catch(() => null); for (const id of pau.slice(i, i + 20)) E.aplicado[id + ':pausa'] = j ? 'ok' : 'error' } guardar();
    // 3) mejorar (atributos, descripción, compatibilidades)
    for (const o of E.filas.filter(o => /mejorar|Adaptable/.test(o.decision) && !E.aplicado[o.id + ':mej'])) { try { E.aplicado[o.id + ':mej'] = await mejorar(o) } catch (e) { E.aplicado[o.id + ':mej'] = 'error: ' + String(e.message || e).slice(0, 100) } E.n = (E.n || 0) + 1; if (E.n % 10 === 0) guardar() }
    E.corriendo = false; E.fin = Date.now(); guardar();
  }

  if (E && E.corriendo) setTimeout(() => { aplicar().catch(e => { E.corriendo = false; E.error = e.message; guardar() }) }, 45e3);   // retoma después de un reinicio
  // listas temporales para el navegador (por ejemplo, lo que falta completar de fotos)
  const TMP = path.join(DATA_DIR, 'tmp_json'); try { fs.mkdirSync(TMP, { recursive: true }) } catch (e) { }
  route('POST', '/api/tmp/json', async (req, res) => { if (!admin(req)) return sendJSON(res, 403, { error: 'Solo admin' }); const b = await parseBody(req); const n = String(b.n || '').replace(/[^a-z0-9_]/gi, ''); if (!n) return sendJSON(res, 400, { error: 'falta n' }); fs.writeFileSync(path.join(TMP, n + '.json'), JSON.stringify(b.data || {})); sendJSON(res, 200, { ok: true, lista: 'api/tmp/json?n=' + n + '&' }) });
  route('GET', '/api/tmp/json', async (req, res) => { if (!admin(req)) return sendJSON(res, 403, { error: 'Solo admin' }); const n = String(new URL(req.url, 'http://x').searchParams.get('n') || '').replace(/[^a-z0-9_]/gi, ''); try { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(fs.readFileSync(path.join(TMP, n + '.json'))) } catch (e) { sendJSON(res, 404, { error: 'no existe' }) } });
  route('POST', '/api/fuera/analizar', async (req, res) => { if (!admin(req)) return sendJSON(res, 403, { error: 'Solo admin' }); try { sendJSON(res, 200, await analizar()) } catch (e) { sendJSON(res, 500, { error: e.message }) } });
  route('POST', '/api/fuera/aplicar', async (req, res) => { if (!admin(req)) return sendJSON(res, 403, { error: 'Solo admin' }); if (E && E.corriendo) return sendJSON(res, 409, { error: 'ya está corriendo' }); aplicar().catch(e => { if (E) { E.corriendo = false; E.error = e.message; guardar() } }); sendJSON(res, 200, { ok: true }) });
  route('GET', '/api/fuera/estado', async (req, res) => { if (!admin(req)) return sendJSON(res, 403, { error: 'Solo admin' }); if (!E) return sendJSON(res, 200, { estado: 'sin analizar' });
    const q = new URL(req.url, 'http://x').searchParams; const out = resumen(); out.corriendo = !!E.corriendo; out.mejoradas = Object.keys(E.aplicado).filter(k => k.endsWith(':mej')).length; out.error = E.error;
    if (q.get('detalle')) out.filas = E.filas.filter(o => !q.get('solo') || o.decision.startsWith(q.get('solo'))).map(({ _r, _desc, ...o }) => Object.assign(o, { hecho: [E.aplicado[o.id + ':lt'], E.aplicado[o.id + ':mej']].filter(Boolean).join(' · ') }));
    sendJSON(res, 200, out) });
  // lista para que el navegador arme las fotos (STOCKPUB.completar): solo las mejoradas, no combos
  route('GET', '/api/fuera/completar.json', async (req, res) => { if (!admin(req)) return sendJSON(res, 403, { error: 'Solo admin' }); const J = {};
    if (E) for (const o of E.filas) if (/mejorar|Adaptable/.test(o.decision) && !o.combo && (o.piezas || []).length === 1) J[o.id] = { cu: o.cu, cod: o.piezas[0], codcat: o.piezas[0], prov: o.proveedor, t: o.titulo, desc: o._desc || '' };
    sendJSON(res, 200, J) });
  // eliminar (solo lo que se confirme)
  route('POST', '/api/fuera/eliminar', async (req, res) => { if (!admin(req)) return sendJSON(res, 403, { error: 'Solo admin' }); const b = await parseBody(req); if (!b.confirmar || !E) return sendJSON(res, 400, { error: 'falta confirmar' });
    const ids = E.filas.filter(o => o.decision.startsWith('eliminar')).map(o => o.id); const out = [];
    for (let i = 0; i < ids.length; i += 12) { const j = await api('/api/items/eliminar', { ids: ids.slice(i, i + 12), confirmar: true }).catch(() => null); for (const x of ((j && j.resultados) || [])) { out.push(x); E.aplicado[x.id + ':elim'] = x.estado || x.error } } guardar();
    sendJSON(res, 200, { eliminadas: out.filter(x => !x.error).length, errores: out.filter(x => x.error).length }) });
};
