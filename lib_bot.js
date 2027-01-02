// ============================================================================
// BOT DE PREGUNTAS (modo sugerencia): para cada pregunta sin responder arma una respuesta propuesta con IA,
// usando la publicación en vivo, su descripción y compatibilidades, el código de LISTADOS_TODOS, el catálogo
// (rubro, lado, OEM, compatibilidades), el stock y el manual de reglas. NO envía nada: el usuario la aprueba con un clic.
// Nunca propone respuesta para reclamos, devoluciones, garantías, cancelaciones o enojos: quedan para el admin.
// ============================================================================
const fs = require('fs');
const path = require('path');

module.exports = function montarBot(ctx) {
  const { route, requireAuth, parseBody, sendJSON, DATA_DIR, loadDB, getValidToken, mlGet, INTERNO_KEY, PORT } = ctx;
  const FS = path.join(DATA_DIR, 'bot_sugerencias.json'), FC = path.join(DATA_DIR, 'bot_config.json'), FL = path.join(DATA_DIR, 'bot_log.jsonl');
  let SUG = {}; try { SUG = JSON.parse(fs.readFileSync(FS, 'utf8')) } catch (e) { }
  let CFG = { activo: true, pregenerar: true }; try { Object.assign(CFG, JSON.parse(fs.readFileSync(FC, 'utf8'))) } catch (e) { }
  let tGuardar = null; const guardar = () => { clearTimeout(tGuardar); tGuardar = setTimeout(() => { const ks = Object.keys(SUG); if (ks.length > 3000) for (const k of ks.sort((a, b) => SUG[a].at - SUG[b].at).slice(0, ks.length - 3000)) delete SUG[k]; try { fs.writeFileSync(FS, JSON.stringify(SUG)) } catch (e) { } }, 2000) };
  const log = e => { try { fs.appendFileSync(FL, JSON.stringify(Object.assign({ t: Date.now() }, e)) + '\n') } catch (x) { } };
  const puede = req => { const s = requireAuth(req); if (!s) return null; if (s.role === 'admin') return s; const u = (loadDB().users || []).find(x => x.id === s.userId) || {}; return u.can_view_questions !== false ? s : null };
  const esAdmin = req => { const s = requireAuth(req); return s && s.role === 'admin' ? s : null };
  const A = () => global.ASIS;
  const corto = nombre => { const C = A().CUENTAS; const k = Object.keys(C).find(k => C[k] === String(nombre || '').trim().toUpperCase()); return k || null };

  async function datos(qid, accId) {
    const db = loadDB(); const acc = (db.ml_accounts || []).find(a => String(a.id) === String(accId)); if (!acc) throw new Error('cuenta no encontrada');
    const tk = await getValidToken(acc); const cu = corto(acc.name);
    const q = await mlGet('https://api.mercadolibre.com/questions/' + qid + '?api_version=4', tk); const respuesta_real = q.answer && q.answer.text;
    const it = await mlGet('https://api.mercadolibre.com/items/' + q.item_id, tk);
    let desc = ''; try { desc = String(((await mlGet('https://api.mercadolibre.com/items/' + q.item_id + '/description', tk)) || {}).plain_text || '') } catch (e) { }
    let previas = []; try { const r = await mlGet('https://api.mercadolibre.com/questions/search?item=' + q.item_id + '&from=' + ((q.from || {}).id || '') + '&api_version=4', tk); previas = (r.questions || []).filter(x => String(x.id) !== String(qid)).slice(0, 5).map(x => ({ pregunta: x.text, respuesta: x.answer && x.answer.text })) } catch (e) { }
    const fila = (await A().listados()).find(x => x.id === it.id); const codigo = fila ? fila.c[0] : null;
    let producto = null, stock = null, otroLado = null, juego = null, faltaOtro = null;
    if (codigo) {
      const partes = String(codigo).split('+').map(x => x.trim().replace(/_[A-Za-z]+\s*x\s*\d+$/, ''));
      const ps = []; for (const c of partes) { const p = await A().prodDe(c); if (p) ps.push(A().fichaProducto(p, false)) } producto = ps.length ? ps : null;
      try { stock = await Promise.all(partes.map(c => A().ejecutar('stock', { codigo: c }))) } catch (e) { }
      if (partes.length === 1 && cu) { try { otroLado = await A().linkOtroLado(cu, partes[0]) } catch (e) { }
        if (!otroLado) { const m = String(partes[0]).trim().match(/^(.*?)(T?)([ID])$/i); if (m) { const oc = m[1] + m[2] + (m[3].toUpperCase() === 'I' ? 'D' : 'I'); if (await A().prodDe(oc)) faltaOtro = { cuenta: cu, codigo: oc, lado: m[3].toUpperCase() === 'I' ? 'derecho (acompañante)' : 'izquierdo (conductor)' } } } }
    }
    const attrs = (it.attributes || []).filter(a => a.value_name && !/^(SELLER_SKU|GTIN|EMPTY_GTIN_REASON|SELLER_PACKAGE_)/.test(a.id)).slice(0, 30).map(a => a.name + ': ' + a.value_name);
    return {
      cuenta: cu === 'DARIO' ? 'RUIZ' : cu, pregunta: q.text, estado_pregunta: q.status,
      publicacion: { id: it.id, titulo: it.title, precio: it.price, estado: it.status, stock_publicado: it.available_quantity, vendidas: it.sold_quantity, tipo: it.listing_type_id === 'gold_pro' ? 'Premium (cuotas)' : 'Clásica', envio: { modo: (it.shipping || {}).mode, gratis: !!(it.shipping || {}).free_shipping, retiro: !!(it.shipping || {}).local_pick_up }, atributos: attrs, descripcion: desc.split('---------')[0].slice(0, 2500), link: it.permalink },
      producto_catalogo: producto, stock, publicacion_otro_lado_misma_cuenta: otroLado, otro_lado_no_publicado_en_esta_cuenta: faltaOtro ? faltaOtro.lado : undefined, _faltaOtro: faltaOtro, preguntas_anteriores_del_comprador: previas,
      respuesta_real,
    };
  }

  const REGLAS = `Sos el bot de respuestas de AUTOCHAP en Mercado Libre. Te paso una pregunta de un comprador y todos los datos reales de la publicación. Proponé la respuesta que le daría el vendedor.
REGLAS:
- Español de Argentina (voseo), cordial, corto y claro: 1 a 3 oraciones, máximo 350 caracteres. SIN saludo ni firma (el panel los agrega).
- Solo con los datos que te paso y el manual. NUNCA inventes compatibilidades, medidas, años, stock ni plazos.
- Compatibilidad: respondé que sí solo si el vehículo y el año están en las compatibilidades de la publicación/catálogo; que no, solo si claramente no corresponde. Si hay duda (versión, motor, año límite, modelo parecido), NO respondas.
- Lado: izquierdo = conductor, derecho = acompañante. Si pide el otro lado y hay link de la misma cuenta, pasalo; si no hay, no respondas.
- Stock: si la publicación está activa con stock publicado y el proveedor o la sucursal tienen stock, decí que sí hay. Si nadie tiene stock, NO respondas.
- Envío: enviamos a todo el país; el costo lo calcula Mercado Libre con el código postal en la publicación. Para retirar: hay que acordar antes; podés decir el horario (lunes a viernes de 9:00 a 16:30) y la zona (Villa Ballester, San Martín, en la zona del Factory), pero NUNCA la dirección exacta.
- Factura: hacemos factura A y B.
- Nunca des costos, márgenes, nombres de proveedores ni códigos de proveedor. Nunca pidas fotos (no pueden mandarlas).
- REGLAS DE MERCADO LIBRE (para no tener infracciones): nunca teléfonos, WhatsApp, mails, redes sociales, páginas web ni nombres de locales; nunca links que no sean de publicaciones de ESTA MISMA cuenta; nunca invitar a comprar o pagar por fuera de Mercado Libre, ni ofrecer descuento por hacerlo; nunca mencionar a otros vendedores ni a otras cuentas nuestras; nunca la dirección exacta (sí el horario y la zona); nada de lenguaje ofensivo ni promesas que no podamos cumplir (plazos de entrega exactos, garantías que no figuran).
- Cada cuenta es independiente: solo se ofrecen publicaciones de la misma cuenta. Si el comprador pide el otro lado y no está publicado en esta cuenta, NO respondas (motivo: "falta publicar el otro lado en esta cuenta").
- Reclamos, devoluciones, garantías, cancelaciones, enojos, insultos o negociación de precio: NO respondas (queda para el admin).
- Hyundai, Kia, Iveco y Scania: no nombres la marca, decí el modelo.
Devolvé SOLO un JSON, sin texto alrededor: {"responder": true|false, "tipo": "compatibilidad|stock|lado|envio|factura|medidas|precio|otro|reclamo", "confianza": "alta|media|baja", "respuesta": "texto o vacío", "motivo": "si no respondés, por qué (máximo 15 palabras)"}`;

  async function sugerir(qid, accId, regenerar, prueba) {
    const k = String(qid); if (!regenerar && !prueba && SUG[k]) return SUG[k];
    const key = process.env.ANTHROPIC_API_KEY; if (!key) throw new Error('Falta ANTHROPIC_API_KEY');
    const d = await datos(qid, accId);
    if (!prueba && d.estado_pregunta && d.estado_pregunta !== 'UNANSWERED') { const r = { at: Date.now(), responder: false, motivo: 'ya fue respondida', tipo: 'otro' }; SUG[k] = r; guardar(); return r }
    const system = REGLAS + '\n\n=== MANUAL DE REGLAS ===\n' + (A().manual('manual_asistente') || '');
    let o = null;
    for (let intento = 0; intento < 2 && !o; intento++) {
    const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-6', max_tokens: 1200, system, messages: [{ role: 'user', content: 'DATOS:\n' + JSON.stringify(Object.assign({}, d, { respuesta_real: undefined, _faltaOtro: undefined })).slice(0, 24000) + '\n\nPREGUNTA DEL COMPRADOR: ' + d.pregunta }] }) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error('IA ' + r.status + ': ' + ((j.error && j.error.message) || '').slice(0, 150));
    const txt = (j.content || []).filter(x => x.type === 'text').map(x => x.text).join('').trim();
    try { o = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1)) } catch (e) { }
    }
    if (!o) o = { responder: false, motivo: 'la IA no devolvió una respuesta clara', tipo: 'otro' };
    if (o.tipo === 'reclamo') o.responder = false;
    if (o.responder) { const t = String(o.respuesta || ''); const mias = new Set(((await A().listados()).filter(x => A().alias(x.cuenta) === (d.cuenta === 'RUIZ' ? 'DARIO' : d.cuenta))).map(x => x.id));
      const urls = t.match(/https?:\/\/\S+|www\.\S+/gi) || []; let malo = null;
      for (const u of urls) { const m = u.match(/mercadolibre\.com\.ar\/(MLA)-?(\d+)/i); if (!m || !(mias.has('MLA' + m[2]) || ('MLA' + m[2]) === d.publicacion.id)) { malo = 'tenía un link que no es de esta cuenta'; break } }
      if (!malo && /(\b\d{10,}\b|\b(?:15|11|0\d{2,4})[\s-]\d{3,4}[\s-]\d{4}\b|@|whats|wsp|wpp|instagram|facebook|\.com(?!\.ar\/MLA)|tel[eé]fono|celular)/i.test(t.replace(/https?:\/\/\S+/g, ''))) malo = 'tenía datos de contacto';
      if (malo) { o.responder = false; o.motivo = 'Se descartó la sugerencia porque ' + malo + ' (Mercado Libre lo sanciona)' } }
    const out = { at: Date.now(), responder: !!o.responder && !!String(o.respuesta || '').trim(), tipo: o.tipo || 'otro', confianza: o.confianza || 'baja', respuesta: String(o.respuesta || '').trim().slice(0, 2000), motivo: String(o.motivo || '').slice(0, 200), pregunta: d.pregunta, item: d.publicacion.id, cuenta: d.cuenta, crear: d._faltaOtro || undefined };
    if (prueba) return Object.assign(out, { prueba: true, respuesta_real: d.respuesta_real });
    SUG[k] = out; guardar(); log({ accion: 'sugerida', q: k, ...out }); return out;
  }

  // pre-genera las sugerencias de las preguntas nuevas para que ya estén listas al abrir Preguntas
  let corriendo = false;
  async function ciclo() {
    if (!CFG.activo || !CFG.pregenerar || corriendo || !process.env.ANTHROPIC_API_KEY) return; corriendo = true;
    try { const L = await fetch('http://127.0.0.1:' + PORT + '/api/questions?status=UNANSWERED&account_id=', { headers: { 'x-interno': INTERNO_KEY } }).then(r => r.json());
      let n = 0; for (const q of (Array.isArray(L) ? L : [])) { if (n >= 20) break; if (SUG[String(q.id)]) continue; try { await sugerir(q.id, q.account_id); n++ } catch (e) { } } } catch (e) { }
    corriendo = false;
  }
  setTimeout(ciclo, 3 * 60e3); setInterval(ciclo, 4 * 60e3);

  route('POST', '/api/bot/sugerir', async (req, res) => {
    const s = puede(req); if (!s) return sendJSON(res, 403, { error: 'Sin permiso' }); if (!CFG.activo) return sendJSON(res, 200, { apagado: true });
    const b = await parseBody(req); if (!b.question_id || !b.account_id) return sendJSON(res, 400, { error: 'faltan datos' });
    try { sendJSON(res, 200, await sugerir(b.question_id, b.account_id, !!b.regenerar, !!b.prueba && s.role === 'admin')) } catch (e) { sendJSON(res, 200, { error: String(e.message || e).slice(0, 200) }) }
  });
  route('POST', '/api/bot/listas', async (req, res) => {   // las que ya están generadas (sin llamar a la IA)
    const s = puede(req); if (!s) return sendJSON(res, 403, { error: 'Sin permiso' }); const b = await parseBody(req);
    const out = {}; for (const id of (b.ids || []).slice(0, 200)) if (SUG[String(id)]) out[id] = SUG[String(id)]; sendJSON(res, 200, { activo: CFG.activo, sugerencias: out });
  });
  route('POST', '/api/bot/usada', async (req, res) => {
    const s = puede(req); if (!s) return sendJSON(res, 403, { error: 'Sin permiso' }); const b = await parseBody(req); const x = SUG[String(b.question_id)] || {};
    log({ accion: b.editada ? 'enviada editada' : 'enviada tal cual', q: String(b.question_id), u: s.username, respuesta: x.respuesta, final: String(b.texto || '').slice(0, 600), pregunta: x.pregunta, cuenta: x.cuenta }); sendJSON(res, 200, { ok: true });
  });
  route('GET', '/api/bot/config', async (req, res) => { if (!esAdmin(req)) return sendJSON(res, 403, { error: 'Solo admin' });
    let L = []; try { L = fs.readFileSync(FL, 'utf8').trim().split('\n').slice(-300).map(x => JSON.parse(x)).reverse() } catch (e) { }
    const hoy = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10); const st = { sugeridas: 0, sin_respuesta: 0, enviadas: 0, editadas: 0 };
    for (const e of L) { if (new Date(e.t - 3 * 3600e3).toISOString().slice(0, 10) !== hoy) continue; if (e.accion === 'sugerida') e.responder ? st.sugeridas++ : st.sin_respuesta++; else if (e.accion === 'enviada tal cual') st.enviadas++; else if (e.accion === 'enviada editada') st.editadas++ }
    sendJSON(res, 200, { config: CFG, hoy: st, registro: L.slice(0, 150) }) });
  route('POST', '/api/bot/config', async (req, res) => { if (!esAdmin(req)) return sendJSON(res, 403, { error: 'Solo admin' }); const b = await parseBody(req);
    for (const k of ['activo', 'pregenerar']) if (typeof b[k] === 'boolean') CFG[k] = b[k]; try { fs.writeFileSync(FC, JSON.stringify(CFG)) } catch (e) { } sendJSON(res, 200, { ok: true, config: CFG }) });
};
