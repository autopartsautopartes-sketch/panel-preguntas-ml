// Asistente IA del panel (según permisos: Preguntas, Ventas, Pedidos; las acciones se confirman con un botón). Admin: además ve y edita el manual y el registro.
window.ASISTENTE = (function () {
  let HIST = [];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function fmt(t) {   // texto → html simple con links
    const L = []; let h = esc(t).replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (m, a, u) => { L.push(`<a href="${u}" target="_blank" rel="noopener" style="color:#1d4ed8">${a}</a>`); return '\u0000' + (L.length - 1) + '\u0000' });
    h = h.replace(/(https?:\/\/[^\s<)]+)/g, '<a href="$1" target="_blank" rel="noopener" style="color:#1d4ed8">$1</a>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/^### (.+)$/gm, '<b>$1</b>').replace(/^- /gm, '• ').replace(/\n/g, '<br>');
    return h.replace(/\u0000(\d+)\u0000/g, (m, i) => L[+i]);
  }
  let ROL = '';
  function esAdmin() { return ROL === 'admin' }
  function abrir(box, rol) { ROL = rol || '';
    box.innerHTML = `<div style="max-width:900px;margin:0 auto">
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px"><h2 style="margin:0;color:#2d3277">🤖 Asistente</h2><span style="font-size:12px;color:#64748b">Solo consulta: publicaciones, catálogo, equivalencias, compatibilidades, atributos y stock</span>
        <span style="flex:1"></span><span id="as-tabs"></span></div>
      <div id="as-cuerpo"></div></div>`;
    const tabs = box.querySelector('#as-tabs');
    const bt = (id, t) => `<button data-t="${id}" style="padding:6px 12px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;cursor:pointer;margin-left:6px">${t}</button>`;
    tabs.innerHTML = bt('chat', '💬 Preguntar') + (esAdmin() ? bt('manual', '📘 Manual del bot') + bt('reg', '🗒️ Registro') + bt('bot', '🤖 Bot de preguntas') : '');
    tabs.querySelectorAll('button').forEach(b => b.onclick = () => ver(b.dataset.t));
    const ver = t => { tabs.querySelectorAll('button').forEach(b => { b.style.background = b.dataset.t === t ? '#2d3277' : '#fff'; b.style.color = b.dataset.t === t ? '#fff' : '#000' }); t === 'chat' ? chat(box) : t === 'manual' ? editorManual(box) : t === 'bot' ? botPanel(box) : registro(box) };
    ver('chat');
  }
  function chat(box) {
    const c = box.querySelector('#as-cuerpo');
    c.innerHTML = `<div id="as-log" style="background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:14px;min-height:320px;max-height:60vh;overflow:auto"></div>
      <div style="display:flex;gap:8px;margin-top:10px"><textarea id="as-q" rows="2" placeholder='Ej: "¿tengo publicado el 36122/2 en MARA?", "¿qué equivalencias tiene el 03/016/566?", "¿hay stock del 18257?"' style="flex:1;padding:10px;border:1px solid #cbd5e1;border-radius:10px;font:inherit;resize:vertical"></textarea>
      <div style="display:flex;flex-direction:column;gap:6px"><button id="as-env" style="padding:10px 18px;border:none;border-radius:10px;background:#2d3277;color:#fff;font-weight:700;cursor:pointer">Preguntar</button><button id="as-nueva" style="padding:6px 10px;border:1px solid #cbd5e1;border-radius:10px;background:#fff;cursor:pointer;font-size:12px">Nueva charla</button></div></div>`;
    const log = c.querySelector('#as-log'), q = c.querySelector('#as-q');
    const pintar = () => { log.innerHTML = HIST.length ? HIST.map(m => `<div style="display:flex;justify-content:${m.role === 'user' ? 'flex-end' : 'flex-start'};margin:6px 0"><div style="max-width:85%;padding:9px 12px;border-radius:12px;font-size:14px;line-height:1.45;background:${m.role === 'user' ? '#e0e7ff' : m.err ? '#fee2e2' : '#f1f5f9'}">${m.role === 'user' ? esc(m.content).replace(/\n/g, '<br>') : fmt(m.content)}</div></div>`).join('') : '<p style="color:#94a3b8;text-align:center;margin-top:120px">Preguntale lo que necesites sobre publicaciones, productos, códigos o stock.</p>'; log.scrollTop = log.scrollHeight };
    pintar();
    const enviar = async () => {
      const t = q.value.trim(); if (!t) return; q.value = ''; HIST.push({ role: 'user', content: t }); HIST.push({ role: 'assistant', content: '⏳ Buscando…' }); pintar();
      try { const r = await fetch('/api/asistente', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mensajes: HIST.slice(0, -1).filter(m => !m.err) }) }); const j = await r.json(); HIST.pop(); if (!r.ok || j.error) HIST.push({ role: 'assistant', content: 'No pude responder: ' + (j.error || r.status), err: true }); else HIST.push({ role: 'assistant', content: j.respuesta || '(sin respuesta)', props: (j.propuestas || []).map(p => Object.assign({}, p, { estado: 'pendiente' })) }) }
      catch (e) { HIST.pop(); HIST.push({ role: 'assistant', content: 'No pude responder: ' + e.message, err: true }) }
      pintar() };
    c.querySelector('#as-env').onclick = enviar; q.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar() } };
    c.querySelector('#as-nueva').onclick = () => { HIST = []; pintar() };
    q.focus();
  }
  async function editorManual(box) {
    const c = box.querySelector('#as-cuerpo'); c.innerHTML = '<p>Cargando…</p>';
    const j = await fetch('/api/asistente/manual').then(r => r.json());
    c.innerHTML = `<p style="font-size:13px;color:#475569">Esto es lo que el asistente (y después el bot de preguntas) lee antes de cada respuesta. Los cambios se usan desde la próxima pregunta.</p>
      <h4 style="margin:10px 0 4px">Manual de reglas (lo usa con todos los usuarios)</h4><textarea id="as-m" style="width:100%;height:46vh;font:13px/1.45 monospace;padding:10px;border:1px solid #cbd5e1;border-radius:10px">${esc(j.manual || '')}</textarea>
      <h4 style="margin:14px 0 4px">🔒 Solo admin: precios y márgenes (lo usa solo cuando preguntás vos)</h4><textarea id="as-a" style="width:100%;height:22vh;font:13px/1.45 monospace;padding:10px;border:1px solid #cbd5e1;border-radius:10px">${esc(j.admin || '')}</textarea>
      <button id="as-g" style="margin-top:10px;padding:9px 18px;border:none;border-radius:10px;background:#1a7f37;color:#fff;font-weight:700;cursor:pointer">Guardar cambios</button>`;
    c.querySelector('#as-g').onclick = async () => { const r = await fetch('/api/asistente/manual', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ manual: c.querySelector('#as-m').value, admin: c.querySelector('#as-a').value }) }).then(r => r.json()); (window.toast || alert)(r.ok ? 'Manual guardado' : 'No se pudo guardar') };
  }
  async function botPanel(box) {
    const c = box.querySelector('#as-cuerpo'); c.innerHTML = '<p>Cargando…</p>';
    const j = await fetch('/api/bot/config').then(r => r.json()); const C = j.config || {}, h = j.hoy || {};
    c.innerHTML = `<div style="background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:14px;font-size:14px">
      <b>Bot de respuestas a compradores — modo sugerencia</b><p style="color:#475569;margin:6px 0 10px">En cada pregunta sin responder aparece la respuesta que propone la IA; quien atiende la manda con "✓ Enviar así" o la edita. No envía nada solo. Nunca propone respuesta para reclamos, devoluciones, garantías, cancelaciones ni enojos.</p>
      <label style="display:block;margin:4px 0"><input type="checkbox" id="bt-act" ${C.activo ? 'checked' : ''}> Bot encendido (mostrar sugerencias)</label>
      <label style="display:block;margin:4px 0"><input type="checkbox" id="bt-pre" ${C.pregenerar ? 'checked' : ''}> Pensar las respuestas apenas entra la pregunta (así ya están listas al abrir Preguntas)</label>
      <p style="margin:10px 0 0">Hoy: <b>${h.sugeridas || 0}</b> sugeridas · <b>${h.sin_respuesta || 0}</b> que el bot dejó para responder a mano · <b>${h.enviadas || 0}</b> enviadas tal cual · <b>${h.editadas || 0}</b> enviadas con cambios</p></div>
      <h3 style="color:#2d3277;margin:16px 0 6px">Últimas</h3>` + (j.registro || []).map(e => `<div style="background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:8px 10px;margin:6px 0;font-size:13px"><div style="color:#64748b">${new Date(e.t).toLocaleString('es-AR')} · ${esc(e.cuenta || '')} · <b>${esc(e.accion)}</b>${e.u ? ' por ' + esc(e.u) : ''}${e.accion === 'sugerida' ? ' · ' + esc(e.tipo || '') + ' · ' + esc(e.confianza || '') : ''}</div><div><b>P:</b> ${esc(e.pregunta || '')}</div>${e.accion === 'sugerida' ? (e.responder ? `<div><b>Sugerida:</b> ${esc(e.respuesta)}</div>` : `<div style="color:#b45309"><b>No responde:</b> ${esc(e.motivo)}</div>`) : `<div><b>Enviada:</b> ${esc(e.final || e.respuesta || '')}</div>`}</div>`).join('');
    const g = () => fetch('/api/bot/config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ activo: c.querySelector('#bt-act').checked, pregenerar: c.querySelector('#bt-pre').checked }) });
    c.querySelector('#bt-act').onchange = g; c.querySelector('#bt-pre').onchange = g;
  }
  async function registro(box) {
    const c = box.querySelector('#as-cuerpo'); c.innerHTML = '<p>Cargando…</p>';
    const j = await fetch('/api/asistente/registro').then(r => r.json());
    const cat = j.catalogo ? `Catálogo cargado: ${j.catalogo.productos.toLocaleString('es-AR')} productos · ${new Date(j.catalogo.al).toLocaleString('es-AR')} · origen: ${j.catalogo.origen}` : 'Catálogo todavía no cargado (se carga con la primera pregunta)';
    c.innerHTML = `<p style="font-size:13px;color:#475569">${esc(cat)}</p>` + ((j.registro || []).map(e => `<div style="background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:10px;margin:8px 0;font-size:13px"><div style="color:#64748b">${new Date(e.t).toLocaleString('es-AR')} · <b>${esc(e.u || '')}</b> (${esc(e.rol || '')}) · ${esc((e.herramientas || []).join(', '))}</div>${e.accion ? `<div style="margin:4px 0;color:${e.ok ? '#15803d' : e.estado === 'cancelada' ? '#64748b' : '#b91c1c'}"><b>ACCIÓN ${esc(e.accion)}</b> · ${esc(e.estado || (e.ok ? 'hecha' : 'falló'))}</div><div style="white-space:pre-line">${esc(e.r || '')}</div>${e.resultado ? `<div><b>Resultado:</b> ${esc(e.resultado)}</div>` : ''}` : `<div style="margin:4px 0"><b>P:</b> ${esc(e.q)}</div><div><b>R:</b> ${fmt(e.r || '')}</div>`}</div>`).join('') || '<p style="color:#94a3b8">Sin consultas todavía.</p>');
  }
  // ---------- chat flotante (como el de Mercado Libre): disponible en todo el panel ----------
  let FL = null, NOMBRE = '', PREG = null;
  async function flotante(rol, nombre) {
    ROL = rol || ROL; NOMBRE = nombre || NOMBRE; if (FL) return; FL = 'cargando';
    let AC = null; try { AC = await (await fetch('/api/asistente/acceso')).json() } catch (e) { }
    if (!AC || !AC.activo) { FL = null; return }   // el asistente se activa solo con los permisos Preguntas, Ventas o Pedidos

    try { HIST = JSON.parse(sessionStorage.getItem('as_hist') || '[]') } catch (e) { HIST = [] }
    const st = document.createElement('style'); st.textContent = `
      #as-fab{position:fixed;right:22px;bottom:22px;z-index:9998;border:none;border-radius:28px;padding:12px 18px;background:#2d3277;color:#fff;font-weight:700;font-size:14px;box-shadow:0 6px 18px rgba(0,0,0,.25);cursor:pointer;display:flex;gap:8px;align-items:center}
      #as-win{position:fixed;right:22px;bottom:22px;z-index:9999;width:380px;max-width:calc(100vw - 24px);height:600px;max-height:calc(100vh - 40px);background:#fff;border-radius:16px;box-shadow:0 12px 40px rgba(0,0,0,.28);display:none;flex-direction:column;overflow:hidden;font-family:inherit}
      #as-win.abierto{display:flex} #as-win header{display:flex;align-items:center;gap:6px;padding:12px 14px;border-bottom:1px solid #e5e7eb}
      #as-win header b{flex:1;text-align:center;font-size:16px} #as-win header button{border:none;background:none;cursor:pointer;font-size:17px;padding:4px 6px;border-radius:6px} #as-win header button:hover{background:#f1f5f9}
      #as-fl-log{flex:1;overflow:auto;padding:14px} .as-b{max-width:88%;padding:9px 12px;border-radius:14px;font-size:14px;line-height:1.45;margin:6px 0;word-wrap:break-word}
      .as-u{background:#e0e7ff;margin-left:auto} .as-a{background:#f1f5f9} .as-e{background:#fee2e2}
      .as-sug{display:block;width:100%;text-align:left;border:1px solid #e5e7eb;background:#fafafa;border-radius:12px;padding:10px 12px;margin:6px 0;cursor:pointer;font-size:13px} .as-sug:hover{background:#f1f5f9}
      #as-win footer{padding:10px;border-top:1px solid #e5e7eb;display:flex;gap:8px;align-items:flex-end} #as-win footer textarea{flex:1;border:1px solid #cbd5e1;border-radius:20px;padding:9px 14px;font:inherit;font-size:14px;resize:none;max-height:110px}
      #as-win .as-card{border:1px solid #c7d2fe;background:#f8faff;border-radius:12px;padding:10px 12px;margin:6px 0 10px;font-size:13px;line-height:1.45} #as-win .as-pel{border-color:#fca5a5;background:#fff7f7} .as-card-t{font-weight:700;margin-bottom:4px} .as-card a{font-size:12px;color:#2563eb} .as-card-b{margin-top:8px;display:flex;gap:8px;align-items:center;flex-wrap:wrap} .as-conf{border:none;background:#16a34a;color:#fff;border-radius:8px;padding:6px 14px;font-weight:700;cursor:pointer} .as-canc{border:1px solid #cbd5e1;background:#fff;border-radius:8px;padding:6px 12px;cursor:pointer} .as-ok{color:#15803d;font-weight:600} .as-err{color:#b91c1c;width:100%}
      @media (max-width: 820px){ #as-fab{right:14px;bottom:calc(84px + env(safe-area-inset-bottom));padding:0;width:52px;height:52px;border-radius:50%;justify-content:center;font-size:0} #as-fab::before{content:'✨';font-size:22px} #as-win{right:0;left:0;bottom:0;top:0;width:100%;max-width:100%;height:100%;max-height:100%;border-radius:0} }
      #as-win footer button{border:none;border-radius:50%;width:40px;height:40px;background:#3483fa;color:#fff;font-size:18px;cursor:pointer}`;
    document.head.appendChild(st);
    const fab = document.createElement('button'); fab.id = 'as-fab'; fab.innerHTML = '✨ Asistente'; document.body.appendChild(fab);
    const w = document.createElement('div'); w.id = 'as-win';
    w.innerHTML = `<header><button id="as-fl-new" title="Nueva charla">📝</button>${esAdmin() ? '<button id="as-fl-man" title="Manual y registro del bot (solo admin)">⚙️</button>' : ''}<b>Asistente</b><button id="as-fl-x" title="Cerrar">✕</button></header>
      <div id="as-fl-log"></div><footer><textarea id="as-fl-q" rows="1" placeholder="Preguntame…"></textarea><button id="as-fl-env" title="Enviar">➤</button></footer>`;
    document.body.appendChild(w); FL = w;
    const log = w.querySelector('#as-fl-log'), q = w.querySelector('#as-fl-q');
    const SUG = [].concat(AC.preguntas ? ['¿Qué tengo publicado del 36122/2D?', '¿Qué equivalencias y compatibilidades tiene el 03/016/566?'] : [], AC.ventas ? ['¿Qué ventas hubo hoy en MARA?'] : [], AC.pedidos ? ['¿Qué códigos faltan llegar del proveedor DM?'] : [], AC.preguntas ? ['Copiá la MLA2056907700 a JORGE'] : []).slice(0, 4);
    const guardar = () => { try { sessionStorage.setItem('as_hist', JSON.stringify(HIST.slice(-30))) } catch (e) { } };
    const tarjeta = (p, mi, pi) => `<div class="as-card${p.peligro ? ' as-pel' : ''}"><div class="as-card-t">${{ crear: '🆕 Crear publicación', modificar: '✏️ Modificar', precio: '💲 Precio con la fórmula', borrar: '🗑️ Borrar' }[p.tipo] || 'Acción'}</div><div style="white-space:pre-line">${esc(p.resumen)}</div>${p.link ? `<a href="${esc(p.link)}" target="_blank" rel="noopener">ver publicación</a>` : ''}
      <div class="as-card-b">${p.estado === 'hecha' ? `<span class="as-ok">✔ ${esc(p.msg || 'Hecho')}</span>` : p.estado === 'cancelada' ? '<span style="color:#64748b">Cancelada</span>' : p.estado === 'trabajando' ? `<span>⏳ ${esc(p.msg || 'Trabajando…')}</span>` : `${p.msg ? `<div class="as-err">${esc(p.msg)}</div>` : ''}<button data-c="${mi}:${pi}" class="as-conf">Confirmar</button><button data-x="${mi}:${pi}" class="as-canc">Cancelar</button>`}</div></div>`;
    const pintar = () => {
      log.innerHTML = HIST.length ? HIST.map((m, mi) => `<div class="as-b ${m.role === 'user' ? 'as-u' : m.err ? 'as-e' : 'as-a'}">${m.role === 'user' ? esc(m.content).replace(/\n/g, '<br>') : fmt(m.content)}</div>` + (m.props || []).map((p, pi) => tarjeta(p, mi, pi)).join('')).join('')
        : `<div style="font-size:18px;font-weight:700;margin:8px 0 14px">¡Hola${NOMBRE ? ', ' + esc(NOMBRE) : ''}!<br>¿En qué te puedo ayudar?</div><div style="font-size:12px;color:#64748b;margin-bottom:4px">Por ejemplo:</div>` + SUG.map(x => `<button class="as-sug">${esc(x)}</button>`).join('') + `<div style="font-size:11px;color:#94a3b8;margin-top:10px">Solo consulta: no crea, modifica ni borra nada.</div>`;
      log.querySelectorAll('.as-sug').forEach(b => b.onclick = () => { q.value = b.textContent; enviar() });
      log.querySelectorAll('.as-conf').forEach(b => b.onclick = () => { const [mi, pi] = b.dataset.c.split(':').map(Number); confirmar(HIST[mi].props[pi]) });
      log.querySelectorAll('.as-canc').forEach(b => b.onclick = async () => { const [mi, pi] = b.dataset.x.split(':').map(Number); const p = HIST[mi].props[pi]; try { await fetch('/api/asistente/confirmar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: p.id, cancelar: true }) }) } catch (e) { } p.estado = 'cancelada'; guardar(); pintar() });
      log.scrollTop = log.scrollHeight };
    const enviar = async () => {
      const t = q.value.trim(); if (!t) return; q.value = ''; HIST.push({ role: 'user', content: t }); HIST.push({ role: 'assistant', content: '⏳ Buscando…', tmp: true }); pintar();
      try { const r = await fetch('/api/asistente', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mensajes: HIST.filter(m => !m.err && !m.tmp).map(m => ({ role: m.role, content: m.content + ((m.props || []).length ? '\n[Propuestas: ' + m.props.map(p => p.tipo + ' → ' + (p.estado === 'hecha' ? 'HECHA' : p.estado === 'cancelada' ? 'cancelada' : 'pendiente de confirmar')).join('; ') + ']' : '') })) }) }); const j = await r.json(); HIST = HIST.filter(m => !m.tmp); HIST.push(!r.ok || j.error ? { role: 'assistant', content: 'No pude responder: ' + (j.error || r.status), err: true } : { role: 'assistant', content: j.respuesta || '(sin respuesta)', props: (j.propuestas || []).map(p => Object.assign({}, p, { estado: 'pendiente' })) }) }
      catch (e) { HIST = HIST.filter(m => !m.tmp); HIST.push({ role: 'assistant', content: 'No pude responder: ' + e.message, err: true }) }
      guardar(); pintar() };
    const cargarJS = src => new Promise((ok, no) => { const e = document.createElement('script'); e.src = src + '?v=' + Date.now(); e.onload = ok; e.onerror = () => no(new Error('no cargó ' + src)); document.head.appendChild(e) });
    const confirmar = async p => {
      if (p.tipo === 'borrar' && p.peligro && !window.confirm('Se va a ELIMINAR de Mercado Libre y no se puede deshacer. ¿Seguro?')) return;
      p.estado = 'trabajando'; p.msg = p.tipo === 'crear' ? 'Armando las fotos y creando la publicación (1 o 2 minutos)…' : 'Aplicando…'; pintar();
      try {
        const r = await fetch('/api/asistente/confirmar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: p.id }) }); const j = await r.json();
        if (!r.ok || j.error) throw new Error(j.error || 'HTTP ' + r.status);
        if (j.crear) {
          if (!window.FOTOSML) await cargarJS('/fotosml.js'); if (!window.STOCKPUB) await cargarJS('/stock.js');
          const f0 = window.fetch; window.fetch = (u, o) => { if (typeof u === 'string' && u.startsWith('/api/')) { o = Object.assign({}, o); o.headers = Object.assign({}, o.headers, { 'x-asis-ticket': j.ticket }) } return f0(u, o) };
          let res = null, err = null;
          try { res = await Promise.race([STOCKPUB.crearAsis(j.crear), new Promise((_, no) => setTimeout(() => no(new Error('tardó demasiado')), 5 * 60e3))]) } catch (e) { err = e } finally { window.fetch = f0 }
          try { await fetch('/api/asistente/resultado', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ticket: j.ticket, ok: !!res, id: res && res.id, listado: res ? res.listado : undefined, error: err && err.message }) }) } catch (e) { }
          if (err) throw err;
          p.estado = 'hecha'; p.msg = 'Creada ' + res.id + ' (' + res.fotos + ' fotos)' + (res.listado ? ' · agregada a LISTADOS_TODOS' : ' · ⚠️ NO se pudo agregar a LISTADOS_TODOS: avisale al admin'); p.link = 'https://articulo.mercadolibre.com.ar/' + res.id.replace(/^MLA/, 'MLA-');
        } else if (j.ok) { p.estado = 'hecha'; p.msg = j.mensaje } else throw new Error(j.mensaje || 'no se pudo');
      } catch (e) { p.estado = 'pendiente'; p.msg = 'No se pudo: ' + e.message }
      guardar(); pintar() };
    const abrirW = () => { w.classList.add('abierto'); fab.style.display = 'none'; pintar(); setTimeout(() => q.focus(), 50) };
    PREG = t => { abrirW(); q.value = t; enviar() };
    fab.onclick = abrirW; w.querySelector('#as-fl-x').onclick = () => { w.classList.remove('abierto'); fab.style.display = '' };
    w.querySelector('#as-fl-new').onclick = () => { HIST = []; guardar(); pintar() };
    const man = w.querySelector('#as-fl-man'); if (man) man.onclick = () => { if (typeof showSection === 'function') showSection('asistente') };
    w.querySelector('#as-fl-env').onclick = enviar; q.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar() } };
    q.oninput = () => { q.style.height = 'auto'; q.style.height = Math.min(110, q.scrollHeight) + 'px' };
  }
  return { abrir, flotante, preguntar: t => { if (PREG) PREG(t); else alert('El asistente no está disponible para tu usuario') } };
})();
if (window.__asUser) window.ASISTENTE.flotante(window.__asUser.role, window.__asUser.username);
