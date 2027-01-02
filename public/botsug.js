// Bot de preguntas (modo sugerencia): muestra la respuesta propuesta por la IA en cada pregunta sin responder.
// "Enviar así" la manda con un clic (con saludo y firma del usuario); "Usar y editar" la pone en el cuadro para corregirla.
window.BOTSUG = (() => {
  const C = window.__botSug = window.__botSug || {};   // caché en la página: al refrescar la lista no parpadea
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const post = (u, b) => fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(r => r.json());
  const TIPO = { compatibilidad: 'compatibilidad', stock: 'stock', lado: 'lado', envio: 'envío', factura: 'factura', medidas: 'medidas', precio: 'precio', otro: 'consulta', reclamo: 'reclamo' };
  let cola = [], activos = 0, apagado = false;
  function pintar(el) {
    const q = el.dataset.qid, s = C[q];
    if (!s) { el.innerHTML = '<div class="bs-box bs-gris">🤖 Pensando una respuesta…</div>'; return }
    if (s.error) { el.innerHTML = `<div class="bs-box bs-gris">🤖 No pude armar la sugerencia (${esc(s.error)}) <button class="bs-re">↻ Reintentar</button></div>`; }
    else if (!s.responder) { el.innerHTML = `<div class="bs-box bs-gris">🤖 El bot no la responde: ${esc(s.motivo || 'falta información')}. ${s.crear ? '' : 'Respondela vos.'} ${s.crear ? `<button class="bs-crear">➕ Crear el ${esc(s.crear.lado)} en ${esc(s.crear.cuenta === 'DARIO' ? 'RUIZ' : s.crear.cuenta)}</button>` : ''} <button class="bs-re" title="Volver a pensarla (por ejemplo después de crear el otro lado)">↻</button></div>`; }
    else el.innerHTML = `<div class="bs-box"><div class="bs-t">🤖 Respuesta sugerida <span>${esc(TIPO[s.tipo] || s.tipo)} · confianza ${esc(s.confianza)}</span></div>
      <div class="bs-r">${esc(s.respuesta)}</div>
      <div class="bs-b"><button class="bs-env">✓ Enviar así</button><button class="bs-usar">✏️ Usar y editar</button><button class="bs-re" title="Pensar otra respuesta">↻</button></div></div>`;
    const ta = () => document.getElementById('reply-' + q), acc = el.dataset.account;
    const bu = el.querySelector('.bs-usar'); if (bu) bu.onclick = () => { const t = ta(); if (!t) return; t.value = s.respuesta; t.dataset.bot = s.respuesta; t.focus() };
    const be = el.querySelector('.bs-env'); if (be) be.onclick = async () => { const t = ta(); if (!t) return; be.disabled = true; be.textContent = 'Enviando…'; t.value = s.respuesta; t.dataset.bot = s.respuesta; await window.answerQuestion(q, acc) };
    const bc = el.querySelector('.bs-crear'); if (bc) bc.onclick = () => { const c = s.crear; window.ASISTENTE && ASISTENTE.preguntar('Creá en ' + (c.cuenta === 'DARIO' ? 'RUIZ' : c.cuenta) + ' la publicación del código ' + c.codigo + ' (es el lado ' + c.lado + ' que pidió un comprador en la ' + s.item + '), tipo Clásica, stock 1. Armá el título con el modelo de la cuenta.') };
    el.querySelectorAll('.bs-re').forEach(b => b.onclick = () => { delete C[q]; pintar(el); pedir(el, true) });
  }
  function pedir(el, regenerar) { cola.push([el, regenerar]); correr() }
  async function correr() {
    while (activos < 3 && cola.length) { const [el, reg] = cola.shift(); const q = el.dataset.qid; if (C[q] && !reg) { pintar(el); continue } activos++;
      post('/api/bot/sugerir', { question_id: q, account_id: el.dataset.account, regenerar: !!reg }).then(r => { if (r.apagado) { apagado = true; el.innerHTML = ''; return } C[q] = r; document.querySelectorAll('.bot-sug[data-qid="' + q + '"]').forEach(pintar) })
        .catch(e => { C[q] = { error: e.message }; document.querySelectorAll('.bot-sug[data-qid="' + q + '"]').forEach(pintar) }).finally(() => { activos--; correr() }) }
  }
  async function llenar(root) {
    const els = [...(root || document).querySelectorAll('.bot-sug[data-qid]')]; if (!els.length || apagado) return;
    els.forEach(el => { if (C[el.dataset.qid]) pintar(el) });
    const faltan = els.filter(el => !C[el.dataset.qid]); if (!faltan.length) return;
    try { const r = await post('/api/bot/listas', { ids: faltan.map(el => el.dataset.qid) }); if (r.activo === false) { apagado = true; els.forEach(el => el.innerHTML = ''); return } Object.assign(C, r.sugerencias || {}) } catch (e) { }
    for (const el of faltan) { if (C[el.dataset.qid]) pintar(el); else { pintar(el); pedir(el) } }
  }
  // registra si la sugerencia se mandó tal cual o editada
  function engancharEnvio() {
    if (!window.answerQuestion || window.answerQuestion.__bot) return; const orig = window.answerQuestion;
    const w = async function (qid, acc) { const t = document.getElementById('reply-' + qid); const bot = t && t.dataset.bot; const txt = t ? t.value.trim() : ''; const r = await orig.apply(this, arguments);
      if (bot) { const ok = !document.getElementById('reply-' + qid) || !document.getElementById('reply-' + qid).value.trim(); if (ok) post('/api/bot/usada', { question_id: qid, editada: txt !== bot.trim(), texto: txt }).catch(() => { }) } return r };
    w.__bot = true; window.answerQuestion = w;
  }
  const st = document.createElement('style'); st.textContent = `.bs-box{margin:6px 0 8px;border:1px solid #c7d2fe;background:#f5f7ff;border-radius:10px;padding:8px 10px;font-size:13px}
    .bs-gris{border-color:#e2e8f0;background:#f8fafc;color:#64748b} .bs-t{font-weight:700;color:#2d3277;margin-bottom:4px} .bs-t span{font-weight:400;color:#64748b;font-size:12px;margin-left:6px}
    .bs-r{white-space:pre-line;color:#111;margin-bottom:6px} .bs-b{display:flex;gap:6px;flex-wrap:wrap} .bs-box button{border:1px solid #cbd5e1;background:#fff;border-radius:7px;padding:4px 10px;cursor:pointer;font-size:12px}
    .bs-box .bs-env{background:#16a34a;border-color:#16a34a;color:#fff;font-weight:700}`; document.head.appendChild(st);
  setTimeout(engancharEnvio, 1500);
  return { llenar };
})();
