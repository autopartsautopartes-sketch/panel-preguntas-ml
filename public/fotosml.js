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
  async function juego(uIzq, uDer, delantero = true) {   // piezas delanteras: el izquierdo va a la DERECHA de la foto (se ve el auto de frente); traseras: como son
    const a = recorte(await load(delantero ? uDer : uIzq)), b = recorte(await load(delantero ? uIzq : uDer)); const [c, x] = lienzo();
    const sep = 40, cajaW = (S - 2 * 90 - sep) / 2, cajaH = S - 2 * MARGEN;
    const k = Math.min(cajaW / a.width, cajaH / a.height, cajaW / b.width, cajaH / b.height);
    const wa = a.width * k, ha = a.height * k, wb = b.width * k, hb = b.height * k;
    x.drawImage(a, 90 + (cajaW - wa) / 2, (S - ha) / 2, wa, ha); x.drawImage(b, 90 + cajaW + sep + (cajaW - wb) / 2, (S - hb) / 2, wb, hb);
    marco(x); return c }
  // foto principal con información (mismo diseño que la óptica Duster)
  // d = { t1:'Juego de Ópticas'|'Óptica', t2:'Delanteras'|'Delantera', chips:[{t,fuerte}], marca:'Fiat Cronos', anios:'F2 · 2018 a 2023' }
  function texto(x, t, X, Y, tam, peso, color, maxW) {
    let f = tam; x.font = `${peso} ${f}px Arial, sans-serif`;
    while (maxW && x.measureText(t).width > maxW && f > 20) { f -= 2; x.font = `${peso} ${f}px Arial, sans-serif` }
    x.fillStyle = color; x.fillText(t, X, Y); return f }
  function chip(x, t, X, Y, fuerte) {
    x.font = '700 40px Arial, sans-serif'; const lines = t.split('\n'); const w = Math.max(...lines.map(l => x.measureText(l).width)) + 56, h = 34 + 46 * lines.length;
    x.fillStyle = fuerte ? ROJO : '#FCE4E5'; x.beginPath(); x.roundRect(X, Y, Math.max(w, 250), h, 18); x.fill();
    x.fillStyle = fuerte ? '#fff' : ROJO; lines.forEach((l, i) => { x.font = (i === lines.length - 1 ? '800 ' : '500 ') + (i === lines.length - 1 ? 42 : 34) + 'px Arial, sans-serif'; x.fillText(l, X + 28, Y + 54 + i * 44) });
    return h }
  async function info(uIzq, uDer, d) {
    const del = d.delantero !== false, uA = uDer && del ? uDer : uIzq, uB = uDer ? (del ? uIzq : uDer) : null;
    const [c, x] = lienzo(); x.textBaseline = 'alphabetic';
    // título
    texto(x, d.t1, 70, 175, 92, 900, '#111', 1060);
    if (d.t2) { texto(x, d.t2, 70, 245, 56, 800, '#111', 600); x.fillStyle = ROJO; x.fillRect(70, 268, 260, 8) }
    // suelta: chips a la izquierda y producto a la derecha; juego: chips en fila y los dos lados a todo el ancho
    let zona;
    if (uB) { let X = 70; for (const ch of d.chips || []) { x.font = '800 42px Arial, sans-serif'; const w0 = Math.max(250, Math.max(...ch.t.split('\n').map(l => x.measureText(l).width)) + 56); chip(x, ch.t, X, 300, ch.fuerte); X += w0 + 22 }
      zona = { x: 60, y: 450, w: 1080, h: 390 } }
    else { let y = 330; for (const ch of d.chips || []) { y += chip(x, ch.t, 70, y, ch.fuerte) + 26 }
      zona = { x: 440, y: 250, w: 700, h: 560 } }
    const a = recorte(await load(uA)), b = uB ? recorte(await load(uB)) : null;
    if (b) { const sep = 24, cw = (zona.w - sep) / 2, k = Math.min(cw / a.width, zona.h / a.height, cw / b.width, zona.h / b.height);
      const wa = a.width * k, ha = a.height * k, wb = b.width * k, hb = b.height * k;
      x.drawImage(a, zona.x + (cw - wa) / 2, zona.y + (zona.h - ha) / 2, wa, ha); x.drawImage(b, zona.x + cw + sep + (cw - wb) / 2, zona.y + (zona.h - hb) / 2, wb, hb) }
    else { const k = Math.min(zona.w / a.width, zona.h / a.height), w = a.width * k, h = a.height * k; x.drawImage(a, zona.x + (zona.w - w) / 2, zona.y + (zona.h - h) / 2, w, h) }
    // compatible con
    x.fillStyle = ROJO; x.beginPath(); x.roundRect(70, 870, 380, 64, 32); x.fill();
    texto(x, 'Compatible con:', 100, 915, 38, 800, '#fff', 330);
    texto(x, d.marca, 70, 1018, 82, 900, '#111', 1060);
    if (d.anios) { x.font = '700 46px Arial, sans-serif'; const w = Math.min(1060, x.measureText(d.anios).width + 60); x.fillStyle = '#E9E9E9'; x.beginPath(); x.roundRect(70, 1040, w, 76, 12); x.fill(); texto(x, d.anios, 100, 1094, 46, 700, '#222', 1000) }
    marco(x); return c }
  async function subir(c, n) {
    const data = c.toDataURL('image/jpeg', .92);
    const j = await (await fetch('/api/pub/img', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ n, data }) })).json();
    if (!j.ok) throw new Error('subir ' + n + ': ' + JSON.stringify(j)); return j.url }
  // arma todas las fotos de una publicación: principal, resto del producto, placas tal cual
  async function publicacion(p) {
    const base = p.n.replace(/[^A-Za-z0-9_-]/g, '_'), urls = [];
    if (p.otro) {
      urls.push(await subir(p.info ? await info(p.prod[0], p.otro[0], Object.assign({ delantero: p.del }, p.info)) : await juego(p.prod[0], p.otro[0], p.del !== false), base + '_0'));
      let i = 1; for (const u of p.prod.slice(1)) urls.push(await subir(await simple(u), base + '_' + i++));
    } else { let i = 0; for (const u of p.prod) urls.push(await subir(i === 0 && p.info ? await info(u, null, p.info) : await simple(u), base + '_' + i++)) }
    return urls.concat(p.placas || []);
  }
  return { simple, juego, info, subir, publicacion };
})();
'ok'
