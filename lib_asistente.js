// ============================================================================
// ASISTENTE IA del panel — solo consulta (no crea, no modifica, no borra nada).
// Usa: catálogo completo (productos, equivalencias, aplicaciones, características),
// LISTADOS_TODOS, Mercado Libre en vivo, costos/stock de proveedores y stock propio.
// El manual de reglas lo edita el admin; la parte de precios/márgenes solo se usa si pregunta el admin.
// ============================================================================
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

module.exports = function montarAsistente(ctx) {
  const { route, requireAuth, parseBody, sendJSON, DATA_DIR, SP, LT_ID, ltQ, loadDB, getValidToken, mlGet } = ctx;
  const N = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
  const CUENTAS = { MARA: 'MARA_PRATO_8', EXPRESS: 'REPUESTOSEXPRESS_1', MARCOS: 'AUTOCHAPAUTOPARTES07', DARIO: 'RUIZDARIO20220906163653', ANTO: 'AUTOPARTESARG', JORGE: 'SAEZJORGE34' };
  const alias = c => { const u = String(c || '').toUpperCase().trim(); return u === 'RUIZ' ? 'DARIO' : u };

  // ---------- manual ----------
  const MAN_DIR = path.join(__dirname, 'data_manual');
  const manPath = n => path.join(DATA_DIR, 'asistente_' + n + '.md');
  function manual(n) { try { return fs.readFileSync(manPath(n), 'utf8') } catch (e) { } try { return fs.readFileSync(path.join(MAN_DIR, n + '.md'), 'utf8') } catch (e) { return '' } }

  // ---------- catálogo ----------
  let CAT = null, CAT_AT = 0, CAT_ORIGEN = '', CAT_ERR = '';
  async function bajarSupabase(n) {
    const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_KEY;
    if (!url || !key) return null;
    const r = await fetch(url.replace(/\/$/, '') + '/storage/v1/object/privado/asistente/' + n + '.json.gz', { headers: { apikey: key, Authorization: 'Bearer ' + key } });
    if (!r.ok) { CAT_ERR = n + ': HTTP ' + r.status; return null } return Buffer.from(await r.arrayBuffer());
  }
  async function cargarCatalogo(forzar) {
    if (CAT && !forzar && Date.now() - CAT_AT < 6 * 3600e3) return CAT;
    const orig = {}; CAT_ERR = '';
    const leer = async n => { let b = null; try { b = await bajarSupabase(n) } catch (e) { CAT_ERR = n + ': ' + e.message } orig[n] = b ? 'supabase' : 'copia del panel'; if (!b) b = fs.readFileSync(path.join(__dirname, 'data_catalogo', n + '.json.gz')); return JSON.parse(zlib.gunzipSync(b).toString('utf8')) };
    const [prod, vari, apl, car] = await Promise.all(['productos', 'variantes', 'aplicaciones', 'caracteristicas'].map(leer));
    const P = new Map(prod.map(p => [p.id, Object.assign({}, p, { codigos: [], apl: [], car: [] })]));
    const COD = new Map();
    for (const v of vari) { const p = P.get(v.p); if (!p) continue; for (const [prov, cod, marca] of v.c || []) { p.codigos.push({ prov, cod, marca: marca || v.me }); const k = N(cod); if (!COD.has(k)) COD.set(k, new Set()); COD.get(k).add(v.p) } }
    for (const [id, marca, modelo, version, d, h] of apl) { const p = P.get(id); if (p && p.apl.length < 60) p.apl.push([marca, modelo, version, d, h]) }
    for (const [id, col, val] of car) { const p = P.get(id); if (p && p.car.length < 20) p.car.push([col, val]) }
    const IDX = [...P.values()].map(p => ({ id: p.id, t: N([p.rubro, p.desc, p.oem, p.lado].join(' ')), a: N(p.apl.map(a => a.slice(0, 3).join(' ')).join(' ')) }));
    CAT = { P, COD, IDX }; CAT_AT = Date.now(); CAT_ORIGEN = [...new Set(Object.values(orig))].join(' + '); return CAT;
  }
  // refresco diario (08:30 AR) + al arrancar en segundo plano
  setTimeout(() => cargarCatalogo(true).catch(e => console.error('[ASIS] catálogo', e.message)), 90e3);
  setInterval(() => { const h = new Date(Date.now() - 3 * 3600e3); if (h.getUTCHours() === 8 && h.getUTCMinutes() < 10) cargarCatalogo(true).catch(() => { }) }, 10 * 60e3);

  function fichaProducto(p, corta) {
    const o = { id: p.id, rubro: p.rubro, descripcion: p.desc, lado: p.lado || '', oem: p.oem || '', codigos: p.codigos.map(c => `${c.prov} ${c.cod}${c.marca ? ' (' + c.marca + ')' : ''}`) };
    if (!corta) { o.compatibilidades = p.apl.map(([m, mo, ve, d, h]) => `${m} ${mo}${ve && ve !== mo ? ' (' + ve + ')' : ''} ${d || ''}${h && h !== d ? '-' + h : (d && !h ? ' en adelante' : '')}`.trim()); o.caracteristicas = p.car.map(([a, b]) => a + ': ' + b) }
    else o.compatibilidades = p.apl.slice(0, 6).map(([m, mo, ve, d, h]) => `${m} ${mo} ${d || ''}${h && h !== d ? '-' + h : ''}`.trim());
    return o;
  }

  // ---------- LISTADOS (caché 10 min) ----------
  let LT = null, LT_AT = 0;
  async function listados() {
    if (LT && Date.now() - LT_AT < 10 * 60e3) return LT;
    const out = [];
    for (const h of Object.keys(CUENTAS)) { const v = (await SP.sheets(LT_ID + '/values/' + encodeURIComponent(ltQ(h) + '!A:L'))).values || []; v.forEach((r, i) => { if (i && r[0]) out.push({ cuenta: h === 'DARIO' ? 'RUIZ' : h, id: r[0], titulo: r[4] || r[5] || '', c: r.slice(6, 12) }) }) }
    LT = out; LT_AT = Date.now(); return LT;
  }

  // ---------- Mercado Libre ----------
  async function tokenDe(cu) { const acc = (loadDB().ml_accounts || []).find(a => String(a.name || '').trim().toUpperCase() === CUENTAS[alias(cu)]); if (!acc) throw new Error('cuenta desconocida'); return getValidToken(acc) }
  async function cuentaDeItem(id) { const L = await listados(); const f = L.find(x => x.id === id); return f ? alias(f.cuenta) : null }

  // ---------- herramientas ----------
  const HERR = [
    { name: 'buscar_catalogo', description: 'Busca en el catálogo completo de AUTOCHAP por código de proveedor (DM, Cromosol, BBA, Otero), OEM o texto (producto + vehículo + años). Devuelve productos con equivalencias, lado, OEM, características y compatibilidades.', input_schema: { type: 'object', properties: { codigo: { type: 'string' }, texto: { type: 'string', description: 'ej: "optica gol trend 2012 izquierda"' }, max: { type: 'integer' } } } },
    { name: 'buscar_publicaciones', description: 'Busca en LISTADOS_TODOS qué publicaciones de Mercado Libre tenemos, por código de proveedor o por texto del título. Se puede filtrar por cuenta (MARA, EXPRESS, MARCOS, RUIZ, ANTO, JORGE).', input_schema: { type: 'object', properties: { codigo: { type: 'string' }, texto: { type: 'string' }, cuenta: { type: 'string' }, max: { type: 'integer' } } } },
    { name: 'ver_publicacion', description: 'Trae en vivo de Mercado Libre una publicación por su número (MLA...): título, precio, estado, atributos, lado, cantidad de fotos, cantidad de compatibilidades, link y el comienzo de la descripción.', input_schema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } },
    { name: 'stock', description: 'Stock de un código: stock propio en las sucursales (San Martín y Rufino, con ubicación) y si el proveedor lo tiene disponible.', input_schema: { type: 'object', properties: { codigo: { type: 'string' } }, required: ['codigo'] } },
  ];
  async function ejecutar(nombre, inp, esAdmin) {
    if (nombre === 'buscar_catalogo') {
      const C = await cargarCatalogo(); const max = Math.min(inp.max || 6, 15); let ids = [];
      if (inp.codigo) { const s = C.COD.get(N(inp.codigo)); if (s) ids = [...s]; if (!ids.length) { const q = N(inp.codigo); for (const p of C.P.values()) if (N(p.oem).includes(q)) ids.push(p.id); } }
      if (!ids.length && inp.texto) { const w = N(inp.texto).split(' ').filter(x => x.length > 1); const sc = C.IDX.map(x => ({ id: x.id, s: w.reduce((a, t) => a + (x.t.includes(t) ? 2 : x.a.includes(t) ? 1 : 0), 0) })).filter(x => x.s >= Math.max(2, w.length)).sort((a, b) => b.s - a.s); ids = sc.slice(0, max).map(x => x.id) }
      const ps = ids.slice(0, max).map(i => C.P.get(i)).filter(Boolean);
      return { encontrados: ids.length, productos: ps.map(p => fichaProducto(p, ps.length > 3)) };
    }
    if (nombre === 'buscar_publicaciones') {
      const L = await listados(); const max = Math.min(inp.max || 20, 50); const cu = inp.cuenta ? (alias(inp.cuenta) === 'DARIO' ? 'RUIZ' : alias(inp.cuenta)) : null;
      let r = L.filter(x => !cu || x.cuenta === cu);
      if (inp.codigo) { const q = N(inp.codigo); r = r.filter(x => [x.c[0], x.c[2], x.c[4]].some(c => N(c) === q || N(c).startsWith(q + '_') || N(c).includes(q + '_'))) }
      if (inp.texto) { const w = N(inp.texto).split(' ').filter(Boolean); r = r.filter(x => { const t = N(x.titulo); return w.every(p => t.includes(p)) }) }
      return { encontradas: r.length, publicaciones: r.slice(0, max).map(x => ({ cuenta: x.cuenta, id: x.id, titulo: x.titulo, codigo: x.c[0], proveedor: x.c[1], equivalencias: [x.c[2] && x.c[2] + ' ' + (x.c[3] || ''), x.c[4] && x.c[4] + ' ' + (x.c[5] || '')].filter(Boolean), link: 'https://articulo.mercadolibre.com.ar/' + String(x.id).replace(/^MLA/, 'MLA-') + '-_JM' })) };
    }
    if (nombre === 'ver_publicacion') {
      const id = String(inp.id || '').toUpperCase().replace('-', ''); let cu = await cuentaDeItem(id); const prueba = cu ? [cu] : Object.keys(CUENTAS);
      for (const c of prueba) { try { const tk = await tokenDe(c); const it = await mlGet('https://api.mercadolibre.com/items/' + id, tk); if (!it || !it.id) continue;
          let desc = ''; try { const d = await mlGet('https://api.mercadolibre.com/items/' + id + '/description', tk); desc = String((d && d.plain_text) || '').slice(0, 900) } catch (e) { }
          let ncomp = null; try { const k = await mlGet('https://api.mercadolibre.com/items/' + id + '/compatibilities', tk); ncomp = ((k && k.products) || []).length } catch (e) { }
          return { cuenta: c === 'DARIO' ? 'RUIZ' : c, id: it.id, titulo: it.title || it.family_name, precio: it.price, estado: it.status, sub_estado: it.sub_status, vendidas: it.sold_quantity, stock_publicado: it.available_quantity, tipo: it.listing_type_id, envio: it.shipping && it.shipping.mode, fotos: (it.pictures || []).length, compatibilidades: ncomp, atributos: (it.attributes || []).filter(a => a.value_name && !/^SELLER_PACKAGE|IMPORT_DUTY|VALUE_ADDED_TAX/.test(a.id)).map(a => a.name + ': ' + a.value_name), link: it.permalink, descripcion: desc };
        } catch (e) { } }
      return { error: 'No encontré esa publicación en nuestras cuentas' };
    }
    if (nombre === 'stock') {
      const k = String(inp.codigo || '').trim().toUpperCase(); let st = {}; try { st = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'stock_ubic.json'), 'utf8')) } catch (e) { }
      const propio = {}; for (const suc of ['bsas', 'rufino']) for (const [kk, e] of Object.entries(st[suc] || {})) if (kk.split('||')[0] === k) propio[suc === 'bsas' ? 'San Martín' : 'Rufino'] = { unidades: e.cant, ubicacion: e.ubic || (e.filas || []).map(f => f.ubic).filter(Boolean) };
      let prov = []; try { const cc = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'cotizador_costos.json'), 'utf8')); const rec = (cc.codigos || {})[k]; prov = (Array.isArray(rec) ? rec : rec ? [rec] : []).map(e => esAdmin ? { proveedor: e.p, disponible: !!e.stock, costo: e.cost } : { proveedor: e.p, disponible: !!e.stock }) } catch (e) { }
      return { codigo: k, stock_propio: Object.keys(propio).length ? propio : 'sin stock propio', proveedores: prov.length ? prov : 'no figura en las listas actuales de proveedores', lectura_stock: st.at };
    }
    return { error: 'herramienta desconocida' };
  }

  // ---------- registro ----------
  const logPath = path.join(DATA_DIR, 'asistente_log.jsonl');
  function log(e) { try { fs.appendFileSync(logPath, JSON.stringify(e) + '\n') } catch (x) { } }

  // ---------- conversación ----------
  route('POST', '/api/asistente', async (req, res) => {
    const sess = requireAuth(req); if (!sess) return sendJSON(res, 401, { error: 'No autenticado' });
    const key = process.env.ANTHROPIC_API_KEY; if (!key) return sendJSON(res, 500, { error: 'Falta la clave ANTHROPIC_API_KEY en Render' });
    const b = await parseBody(req); const esAdmin = sess.role === 'admin';
    const hist = (Array.isArray(b.mensajes) ? b.mensajes : []).slice(-16).map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '').slice(0, 4000) })).filter(m => m.content);
    if (!hist.length || hist[hist.length - 1].role !== 'user') return sendJSON(res, 400, { error: 'Falta la pregunta' });
    const hoy = new Date().toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' });
    const system = `Sos el asistente interno del panel de AUTOCHAP (repuestos de autos). Hoy: ${hoy}. Te consulta ${esAdmin ? 'el ADMINISTRADOR' : 'un empleado (usuario ' + (sess.username || sess.user || '') + ', rol ' + sess.role + ')'}.
Tu trabajo es SOLO CONSULTAR: buscar publicaciones, productos del catálogo, equivalencias, compatibilidades, atributos y stock, y explicar las reglas del negocio. NO podés crear, modificar, pausar ni borrar nada: si te lo piden, explicá que sos solo de consulta.
Usá siempre las herramientas para buscar los datos; nunca inventes códigos, compatibilidades, precios ni stock. Si no encontrás algo, decilo.
Respondé en español de Argentina (voseo), corto y claro. Pasá links de las publicaciones cuando las nombres.
${esAdmin ? '' : 'IMPORTANTE: este usuario NO es admin: no le muestres costos de proveedor, márgenes ni la fórmula de precios; si pregunta, respondé que esa información es solo para el administrador.'}

=== MANUAL DE REGLAS ===
${manual('manual_asistente')}
${esAdmin ? '\n=== SOLO ADMIN: PRECIOS Y MÁRGENES ===\n' + manual('manual_admin') : ''}`;
    const msgs = hist.slice(); const usadas = [];
    try {
      for (let vuelta = 0; vuelta < 8; vuelta++) {
        const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' }, body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-6', max_tokens: 2500, system, tools: HERR, messages: msgs }) });
        const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error('Anthropic ' + r.status + ': ' + ((j.error && j.error.message) || '').slice(0, 200));
        msgs.push({ role: 'assistant', content: j.content });
        const tus = (j.content || []).filter(x => x.type === 'tool_use');
        if (j.stop_reason !== 'tool_use' || !tus.length) { const txt = (j.content || []).filter(x => x.type === 'text').map(x => x.text).join('\n').trim(); log({ t: Date.now(), u: sess.username || sess.user, rol: sess.role, q: hist[hist.length - 1].content.slice(0, 500), herramientas: usadas, r: txt.slice(0, 800) }); return sendJSON(res, 200, { respuesta: txt, herramientas: usadas }) }
        const resultados = [];
        for (const tu of tus) { usadas.push(tu.name); let out; try { out = await ejecutar(tu.name, tu.input || {}, esAdmin) } catch (e) { out = { error: String(e.message || e).slice(0, 200) } } resultados.push({ type: 'tool_result', tool_use_id: tu.id, content: JSON.stringify(out).slice(0, 30000) }) }
        msgs.push({ role: 'user', content: resultados });
      }
      sendJSON(res, 200, { respuesta: 'No llegué a una respuesta, probá preguntarlo de otra forma.', herramientas: usadas });
    } catch (e) { sendJSON(res, 500, { error: e.message }) }
  });

  // ---------- manual (solo admin) ----------
  route('GET', '/api/asistente/manual', async (req, res) => {
    const sess = requireAuth(req); if (!sess || sess.role !== 'admin') return sendJSON(res, 403, { error: 'Solo admin' });
    sendJSON(res, 200, { manual: manual('manual_asistente'), admin: manual('manual_admin') });
  });
  route('POST', '/api/asistente/manual', async (req, res) => {
    const sess = requireAuth(req); if (!sess || sess.role !== 'admin') return sendJSON(res, 403, { error: 'Solo admin' });
    const b = await parseBody(req);
    if (typeof b.manual === 'string') fs.writeFileSync(manPath('manual_asistente'), b.manual);
    if (typeof b.admin === 'string') fs.writeFileSync(manPath('manual_admin'), b.admin);
    sendJSON(res, 200, { ok: true });
  });
  route('GET', '/api/asistente/registro', async (req, res) => {
    const sess = requireAuth(req); if (!sess || sess.role !== 'admin') return sendJSON(res, 403, { error: 'Solo admin' });
    let L = []; try { L = fs.readFileSync(logPath, 'utf8').trim().split('\n').slice(-200).map(x => JSON.parse(x)).reverse() } catch (e) { }
    sendJSON(res, 200, { registro: L, catalogo: CAT ? { productos: CAT.P.size, al: new Date(CAT_AT).toISOString(), origen: CAT_ORIGEN, error: CAT_ERR || undefined } : null });
  });
};
