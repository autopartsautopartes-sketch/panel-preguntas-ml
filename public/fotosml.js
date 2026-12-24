// Fotos para publicaciones nuevas: 1200x1200, fondo blanco, producto recortado y centrado, marco rojo fino.
// Juego: la principal lleva los dos lados juntos.
window.FOTOSML = (() => {
  const S = 1200, BORDE = 24, MARGEN = 130, ROJO = '#D7141A';
  const prox = u => u.startsWith('/') ? u : '/api/pub/proxy?u=' + encodeURIComponent(u);
  const load = u => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error('foto ' + u)); i.src = prox(u) });
  // recorta el blanco sobrante alrededor del producto
  function recorte(img) {
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data, w = c.width, h = c.height;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y += 2) for (let X = 0; X < w; X += 2) { const i = (y * w + X) * 4; if (Math.min(d[i], d[i + 1], d[i + 2]) < 236) { if (X < x0) x0 = X; if (X > x1) x1 = X; if (y < y0) y0 = y; if (y > y1) y1 = y } }
    if (x1 < 0) return c;
    const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
    return o;
  }
  function marco(x) { x.fillStyle = ROJO; x.fillRect(0, 0, S, BORDE); x.fillRect(0, S - BORDE, S, BORDE); x.fillRect(0, 0, BORDE, S); x.fillRect(S - BORDE, 0, BORDE, S) }
  function lienzo() { const c = document.createElement('canvas'); c.width = S; c.height = S; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, S, S); return [c, x] }
  async function simple(u) {
    const p = recorte(await load(u)); const [c, x] = lienzo(); const caja = S - 2 * MARGEN, k = Math.min(caja / p.width, caja / p.height);
    const w = p.width * k, h = p.height * k; x.drawImage(p, (S - w) / 2, (S - h) / 2, w, h); marco(x); return c }
  async function juego(uIzq, uDer) {   // izquierdo a la izquierda, derecho a la derecha
    const a = recorte(await load(uIzq)), b = recorte(await load(uDer)); const [c, x] = lienzo();
    const sep = 40, cajaW = (S - 2 * 90 - sep) / 2, cajaH = S - 2 * MARGEN;
    const k = Math.min(cajaW / a.width, cajaH / a.height, cajaW / b.width, cajaH / b.height);
    const wa = a.width * k, ha = a.height * k, wb = b.width * k, hb = b.height * k;
    x.drawImage(a, 90 + (cajaW - wa) / 2, (S - ha) / 2, wa, ha); x.drawImage(b, 90 + cajaW + sep + (cajaW - wb) / 2, (S - hb) / 2, wb, hb);
    marco(x); return c }
  async function subir(c, n) {
    const data = c.toDataURL('image/jpeg', .92);
    const j = await (await fetch('/api/pub/img', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ n, data }) })).json();
    if (!j.ok) throw new Error('subir ' + n + ': ' + JSON.stringify(j)); return j.url }
  // arma todas las fotos de una publicación: principal, resto del producto, placas tal cual
  async function publicacion(p) {
    const base = p.n.replace(/[^A-Za-z0-9_-]/g, '_'), urls = [];
    if (p.otro) {
      urls.push(await subir(await juego(p.prod[0], p.otro[0]), base + '_0'));
      let i = 1; for (const u of p.prod.slice(1)) urls.push(await subir(await simple(u), base + '_' + i++));
    } else { let i = 0; for (const u of p.prod) urls.push(await subir(await simple(u), base + '_' + i++)) }
    return urls.concat(p.placas || []);
  }
  return { simple, juego, subir, publicacion };
})();
'ok'
