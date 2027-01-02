// ============================================================================
// ASISTENTE IA del panel — según los permisos del usuario: Preguntas (consulta + crear/modificar/borrar
// publicaciones con confirmación), Ventas (consulta de ventas), Pedidos (qué códigos llegaron y cuáles faltan).
// Usa: catálogo completo (productos, equivalencias, aplicaciones, características),
// LISTADOS_TODOS, Mercado Libre en vivo, costos/stock de proveedores y stock propio.
// El manual de reglas lo edita el admin; la parte de precios/márgenes solo se usa si pregunta el admin.
// ============================================================================
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

module.exports = function montarAsistente(ctx) {
  const { route, requireAuth, parseBody, sendJSON, DATA_DIR, SP, LT_ID, ltQ, loadDB, getValidToken, mlGet, mlPut, cpDueno, INTERNO_KEY, PORT } = ctx;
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

  // ---------- permisos por rol ----------
  // El asistente se activa solo para quien tenga alguno de estos permisos (o el admin).
  function permisos(sess) {
    if (!sess) return null;
    if (sess.role === 'admin') return { admin: true, preguntas: true, ventas: true, pedidos: true };
    const u = (loadDB().users || []).find(x => x.id === sess.userId) || {};
    const p = { admin: false, preguntas: u.can_view_questions !== false, ventas: u.can_view_sales !== false, pedidos: u.can_view_orders === true };
    return (p.preguntas || p.ventas || p.pedidos) ? p : null;
  }

  // ---------- propuestas (crear / modificar / borrar): nada se ejecuta sin que el usuario toque Confirmar ----------
  const PROP = new Map();
  function nuevaPropuesta(sess, tipo, resumen, datos) {
    const id = crypto.randomBytes(8).toString('hex');
    PROP.set(id, { id, userId: sess.userId, usuario: sess.username || sess.user || '', tipo, resumen, datos, at: Date.now(), estado: 'pendiente' });
    for (const [k, v] of PROP) if (Date.now() - v.at > 3 * 3600e3) PROP.delete(k);
    return id;
  }
  // permiso temporal para que el navegador del usuario cree UNA publicación confirmada (fotos con el diseño de la cuenta)
  const TICK = new Map();
  const TICK_RUTAS = ['/api/pub/ml', '/api/pub/img', '/api/pub/proxy', '/api/fotosml/mini', '/api/items/crear', '/api/compat/copiar', '/api/listado/agregar'];
  global.asisTicket = req => {
    const t = TICK.get(String(req.headers['x-asis-ticket'] || '')); if (!t || Date.now() > t.hasta) return null;
    const s = requireAuth(req); if (!s || s.userId !== t.userId) return null;
    const ruta = String(req.url || '').split('?')[0]; if (!TICK_RUTAS.includes(ruta)) return null;
    if (['/api/items/crear', '/api/compat/copiar', '/api/listado/agregar'].includes(ruta)) { t.usos[ruta] = (t.usos[ruta] || 0) + 1; if (t.usos[ruta] > 5) return null }
    return s;
  };

  // ---------- costo y precio con la fórmula (el costo nunca se le muestra a quien no es admin) ----------
  const MULT = { MARA: 1.0, EXPRESS: 1.004, MARCOS: .997, DARIO: 1.003, ANTO: .998, JORGE: 1.002 };
  const Qde = cu => (cu === 'MARCOS' || cu === 'DARIO') ? .18 : .17;
  function costos() { try { return JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'cotizador_costos.json'), 'utf8')).codigos || {} } catch (e) { return {} } }
  function costoCodigo(cod, prov, cc) {
    const rec = cc[String(cod || '').trim().toUpperCase()]; const L = (Array.isArray(rec) ? rec : rec ? [rec] : []).filter(e => e && e.cost > 0); if (!L.length) return null;
    const e = L.find(x => prov && String(x.p).toUpperCase() === String(prov).toUpperCase()) || L.filter(x => x.stock).sort((a, b) => a.cost - b.cost)[0] || L.sort((a, b) => a.cost - b.cost)[0];
    return { cost: e.cost, prov: e.p, stock: !!e.stock };
  }
  function costoFila(cod, prov) {   // código simple o combo "36122/2I_CROMOSOL x1 + 36122/2D_CROMOSOL x1"
    const cc = costos(); const partes = String(cod || '').split('+').map(x => x.trim()).filter(Boolean);
    if (partes.length > 1 || /_[A-Z]+\s*x\s*\d+$/i.test(partes[0] || '')) {
      let tot = 0, stock = true; for (const x of partes) { const m = x.match(/^(.+?)_([A-Za-z]+)\s*x\s*(\d+)$/); if (!m) return null; const c = costoCodigo(m[1], m[2], cc); if (!c) return null; tot += c.cost * +m[3]; stock = stock && c.stock } return { cost: tot, prov: 'COMBO', stock };
    }
    return costoCodigo(partes[0], prov, cc);
  }
  async function precioFormula(cu, cost, tipo, cat) {   // tipo: C (clásica) | CF (co-financiada) | PR (premium 6 cuotas)
    const U = cost + 10890 + (cost < 33000 ? 3320 : 0); const Q = Qde(cu);
    if (tipo !== 'PR') return Math.round(U / (1 - .143 - (tipo === 'CF' ? .05 : 0) - .04 - .05 - Q) * (MULT[cu] || 1));
    let P = U / (1 - .22 - .04 - .05 - Q);
    for (let n = 0; n < 3; n++) { let pct = .22; try { const r = await mlGet('https://api.mercadolibre.com/sites/MLA/listing_prices?price=' + Math.round(P) + '&listing_type_id=gold_pro&category_id=' + cat, await tokenDe(cu)); const o = Array.isArray(r) ? r[0] : r; if (o && o.sale_fee_amount) pct = o.sale_fee_amount / Math.round(P) } catch (e) { } P = U / (1 - pct - .04 - .05 - Q) }
    return Math.round(P * (MULT[cu] || 1));
  }
  const tipoDe = it => it.listing_type_id === 'gold_pro' ? 'PR' : (it.tags || []).includes('pcj-co-funded') ? 'CF' : 'C';
  const TIPO_TXT = { C: 'Clásica', CF: 'Clásica co-financiada (3 cuotas)', PR: 'Premium (6 cuotas)' };
  const $ = n => '$' + Math.round(n).toLocaleString('es-AR');
  const link = id => 'https://articulo.mercadolibre.com.ar/' + String(id).replace(/^MLA/, 'MLA-');
  async function itemVivo(id) {
    id = String(id || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); const cu0 = await cuentaDeItem(id);
    for (const c of (cu0 ? [cu0] : Object.keys(CUENTAS))) { try { const it = await mlGet('https://api.mercadolibre.com/items/' + id, await tokenDe(c)); if (it && it.id) return { cu: c, it } } catch (e) { } }
    return null;
  }
  async function filaDe(id) { const L = await listados(); return L.find(x => x.id === id) || null }
  async function plantillaDe(codigo, preferida) {   // una publicación existente del código para copiar atributos, descripción y compatibilidades
    const L = await listados(); const q = N(codigo);
    const rows = L.filter(x => [x.c[0], x.c[2], x.c[4]].some(c => N(c) === q)).sort((a, b) => (alias(b.cuenta) === preferida) - (alias(a.cuenta) === preferida));
    for (const r of rows.slice(0, 8)) { try { const cu = alias(r.cuenta); const it = await mlGet('https://api.mercadolibre.com/items/' + r.id, await tokenDe(cu)); if (it && it.id && ['active', 'paused'].includes(it.status) && !(it.variations || []).length && it.price < 8000000) return { cu, it, fila: r } } catch (e) { } }
    return null;
  }

  // ---------- herramientas ----------
  const HERR = [
    { name: 'buscar_catalogo', description: 'Busca en el catálogo completo de AUTOCHAP por código de proveedor (DM, Cromosol, BBA, Otero), OEM o texto (producto + vehículo + años). Devuelve productos con equivalencias, lado, OEM, características y compatibilidades.', input_schema: { type: 'object', properties: { codigo: { type: 'string' }, texto: { type: 'string', description: 'ej: "optica gol trend 2012 izquierda"' }, max: { type: 'integer' } } } },
    { name: 'buscar_publicaciones', description: 'Busca en LISTADOS_TODOS qué publicaciones de Mercado Libre tenemos, por código de proveedor o por texto del título. Se puede filtrar por cuenta (MARA, EXPRESS, MARCOS, RUIZ, ANTO, JORGE).', input_schema: { type: 'object', properties: { codigo: { type: 'string' }, texto: { type: 'string' }, cuenta: { type: 'string' }, max: { type: 'integer' } } } },
    { name: 'ver_publicacion', description: 'Trae en vivo de Mercado Libre una publicación por su número (MLA...): título, precio, estado, atributos, lado, cantidad de fotos, cantidad de compatibilidades, link y el comienzo de la descripción.', input_schema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } },
    { name: 'stock', description: 'Stock de un código: stock propio en las sucursales (San Martín y Rufino, con ubicación) y si el proveedor lo tiene disponible.', input_schema: { type: 'object', properties: { codigo: { type: 'string' } }, required: ['codigo'] } },
  ];
  const HERR_PREG = [
    { name: 'proponer_modificacion', description: 'Prepara un cambio en una publicación existente (título, descripción, stock publicado, pausar o activar). NO lo ejecuta: el usuario lo confirma con un botón.', input_schema: { type: 'object', properties: { id: { type: 'string' }, titulo: { type: 'string', description: 'máx. 60 caracteres' }, descripcion: { type: 'string' }, stock: { type: 'integer' }, estado: { type: 'string', enum: ['pausar', 'activar'] } }, required: ['id'] } },
    { name: 'proponer_precio', description: 'Recalcula el precio de una publicación con la fórmula de AUTOCHAP (según su código, proveedor, cuenta y tipo de publicación) y prepara el cambio. No se puede poner un precio a mano. NO lo ejecuta: el usuario lo confirma.', input_schema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } },
    { name: 'proponer_borrar', description: 'Prepara borrar una publicación. modo "finalizar" = se cierra y se puede volver a publicar; "eliminar" = se cierra y se elimina de Mercado Libre, no se puede deshacer. Antes de usarla preguntale al usuario qué modo quiere, salvo que ya lo haya dicho. NO lo ejecuta: el usuario lo confirma.', input_schema: { type: 'object', properties: { id: { type: 'string' }, modo: { type: 'string', enum: ['finalizar', 'eliminar'] } }, required: ['id', 'modo'] } },
    { name: 'proponer_crear', description: 'Prepara una publicación NUEVA de un código en una cuenta: copia atributos, descripción y compatibilidades de una publicación existente del código, arma las fotos con el diseño de la cuenta (portada, placa de lado, fotos del producto y placas) y calcula el precio con la fórmula. NO la crea: el usuario la confirma.', input_schema: { type: 'object', properties: { cuenta: { type: 'string', enum: ['MARA', 'EXPRESS', 'MARCOS', 'RUIZ', 'ANTO', 'JORGE'] }, codigo: { type: 'string' }, tipo: { type: 'string', enum: ['C', 'CF', 'PR'], description: 'C clásica, CF clásica co-financiada 3 cuotas, PR premium 6 cuotas. Si no lo dice, preguntá.' }, cantidad: { type: 'integer', description: 'stock publicado, por defecto 1' }, titulo: { type: 'string', description: 'opcional, máx. 60' }, plantilla_id: { type: 'string', description: 'opcional: MLA a copiar' } }, required: ['cuenta', 'codigo', 'tipo'] } },
    { name: 'proponer_copiar', description: 'Prepara copiar una publicación existente a otra cuenta (publicación nueva en la cuenta destino, con las fotos en el diseño de esa cuenta y el precio de la fórmula para esa cuenta). NO la crea: el usuario la confirma.', input_schema: { type: 'object', properties: { id: { type: 'string', description: 'MLA de origen' }, cuenta_destino: { type: 'string', enum: ['MARA', 'EXPRESS', 'MARCOS', 'RUIZ', 'ANTO', 'JORGE'] }, tipo: { type: 'string', enum: ['C', 'CF', 'PR'], description: 'opcional: por defecto el mismo tipo que la de origen' } }, required: ['id', 'cuenta_destino'] } },
  ];
  const HERR_VENTAS = [
    { name: 'buscar_ventas', description: 'Busca ventas de Mercado Libre de las cuentas: por número de venta, comprador (apodo), texto del producto, cuenta y/o rango de fechas. Devuelve fecha, cuenta, comprador, productos, total, estado, tipo de envío y link.', input_schema: { type: 'object', properties: { numero: { type: 'string' }, comprador: { type: 'string' }, texto: { type: 'string' }, cuenta: { type: 'string', enum: ['MARA', 'EXPRESS', 'MARCOS', 'RUIZ', 'ANTO', 'JORGE'] }, desde: { type: 'string', description: 'AAAA-MM-DD' }, hasta: { type: 'string', description: 'AAAA-MM-DD' }, max: { type: 'integer' } } } },
  ];
  const HERR_PEDIDOS = [
    { name: 'estado_pedidos', description: 'Pedidos a proveedores de las ventas: qué códigos llegaron, cuáles faltan o llegaron en parte, de qué proveedor, en qué venta y cuenta, y si el pedido ya se hizo. Filtrá por código, número de venta, proveedor o estado.', input_schema: { type: 'object', properties: { codigo: { type: 'string' }, venta: { type: 'string' }, proveedor: { type: 'string' }, estado: { type: 'string', enum: ['faltan', 'llegaron', 'todos'], description: 'por defecto todos' }, incluir_cerrados: { type: 'boolean', description: 'también pedidos ya cerrados (por defecto solo abiertos)' }, max: { type: 'integer' } } } },
  ];
  const herramientasDe = P => [...(P.preguntas ? HERR.concat(HERR_PREG) : []), ...(P.ventas ? HERR_VENTAS : []), ...(P.pedidos ? HERR_PEDIDOS : [])];

  async function ejecutarAccion(nombre, inp, ctx2) {
    const { sess, P, props } = ctx2; const esAdmin = P.admin;
    const permitido = herramientasDe(P).some(h => h.name === nombre); if (!permitido) return { error: 'Este usuario no tiene permiso para eso' };
    if (nombre === 'proponer_modificacion') {
      const v = await itemVivo(inp.id); if (!v) return { error: 'No encontré esa publicación en nuestras cuentas' }; const { cu, it } = v; const cambios = {}, lin = [];
      if (inp.titulo) { const t = String(inp.titulo).replace(/\s+/g, ' ').trim().slice(0, 60); if ((it.sold_quantity || 0) > 0) return { error: 'La publicación tiene ventas: Mercado Libre no deja cambiarle el título' }; cambios.titulo = t; lin.push('Título: "' + (it.title || '') + '" → "' + t + '"') }
      if (inp.descripcion) { cambios.descripcion = String(inp.descripcion).slice(0, 5000); lin.push('Descripción nueva (' + cambios.descripcion.length + ' caracteres)') }
      if (inp.stock != null) { const q = Math.max(0, Math.min(999, parseInt(inp.stock))); if ((it.variations || []).length) return { error: 'Tiene variantes: el stock se cambia por variante desde Mercado Libre' }; cambios.stock = q; lin.push('Stock publicado: ' + it.available_quantity + ' → ' + q) }
      if (inp.estado) { cambios.estado = inp.estado === 'pausar' ? 'paused' : 'active'; lin.push((inp.estado === 'pausar' ? 'Pausar' : 'Activar') + ' (ahora está ' + it.status + ')') }
      if (!lin.length) return { error: 'No indicaste ningún cambio' };
      const resumen = 'Modificar ' + it.id + ' (' + (cu === 'DARIO' ? 'RUIZ' : cu) + ')\n' + lin.join('\n');
      props.push({ id: nuevaPropuesta(sess, 'modificar', resumen, { id: it.id, cambios }), tipo: 'modificar', resumen, link: link(it.id) });
      return { propuesta: resumen, nota: 'Preparado. El usuario tiene que tocar Confirmar en la tarjeta; todavía no se hizo nada.' };
    }
    if (nombre === 'proponer_precio') {
      const v = await itemVivo(inp.id); if (!v) return { error: 'No encontré esa publicación en nuestras cuentas' }; const { cu, it } = v;
      const f = await filaDe(it.id); if (!f || !f.c[0]) return { error: 'La publicación no tiene código en LISTADOS_TODOS: no puedo calcular el precio' };
      const c = costoFila(f.c[0], f.c[1]); if (!c) return { error: 'El código ' + f.c[0] + ' no está en las listas actuales de proveedores (hay que re-codificarlo)' };
      const tipo = tipoDe(it); const nuevo = await precioFormula(cu, c.cost, tipo, it.category_id);
      if ((it.variations || []).length) return { error: 'Tiene variantes: el precio se cambia por variante' };
      const resumen = 'Precio de ' + it.id + ' (' + (cu === 'DARIO' ? 'RUIZ' : cu) + ', ' + TIPO_TXT[tipo] + ')\n' + $(it.price) + ' → ' + $(nuevo) + ' (fórmula, código ' + f.c[0] + ')' + (c.stock ? '' : '\nOjo: el proveedor figura SIN stock');
      props.push({ id: nuevaPropuesta(sess, 'precio', resumen, { id: it.id, precio: nuevo }), tipo: 'precio', resumen, link: link(it.id) });
      return { propuesta: resumen, ...(esAdmin ? { costo: c.cost, proveedor: c.prov } : {}), nota: 'Preparado; falta que el usuario confirme.' };
    }
    if (nombre === 'proponer_borrar') {
      const v = await itemVivo(inp.id); if (!v) return { error: 'No encontré esa publicación en nuestras cuentas' }; const { cu, it } = v; const modo = inp.modo === 'eliminar' ? 'eliminar' : 'finalizar';
      const resumen = (modo === 'eliminar' ? 'ELIMINAR ' : 'Finalizar ') + it.id + ' (' + (cu === 'DARIO' ? 'RUIZ' : cu) + ')\n"' + (it.title || '') + '" · ' + it.sold_quantity + ' vendidas\n' + (modo === 'eliminar' ? '⚠️ Se elimina de Mercado Libre: no se puede deshacer.' : 'Queda finalizada; se puede volver a publicar.');
      props.push({ id: nuevaPropuesta(sess, 'borrar', resumen, { id: it.id, modo }), tipo: 'borrar', resumen, link: link(it.id), peligro: modo === 'eliminar' });
      return { propuesta: resumen, nota: 'Preparado; falta que el usuario confirme.' };
    }
    if (nombre === 'proponer_crear' || nombre === 'proponer_copiar') {
      let cu, tpl, cod, prov, fila, tipo;
      if (nombre === 'proponer_copiar') {
        const v = await itemVivo(inp.id); if (!v) return { error: 'No encontré la publicación de origen' }; if ((v.it.variations || []).length) return { error: 'La publicación de origen tiene variantes: no la puedo copiar' };
        cu = alias(inp.cuenta_destino); if (cu === v.cu) return { error: 'La cuenta destino es la misma que la de origen' };
        fila = await filaDe(v.it.id); if (!fila || !fila.c[0]) return { error: 'La publicación de origen no tiene código en LISTADOS_TODOS' };
        tpl = { cu: v.cu, it: v.it }; cod = fila.c[0]; prov = fila.c[1]; tipo = inp.tipo || tipoDe(v.it);
      } else {
        cu = alias(inp.cuenta); cod = String(inp.codigo || '').trim(); tipo = inp.tipo || 'C';
        if (inp.plantilla_id) { const v = await itemVivo(inp.plantilla_id); if (!v) return { error: 'No encontré la publicación modelo' }; tpl = { cu: v.cu, it: v.it }; fila = await filaDe(v.it.id) }
        else { const t = await plantillaDe(cod, cu); if (!t) return { error: 'No hay ninguna publicación activa o pausada de ' + cod + ' para copiar atributos, descripción y compatibilidades. Hay que crearla a mano la primera vez.' }; tpl = { cu: t.cu, it: t.it }; fila = t.fila }
        if (fila && N(fila.c[0]) === N(cod)) prov = fila.c[1]; else if (fila) { for (const k of [2, 4]) if (N(fila.c[k]) === N(cod)) prov = fila.c[k + 1] }
      }
      if (!CUENTAS[cu]) return { error: 'Cuenta desconocida' };
      const c = costoFila(cod, prov); if (!c) return { error: 'El código ' + cod + ' no está en las listas actuales de proveedores (hay que re-codificarlo): no se publica' };
      if (c.cost < 10000) return { error: 'El producto tiene neto menor a $10.000: no se publica' };
      const precio = await precioFormula(cu, c.cost, tipo, tpl.it.category_id);
      const ya = (await listados()).filter(x => alias(x.cuenta) === cu && [x.c[0], x.c[2], x.c[4]].some(k => N(k) === N(cod)));
      const titulo = String(inp.titulo || tpl.it.title || '').replace(/\s+/g, ' ').trim().slice(0, 60);
      const filas = fila ? fila.c.slice(0, 6) : [cod, c.prov];
      const q = Math.max(1, Math.min(99, parseInt(inp.cantidad) || 1));
      const resumen = 'Publicación nueva en ' + (cu === 'DARIO' ? 'RUIZ' : cu) + ' — ' + TIPO_TXT[tipo] + '\n"' + titulo + '"\nCódigo ' + cod + (prov ? ' (' + prov + ')' : '') + ' · ' + $(precio) + ' · stock ' + q + '\nCopia atributos, descripción y compatibilidades de ' + tpl.it.id + ' (' + (tpl.cu === 'DARIO' ? 'RUIZ' : tpl.cu) + '); fotos con el diseño de la cuenta.' + (ya.length ? '\nOjo: esa cuenta ya tiene ' + ya.length + ' publicación(es) del código (' + ya.slice(0, 3).map(x => x.id).join(', ') + ').' : '') + (c.stock ? '' : '\nOjo: el proveedor figura SIN stock.');
      props.push({ id: nuevaPropuesta(sess, 'crear', resumen, { cu, cod, plantilla: { cu: tpl.cu, id: tpl.it.id }, titulo, precio, tipo, q, filas }), tipo: 'crear', resumen, link: link(tpl.it.id) });
      return { propuesta: resumen, ...(esAdmin ? { costo: c.cost, proveedor: c.prov } : {}), nota: 'Preparado; falta que el usuario confirme. La creación tarda 1 o 2 minutos (arma las fotos).' };
    }
    if (nombre === 'buscar_ventas') {
      const db = loadDB(); const accs = db.ml_accounts || []; const qs = new URLSearchParams({ limit: inp.numero ? '1' : '100' });
      if (inp.numero) qs.set('order_id', String(inp.numero).replace(/\D/g, ''));
      if (inp.cuenta) { const a = accs.find(a => String(a.name || '').trim().toUpperCase() === CUENTAS[alias(inp.cuenta)]); if (a) qs.set('account_id', a.id) }
      if (inp.desde) qs.set('date_from', inp.desde); if (inp.hasta) qs.set('date_to', inp.hasta);
      const r = await fetch('http://127.0.0.1:' + PORT + '/api/sales?' + qs, { headers: { 'x-interno': INTERNO_KEY } }); let L = await r.json(); if (!Array.isArray(L)) return { error: 'No pude leer las ventas' };
      if (inp.comprador) { const q = N(inp.comprador); L = L.filter(v => N(v.buyer_name).includes(q)) }
      if (inp.texto) { const w = N(inp.texto).split(' ').filter(Boolean); L = L.filter(v => { const t = N((v.items || []).map(i => i.title).join(' ')); return w.every(p => t.includes(p)) }) }
      const max = Math.min(inp.max || 20, 40);
      return { encontradas: L.length, ventas: L.slice(0, max).map(v => ({ venta: String((v.order_ids || [])[0] || v.order_id), pack: v.pack_id || undefined, fecha: new Date(v.date_created).toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' }), cuenta: v.account_name, comprador: v.buyer_name, productos: (v.items || []).map(i => i.quantity + ' x ' + i.title + ' (' + i.id + ')'), total: v.total_amount, estado: v.status, envio: v.shipping_type, etiqueta_desde: v.etiqueta_desde || undefined, devuelta: v.refunded || undefined, link: 'https://www.mercadolibre.com.ar/ventas/' + ((v.order_ids || [])[0] || v.order_id) + '/detalle' })) };
    }
    if (nombre === 'estado_pedidos') {
      const db = loadDB(); const q = inp.codigo ? N(inp.codigo) : null; const ve = inp.venta ? String(inp.venta).replace(/\D/g, '') : null; const pv = inp.proveedor ? N(inp.proveedor) : null; const est = inp.estado || 'todos';
      const out = [];
      for (const o of (db.sale_orders || []).filter(o => o.type === 'pedido' && (inp.incluir_cerrados || o.status === 'open')).sort((a, b) => (b.created_at || 0) - (a.created_at || 0))) {
        const ventas = [String(o.order_id), ...(((o.sale || {}).order_ids) || []).map(String)]; if (ve && !ventas.includes(ve)) continue;
        for (const i of (o.items || [])) {
          if (q && N(i.codigo) !== q && !N(i.codigo).startsWith(q)) continue; if (pv && !N(i.proveedor).includes(pv)) continue;
          const rec = Number(i.recibido || 0), cant = Number(i.cantidad || 0); const llego = rec >= cant;
          if (est === 'faltan' && llego) continue; if (est === 'llegaron' && !llego) continue;
          const h = (o.hechos || {})[i.proveedor];
          out.push({ venta: ventas[ventas.length > 1 ? 1 : 0], cuenta: o.account_name, producto: ((o.sale || {}).items || []).map(x => x.title).join(' + ').slice(0, 120), codigo: i.codigo, proveedor: i.proveedor, pedidas: cant, llegaron: rec, estado: llego ? 'llegó' : rec > 0 ? 'llegó en parte' : 'falta', faltante_del_proveedor: i.faltante || undefined, factura: i.factura || i.factura_num || undefined, pedido_al_proveedor: h ? (h.num ? 'sí, n° ' + h.num : 'sí') + (h.at ? ' el ' + new Date(h.at).toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '') : 'todavía no', pedido_abierto: o.status === 'open', armado: o.created_at ? new Date(o.created_at).toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' }) : undefined });
        }
        if (out.length >= 200) break;
      }
      const max = Math.min(inp.max || 40, 80);
      return { encontrados: out.length, faltan: out.filter(x => x.estado !== 'llegó').length, renglones: out.slice(0, max) };
    }
    return null;
  }
  async function ejecutar(nombre, inp, esAdmin, ctx2) {
    if (ctx2) { const r = await ejecutarAccion(nombre, inp, ctx2); if (r) return r }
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
    const P = permisos(sess); if (!P) return sendJSON(res, 403, { error: 'Tu usuario no tiene el asistente (se activa con los permisos Preguntas, Ventas o Pedidos)' });
    const b = await parseBody(req); const esAdmin = P.admin; const props = []; const TOOLS = herramientasDe(P);
    const roles = [P.preguntas && 'Preguntas', P.ventas && 'Ventas', P.pedidos && 'Pedidos'].filter(Boolean).join(', ');
    const hist = (Array.isArray(b.mensajes) ? b.mensajes : []).slice(-16).map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '').slice(0, 4000) })).filter(m => m.content);
    if (!hist.length || hist[hist.length - 1].role !== 'user') return sendJSON(res, 400, { error: 'Falta la pregunta' });
    const hoy = new Date().toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' });
    const system = `Sos el asistente interno del panel de AUTOCHAP (repuestos de autos). Hoy: ${hoy}. Te consulta ${esAdmin ? 'el ADMINISTRADOR' : 'un empleado (usuario ' + (sess.username || sess.user || '') + ', rol ' + sess.role + ')'}.
Permisos de este usuario: ${esAdmin ? 'ADMIN (todo)' : roles}. Solo podés ayudar con lo que permiten sus herramientas:
${P.preguntas ? '- Preguntas: consultar publicaciones, catálogo, equivalencias, compatibilidades, atributos y stock; y PREPARAR crear, copiar a otra cuenta, modificar, recalcular el precio con la fórmula, o borrar publicaciones.\n' : ''}${P.ventas ? '- Ventas: consultar ventas (buscar_ventas).\n' : ''}${P.pedidos ? '- Pedidos: consultar qué códigos llegaron y cuáles faltan (estado_pedidos).\n' : ''}Si te piden algo fuera de sus permisos, decí que su usuario no tiene acceso a eso.
${P.preguntas ? `Acciones (crear, copiar, modificar, precio, borrar): las herramientas proponer_* NO ejecutan nada; preparan una tarjeta con botón Confirmar. Nunca digas que algo ya se hizo: decí que quedó preparado para que lo confirme. Usá los datos reales que devuelven. El precio SIEMPRE sale de la fórmula (proponer_precio o el de proponer_crear/copiar): no se pone a mano; si piden un precio puntual, explicá que solo se recalcula con la fórmula. Para borrar, si no dijo el modo, preguntá antes: ¿finalizarla (se puede volver a publicar) o eliminarla (no se puede deshacer)? Para crear, si no dijo el tipo (Clásica, Clásica co-financiada 3 cuotas o Premium 6 cuotas), preguntá. Si pide varias publicaciones, prepará una propuesta por cada una (máximo 5 por mensaje).` : ''}
Usá siempre las herramientas para buscar los datos; nunca inventes códigos, compatibilidades, precios ni stock. Si no encontrás algo, decilo.
Respondé en español de Argentina (voseo), corto y claro. Pasá links de las publicaciones cuando las nombres.
${esAdmin ? '' : 'IMPORTANTE: este usuario NO es admin: no le muestres costos de proveedor, márgenes ni la fórmula de precios; si pregunta, respondé que esa información es solo para el administrador.'}

=== MANUAL DE REGLAS ===
${manual('manual_asistente')}
${esAdmin ? '\n=== SOLO ADMIN: PRECIOS Y MÁRGENES ===\n' + manual('manual_admin') : ''}`;
    const msgs = hist.slice(); const usadas = [];
    try {
      for (let vuelta = 0; vuelta < 8; vuelta++) {
        const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' }, body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-6', max_tokens: 2500, system, tools: TOOLS, messages: msgs }) });
        const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error('Anthropic ' + r.status + ': ' + ((j.error && j.error.message) || '').slice(0, 200));
        msgs.push({ role: 'assistant', content: j.content });
        const tus = (j.content || []).filter(x => x.type === 'tool_use');
        if (j.stop_reason !== 'tool_use' || !tus.length) { const txt = (j.content || []).filter(x => x.type === 'text').map(x => x.text).join('\n').trim(); log({ t: Date.now(), u: sess.username || sess.user, rol: sess.role, q: hist[hist.length - 1].content.slice(0, 500), herramientas: usadas, r: txt.slice(0, 800) }); return sendJSON(res, 200, { respuesta: txt, herramientas: usadas, propuestas: props.slice(0, 8) }) }
        const resultados = [];
        for (const tu of tus) { usadas.push(tu.name); let out; try { out = await ejecutar(tu.name, tu.input || {}, esAdmin, { sess, P, props }) } catch (e) { out = { error: String(e.message || e).slice(0, 200) } } resultados.push({ type: 'tool_result', tool_use_id: tu.id, content: JSON.stringify(out).slice(0, 30000) }) }
        msgs.push({ role: 'user', content: resultados });
      }
      sendJSON(res, 200, { respuesta: 'No llegué a una respuesta, probá preguntarlo de otra forma.', herramientas: usadas });
    } catch (e) { sendJSON(res, 500, { error: e.message }) }
  });

  // ---------- acceso y confirmación de acciones ----------
  route('GET', '/api/asistente/acceso', async (req, res) => {
    const sess = requireAuth(req); if (!sess) return sendJSON(res, 401, { error: 'No autenticado' }); const P = permisos(sess);
    sendJSON(res, 200, P ? { activo: true, ...P } : { activo: false });
  });
  route('POST', '/api/asistente/confirmar', async (req, res) => {
    const sess = requireAuth(req); if (!sess) return sendJSON(res, 401, { error: 'No autenticado' }); const P = permisos(sess);
    if (!P || !P.preguntas) return sendJSON(res, 403, { error: 'Sin permiso' });
    const b = await parseBody(req); const x = PROP.get(String(b.id || ''));
    if (!x || x.userId !== sess.userId) return sendJSON(res, 404, { error: 'La propuesta no existe o venció: pedísela de nuevo al asistente' });
    if (x.estado !== 'pendiente') return sendJSON(res, 409, { error: 'Esa propuesta ya se ' + (x.estado === 'hecha' ? 'ejecutó' : x.estado) });
    if (b.cancelar) { x.estado = 'cancelada'; log({ t: Date.now(), u: x.usuario, accion: x.tipo, estado: 'cancelada', r: x.resumen }); return sendJSON(res, 200, { ok: true, cancelada: true }) }
    if (Date.now() - x.at > 60 * 60e3) { x.estado = 'vencida'; return sendJSON(res, 410, { error: 'La propuesta venció (1 hora): pedísela de nuevo' }) }
    x.estado = 'ejecutando'; const d = x.datos; const fin = (ok, msg, extra) => { x.estado = ok ? 'hecha' : 'pendiente'; log({ t: Date.now(), u: x.usuario, rol: sess.role, accion: x.tipo, ok, r: x.resumen, resultado: msg }); sendJSON(res, 200, Object.assign({ ok, mensaje: msg }, extra || {})) };
    const errML = e => String((e && e.message) || e).slice(0, 150) + (e && e.response && e.response.data ? ' ' + JSON.stringify(e.response.data).slice(0, 250) : '');
    try {
      if (x.tipo === 'crear') {   // la crea el navegador del usuario (arma las fotos); se le da un permiso temporal solo para eso
        const tk = crypto.randomBytes(16).toString('hex'); TICK.set(tk, { userId: sess.userId, hasta: Date.now() + 15 * 60e3, usos: {}, prop: x.id });
        x.estado = 'creando'; return sendJSON(res, 200, { ok: true, crear: d, ticket: tk });
      }
      const { token } = await cpDueno(d.id);
      if (x.tipo === 'modificar') {
        const c = d.cambios, hechos = [];
        if (c.titulo) { try { await mlPut('https://api.mercadolibre.com/items/' + d.id, { family_name: c.titulo }, token) } catch (e) { await mlPut('https://api.mercadolibre.com/items/' + d.id, { title: c.titulo }, token) } hechos.push('título') }
        if (c.descripcion) { await mlPut('https://api.mercadolibre.com/items/' + d.id + '/description?api_version=2', { plain_text: c.descripcion }, token); hechos.push('descripción') }
        if (c.stock != null) { await mlPut('https://api.mercadolibre.com/items/' + d.id, { available_quantity: c.stock }, token); hechos.push('stock') }
        if (c.estado) { await mlPut('https://api.mercadolibre.com/items/' + d.id, { status: c.estado }, token); hechos.push(c.estado === 'paused' ? 'pausada' : 'activada') }
        return fin(true, 'Listo: ' + d.id + ' — ' + hechos.join(', '));
      }
      if (x.tipo === 'precio') { await mlPut('https://api.mercadolibre.com/items/' + d.id, { price: d.precio }, token); return fin(true, 'Listo: precio de ' + d.id + ' actualizado a ' + $(d.precio)) }
      if (x.tipo === 'borrar') {
        try { await mlPut('https://api.mercadolibre.com/items/' + d.id, { status: 'closed' }, token) } catch (e) { if (!/closed/i.test(errML(e))) throw e }
        if (d.modo === 'eliminar') { await mlPut('https://api.mercadolibre.com/items/' + d.id, { deleted: 'true' }, token); return fin(true, 'Listo: ' + d.id + ' eliminada de Mercado Libre') }
        return fin(true, 'Listo: ' + d.id + ' finalizada');
      }
      fin(false, 'tipo desconocido');
    } catch (e) { fin(false, 'Mercado Libre no aceptó el cambio: ' + errML(e)) }
  });
  route('POST', '/api/asistente/resultado', async (req, res) => {   // el navegador avisa cómo terminó una creación
    const sess = requireAuth(req); if (!sess) return sendJSON(res, 401, { error: 'No autenticado' });
    const b = await parseBody(req); const tk = TICK.get(String(b.ticket || '')); if (!tk || tk.userId !== sess.userId) return sendJSON(res, 404, { error: 'no' });
    TICK.delete(String(b.ticket)); const x = PROP.get(tk.prop);
    if (x) { x.estado = b.ok ? 'hecha' : 'pendiente'; log({ t: Date.now(), u: x.usuario, rol: sess.role, accion: 'crear', ok: !!b.ok, r: x.resumen, resultado: b.ok ? 'creada ' + b.id : 'error: ' + String(b.error || '').slice(0, 300) }) }
    sendJSON(res, 200, { ok: true });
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
