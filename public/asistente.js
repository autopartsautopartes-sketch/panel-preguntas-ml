// Asistente IA del panel (solo consulta). Admin: además ve y edita el manual y el registro.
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
    tabs.innerHTML = bt('chat', '💬 Preguntar') + (esAdmin() ? bt('manual', '📘 Manual del bot') + bt('reg', '🗒️ Registro') : '');
    tabs.querySelectorAll('button').forEach(b => b.onclick = () => ver(b.dataset.t));
    const ver = t => { tabs.querySelectorAll('button').forEach(b => { b.style.background = b.dataset.t === t ? '#2d3277' : '#fff'; b.style.color = b.dataset.t === t ? '#fff' : '#000' }); t === 'chat' ? chat(box) : t === 'manual' ? editorManual(box) : registro(box) };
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
      try { const r = await fetch('/api/asistente', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mensajes: HIST.slice(0, -1).filter(m => !m.err) }) }); const j = await r.json(); HIST.pop(); if (!r.ok || j.error) HIST.push({ role: 'assistant', content: 'No pude responder: ' + (j.error || r.status), err: true }); else HIST.push({ role: 'assistant', content: j.respuesta || '(sin respuesta)' }) }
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
  async function registro(box) {
    const c = box.querySelector('#as-cuerpo'); c.innerHTML = '<p>Cargando…</p>';
    const j = await fetch('/api/asistente/registro').then(r => r.json());
    const cat = j.catalogo ? `Catálogo cargado: ${j.catalogo.productos.toLocaleString('es-AR')} productos · ${new Date(j.catalogo.al).toLocaleString('es-AR')} · origen: ${j.catalogo.origen}` : 'Catálogo todavía no cargado (se carga con la primera pregunta)';
    c.innerHTML = `<p style="font-size:13px;color:#475569">${esc(cat)}</p>` + ((j.registro || []).map(e => `<div style="background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:10px;margin:8px 0;font-size:13px"><div style="color:#64748b">${new Date(e.t).toLocaleString('es-AR')} · <b>${esc(e.u || '')}</b> (${esc(e.rol || '')}) · ${esc((e.herramientas || []).join(', '))}</div><div style="margin:4px 0"><b>P:</b> ${esc(e.q)}</div><div><b>R:</b> ${fmt(e.r || '')}</div></div>`).join('') || '<p style="color:#94a3b8">Sin consultas todavía.</p>');
  }
  return { abrir };
})();
