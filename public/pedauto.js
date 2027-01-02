// Pedido automático (pestaña "Automático" de Pedidos). Clasifica las ventas sin preparar y arma los pedidos por proveedor.
(function () {
  const ESTADOS = [
    ['listo', 'Listo para pedir', '#1a7f37'],
    ['revisar', 'Revisar', '#b25e00'],
    ['acordar', 'Acordar: faltan datos', '#7c3aed'],
    ['stock', 'Stock', '#0e7490'],
    ['sin_codigo', 'Sin código', '#b91c1c'],
    ['pedido_armado', 'Pedido armado (falta cargar en el proveedor)', '#2d3277'],
    ['pedido_hecho', 'Pedidos hechos (pendientes de factura)', '#475569'],
    ['faltante', 'Faltó entregar el proveedor', '#dc2626'],
    ['faltan_datos', 'Recibido: faltan datos de envío', '#b45309'],
    ['recibido', 'Recibido: pasar a preparación', '#0f766e'],
    ['devolver', 'Para devolver o a stock', '#b91c1c'],
    ['rojo', 'Marcar en rojo en el Excel', '#dc2626'],
    ['en_preparacion', 'Ya en preparación', '#94a3b8'],
    ['no_enviar', 'No enviar', '#7f1d1d'],
  ];
  const NOM = Object.fromEntries(ESTADOS.map(e => [e[0], e[1]]));
  const COL = Object.fromEntries(ESTADOS.map(e => [e[0], e[2]]));
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let DATA = null, FILTRO = 'listo', SEL = new Set(), CFG = {}, TXT = {}, ADMIN = false, SALES = {};
  let DESDE = '', HASTA = '', BUSCA = '';   // datetime-local (hora de Argentina)
  try { DESDE = localStorage.getItem('pa_desde') || ''; HASTA = localStorage.getItem('pa_hasta') || '' } catch (e) { }
  const enRango = v => { const t = Date.parse(v.fecha); if (DESDE && t < Date.parse(DESDE + ':00-03:00')) return false; if (HASTA && t > Date.parse(HASTA + ':59-03:00')) return false; return true };
  const toast = (t, k) => { if (typeof showToast === 'function') showToast(t, k || 'success'); else alert(t) };

  async function cargar(box) {
    const yAntes = window.scrollY; const alto = box.offsetHeight; box.style.minHeight = alto + 'px';   // no saltar arriba al recargar
    box.innerHTML = '<div class="loading"><div class="spinner"></div><p>Clasificando ventas (mensajes, preguntas, stock)…</p></div>';
    try {
      const sales = await fetch('/api/sales?limit=300').then(r => r.json());
      const activas = (Array.isArray(sales) ? sales : []).filter(s => !['delivered', 'in_transit'].includes(s.status) && !s.refunded || s.status === 'cancelled');
      SALES = {}; for (const s of activas) SALES[String(s.pack_id || (s.order_ids && s.order_ids[0]) || s.order_id)] = s;
      const ventas = activas.map(s => ({ order_id: s.order_id, pack_id: s.pack_id, order_ids: s.order_ids, account_id: s.account_id, account_name: s.account_name, buyer_id: s.buyer_id, buyer_name: s.buyer_name, date_created: s.date_created, shipping_type: s.shipping_type, etiqueta_desde: s.etiqueta_desde || '', status: s.status, items: (s.items || []).map(i => ({ id: i.id, sku: i.sku, quantity: i.quantity, title: i.title })) }));
      try { const c = await fetch('/api/pedauto/config').then(r => r.json()); CFG = c.config || {}; TXT = c.textos || {}; ADMIN = (typeof currentUser !== 'undefined' && !!currentUser && currentUser.role === 'admin') } catch (e) { }
      const r = await fetch('/api/pedauto/clasificar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ventas }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Error');
      DATA = j; SEL = new Set(); pintar(box); box.style.minHeight = ''; window.scrollTo(0, yAntes);
    } catch (e) { box.innerHTML = `<div class="empty"><p>No se pudo clasificar: ${esc(e.message)}</p></div>` }
  }
  // títulos que abren la publicación de ML en otra pestaña
  function mlLink(id) { const m = String(id || '').match(/^([A-Z]{3})(\d+)$/); return m ? `https://articulo.mercadolibre.com.ar/${m[1]}-${m[2]}-_JM` : '' }
  function ventaLink(v) { const s = SALES[v.key] || {}; const oid = (s.order_ids && s.order_ids[0]) || v.order_id; return `<a href="https://www.mercadolibre.com.ar/ventas/${encodeURIComponent(oid)}/detalle" target="_blank" rel="noopener" style="color:inherit;text-decoration:underline dotted" onclick="event.stopPropagation()">${esc(v.order_id)} ↗</a>` }
  function tituloLinks(v) {
    const s = SALES[v.key] || {}; const its = s.items || [];
    if (its.length) return its.map(i => { const u = mlLink(i.id); const t = esc(i.title || v.titulo || i.id); return u ? `<a href="${u}" target="_blank" rel="noopener" style="color:#1d4ed8;text-decoration:none" onclick="event.stopPropagation()">${t} ↗</a>` : t }).join('<br>');
    return esc(v.titulo) }
  // saca la venta de la lista sin recargar la página (y sin mover la vista): queda donde se la mandó
  function moverLocal(box, k, cambios) {
    const v = (DATA.ventas || []).find(x => x.key === k); if (v) Object.assign(v, cambios);
    const y = window.scrollY; const card = box.querySelector(`.pa-ed[data-k="${CSS.escape(k)}"]`); const el = card && card.closest('.sale-card');
    const fin = () => { pintar(box); window.scrollTo(0, y) };
    if (el) { el.style.transition = 'opacity .25s, max-height .3s'; el.style.overflow = 'hidden'; el.style.maxHeight = el.offsetHeight + 'px'; requestAnimationFrame(() => { el.style.opacity = '0'; el.style.maxHeight = '0px' }); setTimeout(fin, 320) } else fin() }
  function comps(v) {
    return (v.comps || []).map(c => `<span style="display:inline-block;margin:2px 6px 2px 0;padding:2px 8px;border-radius:6px;background:${c.fuente === 'stock' ? '#ecfeff' : '#f1f5f9'};font-size:12px">${esc(c.codigo)} ×${esc(c.cantidad)} · ${esc(c.proveedor)}${c.fuente === 'stock' ? ` · <b>Stock ${esc(c.sucursal)}: ${esc(c.ubicacion)}</b>` : ''}</span>`).join('');
  }
  function pintar(box) {
    const R = { rojo: DATA.rojo_pend || 0 }; for (const v of (DATA.ventas || []).filter(enRango)) R[v.estado] = (R[v.estado] || 0) + 1;
    const chips = ESTADOS.filter(e => R[e[0]] || e[0] === FILTRO).map(e => `<button data-f="${e[0]}" style="padding:6px 12px;border-radius:999px;border:1px solid ${e[2]};font-size:13px;cursor:pointer;background:${FILTRO === e[0] ? e[2] : '#fff'};color:${FILTRO === e[0] ? '#fff' : e[2]}">${esc(e[1])} (${R[e[0]] || 0})</button>`).join('');
    const L = (DATA.ventas || []).filter(v => v.estado === FILTRO && enRango(v)).sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
    let cuerpo = '';
    if (FILTRO === 'listo' || FILTRO === 'stock') cuerpo = vistaListo(L);
    else if (FILTRO === 'rojo') cuerpo = '<div id="pa-rojo"></div>';
    else if (FILTRO === 'recibido') cuerpo = L.length ? `<div style="display:flex;gap:8px;align-items:center;margin-bottom:10px;flex-wrap:wrap"><label style="font-size:13px"><input type="checkbox" id="pa-todas" checked> Todas</label> Sucursal: <select id="pa-suc" style="padding:5px;border:1px solid #cbd5e1;border-radius:6px"><option value="auto">Automática (San Martín; Rufino si sale de stock de Rufino)</option><option>San Martin</option><option>Rufino</option></select><button id="pa-prep" style="padding:8px 16px;border-radius:8px;border:none;background:#0f766e;color:#fff;font-weight:600;cursor:pointer">Pasar a preparación las seleccionadas</button></div>` + porDia(L, v => `<label style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" class="pa-sel" data-k="${esc(v.key)}" ${!esStock && lejos(v) ? '' : 'checked'} style="margin-top:14px"><div style="flex:1">${fila(v)}</div></label>`) : '<p style="color:#94a3b8">No hay ventas con la mercadería recibida.</p>';
    else if (FILTRO === 'acordar') cuerpo = `<div class="sale-card" style="margin-bottom:10px;font-size:13px">Mensajes automáticos de "acordar": <b style="color:${CFG.mensajes_activo ? '#1a7f37' : '#b91c1c'}">${CFG.mensajes_activo ? 'PRENDIDOS' : 'APAGADOS'}</b> ${ADMIN ? `<button id="pa-toggle" style="margin-left:8px;padding:4px 10px;border-radius:6px;border:1px solid #cbd5e1;background:#fff;cursor:pointer">${CFG.mensajes_activo ? 'Apagar' : 'Prender para todas'}</button>` : ''}
      <details style="margin-top:6px"><summary style="cursor:pointer;color:#64748b">Ver los textos</summary><pre style="white-space:pre-wrap;font:12px/1.5 inherit;background:#f8fafc;padding:8px;border-radius:6px">${esc(Object.entries(TXT).map(([k, t]) => '— ' + k + ':\n' + t).join('\n\n'))}</pre></details></div>` + (L.length ? porDia(L, fila) : '<p style="color:#94a3b8">No hay ventas en este estado.</p>');
    else if (FILTRO === 'pedido_armado') cuerpo = vistaArmado(L);
    else if (FILTRO === 'pedido_hecho') cuerpo = '<div id="pa-pp"><p style="color:#94a3b8">Cargando pedidos…</p></div>' + (L.length ? `<details style="margin-top:14px"><summary style="cursor:pointer;color:#64748b;font-weight:600">Ver las ${L.length} venta(s) de estos pedidos</summary>${porDia(L, fila)}</details>` : '');
    else if (FILTRO === 'faltante') cuerpo = L.length ? `<div style="display:flex;gap:8px;align-items:center;margin-bottom:10px;flex-wrap:wrap"><label style="font-size:13px"><input type="checkbox" id="pa-todas" checked> Todas</label><button id="pa-repedir" style="padding:8px 16px;border-radius:8px;border:none;background:#dc2626;color:#fff;font-weight:600;cursor:pointer">Volver a pedir lo que faltó</button><span style="font-size:12px;color:#64748b">Arma un pedido nuevo por proveedor solo con lo que no vino.</span></div>` + porDia(L, v => `<label style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" class="pa-sel" data-k="${esc(v.key)}" checked style="margin-top:14px"><div style="flex:1">${fila(v)}</div></label>`) : '<p style="color:#94a3b8">No hay faltantes.</p>';
    else if (FILTRO === 'devolver') cuerpo = '<div id="pa-devol"></div>';
    else if (FILTRO === 'revisar' && L.some(v => v.chequeo)) { const C = L.filter(v => v.chequeo), R2 = L.filter(v => !v.chequeo); cuerpo = `<h3 style="margin:6px 0;color:#b91c1c">🔎 Chequear stock (${C.length})</h3>` + C.map(fila).join('') + (R2.length ? '<h3 style="margin:14px 0 6px;color:#2d3277">Para revisar</h3>' + porDia(R2, fila) : '') }
    else cuerpo = L.length ? porDia(L, fila) : '<p style="color:#94a3b8">No hay ventas en este estado.</p>';
    if (BUSCA) {   // búsqueda por número de venta: ignora el estado y las fechas, y muestra en qué estado está
      const q = BUSCA.replace(/\D/g, ''); const M = (DATA.ventas || []).filter(v => [v.key, v.order_id, v.pack_id, ...(v.order_ids || [])].filter(Boolean).some(x => String(x).includes(q)));
      const nom = e => (ESTADOS.find(x => x[0] === e) || [e, e, '#475569']);
      cuerpo = M.length ? M.map(v => { const e = nom(v.estado); return `<div style="margin-bottom:10px"><div style="display:flex;gap:8px;align-items:center;margin-bottom:4px;flex-wrap:wrap"><span style="padding:4px 12px;border-radius:999px;background:${e[2]};color:#fff;font-size:13px;font-weight:700">Estado: ${esc(e[1])}</span>${v.motivo ? `<span style="font-size:12px;color:#475569">${esc(v.motivo)}</span>` : ''}<button class="pa-ir" data-f="${esc(v.estado)}" style="margin-left:auto;padding:4px 10px;border-radius:6px;border:1px solid ${e[2]};background:#fff;color:${e[2]};cursor:pointer;font-size:12px">Ir a "${esc(e[1])}"</button></div>${fila(v)}</div>` }).join('')
        : `<p style="color:#94a3b8">No encontré la venta ${esc(BUSCA)} entre las ventas activas de las últimas semanas (puede estar entregada o ser más vieja).</p>`;
    }
    const fechas = `<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:10px;font-size:13px;color:#475569">Fecha y hora de compra: desde <input type="datetime-local" id="pa-desde" value="${esc(DESDE)}" style="padding:4px 6px;border:1px solid #cbd5e1;border-radius:6px"> hasta <input type="datetime-local" id="pa-hasta" value="${esc(HASTA)}" style="padding:4px 6px;border:1px solid #cbd5e1;border-radius:6px"> <button id="pa-limpiar" style="padding:4px 10px;border-radius:6px;border:1px solid #cbd5e1;background:#fff;cursor:pointer">Todas las fechas</button></div>`;
    const buscar = `<div style="display:flex;gap:8px;align-items:center;margin-bottom:10px"><input id="pa-buscar" value="${esc(BUSCA)}" placeholder="🔍 Buscar por N° de venta" inputmode="numeric" style="padding:7px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px;width:260px"><button id="pa-buscar-ir" style="padding:7px 12px;border-radius:8px;border:1px solid #2d3277;background:#2d3277;color:#fff;cursor:pointer">Buscar</button>${BUSCA ? '<button id="pa-buscar-x" style="padding:7px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;cursor:pointer">✕ Limpiar búsqueda</button>' : ''}</div>`;
    box.innerHTML = buscar + fechas + `<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px">${chips}<button id="pa-recargar" style="margin-left:auto;padding:6px 12px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;cursor:pointer;font-size:13px">Volver a clasificar</button></div>
      <p style="color:#94a3b8;font-size:12px;margin:0 0 12px">Stock leído del Excel: ${DATA.stock_at ? new Date(DATA.stock_at).toLocaleString('es-AR') : 'todavía no (se carga con la actualización de Stock)'} · MARA/EXPRESS/MARCOS/DARIO/ANTO usan solo stock de San Martín; JORGE, todas las sucursales.</p>${cuerpo}`;
    box.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { BUSCA = ''; FILTRO = b.dataset.f; pintar(box) });
    box.querySelector('#pa-recargar').onclick = () => cargar(box);
    const guardarF = () => { DESDE = box.querySelector('#pa-desde').value; HASTA = box.querySelector('#pa-hasta').value; try { localStorage.setItem('pa_desde', DESDE); localStorage.setItem('pa_hasta', HASTA) } catch (e) { } pintar(box) };
    const bi = box.querySelector('#pa-buscar'); const hacer = () => {
      const txt = bi.value.trim(); const q = txt.replace(/\D/g, '');
      const M = q.length >= 6 ? (DATA.ventas || []).filter(v => [v.key, v.order_id, v.pack_id, ...(v.order_ids || [])].filter(Boolean).some(x => String(x).includes(q))) : [];
      if (M.length === 1 && ESTADOS.some(x => x[0] === M[0].estado)) {   // una sola venta: abre directo la solapa de su estado y la marca
        BUSCA = ''; FILTRO = M[0].estado; DESDE = ''; HASTA = ''; pintar(box);
        const n = box.querySelector('#pa-buscar'); if (n) n.value = txt;
        resaltar(box, M[0]); return;
      }
      BUSCA = txt; pintar(box); const n = box.querySelector('#pa-buscar'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length) } };
    bi.onkeydown = e => { if (e.key === 'Enter') hacer() }; box.querySelector('#pa-buscar-ir').onclick = hacer;
    const bx = box.querySelector('#pa-buscar-x'); if (bx) bx.onclick = () => { BUSCA = ''; pintar(box) };
    box.querySelectorAll('.pa-ir').forEach(b => b.onclick = () => { BUSCA = ''; FILTRO = b.dataset.f; DESDE = ''; HASTA = ''; pintar(box) });
    box.querySelector('#pa-desde').onchange = guardarF; box.querySelector('#pa-hasta').onchange = guardarF;
    box.querySelector('#pa-limpiar').onclick = () => { box.querySelector('#pa-desde').value = ''; box.querySelector('#pa-hasta').value = ''; guardarF() };
    if (FILTRO === 'listo' || FILTRO === 'stock') engancharListo(box, L);
    if (FILTRO === 'rojo') rojo(box.querySelector('#pa-rojo'));
    if (FILTRO === 'recibido' && box.querySelector('#pa-prep')) {
      const t = box.querySelector('#pa-todas'); t.onchange = () => box.querySelectorAll('.pa-sel').forEach(x => x.checked = t.checked);
      box.querySelector('#pa-prep').onclick = async ev => {
        const b = ev.target; const ks = [...box.querySelectorAll('.pa-sel')].filter(x => x.checked).map(x => x.dataset.k); if (!ks.length) return toast('Elegí al menos una venta', 'error');
        b.disabled = true; let ok = 0, mal = 0; const suc = box.querySelector('#pa-suc').value;
        for (const k of ks) {
          const s = SALES[k]; if (!s) { mal++; continue }
          let extra = {}; try { const e = await fetch('/api/pedauto/envio?key=' + encodeURIComponent(k)).then(r => r.json()); if (e && e.datos) extra.shipping_data = Object.assign({}, e.datos, { transporte: e.transporte || 'Vía Cargo', observaciones: 'Transporte: ' + (e.transporte || 'Vía Cargo') }) } catch (x) { }
          const r = await fetch('/api/prep/add', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({}, s, { order_id: String(s.pack_id || s.order_id), order_ids: s.order_ids || [String(s.order_id)], destino: s.shipping_type === 'agreement' ? 'acordar_listo' : '', priority: /flex|self_service/i.test(String(s.shipping_type || '')) ? 1 : (!s.shipping_type || /agreement|acordar|custom|not_specified/i.test(String(s.shipping_type))) ? 3 : 2, sucursal: suc === 'auto' ? (((DATA.ventas || []).find(x => x.key === k) || {}).suc_auto || 'San Martin') : suc, notes: '' }, extra)) });
          r.ok ? ok++ : mal++;
        }
        toast(`${ok} venta(s) pasadas a Preparación` + (mal ? ` · ${mal} con error` : ''), mal ? 'error' : 'success'); cargar(box);
      };
    }
    if (FILTRO === 'pedido_armado') engancharArmado(box, L);
    if (FILTRO === 'devolver') devol(box.querySelector('#pa-devol'));
    engancharRevisar(box);
    if (FILTRO === 'pedido_hecho') pedidosProv(box.querySelector('#pa-pp'));
    if (FILTRO === 'faltante' && box.querySelector('#pa-repedir')) {
      const t = box.querySelector('#pa-todas'); t.onchange = () => box.querySelectorAll('.pa-sel').forEach(x => x.checked = t.checked);
      box.querySelector('#pa-repedir').onclick = async ev => { const b = ev.target; const keys = [...box.querySelectorAll('.pa-sel')].filter(x => x.checked).map(x => x.dataset.k); if (!keys.length) return toast('Elegí al menos una venta', 'error'); b.disabled = true;
        const r = await fetch('/api/pedauto/repedir', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ keys }) }); const j = await r.json(); if (!r.ok) { b.disabled = false; return toast(j.error || 'No se pudo', 'error') }
        toast('Pedido nuevo: ' + (j.pedidos || []).map(p => p.num).join(', ')); FILTRO = 'pedido_hecho'; cargar(box.closest('#orders-tab-content') || box) };
    }
    box.querySelectorAll('.pa-probar').forEach(b => b.onclick = async () => { b.disabled = true; b.textContent = 'Enviando…'; await fetch('/api/pedauto/config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prueba: b.dataset.k }) }); cargar(box) });
    const tg = box.querySelector('#pa-toggle'); if (tg) tg.onclick = async () => { if (!CFG.mensajes_activo && !confirmar2(tg)) return; await fetch('/api/pedauto/config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mensajes_activo: !CFG.mensajes_activo }) }); cargar(box) };
    box.querySelectorAll('.pa-noenv').forEach(b => b.onclick = async () => {
      const quitar = !!b.dataset.quitar; let motivo = '';
      if (!quitar) { motivo = prompt('Venta ' + b.dataset.o + ': este producto NO se va a enviar.\n\n¿Por qué? (error de precio, sin stock, etc.)\n\nAceptar = confirmar "NO ENVIAR" · Cancelar = no hacer nada', ''); if (motivo === null) return }
      else if (!confirm('¿Sacarle "No enviar" a la venta ' + b.dataset.o + '? Vuelve a clasificarse normal.')) return;
      b.disabled = true; const r = await fetch('/api/pedauto/noenviar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: b.dataset.k, order_id: b.dataset.o, cuenta: b.dataset.c, motivo, quitar }) });
      if (!r.ok) { b.disabled = false; return toast('No se pudo guardar', 'error') }
      toast(quitar ? 'Listo: vuelve a clasificarse' : 'Marcada "NO ENVIAR"'); if (quitar) cargar(box); else moverLocal(box, b.dataset.k, { estado: 'no_enviar', noenviar: { motivo, por: '', at: Date.now() }, motivo: 'Decisión: NO ENVIAR' + (motivo ? ' · ' + motivo : '') });
    });
    box.querySelectorAll('.pa-chq').forEach(b => b.onclick = async () => {
      const a = b.dataset.a, k = b.dataset.k; const body = { key: k, accion: a };
      if (a === 'check') body.nota = (box.querySelector('.pa-chq-nota[data-k="' + k + '"]') || {}).value || '';
      if (a === 'repedir') { const cod = prompt('Código a pedir:', b.dataset.c); if (!cod) return; const pr = prompt('Proveedor (DM, CROMOSOL, BBA, OTERO):', b.dataset.p); if (!pr) return; const q = prompt('Cantidad:', b.dataset.q); if (!q) return; Object.assign(body, { codigo: cod, proveedor: pr, cantidad: q }) }
      if (a === 'fin' && !confirm('¿Terminar el control de stock de esta venta? Vuelve a clasificarse normal.')) return;
      b.disabled = true; const r = await fetch('/api/pedauto/chequeo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); const j = await r.json().catch(() => ({}));
      if (!r.ok) { b.disabled = false; return toast(j.error || 'Error', 'error') }
      toast(a === 'check' ? 'Chequeo guardado' : a === 'repedir' ? (j.listo ? 'Pasó a Listo para pedir' : 'Pedido armado al proveedor') : 'Control terminado'); cargar(box);
    });
    cargarNotas(box);
  }
  function confirmar2(b) { if (b.dataset.ok) return true; b.dataset.ok = 1; b.textContent = '¿Seguro? Se manda a todas las ventas "acordar". Tocá de nuevo'; setTimeout(() => { delete b.dataset.ok; b.textContent = 'Prender para todas' }, 5000); return false }
  // Notas de la venta (las de Mercado Libre, las mismas de Ventas y Preparación): se ven y se crean/editan acá
  const NOTAS = {};
  function notaHtml(el) {
    const n = NOTAS[el.dataset.oid] || {};
    el.innerHTML = `<div style="display:flex;gap:8px;align-items:flex-start;font-size:12.5px;background:#fffbeb;border:1px solid #fde68a;border-radius:6px;padding:5px 8px">
      <span style="flex:1;white-space:pre-wrap">${n.notes ? '📝 ' + esc(n.notes) : '<span style="color:#a8a29e">Sin notas</span>'}</span>
      <button class="pa-nota-ed" style="border:1px solid #e5e7eb;background:#fff;border-radius:6px;padding:2px 8px;cursor:pointer;font-size:12px">${n.notes ? '✏️ Editar' : '+ Nota'}</button></div>`;
    el.querySelector('.pa-nota-ed').onclick = () => {
      el.innerHTML = `<textarea style="width:100%;box-sizing:border-box;min-height:54px;padding:6px;border:1px solid #cbd5e1;border-radius:6px;font:13px inherit">${esc(n.notes || '')}</textarea>
        <div style="display:flex;gap:6px;margin-top:4px"><button class="pa-nota-ok" style="background:#2d3277;color:#fff;border:none;border-radius:6px;padding:5px 12px;cursor:pointer">Guardar nota</button><button class="pa-nota-x" style="border:1px solid #cbd5e1;background:#fff;border-radius:6px;padding:5px 12px;cursor:pointer">Cancelar</button></div>`;
      const ta = el.querySelector('textarea'); ta.focus();
      el.querySelector('.pa-nota-x').onclick = () => notaHtml(el);
      el.querySelector('.pa-nota-ok').onclick = async ev => {
        ev.target.disabled = true; ev.target.textContent = 'Guardando…';
        try {
          const r = await fetch('/api/sales/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ order_id: n.note_order_id || el.dataset.oid, account_id: el.dataset.acc, note_id: n.note_id || null, notes: ta.value.trim() }) });
          const j = await r.json(); if (!j.ok) throw new Error(j.error || 'No se pudo guardar');
          NOTAS[el.dataset.oid] = { notes: ta.value.trim(), note_id: j.note_id || n.note_id || null, note_order_id: n.note_order_id || el.dataset.oid };
          fetch('/api/prep/note', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ order_id: el.dataset.oid, notes: ta.value.trim() }) }).catch(() => { });
          document.querySelectorAll('.pa-nota[data-oid="' + el.dataset.oid + '"]').forEach(notaHtml);
        } catch (e) { ev.target.disabled = false; ev.target.textContent = 'Guardar nota'; alert(e.message) }
      };
    };
  }
  async function cargarNotas(box) {
    const els = [...box.querySelectorAll('.pa-nota')]; if (!els.length) return;
    els.forEach(el => { if (NOTAS[el.dataset.oid]) notaHtml(el) });
    const falta = els.filter(el => !NOTAS[el.dataset.oid]);
    const porCuenta = {}; for (const el of falta) (porCuenta[el.dataset.acc] = porCuenta[el.dataset.acc] || []).push(el);
    for (const acc in porCuenta) {
      const L = porCuenta[acc];
      for (let i = 0; i < L.length; i += 40) {
        const parte = L.slice(i, i + 40);
        try {
          const j = await fetch('/api/sales/notes/batch', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orders: parte.map(el => ({ order_ids: el.dataset.ids.split(','), account_id: acc })) }) }).then(r => r.json());
          for (const el of parte) { NOTAS[el.dataset.oid] = j[el.dataset.ids.split(',')[0]] || { notes: '' }; notaHtml(el) }
        } catch (e) { parte.forEach(el => { NOTAS[el.dataset.oid] = NOTAS[el.dataset.oid] || { notes: '' }; notaHtml(el) }) }
      }
    }
  }
  function chequeoHtml(v) {   // venta en control diario de stock
    const c = v.chequeo, hoy = new Date().toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' });
    const f = t => new Date(t).toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    const ult = c.checks[c.checks.length - 1]; const hecho = ult && new Date(ult.at).toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' }) === hoy;
    const dias = Math.max(0, Math.floor((Date.now() - Date.parse(c.desde)) / 864e5));
    return `<div style="margin:6px 0;padding:10px 12px;border-radius:10px;border:3px solid ${hecho ? '#f59e0b' : '#dc2626'};background:${hecho ? '#fffbeb' : '#fef2f2'}">
      <div style="font-size:18px;font-weight:900;color:#b91c1c">🔎 CHEQUEAR STOCK ${hecho ? '<span style="font-size:13px;color:#15803d">· chequeado hoy</span>' : '<span style="font-size:13px;background:#dc2626;color:#fff;padding:2px 8px;border-radius:6px">PENDIENTE DE CHEQUEO HOY</span>'}</div>
      <div style="font-size:13px;margin-top:4px"><b>${c.items.map(i => esc(i.codigo) + ' ×' + esc(i.cantidad) + ' · ' + esc(i.proveedor)).join(' — ')}</b> · desde ${f(c.desde)} (${dias} día${dias === 1 ? '' : 's'}) por ${esc(c.por)}</div>
      ${c.checks.length ? `<details style="margin-top:4px;font-size:12px"><summary style="cursor:pointer;color:#475569">Último chequeo: ${f(ult.at)} por ${esc(ult.por)}${ult.nota ? ' — ' + esc(ult.nota) : ''} (${c.checks.length})</summary>${c.checks.slice().reverse().map(k => `<div>${f(k.at)} · ${esc(k.por)}${k.nota ? ' — ' + esc(k.nota) : ''}</div>`).join('')}</details>` : '<div style="font-size:12px;color:#b91c1c">Todavía no se chequeó nunca</div>'}
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">
        <input class="pa-chq-nota" data-k="${esc(v.key)}" placeholder="Nota (ej: DM entra el lunes)" style="flex:1;min-width:180px;padding:6px 8px;border:1px solid #cbd5e1;border-radius:6px">
        <button class="pa-chq" data-a="check" data-k="${esc(v.key)}" style="${BTN};background:#1a7f37;color:#fff;border-color:#1a7f37">✔ Chequeado: sigue sin stock</button>
        <button class="pa-chq" data-a="repedir" data-k="${esc(v.key)}" data-c="${esc(c.items[0].codigo)}" data-p="${esc(c.items[0].proveedor)}" data-q="${esc(c.items[0].cantidad)}" style="${BTN};background:#2d3277;color:#fff;border-color:#2d3277">📦 Apareció: pedirlo</button>
        <button class="pa-chq" data-a="fin" data-k="${esc(v.key)}" style="${BTN}">Terminar control</button>
      </div></div>`;
  }
  function etiq(d) {   // etiqueta que ML todavía no habilita: recuadro bien visible al lado de la venta
    const t = Date.parse(d || ''); if (!t || t <= Date.now()) return '';
    const c = new Date(t).toLocaleString('es-AR', { timeZone: 'UTC', weekday: 'long', day: '2-digit', month: '2-digit' });
    return `<span style="padding:4px 10px;border-radius:6px;background:#f97316;color:#fff;font-weight:800;font-size:13px;border:2px solid #c2410c">🕒 ETIQUETA HABILITADA EL ${esc(c.toUpperCase())}</span>`;
  }
  function porDia(L, f) {
    let dia = '', h = '';
    for (const v of L) { const d = new Date(v.fecha).toLocaleDateString('es-AR', { weekday: 'long', day: '2-digit', month: '2-digit', timeZone: 'America/Argentina/Buenos_Aires' }); if (d !== dia) { dia = d; h += `<h4 style="margin:14px 0 6px;color:#2d3277;text-transform:capitalize">${esc(d)}</h4>` } h += f(v) }
    return h;
  }
  function resaltar(box, v) {
    const ids = [v.order_id, v.pack_id, v.key, ...(v.order_ids || [])].filter(Boolean).map(String);
    const e = ESTADOS.find(x => x[0] === v.estado) || [v.estado, v.estado, '#475569'];
    const aviso = document.createElement('div'); aviso.style.cssText = 'margin:0 0 10px;padding:8px 12px;border-radius:8px;background:' + e[2] + ';color:#fff;font-weight:700;font-size:14px';
    aviso.textContent = 'Venta ' + v.order_id + ' · Estado: ' + e[1];
    const bx = box.querySelector('#pa-buscar'); const ref = bx && bx.parentElement; if (ref) ref.after(aviso);
    let t = 0; const buscar = () => {
      const c = [...box.querySelectorAll('.sale-card, [class*="card"]')].find(el => ids.some(id => el.textContent.includes(id)));
      if (c) { c.style.outline = '3px solid #f59e0b'; c.style.outlineOffset = '2px'; c.scrollIntoView({ behavior: 'smooth', block: 'center' }); return }
      if (++t < 20) setTimeout(buscar, 300);   // algunas solapas cargan después
    }; buscar();
  }
  function fila(v) {
    return `<div class="sale-card" style="border-left:4px solid ${COL[v.estado] || '#ccc'};margin-bottom:8px">
      <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><span style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b>${esc(v.cuenta)} · Venta ${ventaLink(v)}</b>${etiq(v.etiqueta_desde)}</span><span style="color:#64748b;font-size:12px">${new Date(v.fecha).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Argentina/Buenos_Aires' })} · ${esc(v.comprador || '')} · ${v.envio === 'agreement' ? 'Acordar' : 'Con etiqueta'}</span></div>
      <div style="font-size:13px;margin:4px 0">${tituloLinks(v)}</div><div>${comps(v)}</div>${v.chequeo ? chequeoHtml(v) : ''}
      ${v.motivo ? `<div style="font-size:12px;color:${COL[v.estado]};margin-top:4px">${esc(v.motivo)}</div>` : ''}
      <div class="pa-nota" data-oid="${esc(v.order_id)}" data-acc="${esc(v.account_id)}" data-ids="${esc([v.order_id, ...(v.order_ids || [])].filter(Boolean).join(','))}" style="margin-top:6px"></div>
      ${v.acordar && v.acordar.datos ? `<div style="font-size:12px;background:#f5f3ff;border-radius:6px;padding:6px 8px;margin-top:6px">📦 ${esc(['nombre', 'dni', 'telefono', 'direccion', 'localidad', 'provincia', 'cp'].map(k => v.acordar.datos[k]).filter(Boolean).join(' · '))}</div>` : ''}
      ${v.recibido && v.recibido.length ? `<div style="font-size:12px;color:#0f766e;margin-top:4px">Recibido: ${esc(v.recibido.map(i => i.codigo + ' ' + i.recibido + '/' + i.cantidad).join(' · '))}</div>` : ''}
      ${v.acordar && v.acordar.ultima ? `<div style="font-size:12px;color:#475569;margin-top:4px">Última respuesta: “${esc(v.acordar.ultima.slice(0, 200))}”</div>` : ''}
      ${acciones(v)}
      ${(v.estado === 'acordar' || (v.lado && !v.lado.enviado)) && ADMIN ? `<button class="pa-probar" data-k="${esc(v.key)}" style="margin-top:6px;padding:4px 10px;border-radius:6px;border:1px solid #7c3aed;background:#fff;color:#7c3aed;cursor:pointer;font-size:12px">${CFG.mensajes_activo ? 'Revisar ahora' : 'Probar el mensaje automático en esta venta'}</button>` : ''}</div>`;
  }
  const BTN = 'padding:5px 10px;border-radius:6px;border:1px solid #cbd5e1;background:#fff;cursor:pointer;font-size:12px;margin:6px 6px 0 0';
  const PROVS = ['DM', 'CROMOSOL', 'BBA', 'OTERO'];
  function acciones(v) {
    const s = SALES[v.key] || {}; const oid = (s.order_ids && s.order_ids[0]) || v.order_id;
    const rev = v.estado === 'revisar' || v.estado === 'sin_codigo';
    let h = '';
    if (rev || v.estado === 'stock' || v.estado === 'acordar' || v.estado === 'faltan_datos') h += `<button style="${BTN}" onclick="openPrepDialog('messages','${esc(oid)}','${esc(v.account_id)}','${esc(s.buyer_id || '')}')">💬 Mensajes</button><button style="${BTN}" onclick="openPrepDialog('questions','${esc(oid)}','${esc(v.account_id)}','${esc(s.buyer_id || '')}')">❓ Preguntas</button>`;
    const lst = v.estado === 'listo' || v.estado === 'stock';
    if (rev || lst) h += `<button style="${BTN}" class="pa-edit" data-k="${esc(v.key)}">${lst ? '✏️ Cambiar códigos / pedir en vez de stock' : '✏️ Editar códigos'}</button>${lst ? '' : `<button style="${BTN};border-color:#1a7f37;color:#1a7f37;font-weight:600" class="pa-listo" data-k="${esc(v.key)}">✓ Pasar a Listo para pedir</button>`}
      <div class="pa-ed" data-k="${esc(v.key)}" style="display:none;margin-top:8px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:8px">
        <div class="pa-filas">${(v.comps && v.comps.length ? v.comps : [{ codigo: '', cantidad: 1, proveedor: 'DM' }]).map(filaCod).join('')}</div>
        <button style="${BTN}" class="pa-mas">+ Agregar código</button><span style="font-size:11px;color:#64748b;margin-left:4px">Lo que cargues acá reemplaza lo que dice la publicación, solo para esta venta. Marcá "Pedirlo" si el de stock está roto o no sirve.</span>${lst ? `<div><button style="${BTN};border-color:#1a7f37;color:#1a7f37;font-weight:600" class="pa-listo" data-k="${esc(v.key)}">Guardar cambios</button></div>` : ''}</div>`;
    if (v.manual) h += `<button style="${BTN}" class="pa-volver" data-k="${esc(v.key)}">↩ Volver a revisar</button>`;
    if (v.estado === 'no_enviar') h += `<button style="${BTN}" class="pa-noenv" data-quitar="1" data-k="${esc(v.key)}" data-o="${esc(v.order_id)}">↩ Quitar "No enviar"</button>`;
    else if (v.estado !== 'en_preparacion') h += `<button style="${BTN};border-color:#b91c1c;color:#b91c1c;font-weight:700" class="pa-noenv" data-k="${esc(v.key)}" data-o="${esc(v.order_id)}" data-c="${esc(v.cuenta)}">✖ No enviar</button>`;
    return h ? `<div>${h}</div>` : '';
  }
  function filaCod(c) {
    return `<div class="pa-cf" style="display:flex;gap:6px;margin-bottom:6px;align-items:center"><input class="pa-c" value="${esc(c.codigo || '')}" placeholder="Código" style="flex:1;min-width:0;padding:6px;border:1px solid #cbd5e1;border-radius:6px"><input class="pa-n" type="number" min="1" value="${esc(c.cantidad || 1)}" style="width:60px;padding:6px;border:1px solid #cbd5e1;border-radius:6px"><select class="pa-p" style="padding:6px;border:1px solid #cbd5e1;border-radius:6px">${PROVS.map(p => `<option ${String(c.proveedor || '').toUpperCase() === p ? 'selected' : ''}>${p}</option>`).join('')}</select><span style="font-size:12px;white-space:nowrap;display:flex;align-items:center;gap:4px" title="No sacarlo de stock: pedirlo al proveedor"><input type="checkbox" class="pa-pedir" ${c.pedir || (c.fuente && c.fuente !== 'stock' && false) ? 'checked' : ''}> Pedirlo${c.fuente === 'stock' ? ' (hoy sale de stock)' : ''}</span><button class="pa-x" aria-label="Quitar código" style="border:none;background:none;color:#b91c1c;font-size:18px;cursor:pointer">×</button></div>`;
  }
  function engancharRevisar(box) {
    box.querySelectorAll('.pa-edit').forEach(b => b.onclick = () => { const ed = box.querySelector(`.pa-ed[data-k="${CSS.escape(b.dataset.k)}"]`); ed.style.display = ed.style.display === 'none' ? '' : 'none' });
    box.querySelectorAll('.pa-ed').forEach(ed => ed.onclick = e => {
      if (e.target.classList.contains('pa-mas')) ed.querySelector('.pa-filas').insertAdjacentHTML('beforeend', filaCod({ cantidad: 1, proveedor: 'DM' }));
      if (e.target.classList.contains('pa-x')) e.target.closest('.pa-cf').remove();
    });
    box.querySelectorAll('.pa-listo').forEach(b => b.onclick = async () => {
      const k = b.dataset.k, v = (DATA.ventas || []).find(x => x.key === k) || {}; const ed = box.querySelector(`.pa-ed[data-k="${CSS.escape(k)}"]`);
      let cs = [...ed.querySelectorAll('.pa-cf')].map(f => ({ codigo: f.querySelector('.pa-c').value.trim(), cantidad: f.querySelector('.pa-n').value, proveedor: f.querySelector('.pa-p').value, pedir: f.querySelector('.pa-pedir').checked })).filter(c => c.codigo);
      if (!cs.length && ed.style.display === 'none') cs = (v.comps || []).map(c => ({ codigo: c.codigo, cantidad: c.cantidad, proveedor: c.proveedor }));
      if (!cs.length) { ed.style.display = ''; return toast('Cargá al menos un código', 'error') }
      b.disabled = true;
      const r = await fetch('/api/pedauto/manual', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: k, comps: cs }) }); const j = await r.json();
      if (!r.ok) { b.disabled = false; return toast(j.error || 'No se pudo', 'error') }
      const yaLista = v.estado === 'listo' || v.estado === 'stock'; toast(yaLista ? 'Cambios guardados' : 'Pasada a Listo para pedir');
      if (yaLista) { Object.assign(v, { comps: cs, manual: true }); b.disabled = false } else moverLocal(box, k, { estado: 'listo', comps: cs, manual: true, motivo: '' });
    });
    box.querySelectorAll('.pa-volver').forEach(b => b.onclick = async () => { b.disabled = true; await fetch('/api/pedauto/manual', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: b.dataset.k, quitar: true }) }); toast('Vuelve a revisar'); moverLocal(box, b.dataset.k, { estado: 'revisar', manual: false }) });
  }
  async function pedidosProv(el) {
    if (!el) return;
    try {
      const j = await fetch('/api/pprov?estado=pendiente').then(r => r.json()); const L = j.pedidos || [];
      if (!L.length) { el.innerHTML = '<p style="color:#94a3b8">No hay pedidos pendientes de factura.</p>'; return }
      const fh = t => new Date(t).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Argentina/Buenos_Aires' });
      el.innerHTML = L.map(p => { const lineas = p.items.map(i => `${i.codigo}\t${i.cantidad}`).join('\n'); return `<div class="sale-card" style="margin-bottom:12px;border-left:4px solid #475569">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><b style="font-size:15px">${esc(p.proveedor)} · pedido del ${fh(p.at)} hs</b><span style="font-size:12px;color:#64748b">${esc(p.num)} · ${esc(p.por || '')} · entregado ${p.pct}%</span></div>
        <div style="margin-top:6px"><button class="pa-copiar" data-t="${esc(lineas)}" style="padding:6px 12px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;cursor:pointer">Copiar lista</button> <a href="/api/pprov/export?id=${encodeURIComponent(p.id)}" style="padding:6px 12px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;text-decoration:none;color:#334155;display:inline-block">Descargar Excel (CSV)</a></div>
        <table style="width:100%;font-size:13px;margin-top:8px;border-collapse:collapse"><tr style="color:#64748b"><td>Código</td><td style="text-align:right">Pedido</td><td style="text-align:right">Entregado</td><td style="padding-left:10px">Ventas</td></tr>${p.items.map(i => `<tr><td style="padding:3px 0;border-bottom:1px solid #f1f5f9"><b>${esc(i.codigo)}</b></td><td style="text-align:right;border-bottom:1px solid #f1f5f9">${i.cantidad}</td><td style="text-align:right;border-bottom:1px solid #f1f5f9;color:${(i.entregado || 0) >= i.cantidad ? '#15803d' : '#94a3b8'}">${i.entregado || 0}</td><td style="padding-left:10px;border-bottom:1px solid #f1f5f9;font-size:11px;color:#64748b">${esc(i.ventas.map(v => (v.cuenta || '') + ' ' + v.key).join(' · '))}${(i.entregado || 0) < i.cantidad ? i.ventas.map(v => ` <button class="pa-rz" data-k="${esc(v.key)}" data-c="${esc(i.codigo)}" style="font-size:11px;padding:2px 6px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;cursor:pointer">No vino: reemplazar</button>`).join('') : ''}</td></tr>`).join('')}</table></div>` }).join('');
      el.querySelectorAll('.pa-rz').forEach(b => b.onclick = () => window.REEMPLAZO && REEMPLAZO.abrir(b.dataset.k, b.dataset.c, () => pedidosProv(el)));
      el.querySelectorAll('.pa-copiar').forEach(b => b.onclick = () => { (typeof copyToClipboard === 'function' ? copyToClipboard(b.dataset.t) : navigator.clipboard.writeText(b.dataset.t)).then(() => toast('Lista copiada')) });
    } catch (e) { el.innerHTML = '<p style="color:#b91c1c">No se pudieron cargar los pedidos</p>' }
  }
  function vistaListo(L) {
    if (!L.length) return '<p style="color:#94a3b8">No hay ventas en este estado.</p>';
    const esStock = FILTRO === 'stock';
    const lejos = v => { const t = Date.parse(v.etiqueta_desde || ''); return !!t && t - Date.now() > 24 * 3600e3 };   // etiqueta que ML habilita en más de 24 h: todavía no se pide
    const hayLejos = !esStock && L.some(lejos);
    return `<div style="display:flex;gap:8px;align-items:center;margin-bottom:10px;flex-wrap:wrap"><label style="font-size:13px"><input type="checkbox" id="pa-todas" ${hayLejos ? '' : 'checked'}> Todas</label>${hayLejos ? `<span style="font-size:12px;color:#c2410c">Las que tienen la etiqueta habilitada en más de 24 h quedan sin tildar (tildá "Todas" para incluirlas)</span>` : ''}<button id="pa-armar" style="padding:8px 16px;border-radius:8px;border:none;background:#1a7f37;color:#fff;font-weight:600;cursor:pointer">${esStock ? 'Confirmar: salen de stock' : 'Armar pedido de las seleccionadas'}</button><span style="font-size:12px;color:#64748b">Lo que sale de stock pasa a la lista "Marcar en rojo en el Excel".</span></div>` +
      porDia(L, v => `<label style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" class="pa-sel" data-k="${esc(v.key)}" checked style="margin-top:14px"><div style="flex:1">${fila(v)}</div></label>`);
  }
  function engancharListo(box, L) {
    const sel = () => [...box.querySelectorAll('.pa-sel')].filter(x => x.checked).map(x => x.dataset.k);
    const t = box.querySelector('#pa-todas'); if (t) t.onchange = () => box.querySelectorAll('.pa-sel').forEach(x => x.checked = t.checked);
    const b = box.querySelector('#pa-armar'); if (!b) return;
    b.onclick = async () => {
      const ks = new Set(sel()); const ventas = L.filter(v => ks.has(v.key)); if (!ventas.length) return toast('Elegí al menos una venta', 'error');
      b.disabled = true;
      try { const j = await fetch('/api/pedauto/armar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ventas: ventas.map(v => Object.assign({}, v, { sale: SALES[v.key] || null })) }) }).then(r => r.json()); toast(`Listo: ${j.armados} venta(s)` + ((j.pedidos || []).length ? ' · pedidos ' + j.pedidos.map(p => p.num).join(', ') : '')); FILTRO = FILTRO === 'stock' ? 'en_preparacion' : 'pedido_hecho'; if (FILTRO === 'en_preparacion') toast('Pasan a Preparación y el panel las pinta de rojo en el Excel solo'); cargar(box.closest('#orders-tab-content') || box) } catch (e) { toast('No se pudo armar', 'error'); b.disabled = false }
    };
  }
  function vistaArmado(L) {
    if (!L.length) return '<p style="color:#94a3b8">No hay pedidos armados pendientes de cargar en el proveedor.</p>';
    const porProv = {};
    for (const v of L) for (const c of v.comps || []) { if (c.fuente === 'stock' || !c.proveedor) continue; const p = porProv[c.proveedor] || (porProv[c.proveedor] = { cods: {}, keys: new Set() }); p.cods[c.codigo] = (p.cods[c.codigo] || 0) + Number(c.cantidad || 0); p.keys.add(v.key) }
    return Object.entries(porProv).map(([p, x]) => {
      const lineas = Object.entries(x.cods).map(([c, n]) => `${c}\t${n}`).join('\n');
      return `<div class="sale-card" style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><b style="font-size:15px">${esc(p)} · ${Object.keys(x.cods).length} código(s) · ${x.keys.size} venta(s)</b>
        <span><button class="pa-copiar" data-t="${esc(lineas)}" style="padding:6px 12px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;cursor:pointer">Copiar lista</button>
        <input class="pa-cta" data-p="${esc(p)}" placeholder="N° de cliente" style="width:120px;padding:6px;border:1px solid #cbd5e1;border-radius:8px">
        <button class="pa-hecho" data-p="${esc(p)}" data-k="${esc([...x.keys].join(','))}" style="padding:6px 12px;border-radius:8px;border:none;background:#2d3277;color:#fff;cursor:pointer">Marcar pedido hecho</button></span></div>
        <table style="width:100%;font-size:13px;margin-top:8px;border-collapse:collapse">${Object.entries(x.cods).map(([c, n]) => `<tr><td style="padding:3px 0;border-bottom:1px solid #f1f5f9">${esc(c)}</td><td style="text-align:right;border-bottom:1px solid #f1f5f9">×${n}</td></tr>`).join('')}</table></div>`;
    }).join('') + '<h4 style="margin:16px 0 8px;color:#64748b">Ventas de estos pedidos</h4>' + L.map(fila).join('');
  }
  function engancharArmado(box) {
    box.querySelectorAll('.pa-copiar').forEach(b => b.onclick = () => { (typeof copyToClipboard === 'function' ? copyToClipboard(b.dataset.t) : navigator.clipboard.writeText(b.dataset.t)).then(() => toast('Lista copiada')) });
    box.querySelectorAll('.pa-hecho').forEach(b => b.onclick = async () => {
      const cta = box.querySelector(`.pa-cta[data-p="${b.dataset.p}"]`); b.disabled = true;
      try { const j = await fetch('/api/pedauto/hecho', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ proveedor: b.dataset.p, cuenta_cliente: cta ? cta.value : '', keys: b.dataset.k.split(',') }) }).then(r => r.json()); toast(`${b.dataset.p}: ${j.marcadas} venta(s) marcadas como pedidas`); cargar(box.closest('#orders-tab-content') || box) } catch (e) { toast('No se pudo marcar', 'error'); b.disabled = false }
    });
  }
  async function devol(el) {
    el.innerHTML = 'Cargando…';
    const j = await fetch('/api/pedauto/devol').then(r => r.json()).catch(() => ({ items: [] }));
    const NE = { pendiente: 'Pendiente de decidir', a_devolver: 'A devolver al proveedor', devuelto: 'Devuelto', a_stock: 'Pasado a stock' };
    el.innerHTML = (j.items || []).length ? j.items.map(it => `<div class="sale-card" style="border-left:4px solid #b91c1c;margin-bottom:8px">
      <b>${esc(it.cuenta)} · Venta ${esc(it.order_id)}</b> <span style="font-size:12px;color:#64748b">${esc(NE[it.estado] || it.estado)}${it.ubicacion ? ' · ' + esc(it.ubicacion) : ''}</span>
      <div style="font-size:13px;margin:4px 0">${esc(it.titulo)}</div><div style="font-size:12px">${(it.items || []).map(i => esc(i.codigo + ' ×' + i.cantidad + ' ' + (i.proveedor || ''))).join(' · ')}</div>
      <div style="font-size:12px;color:#b91c1c;margin:4px 0">${esc(it.motivo)}</div>
      ${it.estado === 'pendiente' || it.estado === 'a_devolver' ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">
        ${it.estado === 'pendiente' ? `<button data-a="devolver" data-id="${esc(it.id)}">Devolver al proveedor</button>` : `<button data-a="devuelto" data-id="${esc(it.id)}">Marcar devuelto</button>`}
        <input data-u="${esc(it.id)}" placeholder="Ubicación (ej. ESTANTERIA 7 - B)" style="padding:4px 6px;border:1px solid #cbd5e1;border-radius:6px"><button data-a="stock" data-id="${esc(it.id)}">Pasar a stock</button></div>` : ''}</div>`).join('') : '<p style="color:#94a3b8">No hay productos para devolver o pasar a stock.</p>';
    el.querySelectorAll('button[data-a]').forEach(b => b.onclick = async () => {
      const u = el.querySelector(`input[data-u="${b.dataset.id}"]`);
      if (b.dataset.a === 'stock' && !(u && u.value.trim())) return toast('Poné la ubicación donde lo guardaste', 'error');
      await fetch('/api/pedauto/devol', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: b.dataset.id, accion: b.dataset.a, ubicacion: u ? u.value : '' }) });
      toast('Guardado'); devol(el);
    });
  }
  async function rojo(el) {
    el.innerHTML = 'Cargando…';
    const j = await fetch('/api/pedauto/rojo').then(r => r.json()).catch(() => ({ items: [] }));
    const pend = (j.items || []).filter(x => x.estado === 'pendiente'), desp = (j.items || []).filter(x => x.estado === 'despintar'), hechos = (j.items || []).filter(x => !['pendiente', 'despintar'].includes(x.estado)).slice(0, 30);
    const HOJA = { STOCKBUENOSAIRES: 'San Martín (hoja STOCKBUENOSAIRES)', STOCKRUFINO: 'Rufino (hoja STOCKRUFINO)' };
    const fila = x => `<tr><td style="padding:5px 4px;border-bottom:1px solid #f1f5f9">${esc((x.filas || []).map(f => 'Fila ' + f.fila + (f.cant > 1 ? ' (' + f.cant + ')' : '')).join(', ') || '—')}</td><td>${esc(x.codigo)}${x.auto_error ? `<div style="color:#b91c1c;font-size:11px">⚠ El panel no lo pudo pintar: ${esc(x.auto_error)}</div>` : ''}${x.marcado_por === 'panel (automático)' ? '<div style="color:#1a7f37;font-size:11px">pintado por el panel</div>' : ''}</td><td>${esc(x.proveedor)}</td><td style="text-align:right">×${esc(x.cantidad)}</td><td>${esc(x.ubicacion || '')}</td><td style="font-size:12px;color:#64748b">${esc(x.cuenta)} · ${esc(x.order_id)}</td><td>${x.estado === 'pendiente' ? `<button data-r="${esc(x.id)}" style="padding:4px 10px;border-radius:6px;border:none;background:#dc2626;color:#fff;cursor:pointer">Ya lo marqué</button>` : `<span style="font-size:12px;color:#1a7f37">Marcado (${esc(x.marcado_por || '')})</span>`}</td></tr>`;
    const tabla = L => `<table style="width:100%;border-collapse:collapse;font-size:13px"><tr style="color:#64748b;text-align:left"><th>Fila del Excel</th><th>Código</th><th>Proveedor</th><th>Cant.</th><th>Ubicación</th><th>Venta</th><th></th></tr>${L.map(fila).join('')}</table>`;
    const porHoja = {}; for (const x of pend) (porHoja[x.hoja] = porHoja[x.hoja] || []).push(x);
    el.innerHTML = `<p style="font-size:13px;color:#475569;margin:0 0 10px">Estos productos salieron de stock por una venta. ${j.auto ? 'El panel los pinta de <b>rojo</b> solo en el Excel cada 10 minutos; acá quedan los que no pudo pintar (con el motivo) y los viejos.' : 'Marcá esas filas en <b>rojo</b> en el Excel de stock y tocá "Ya lo marqué".'} Mientras tanto el panel ya no los ofrece para otra venta.</p>` +
      (pend.length ? Object.entries(porHoja).map(([h, L]) => `<div class="sale-card" style="margin-bottom:10px"><b>${esc(HOJA[h] || h)}</b>${tabla(L)}</div>`).join('') : '<p style="color:#94a3b8">No hay nada pendiente de marcar.</p>') +
      (desp.length ? `<div class="sale-card" style="margin:10px 0;border-left:4px solid #1a7f37"><b>Volvieron a stock: sacarles el rojo en el Excel</b>${desp.map(x => `<div style="display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid #f1f5f9;font-size:13px"><span>${esc((x.filas || []).map(f => 'Fila ' + f.fila).join(', ') || '—')} · <b>${esc(x.codigo)}</b> ${esc(x.proveedor)} ×${esc(x.cantidad)} · ${esc(x.motivo || '')}</span><button data-desp="${esc(x.id)}" style="padding:4px 10px;border-radius:6px;border:1px solid #1a7f37;background:#fff;color:#1a7f37;cursor:pointer">Ya le saqué el rojo</button></div>`).join('')}</div>` : '') +
      (hechos.length ? `<details style="margin-top:12px"><summary style="cursor:pointer;color:#64748b;font-size:13px">Últimos marcados</summary>${tabla(hechos)}</details>` : '');
    el.querySelectorAll('button[data-desp]').forEach(b => b.onclick = async () => { b.disabled = true; await fetch('/api/pedauto/rojo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: b.dataset.desp, despintado: true }) }); rojo(el) });
    el.querySelectorAll('button[data-r]').forEach(b => b.onclick = async () => { b.disabled = true; await fetch('/api/pedauto/rojo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: b.dataset.r }) }); DATA.rojo_pend = Math.max(0, (DATA.rojo_pend || 1) - 1); rojo(el) });
  }
  window.loadPedAuto = function () { cargar(document.getElementById('orders-tab-content')) };
})();
