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
  // portada "limpia" para publicaciones observadas: sin marco, producto grande y sin las leyendas finas de abajo (códigos/web del proveedor)
  function recorteDenso(img) {
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0);
    const w = c.width, h = c.height, d = x.getImageData(0, 0, w, h).data, osc = (X, y) => { const i = (y * w + X) * 4; return Math.min(d[i], d[i + 1], d[i + 2]) < 205 };
    const filas = new Array(h).fill(0), cols = new Array(w).fill(0);
    for (let y = 0; y < h; y++) for (let X = 0; X < w; X++) if (osc(X, y)) { filas[y]++; cols[X]++ }
    // bloque principal: la franja de filas más grande con densidad (descarta leyendas sueltas arriba/abajo)
    const minF = Math.max(3, w * 0.02); let best = [0, -1], a = -1, gap = 0;
    for (let y = 0; y <= h; y++) { const on = y < h && filas[y] >= minF; if (on) { if (a < 0) a = y; gap = 0 } else if (a >= 0) { gap++; if (gap > h * 0.04 || y === h) { const b = y - gap; if (b - a > best[1] - best[0]) best = [a, b]; a = -1; gap = 0 } } }
    if (best[1] < 0) return recorte(img);
    let x0 = w, x1 = -1; for (let y = best[0]; y <= best[1]; y++) for (let X = 0; X < w; X++) if (osc(X, y)) { if (X < x0) x0 = X; if (X > x1) x1 = X }
    const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = best[1] - best[0] + 1;
    const ox = o.getContext('2d'); ox.drawImage(c, x0, best[0], o.width, o.height, 0, 0, o.width, o.height); return o;
  }
  async function limpia(u) {
    const p = recorteDenso(await load(u)); const [c, x] = lienzo(); const caja = S - 2 * 80, k = Math.min(caja / p.width, caja / p.height);
    const w = p.width * k, h = p.height * k; x.drawImage(p, (S - w) / 2, (S - h) / 2, w, h); return c }
  async function juego(uIzq, uDer, delantero = true) {   // piezas delanteras: el izquierdo va a la DERECHA de la foto (se ve el auto de frente); traseras: como son
    const a = recorte(await load(delantero ? uDer : uIzq)), b = recorte(await load(delantero ? uIzq : uDer)); const [c, x] = lienzo();
    const sep = 40, cajaW = (S - 2 * 90 - sep) / 2, cajaH = S - 2 * MARGEN;
    const k = Math.min(cajaW / a.width, cajaH / a.height, cajaW / b.width, cajaH / b.height);
    const wa = a.width * k, ha = a.height * k, wb = b.width * k, hb = b.height * k;
    x.drawImage(a, 90 + (cajaW - wa) / 2, (S - ha) / 2, wa, ha); x.drawImage(b, 90 + cajaW + sep + (cajaW - wb) / 2, (S - hb) / 2, wb, hb);
    marco(x); return c }
  // foto principal con información: un diseño distinto por cuenta (colores de sus placas y otra distribución)
  const TEMAS = {
    MARA:    { marco: '#D7141A', ac: '#D7141A', acT: '#fff', suave: '#FCE4E5', suaveT: '#D7141A', txt: '#111', f: 'Arial, sans-serif', lay: 'A', banda: null },
    EXPRESS: { marco: '#0F1B2D', ac: '#F5B700', acT: '#0F1B2D', suave: '#E8EDF5', suaveT: '#0F1B2D', txt: '#0F1B2D', f: '"Arial Narrow", "Roboto Condensed", Arial, sans-serif', lay: 'B', banda: '#0F1B2D' },
    MARCOS:  { marco: '#E8721C', ac: '#E8721C', acT: '#fff', suave: '#FDEBDD', suaveT: '#B4530F', txt: '#2B1A0E', f: '"Arial Narrow", "Roboto Condensed", Arial, sans-serif', lay: 'C', banda: null },
    DARIO:   { marco: '#2B6FD6', ac: '#2B6FD6', acT: '#fff', suave: '#E3EDFB', suaveT: '#1F56A8', txt: '#0E1E3A', f: 'Verdana, Arial, sans-serif', lay: 'D', banda: '#2B6FD6' },
    ANTO:    { marco: '#111111', ac: '#16A34A', acT: '#fff', suave: '#E6F6EC', suaveT: '#15803D', txt: '#111', f: 'Arial, sans-serif', lay: 'C', banda: '#111111' },
    JORGE:   { marco: '#B83227', ac: '#B83227', acT: '#fff', suave: '#EEF0F3', suaveT: '#B83227', txt: '#1B1B1B', f: 'Georgia, "Times New Roman", serif', lay: 'B', banda: null },
  };
  function texto(x, t, X, Y, tam, peso, color, maxW, fam = 'Arial, sans-serif', alin = 'left') {
    let f = tam; x.textAlign = alin; x.font = `${peso} ${f}px ${fam}`;
    while (maxW && x.measureText(t).width > maxW && f > 20) { f -= 2; x.font = `${peso} ${f}px ${fam}` }
    x.fillStyle = color; x.fillText(t, X, Y); x.textAlign = 'left'; return f }
  function anchoChip(x, t, T) { x.font = `800 42px ${T.f}`; return Math.max(250, Math.max(...t.split('\n').map(l => x.measureText(l).width)) + 56) }
  function chip(x, t, X, Y, fuerte, T = TEMAS.MARA) {
    const lines = t.split('\n'), w = anchoChip(x, t, T), h = 34 + 46 * lines.length;
    x.fillStyle = fuerte ? T.ac : T.suave; x.beginPath(); x.roundRect(X, Y, w, h, T.lay === 'D' ? 40 : 18); x.fill();
    x.fillStyle = fuerte ? T.acT : T.suaveT; lines.forEach((l, i) => { const ult = i === lines.length - 1; x.font = (ult ? '800 42' : '500 34') + `px ${T.f}`; x.fillText(l, X + 28, Y + 54 + i * 44) });
    return h }
  function altoChip(t) { return 34 + 46 * t.split('\n').length }
  function marcoT(x, T) { const B = T.lay === 'B' ? 30 : BORDE; x.fillStyle = T.marco; x.fillRect(0, 0, S, B); x.fillRect(0, S - B, S, B); x.fillRect(0, 0, B, S); x.fillRect(S - B, 0, B, S) }
  function dibujarProd(x, a, b, zona) {
    if (b) { const sep = 24, cw = (zona.w - sep) / 2, k = Math.min(cw / a.width, zona.h / a.height, cw / b.width, zona.h / b.height);
      const wa = a.width * k, ha = a.height * k, wb = b.width * k, hb = b.height * k;
      x.drawImage(a, zona.x + (cw - wa) / 2, zona.y + (zona.h - ha) / 2, wa, ha); x.drawImage(b, zona.x + cw + sep + (cw - wb) / 2, zona.y + (zona.h - hb) / 2, wb, hb) }
    else { const k = Math.min(zona.w / a.width, zona.h / a.height), w = a.width * k, h = a.height * k; x.drawImage(a, zona.x + (zona.w - w) / 2, zona.y + (zona.h - h) / 2, w, h) } }
  function filaChips(x, chips, X0, Y, T, centrado) {
    const ws = chips.map(c => anchoChip(x, c.t, T)), tot = ws.reduce((s, w) => s + w, 0) + 22 * (ws.length - 1);
    let X = centrado ? (S - tot) / 2 : X0; chips.forEach((c, i) => { chip(x, c.t, X, Y, c.fuerte, T); X += ws[i] + 22 }) }
  async function info(uIzq, uDer, d) {
    const T = TEMAS[d.cuenta] || TEMAS.MARA;
    const del = d.delantero !== false, uA = uDer && del ? uDer : uIzq, uB = uDer ? (del ? uIzq : uDer) : null;
    const [c, x] = lienzo(); x.textBaseline = 'alphabetic';
    const a = recorte(await load(uA)), b = uB ? recorte(await load(uB)) : null, chips = d.chips || [];
    if (T.lay === 'A') {   // MARA: título arriba a la izquierda, chips a la izquierda, "Compatible con" abajo
      texto(x, d.t1, 70, 175, 92, 900, T.txt, 1060, T.f);
      if (d.t2) { texto(x, d.t2, 70, 245, 56, 800, T.txt, 600, T.f); x.fillStyle = T.ac; x.fillRect(70, 268, 260, 8) }
      if (b) { filaChips(x, chips, 70, 300, T, false); dibujarProd(x, a, b, { x: 60, y: 450, w: 1080, h: 390 }) }
      else { let y = 330; for (const ch of chips) { y += chip(x, ch.t, 70, y, ch.fuerte, T) + 26 } dibujarProd(x, a, null, { x: 440, y: 250, w: 700, h: 560 }) }
      x.fillStyle = T.ac; x.beginPath(); x.roundRect(70, 870, 380, 64, 32); x.fill(); texto(x, 'Compatible con:', 100, 915, 38, 800, T.acT, 330, T.f);
      texto(x, d.marca, 70, 1018, 82, 900, T.txt, 1060, T.f);
      if (d.anios) { x.font = `700 46px ${T.f}`; const w = Math.min(1060, x.measureText(d.anios).width + 60); x.fillStyle = '#E9E9E9'; x.beginPath(); x.roundRect(70, 1040, w, 76, 12); x.fill(); texto(x, d.anios, 100, 1094, 46, 700, '#222', 1000, T.f) }
    } else if (T.lay === 'B') {   // EXPRESS / JORGE: título centrado, chips centrados, producto al medio, vehículo en una banda abajo
      texto(x, (d.t1 + ' ' + (d.t2 || '')).trim(), S / 2, 150, 86, 900, T.txt, 1040, T.f, 'center');
      x.fillStyle = T.ac; x.fillRect(S / 2 - 90, 178, 180, 9);
      filaChips(x, chips, 0, 220, T, true);
      dibujarProd(x, a, b, { x: 90, y: chips.length ? 390 : 260, w: 1020, h: chips.length ? 430 : 560 });
      const bc = T.banda || T.ac; x.fillStyle = bc; x.fillRect(30, 860, S - 60, 310);
      texto(x, 'COMPATIBLE CON', S / 2, 930, 40, 700, T.banda ? T.ac : '#fff', 1000, T.f, 'center');
      texto(x, d.marca, S / 2, 1035, 86, 900, '#fff', 1060, T.f, 'center');
      if (d.anios) texto(x, d.anios, S / 2, 1120, 54, 700, T.banda ? '#fff' : '#fff', 1000, T.f, 'center');
    } else if (T.lay === 'C') {   // MARCOS / ANTO: producto a la izquierda grande, título y chips a la derecha, vehículo abajo con línea
      if (b) { dibujarProd(x, a, b, { x: 60, y: 90, w: 1080, h: 400 });
        texto(x, d.t1, 70, 590, 80, 900, T.txt, 1060, T.f); if (d.t2) texto(x, d.t2, 70, 650, 50, 700, T.ac, 800, T.f);
        filaChips(x, chips, 70, 690, T, false) }
      else { dibujarProd(x, a, null, { x: 50, y: 110, w: 640, h: 700 });
        texto(x, d.t1, 720, 190, 82, 900, T.txt, 430, T.f); if (d.t2) texto(x, d.t2, 720, 255, 52, 700, T.ac, 430, T.f);
        let y = 310; for (const ch of chips) { y += chip(x, ch.t, 720, y, ch.fuerte, T) + 24 } }
      const Y0 = b ? 880 : 880; x.fillStyle = T.banda || T.ac; x.fillRect(70, Y0, 12, 230);
      texto(x, 'Compatible con', 110, Y0 + 50, 40, 700, T.ac, 900, T.f);
      texto(x, d.marca, 110, Y0 + 145, 84, 900, T.txt, 1000, T.f);
      if (d.anios) texto(x, d.anios, 110, Y0 + 215, 54, 700, '#555', 1000, T.f);
    } else {   // D: DARIO — banda azul arriba con el vehículo, producto al centro, título y chips abajo
      x.fillStyle = T.banda; x.fillRect(24, 24, S - 48, 250);
      texto(x, 'Compatible con', 70, 95, 38, 700, '#cfe0fb', 900, T.f);
      texto(x, d.marca, 70, 180, 76, 900, '#fff', 1060, T.f);
      if (d.anios) texto(x, d.anios, 70, 245, 46, 700, '#fff', 1000, T.f);
      dibujarProd(x, a, b, { x: 90, y: 310, w: 1020, h: 500 });
      texto(x, (d.t1 + ' ' + (d.t2 || '')).trim(), 70, 900, 76, 900, T.txt, 1060, T.f);
      x.fillStyle = T.ac; x.fillRect(70, 925, 200, 8);
      filaChips(x, chips, 70, 960, T, false);
    }
    marcoT(x, T); return c }
  // placa de LADO: auto visto desde arriba con el lado pintado, y "DERECHO = ACOMPAÑANTE" / "IZQUIERDO = CONDUCTOR", con los colores de la cuenta
  let LOGO = null; const logo = () => LOGO || (LOGO = load('/logo.png'));
  // placa de UBICACIÓN de la pieza: auto visto desde arriba con LA PIEZA pintada (espejo, óptica, paragolpes, puerta...) del lado que corresponde,
  // y "DERECHO = ACOMPAÑANTE" / "IZQUIERDO = CONDUCTOR" si tiene lado. Colores de la cuenta.
  const PIEZAS = [[/espejo/, 'espejo'], [/optica|faro delantero|farol delantero/, 'optica'], [/faro auxiliar|antiniebla|rompeniebla/, 'auxiliar'], [/faro trasero|stop|calavera|luz trasera/, 'trasero'],
    [/paragolpe.*traser|traser.*paragolpe/, 'pgtras'], [/paragolpe|spoiler|rejilla de paragolpe|soporte de paragolpe/, 'pgdel'], [/parrilla|rejilla frontal/, 'parrilla'], [/capot/, 'capot'], [/porton|baul|tapa de baul/, 'porton'],
    [/guardabarro|pasarueda/, 'guarda'], [/levanta|manija|cerradura|puerta|bisagra|moldura/, 'puerta'], [/radiador|electro|condensador/, 'radiador'], [/giro|repetidor/, 'giro']];
  function piezaDe(t) { const s = String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); for (const [r, k] of PIEZAS) if (r.test(s)) return k; return null }
  async function lado(d) {
    const T = TEMAS[d.cuenta] || TEMAS.MARA, L = d.lado, AC = T.ac === '#F5B700' ? T.marco : T.ac, GR = '#E4E7EB';
    const pz = d.pieza || piezaDe(d.prod), trasera = d.trasera;
    const [c, x] = lienzo();
    const X0 = 130, Y0 = 170, W = 340, H = 860, cx = X0 + W / 2, R = X0 + W, B = Y0 + H;
    x.fillStyle = '#666'; x.font = '700 34px Arial'; x.textAlign = 'center'; x.fillText('▲ FRENTE', cx, Y0 - 40); x.textAlign = 'left';
    const carro = () => { x.beginPath(); x.moveTo(X0 + 55, Y0 + 30); x.quadraticCurveTo(cx, Y0 - 25, R - 55, Y0 + 30); x.lineTo(R - 15, Y0 + 180); x.lineTo(R - 8, B - 60); x.quadraticCurveTo(cx, B + 18, X0 + 8, B - 60); x.lineTo(X0 + 15, Y0 + 180); x.closePath() };
    // ruedas y espejos (debajo)
    x.fillStyle = '#333'; for (const [dx, dy] of [[-34, 150], [W + 4, 150], [-34, H - 280], [W + 4, H - 280]]) { x.beginPath(); x.roundRect(X0 + dx, Y0 + dy, 30, 110, 10); x.fill() }
    const espejo = (der, pint) => { x.fillStyle = pint ? AC : '#9aa0a6'; x.beginPath(); x.ellipse(der ? R + 28 : X0 - 28, Y0 + 300, 34, 22, 0, 0, 2 * Math.PI); x.fill(); x.lineWidth = 4; x.strokeStyle = '#333'; x.stroke() };
    x.save(); carro(); x.fillStyle = GR; x.fill(); x.clip();
    x.fillStyle = AC; x.globalAlpha = .95;
    const lados = L === 'D' ? [true] : L === 'I' ? [false] : [false, true];
    const zona = (fn) => { for (const der of lados) fn(der) };
    const rect = (der, y, h, w) => x.fillRect(der ? R - w : X0, y, w, h);
    if (pz === 'optica') zona(der => rect(der, Y0 - 30, 150, W / 2 - 20));
    else if (pz === 'auxiliar') zona(der => rect(der, Y0 + 20, 70, W / 2 - 40));
    else if (pz === 'trasero') zona(der => rect(der, B - 140, 160, W / 2 - 20));
    else if (pz === 'pgdel') x.fillRect(X0 - 10, Y0 - 30, W + 20, 95);
    else if (pz === 'pgtras') x.fillRect(X0 - 10, B - 90, W + 20, 120);
    else if (pz === 'parrilla') x.fillRect(cx - 90, Y0 - 30, 180, 90);
    else if (pz === 'capot') x.fillRect(X0, Y0 + 40, W, 160);
    else if (pz === 'porton') x.fillRect(X0, B - 230, W, 140);
    else if (pz === 'guarda') zona(der => rect(der, Y0 + 60, 200, 60));
    else if (pz === 'puerta') zona(der => rect(der, trasera ? Y0 + 480 : Y0 + 300, 190, 70));
    else if (pz === 'giro') zona(der => rect(der, Y0 + 220, 50, 40));
    else if (pz === 'radiador') x.fillRect(X0 + 40, Y0 + 60, W - 80, 60);
    else if (pz !== 'espejo') zona(der => x.fillRect(der ? cx : X0 - 20, Y0 - 40, W / 2 + 20, H + 80));
    x.globalAlpha = 1; x.restore();
    carro(); x.lineWidth = 8; x.strokeStyle = '#333'; x.stroke();
    x.fillStyle = '#cfe3f5'; x.strokeStyle = '#333'; x.lineWidth = 5; x.beginPath(); x.roundRect(X0 + 60, Y0 + 210, W - 120, 110, 22); x.fill(); x.stroke(); x.beginPath(); x.roundRect(X0 + 70, B - 240, W - 140, 85, 22); x.fill(); x.stroke();
    x.lineWidth = 4; x.strokeStyle = '#888'; x.beginPath(); x.moveTo(X0 + 14, Y0 + 480); x.lineTo(X0 + 84, Y0 + 480); x.moveTo(R - 14, Y0 + 480); x.lineTo(R - 84, Y0 + 480); x.stroke();
    espejo(false, pz === 'espejo' && L !== 'D'); espejo(true, pz === 'espejo' && L !== 'I');
    // flecha hacia la pieza
    // texto
    const TX = 560; let y = 360;
    if (d.pos) { x.font = '800 40px ' + T.f; const w = x.measureText(d.pos).width + 50; x.fillStyle = AC; x.beginPath(); x.roundRect(TX, y - 48, w, 66, 12); x.fill(); x.fillStyle = '#fff'; x.fillText(d.pos, TX + 25, y); y += 90 }
    texto(x, String(d.prod || '').toUpperCase(), TX, y, 46, 800, '#333', 600, T.f); y += 130;
    if (L) { texto(x, L === 'D' ? 'DERECHO' : 'IZQUIERDO', TX, y, 116, 900, AC, 600, T.f); y += 90;
      texto(x, L === 'D' ? '= ACOMPAÑANTE' : '= CONDUCTOR', TX, y, 58, 800, T.txt, 600, T.f); y += 80;
      texto(x, 'Sentado al volante, mirando hacia adelante', TX, y, 30, 400, '#666', 600, T.f) }
    else { texto(x, 'La pieza marcada', TX, y, 60, 900, AC, 600, T.f); y += 70; texto(x, 'en el vehículo', TX, y, 48, 700, T.txt, 600, T.f) }
    try { const Lg = await logo(); x.drawImage(Lg, 0, 380, 1200, 440, 700, 1000, 430, 158) } catch (e) { }
    marcoT(x, T); return c }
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
  return { simple, limpia, juego, info, lado, piezaDe, subir, publicacion };
})();
'ok'
