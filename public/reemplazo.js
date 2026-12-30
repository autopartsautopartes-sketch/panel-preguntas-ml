// "No vino: reemplazar" — saca el producto del pedido, decide qué pasa con lo que lo acompañaba y pide los reemplazos.
window.REEMPLAZO = (() => {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const PROVS = ['DM', 'CROMOSOL', 'BBA', 'OTERO'];
  const avisar = (t, err) => { if (typeof showToast === 'function') showToast(t, err ? 'error' : 'success'); else if (typeof toast === 'function') toast(t, 6000); else console.log(t) };
  const inp = 'padding:7px;border:1px solid #cbd5e1;border-radius:7px;font:inherit';
  async function abrir(key, codigo, alTerminar) {
    let v; try { const r = await fetch('/api/pedauto/venta?key=' + encodeURIComponent(key)); v = await r.json(); if (!r.ok) throw new Error(v.error) } catch (e) { return avisar(e.message || 'No se pudo abrir la venta', true) }
    const lineas = [...v.items.map(i => ({ ...i, fuente: 'prov' })), ...v.stock.map(s => ({ ...s, fuente: 'stock' }))];
    const ov = document.createElement('div'); ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:10050;display:flex;align-items:flex-start;justify-content:center;padding:4vh 12px;overflow:auto';
    const fila = (l, i) => {
      const noVino = l.fuente === 'prov' && Number(l.recibido || 0) < Number(l.cantidad || 0);
      const marcado = codigo && l.codigo === codigo;
      const est = l.fuente === 'stock' ? `sale de stock ${esc(l.sucursal || '')}` : `${esc(l.proveedor)} · vino ${l.recibido || 0} de ${l.cantidad}`;
      return `<div style="border:1px solid #e2e8f0;border-radius:10px;padding:10px;margin-bottom:8px" data-l="${i}">
        <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>${esc(l.codigo)} ×${esc(l.cantidad)}</b><span style="color:#64748b;font-size:13px">${est}</span></div>
        <div style="margin-top:8px;display:flex;gap:12px;flex-wrap:wrap;font-size:14px">
          ${noVino ? `<label><input type="radio" name="a${i}" value="quitar" ${marcado ? 'checked' : ''}> No vino: sacarlo del pedido</label>` : ''}
          <label><input type="radio" name="a${i}" value="usar" ${marcado ? '' : 'checked'}> Se usa igual</label>
          ${l.fuente === 'stock' ? `<label><input type="radio" name="a${i}" value="stock"> No se usa: vuelve a stock</label>` : ''}
          ${l.fuente === 'prov' && Number(l.recibido || 0) > 0 ? `<label><input type="radio" name="a${i}" value="stock"> No se usa: a stock</label><label><input type="radio" name="a${i}" value="devolucion"> No se usa: a devolución</label>` : ''}
        </div>
        <input class="rz-ubic" placeholder="Ubicación en el stock (opcional)" style="${inp};margin-top:6px;width:100%;display:none"></div>`;
    };
    const nuevo = (c = {}) => `<div class="rz-n" style="display:flex;gap:6px;margin-bottom:6px;align-items:center"><input class="rz-c" placeholder="Código nuevo" value="${esc(c.codigo || '')}" style="${inp};flex:1;min-width:0"><select class="rz-p" style="${inp}">${PROVS.map(p => `<option ${p === c.proveedor ? 'selected' : ''}>${p}</option>`).join('')}</select><input class="rz-q" type="number" min="1" value="${esc(c.cantidad || 1)}" style="${inp};width:64px"><button class="rz-x" aria-label="Quitar" style="border:none;background:none;color:#b91c1c;font-size:20px;cursor:pointer">×</button></div>`;
    ov.innerHTML = `<div style="background:#fff;border-radius:14px;max-width:640px;width:100%;padding:18px 18px 14px;box-shadow:0 20px 60px rgba(0,0,0,.35);font:15px system-ui,sans-serif;color:#0f172a">
      <div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:17px">Reemplazar producto · venta ${esc(key)}</b><button class="rz-cerrar" aria-label="Cerrar" style="border:none;background:#f1f5f9;border-radius:8px;width:32px;height:32px;cursor:pointer">✕</button></div>
      <p style="color:#64748b;margin:4px 0 12px;font-size:13px">${esc(v.cuenta || '')} · ${esc(v.titulo || '')}</p>
      <div style="font-weight:600;margin-bottom:6px">1. Qué pasa con cada producto de la venta</div>${lineas.map(fila).join('')}
      <div style="font-weight:600;margin:12px 0 6px">2. Productos nuevos a pedir</div><div class="rz-nuevos">${codigo ? nuevo({ codigo: '', proveedor: 'DM', cantidad: (lineas.find(l => l.codigo === codigo) || {}).cantidad || 1 }) : ''}</div>
      <button class="rz-mas" style="${inp};background:#fff;cursor:pointer">+ Agregar producto</button>
      <p style="color:#64748b;font-size:12px;margin:8px 0 0">Se arma un pedido nuevo por proveedor (pendiente de factura). Cuando llegue y cargues la factura o el remito, la venta pasa sola a Preparación.</p>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px"><button class="rz-cerrar" style="${inp};background:#fff;cursor:pointer">Cancelar</button><button class="rz-ok" style="${inp};background:#1a7f37;color:#fff;border-color:#1a7f37;font-weight:700;cursor:pointer">Guardar cambios</button></div></div>`;
    document.body.appendChild(ov);
    const cerrar = () => ov.remove();
    ov.addEventListener('click', e => {
      if (e.target === ov || e.target.closest('.rz-cerrar')) return cerrar();
      if (e.target.closest('.rz-mas')) ov.querySelector('.rz-nuevos').insertAdjacentHTML('beforeend', nuevo({ proveedor: 'DM' }));
      if (e.target.closest('.rz-x')) e.target.closest('.rz-n').remove();
    });
    ov.addEventListener('change', e => { const d = e.target.closest('[data-l]'); if (d && e.target.type === 'radio') d.querySelector('.rz-ubic').style.display = e.target.value === 'stock' && lineas[+d.dataset.l].fuente === 'prov' ? '' : 'none' });
    ov.querySelector('.rz-ok').onclick = async ev => {
      const quitar = [], acomp = [];
      lineas.forEach((l, i) => {
        const r = ov.querySelector(`input[name="a${i}"]:checked`); const a = r ? r.value : 'usar';
        if (a === 'quitar' || (a === 'cancelar')) quitar.push({ codigo: l.codigo, proveedor: l.proveedor });
        else if (a !== 'usar') acomp.push({ codigo: l.codigo, proveedor: l.proveedor, fuente: l.fuente, accion: a, ubicacion: ov.querySelector(`[data-l="${i}"] .rz-ubic`).value });
      });
      const nuevos = [...ov.querySelectorAll('.rz-n')].map(n => ({ codigo: n.querySelector('.rz-c').value.trim(), proveedor: n.querySelector('.rz-p').value, cantidad: n.querySelector('.rz-q').value })).filter(n => n.codigo);
      if (!quitar.length && !acomp.length && !nuevos.length) return avisar('No hay cambios para guardar', true);
      ev.target.disabled = true;
      try {
        const r = await fetch('/api/pedauto/reemplazar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key, quitar, acomp, nuevos }) }); const j = await r.json(); if (!r.ok) throw new Error(j.error);
        avisar('Listo' + ((j.pedidos || []).length ? ' · pedidos nuevos: ' + j.pedidos.map(p => p.num).join(', ') : '')); cerrar(); if (alTerminar) alTerminar(j);
      } catch (e) { ev.target.disabled = false; avisar(e.message || 'No se pudo guardar', true) }
    };
  }
  return { abrir };
})();
