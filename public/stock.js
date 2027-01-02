// Publicaciones de STOCK: por cada código en stock crea N publicaciones en la cuenta, copiando una publicación existente del código
// (atributos, descripción, compatibilidades), con títulos distintos, mitad Clásica / mitad Premium y la foto principal con el sello "EN STOCK · ENTREGA INMEDIATA".
window.STOCKPUB = (() => {
  const DIMS = {"FARO TRASERO":[39,18,26,1245],"PARAGOLPE TRASERO":[41,12,21,1036],"RADIADOR":[44,13,26,2000],"FARO AUXILIAR":[32,16,21,1000],"SOPORTE DE PARAGOLPE TRASERO":[34,9,17,400],"MAQUINA LEVANTA CRISTAL":[55,9,25,1530],"MANIJA EXTERIOR":[25,7,15,275],"MANIJA INTERIOR":[23,7,14,182],"SPOILER DE PARAGOLPE DELANTERO":[46,12,23,990],"OPTICA":[45,21,29,2180],"FARO DELANTERO":[30,13,18,580],"PARAGOLPE DELANTERO":[45,14,25,1260],"PARRILLA SUPERIOR":[50,9,19,890],"ZOCALOS PLASTICOS":[44,9,24,1269],"PUNTERA DE PARAGOLPE TRASERO":[35,12,19,738],"FARO LUZ ESPEJO":[25,9,15,220],"MOLDURA DE PARAGOLPE":[48,8,20,652],"TAPA DE TANQUE":[24,9,17,220],"MOLDURA LATERAL":[38,10,22,900],"GUARDAPLAST DELANTERO":[58,25,37,1156],"FARO GIRO LATERAL":[22,9,15,307],"RIENDA DE PORTON":[25,7,15,270],"TAPA DE ESPEJO":[28,11,18,300],"SOPORTE DE PARAGOLPE DELANTERO":[31,8,17,380],"RADIADOR DE CALEFACCION":[33,11,21,850],"OJO DE GATO":[27,8,14,210],"GUARDAPLAST TRASERO":[53,24,36,1300],"GUARDABARRO DELANTERO":[48,19,30,1825],"VIDRIO DE ESPEJO CON BASE":[22,7,16,290],"REJILLA/GRILLA LATERAL":[37,10,18,400],"PASTILLA DE FRENO":[20,8,14,1400],"VIDRIO DE ESPEJO SIN BASE":[24,7,18,260],"VIDRIO DE OPTICA":[41,15,24,1452],"TECLA BALIZA":[21,8,16,211],"ESPEJO EXTERIOR":[32,16,23,1125],"TECLA LEVANTA CRISTAL":[26,9,18,810],"FARO LATERAL":[25,10,16,392],"MANIJA PORTON":[24,8,14,360],"LENTE DELANTERO":[34,13,22,1325],"MANIJA LEVANTA CRISTAL":[20,6,13,130],"ZOCALO CHAPA":[41,11,21,1300],"FARO PATENTE":[24,9,16,250],"PUNTERA DE PARAGOLPE DELANTERO":[48,15,25,1337],"MANIJA APERTURA BAUL":[17,9,15,250],"TAPA DE DISTRIBUCION":[37,9,25,500],"GUARDABARRO TRASERO/LATERAL":[42,16,26,1900],"LLAVE CONMUTADORA DE LUCES":[29,10,17,400],"REJILLA/GRILLA CENTRAL":[52,9,17,997],"ARO DE FARO":[30,11,21,490],"PANEL DE PUERTA EXTERIOR":[32,8,18,1555],"ACCESORIOS":[31,11,17,1975],"MANIJA APERTURA CAPOT":[23,6,14,140],"PEDALIN":[21,6,14,247],"MOLDURA":[40,10,20,650],"RETEN DE PUERTA":[23,8,15,379],"GANCHO DE CAJA":[49,16,21,552],"INTERRUPTOR DE IGNICION":[23,8,14,238],"PUERTA":[43,10,27,996],"RESORTE NEUMATICO PORTON/BAUL":[34,7,16,560],"TAZAS DE RUEDA":[24,7,15,720],"MOLDURA DE PASARRUEDA":[50,9,20,444],"FARO PLAFON INTERIOR":[26,12,18,586],"TAPA REMOLQUE":[25,8,18,280],"TECLA ESPEJOS":[32,10,19,352],"VISERA PARASOL":[39,6,18,570],"RIENDA DE PUERTA":[26,7,15,614],"PORTAPATENTE":[64,11,27,1072],"CIRCUITO IMPRESO":[30,10,18,673],"MARCO DE REJILLA":[34,9,19,1110],"TAPICERIA":[30,11,22,838],"FRENTE":[60,30,56,3225],"TRABA DIRECCION":[42,12,22,1539],"PORTON":[46,13,25,7912],"RETEN DE OPTICA":[29,10,18,380],"PASARRUEDA":[58,26,38,1464],"CILINDRO DE IGNICION":[23,8,16,658],"PALETA ELECTROVENTILADOR":[37,9,30,746],"SOPORTE FARO AUXILIAR":[22,10,16,272],"TAPA DE BAUL":[40,11,30,2110],"BANDA DE PARAGOLPE DELANTERO":[35,9,17,500],"FENDERS":[48,10,25,705],"FUNDA ASIENTO":[54,11,39,1702],"REJILLA SOBRE CAPOT":[23,9,14,686],"LENTE TRASERO":[34,14,22,606],"FARO STOP":[39,14,20,572],"LAMPARAS LED":[20,6,12,333],"TAPA DE PARAGOLPE":[30,7,16,200],"GUIA DE VIDRIO":[40,10,22,878],"ADHESIVO":[24,8,14,1526],"KIT CIERRE CENTRALIZADO":[31,10,21,1485],"RETEN DE BAUL":[21,7,14,265],"LIMPIEZA":[32,13,20,1000],"TECLA FARO AUXILIAR":[24,8,17,300],"SPOILER DE PARAGOLPE TRASERO":[42,12,20,818],"SOPORTE DE FRENTE":[36,7,17,556],"PANEL DE COLA":[37,15,32,850],"MOLDURA DE ZOCALO":[41,14,24,1300],"RESORTE NEUMATICO CAPOT":[24,5,12,412],"ANTENA":[45,8,18,503],"BANDEAU":[40,19,28,1254],"ELECTROVENTILADOR":[37,12,25,2000],"CERRADURA DE PUERTA":[24,8,16,520],"CADENA PARA NIEVE":[38,9,33,1848],"CERRADURA DE PORTON":[21,7,15,300],"BISAGRA DE CAPOT":[26,8,17,592],"CAPOT":[43,14,26,1760],"BISAGRA DE PUERTA":[23,7,16,274],"DEFLECTOR DE VENTANILLA":[35,10,21,883],"BANDEJA LUNETA":[62,12,24,3195],"ESCOBILLA DELANTERA":[61,7,10,425],"CERRADURA DE BAUL":[21,7,15,300],"CONDENSADOR":[38,12,22,1917],"CABLE DE BUJIA":[24,6,19,500],"ALMA DE PARAGOLPE DELANTERO":[54,16,29,15000],"BRAZO DE ESCOBILLA DELANTERO":[48,7,12,325],"CUBRECARTER":[42,12,26,1775],"CERRADURA DE CAPOT":[24,8,17,300],"ENCAUZADOR":[36,11,22,1246],"PERILLA PALANCA DE CAMBIO":[20,6,15,200],"LLAVE RUEDA":[21,8,19,300],"FARO AGRICOLA":[32,14,20,835],"ESCOBILLA TRASERA":[45,5,12,250],"CUBRE ALFOMBRA":[48,8,35,2875],"DEFLECTOR DE CAPOT":[33,8,20,554],"CUNA DE MOTOR":[29,13,23,2202],"CUBRERUEDA":[51,35,48,4890],"CRIQUE":[42,11,14,2300],"GUANTERA/GAVETA/CONSOLA":[52,14,35,935],"CUBREVOLANTE":[39,5,38,513],"CILINDRO DE PUERTA":[23,8,15,658],"CILINDRO DE BAUL":[19,7,12,324],"CASCO DE OPTICA":[36,16,23,573],"BURLETE DE PORTON/BAUL":[36,7,36,1400],"COMANDO DE CAPOT":[30,8,20,748],"BISAGRA DE GUANTERA":[22,6,16,165],"BISAGRA DE PORTON":[24,10,16,285],"BOMBA DE AGUA":[21,8,16,280],"BARRERO":[56,8,33,1953],"BANDA DE PARAGOLPE TRASERO":[34,10,19,1000],"APOYABRAZO":[41,9,14,635],"ALTERNADOR":[27,15,20,3502],"ALMA DE PARAGOLPE TRASERO":[46,16,31,5350],"ALERON":[53,19,31,3050],"SEDE DE OPTICA":[24,9,17,1114],"PISO":[45,10,31,2260],"LAMPARA":[24,7,18,220],"BISAGRA BAUL":[24,9,9,500],"APOYA CRIQUE":[30,5,17,2100],"KIT DE DISTRIBUCION":[27,6,19,242],"CINTA REFLECTIVA":[21,7,20,1710],"CINTURON DE SEGURIDAD":[23,9,13,1250],"BANDA PROTECTORAS DE PARAGOLPE":[48,8,25,606],"JUEGO DE MOLDURAS":[44,8,22,770],"CILINDRO DE PORTON":[20,8,14,324],"MINI COMPRESOR":[43,16,38,6100],"BURLETE DE PUERTA":[41,8,37,2550],"RODILLO DE PORTON":[24,7,16,225],"BOCINA":[24,8,15,553],"ESPEJO INTERIOR":[34,14,24,532],"LLAVE CONMUTADORA DE LIMPIAPARABRISAS":[23,10,14,1048],"CERRADURA DE CABINA":[22,12,17,1400],"TUERCA ANTIRROBO":[22,6,18,485],"TECLA LUZ":[21,8,16,340],"REFUERZO DE CARROCERIA":[59,12,25,800],"PERNO DE PUERTA":[18,7,11,186],"MOLDURA BAUL/PORTON":[35,10,18,1152],"JUEGO DE CILINDROS":[22,9,16,210],"COMANDO DE PUERTA":[30,7,19,240],"REPARACION MAQUINA LEVANTA CRISTAL":[58,9,27,1450],"BATERIA":[23,12,18,875],"TRAVESAÑO":[60,30,46,15000],"SOPORTE BAJO OPTICA":[37,15,22,636],"PORTA FILTRO":[48,30,36,2500],"INTERRUPTOR":[18,5,14,287],"MANIJA REGULADOR/ALTURA/TRABA RESPALDO":[24,9,12,160],"ESTRIBERAS":[45,22,33,3219],"MOTOR APERTURA DE PUERTA":[22,8,16,492],"FARO TECHO":[27,13,20,657],"DEPOSITO RECUPERADOR DE AGUA":[28,16,22,856],"DEFLECTOR DE PARAGOLPE INFERIOR":[60,31,39,600],"BRAZO DE ESCOBILLA TRASERO":[20,5,12,300]};
  function medidas(titulo) { const T = ' ' + sinT(titulo) + ' '; let best = null; for (const r in DIMS) if (T.includes(' ' + sinT(r) + ' ') && (!best || r.length > best.length)) best = r; const d = best ? DIMS[best] : [30, 25, 15, 1000];
    return [{ id: 'SELLER_PACKAGE_HEIGHT', value_name: d[0] + ' cm' }, { id: 'SELLER_PACKAGE_LENGTH', value_name: d[1] + ' cm' }, { id: 'SELLER_PACKAGE_WIDTH', value_name: d[2] + ' cm' }, { id: 'SELLER_PACKAGE_WEIGHT', value_name: Math.round(d[3]) + ' g' }] }
  const E = { hechos: 0, total: 0, ok: [], err: [], saltadas: [], corriendo: false, parar: false, ultimo: '' };
  const post = async (u, b) => { for (let t = 0; t < 5; t++) { try { const r = await fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); if (r.status >= 500 || r.status === 404) throw new Error('http ' + r.status); return await r.json() } catch (e) { await new Promise(z => setTimeout(z, 8000 * (t + 1))) } } return { error: 'sin respuesta' } };
  const ml = async (cu, p) => { const j = await post('/api/pub/ml', { cuenta: cu, paths: [p] }); const o = (j.out || [])[0] || {}; if (o.error) throw new Error(o.error); return o.r };
  const sinT = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const M = { MARA: 1.0, EXPRESS: 1.004, MARCOS: .997, DARIO: 1.003, ANTO: .998, JORGE: 1.002 };
  const den = (cu, P) => 1 - .143 - (P ? .05 : 0) - .04 - .05 - (cu === 'MARCOS' || cu === 'DARIO' ? .18 : .17);
  const EXTRA = ['Nuevo', 'Primera Calidad', 'Excelente Calidad', 'Repuesto Nuevo', 'Alta Calidad', 'Con Garantia', 'Calidad Premium', 'Nueva Linea'];
  function titulos(T, n, evitar) {   // variantes que no cortan el título original: solo se suma una palabra si entra en 60
    const out = [], usados = new Set((evitar || []).map(sinT)); T = T.replace(/\s+/g, ' ').trim();
    const corto = T.replace(/\b(De|Del|Para|Con)\b\s*/g, '').replace(/\s+/g, ' ').trim();
    const cand = [T];
    for (const base of [T, corto]) for (const x of EXTRA) { if ((base + ' ' + x).length <= 60) cand.push(base + ' ' + x); if ((x + ' ' + base).length <= 60) cand.push(x + ' ' + base) }
    cand.push(corto);
    for (const c of cand) { if (out.length >= n) break; const k = sinT(c); if (!usados.has(k)) { usados.add(k); out.push(c) } }
    let m = 2; while (out.length < n) { const c = (T.length <= 57 ? T : corto.slice(0, 57)) + ' ' + String(m++).padStart(2, '0'); if (!usados.has(sinT(c))) { usados.add(sinT(c)); out.push(c) } }
    return out;
  }
  const COL = [['#ffd400', '#111'], ['#d7191c', '#fff'], ['#0a7d32', '#fff'], ['#1446d8', '#fff']];
  const cacheImg = new Map(), cacheFoto = new Map();
  function cargar(picId) { if (cacheImg.has(picId)) return cacheImg.get(picId);
    const src = /^https?:/.test(picId) ? '/api/pub/proxy?u=' + encodeURIComponent(picId) : '/api/fotosml/mini?id=' + encodeURIComponent(picId) + '&t=O';
    const p = new Promise((ok, er) => { const i = new Image(); const to = setTimeout(() => { i.src = ''; er(new Error('tiempo foto ' + picId)) }, 20000); i.onload = () => { clearTimeout(to); ok(i) }; i.onerror = () => { clearTimeout(to); er(new Error('foto ' + picId)) }; i.src = src }); cacheImg.set(picId, p); return p }
  function analizar(img) {   // cuánto fondo blanco tiene y dónde está el producto
    const c = document.createElement('canvas'), W = 120, H = Math.round(120 * img.height / img.width); c.width = W; c.height = H; const g = c.getContext('2d'); g.drawImage(img, 0, 0, W, H);
    const d = g.getImageData(0, 0, W, H).data; let bl = 0, x0 = W, y0 = H, x1 = 0, y1 = 0, sat = 0, nb = 0, az = 0; const bw_ = W * .15, bh_ = H * .15;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = (y * W + x) * 4; const w = d[k] > 235 && d[k + 1] > 235 && d[k + 2] > 235; if (w) bl++; else { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
      if (d[k + 2] > d[k] + 45 && d[k + 2] > d[k + 1] + 20) az++;
      if (x < bw_ || x > W - bw_ || y < bh_ || y > H - bh_) { nb++; if (Math.max(d[k], d[k + 1], d[k + 2]) - Math.min(d[k], d[k + 1], d[k + 2]) > 60) sat++ } }
    const s = img.width / W; return { blanco: bl / (W * H), marco: Math.max(sat / nb, az / (W * H) > .008 ? 1 : 0), box: x1 > x0 ? [x0 * s, y0 * s, (x1 - x0 + 1) * s, (y1 - y0 + 1) * s] : [0, 0, img.width, img.height] } }
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath() };
  function texto(g, t, x, y, maxW, peso, tam) { let f = tam; do { g.font = peso + ' ' + f + 'px Arial, sans-serif'; f -= 2 } while (g.measureText(t).width > maxW && f > 18); g.fillText(t, x, y) }
  function dibujar(g, img, box, x, y, w, h, zoom) {   // el producto centrado en el rectángulo, con zoom sobre su caja
    let [bx, by, bw, bh] = box; const pad = .06; bx -= bw * pad; by -= bh * pad; bw *= 1 + 2 * pad; bh *= 1 + 2 * pad;
    const s = Math.min(w / bw, h / bh) * zoom; const dw = bw * s, dh = bh * s; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.drawImage(img, bx, by, bw, bh, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh); g.restore() }
  function detalles(img, box) {   // las dos zonas del producto con más "cosas" (menos fondo), en cuadrados para ampliar
    const [bx, by, bw, bh] = box; const lado = Math.max(Math.min(bw, bh) * .45, Math.max(bw, bh) * .22);
    const c = document.createElement('canvas'), N = 5; c.width = c.height = 100; const g = c.getContext('2d'); g.drawImage(img, bx, by, bw, bh, 0, 0, 100, 100); const d = g.getImageData(0, 0, 100, 100).data;
    const cel = []; for (let gy = 0; gy < N; gy++) for (let gx = 0; gx < N; gx++) { let n = 0; for (let y = gy * 20; y < gy * 20 + 20; y++) for (let x = gx * 20; x < gx * 20 + 20; x++) { const k = (y * 100 + x) * 4; if (!(d[k] > 235 && d[k + 1] > 235 && d[k + 2] > 235)) n++ } cel.push([n, gx, gy]) }
    cel.sort((a, b) => b[0] - a[0]); const out = [];
    for (const [, gx, gy] of cel) { if (out.length && Math.abs(out[0][3] - gx) + Math.abs(out[0][4] - gy) < 2) continue; const cx = bx + (gx + .5) / N * bw, cy = by + (gy + .5) / N * bh;
      out.push([Math.max(0, cx - lado / 2), Math.max(0, cy - lado / 2), lado, gx, gy]); if (out.length === 2) break }
    while (out.length < 2) out.push([bx, by, lado]); return out }
  const PLACAS = cu => ['ubicacion', 'vendemos', 'logo'].map(n => 'https://yeqzkqcoahrhpcmoyzwr.supabase.co/storage/v1/object/public/publico/ml/placas2/' + cu + '__' + n + '.jpg');
  const cacheLimp = new Map();
  // huellas de las placas de TODAS las cuentas (ubicación, vendemos, logo): una foto de la publicación que se parece a una placa no es del producto
  function huella(img) { const c = document.createElement('canvas'); c.width = 17; c.height = 16; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 17, 16);
    const k = Math.min(17 / img.width, 16 / img.height), w = img.width * k, h = img.height * k; g.drawImage(img, (17 - w) / 2, (16 - h) / 2, w, h); const d = g.getImageData(0, 0, 17, 16).data, L = [];
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const a = (y * 17 + x) * 4, b = a + 4; L.push((d[a] + d[a + 1] + d[a + 2]) > (d[b] + d[b + 1] + d[b + 2]) ? 1 : 0) } return L }
  let HPL = null;
  function huellasPlacas() { if (HPL) return HPL; HPL = (async () => { const out = []; for (const cu of Object.keys(M)) for (const n of ['ubicacion', 'vendemos', 'logo']) for (const dir of ['placas2', 'placas']) {
      try { out.push(huella(await cargar('https://yeqzkqcoahrhpcmoyzwr.supabase.co/storage/v1/object/public/publico/ml/' + dir + '/' + cu + '__' + n + '.jpg'))) } catch (e) { } } return out })(); return HPL }
  async function esPlaca(img) { const H = await huellasPlacas(), h = huella(img); for (const q of H) { let dif = 0; for (let i = 0; i < 256; i++) if (q[i] !== h[i]) dif++; if (dif < 60) return true } return false }
  function colores(img) {   // logos y placas: pocos colores muy saturados o texto; el producto sobre blanco tiene grises/gradientes
    const c = document.createElement('canvas'); c.width = c.height = 60; const g = c.getContext('2d'); g.drawImage(img, 0, 0, 60, 60); const d = g.getImageData(0, 0, 60, 60).data; let sat = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) { const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]); if (mx > 235 && mn > 235) continue; n++; if (mx - mn > 120) sat++ } return n ? sat / n : 0 }
  async function esProducto(img) { const a = analizar(img); if (!(a.marco < .04 && a.blanco > .2)) return false; if (await esPlaca(img)) return false; if (colores(img) > .45) return false; return true }
  // fotos del catálogo de autochap.com.ar (Supabase: fotos propias editadas + proveedor), por código
  const SBP = 'https://yeqzkqcoahrhpcmoyzwr.supabase.co/storage/v1/object/public/publico/';
  const urlFoto = ([p, t]) => p === 5 ? t : p === 4 ? SBP + 'fp/' + t.split('/').map(encodeURIComponent).join('/') + '.webp' : p === 0 ? 'https://s3.amazonaws.com/distribuidoradm/' + t + '.jpg' : p === 3 ? 'https://www.autopartesotero.com.ar/imagenes/' + encodeURIComponent(t) + '.jpg' : 'https://cromosol-catalog-images.s3-us-west-2.amazonaws.com/GrupoCromosol/' + t + '.JPG';
  let WEB = null;
  function webCat() { if (WEB) return WEB; WEB = (async () => { const [D, map] = await Promise.all([fetch('/api/pub/proxy?u=' + encodeURIComponent(SBP + 'catalogo.json')).then(r => r.json()), fetch('/cod_ac.json').then(r => r.json())]);
    return { D, map, ix: new Map(D.ids.map((n, i) => [n, i])) } })(); return WEB }
  const cacheWeb = new Map();
  async function fotosWeb(cod) { const K = String(cod || '').trim().toUpperCase(); if (cacheWeb.has(K)) return cacheWeb.get(K); let out = [];
    // fotos de la PC de Daniel ya sin marca de agua (Supabase ml/pc/): DM__01.001.012__1_jpg.jpg, OTERO__...
    { const base = /^\d\d\/\d{3}\/\d{3}$/.test(K) ? 'DM__' + K.replace(/\//g, '.') : /^\d{5,}-?[A-Z]*$/.test(K) ? 'OTERO__' + K : null;
      if (base) for (let n = 1; n <= 5 && out.length < 6; n++) for (const ext of ['jpg', 'png']) { const u = SBP + 'ml/pc/' + base + '__' + n + '_' + ext + '.jpg'; try { await cargar(u); out.push(u); break } catch (e) { } } }
    try { const { D, map, ix } = await webCat(); const id = map[K]; const i = id ? ix.get(parseInt(String(id).slice(2), 10)) : null;
      if (i != null) { const L = []; for (const g of D.G[i] || []) for (const x of g) { L.push(urlFoto(x)); if (x[0] === 0) for (let n = 1; n <= 4; n++) L.push('https://s3.amazonaws.com/distribuidoradm/' + x[1] + '-' + n + '.jpg'); if (x[0] === 3) for (let n = 1; n <= 3; n++) L.push('https://www.autopartesotero.com.ar/imagenes/' + encodeURIComponent(x[1]) + '-' + n + '.jpg') }
        for (const u of [...new Set(L)].filter(u => !/distribuidoradm/.test(u))) { try { await cargar(u); out.push(u) } catch (e) { } if (out.length >= 7) break } } } catch (e) { }
    if (!out.length) { let L = []; try { FEX = FEX || fetch('/cod_fotos.json').then(r => r.json()); L = (await FEX)[K] || [] } catch (e) { }
      L = L.filter(u => !/distribuidoradm/.test(u));
      for (const u of [...new Set(L)]) { try { await cargar(u); out.push(u) } catch (e) { } if (out.length >= 7) break } }
    cacheWeb.set(K, out); return out }
  let FEX = null;
  const cacheSub = new Map();
  async function subirWeb(u, tag) { if (cacheSub.has(u)) return cacheSub.get(u); const im = await cargar(u); const c = document.createElement('canvas'); c.width = c.height = 1200; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1200, 1200);
    const k = Math.min(1140 / im.width, 1140 / im.height); g.drawImage(im, (1200 - im.width * k) / 2, (1200 - im.height * k) / 2, im.width * k, im.height * k);
    const url = await FOTOSML.subir(c, 'WEB_' + u.replace(/^https?:\/\/[^/]+\//, '').replace(/[^A-Za-z0-9]/g, '').slice(-40)); cacheSub.set(u, url); return url }
  async function fotosProducto(web, pics, i) {   // fotos 2..n: primero las de la web (subidas en 1200), después las limpias de la publicación
    const out = []; for (const u of web.slice(0, 5)) { try { out.push({ source: await subirWeb(u) }) } catch (e) { } }
    if (out.length < 3) { const limp = await limpiasML(pics); const rot = limp.length ? limp.slice(i % limp.length).concat(limp.slice(0, i % limp.length)) : []; for (const id of rot.slice(0, 6 - out.length)) out.push({ id }) }
    return out }
  // placa de datos con los colores y el modelo de cada cuenta (la misma de la carga DM): nombre, chips (lado, eléctrico...), vehículo y años
  function datosTitulo(T) {
    let W = String(T || '').replace(/\s+/g, ' ').trim(); for (const x of EXTRA) { W = W.replace(new RegExp('^' + x + '\\s+', 'i'), '').replace(new RegExp('\\s+' + x + '$', 'i'), '') } W = W.replace(/\s+\d{2}$/, ''); const low = sinT(W);
    let mk = null, pos = 1e9; return (async () => { let MK = []; try { MK = (await webCat()).D.MK || [] } catch (e) { }
      for (const m of MK.concat(['Vw', 'Volkswagen', 'Chevrolet', 'Ford', 'Fiat', 'Renault', 'Peugeot', 'Citroen', 'Toyota', 'Honda', 'Nissan', 'Mercedes Benz', 'Dodge', 'Jeep', 'Hyundai', 'Kia', 'Suzuki', 'Chrysler', 'Ram', 'Audi', 'Bmw', 'Volvo', 'Iveco', 'Scania', 'Mitsubishi', 'Chery', 'Jac', 'Dfsk'])) {
        const r = new RegExp('(^|\\s)' + sinT(m).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(\\s|$)'); const k = low.search(r); if (k >= 0 && k < pos) { pos = k + (low[k] === ' ' ? 1 : 0); mk = m } }
      const words = W.split(' '); let cut = words.length; if (mk) { let acc = 0; for (let i = 0; i < words.length; i++) { if (acc >= pos) { cut = i; break } acc += words[i].length + 1 } }
      let prod = words.slice(0, Math.max(1, cut)).filter(w => !/^(de|del|para|nuevo|nueva)$/i.test(w));
      if (!mk) { let best = ''; for (const r in DIMS) if ((' ' + low + ' ').startsWith(' ' + sinT(r) + ' ') && r.length > best.length) best = r; const n = best ? best.split(' ').length : 2; prod = words.slice(0, n).filter(w => !/^(de|del|para)$/i.test(w)); cut = n; mk = '·' }
      const t1 = prod[0] || 'Repuesto', t2 = prod.slice(1, 3).join(' ');
      const resto = words.slice(cut); const veh = []; for (const w of resto) { if (/\d{2,4}/.test(w) && veh.length) break; if (/^(al|a|y|del|de)$/i.test(w) && veh.length) break; veh.push(w); if (veh.length >= 4) break }
      const Y = [...W.matchAll(/(?<![\d/])(19\d\d|20\d\d|\d\d)(?![\d])/g)].map(m => { let n = +m[1]; if (n < 100) n += n > 40 ? 1900 : 2000; return n }).filter(n => n >= 1950 && n <= 2030);
      const anios = Y.length ? (Y.length === 1 || /en adelante|\/\s*$/.test(low) ? Y[0] + ' en adelante' : Math.min(...Y) + ' a ' + Math.max(...Y)) : '';
      const chips = []; if (/electric/.test(low)) chips.push({ t: 'Comando\neléctrico', fuerte: true }); else if (/manual/.test(low)) chips.push({ t: 'Manual', fuerte: true });
      if (/derech|acompan/.test(low)) chips.push({ t: 'Lado\nderecho', fuerte: false }); else if (/izquierd|conductor/.test(low)) chips.push({ t: 'Lado\nizquierdo', fuerte: false });
      if (!chips.length) chips.push({ t: 'Entrega\ninmediata', fuerte: true });
      return { t1: t1.charAt(0).toUpperCase() + t1.slice(1), t2, chips, marca: veh.join(' '), anios, delantero: !/traser/.test(low) } })() }
  async function placaDatos(cu, titulo, foto) {
    const d = Object.assign(await datosTitulo(titulo), { cuenta: cu }); const u = /^https?:/.test(foto) ? foto : 'https://http2.mlstatic.com/D_' + foto + '-O.jpg';
    return await FOTOSML.subir(await FOTOSML.info(u, null, d), 'INF_' + cu + '_' + String(foto).replace(/^https?:\/\/[^/]+\//, '').replace(/[^A-Za-z0-9]/g, '').slice(-30)) }
  async function placaLado(cu, titulo) {   // solo si el título dice el lado
    const low = sinT(titulo); let L = /derech|acompan/.test(low) ? 'D' : /izquierd|conductor/.test(low) ? 'I' : null; if (/\bjuego\b|\bpar\b|izquierd.*derech|derech.*izquierd|ambos lados/.test(low)) L = null;
    const pieza = FOTOSML.piezaDe(low); if (!L && !pieza) return null;
    const dl = /delanter/.test(low), tr = /traser/.test(low);
    const pos = /levanta|manija|cerradura|puerta|bisagra/.test(low) ? 'PUERTA' + (dl ? ' DELANTERA' : tr ? ' TRASERA' : '') : dl ? 'DELANTERO' : tr ? 'TRASERO' : '';
    const d = await datosTitulo(titulo);
    return await FOTOSML.subir(await FOTOSML.lado({ cuenta: cu, lado: L, pos, pieza, trasera: tr, prod: (d.t1 + ' ' + d.t2).trim() }), 'LADO_' + cu + '_' + L + '_' + (pieza || '') + (tr ? 't' : '') + '_' + sinT(pos + d.t1 + d.t2).replace(/[^a-z0-9]/g, '').slice(0, 40)) }
  async function limpiasML(pics) {   // fotos de la publicación que son del producto (fondo blanco, sin marco de color)
    const k = pics.join(','); if (cacheLimp.has(k)) return cacheLimp.get(k); const out = [];
    for (const id of pics.slice(0, 10)) { try { if (await esProducto(await cargar(id))) out.push(id) } catch (e) { } }
    cacheLimp.set(k, out); return out }
  async function portada(pics, i, titulo, raw, web) {
    const k = pics.join(',') + '|' + (web || []).length + '|' + i; if (cacheFoto.has(k)) return cacheFoto.get(k);
    // fotos del producto limpias: primero las del proveedor (DM / Otero), después las de la publicación sin marco ni placas
    const info = []; for (const id of (web || []).slice(0, 4)) { try { const im = await cargar(id); info.push({ id, im, ...analizar(im) }) } catch (e) { } }
    if (!info.length) for (const id of [...(raw || []).slice(0, 3), ...pics.slice(0, 8)]) { try { const im = await cargar(id); if (await esProducto(im)) info.push({ id, im, ...analizar(im) }) } catch (e) { } }
    if (!info.length) throw new Error('sin fotos limpias del producto');
    if (!info.length) throw new Error('sin fotos');
    const L = info;
    const F = L[i % L.length], F2 = L[(i + 1) % L.length];
    const c = document.createElement('canvas'); c.width = c.height = 1200; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1200, 1200);
    const [bg, fg] = COL[i % COL.length]; const estilo = i % 4; g.textAlign = 'center'; g.textBaseline = 'middle';
    const prod = String(titulo || '').split(' ').slice(0, 4).join(' ');
    if (estilo === 0) {   // producto grande + franja inferior
      dibujar(g, F.im, F.box, 40, 40, 1120, 1000, 1);
      g.fillStyle = bg; g.fillRect(0, 1060, 1200, 140); g.fillStyle = fg; texto(g, 'EN STOCK · ENTREGA INMEDIATA', 600, 1132, 1100, '900', 66);
    } else if (estilo === 1) {   // zoom al producto + cinta en diagonal
      dibujar(g, F.im, F.box, 0, 0, 1200, 1200, 1.28);
      g.save(); g.translate(1200, 0); g.rotate(Math.PI / 4); g.fillStyle = bg; g.fillRect(-380, 170, 760, 120); g.fillStyle = fg; texto(g, 'EN STOCK', 0, 232, 560, '900', 74); g.restore();
      g.fillStyle = 'rgba(0,0,0,.78)'; rr(g, 40, 1060, 760, 100, 50); g.fill(); g.fillStyle = '#fff'; texto(g, 'ENTREGA INMEDIATA', 420, 1112, 700, '800', 54);
    } else if (estilo === 2) {   // producto + dos detalles ampliados
      g.fillStyle = bg; g.fillRect(0, 0, 1200, 120); g.fillStyle = fg; texto(g, 'ENTREGA INMEDIATA · EN STOCK', 600, 62, 1120, '900', 62);
      dibujar(g, F.im, F.box, 30, 150, 800, 1020, 1);
      const det = detalles(F.im, F.box);
      det.forEach(([dx, dy, lado], n) => { const cx = 1015, cy = 390 + n * 450, R = 170; g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 2 * Math.PI); g.clip(); g.fillStyle = '#fff'; g.fillRect(cx - R, cy - R, 2 * R, 2 * R);
        g.drawImage(F.im, dx, dy, lado, lado, cx - R, cy - R, 2 * R, 2 * R); g.restore(); g.lineWidth = 12; g.strokeStyle = bg; g.beginPath(); g.arc(cx, cy, R, 0, 2 * Math.PI); g.stroke() });
      g.fillStyle = '#333'; texto(g, 'Detalles', 1015, 1110, 300, '700', 44);
    } else {   // marco de color + tarjeta blanca con el producto (y una segunda vista chica si hay)
      g.fillStyle = bg; g.fillRect(0, 0, 1200, 1200); g.fillStyle = fg; texto(g, 'EN STOCK', 600, 100, 1100, '900', 110);
      g.fillStyle = '#fff'; rr(g, 60, 190, 1080, 860, 36); g.fill(); dibujar(g, F.im, F.box, 90, 220, 1020, 800, 1);
      if (F2 !== F) { g.fillStyle = '#fff'; rr(g, 860, 760, 250, 250, 24); g.fill(); g.lineWidth = 6; g.strokeStyle = bg; g.stroke(); dibujar(g, F2.im, F2.box, 870, 770, 230, 230, 1) }
      g.fillStyle = fg; texto(g, 'Entrega inmediata · ' + prod, 600, 1120, 1100, '800', 52);
    }
    const url = await FOTOSML.subir(c, 'STK_' + String(F.id).replace(/^https?:\/\/[^/]+\//, '').replace(/[^A-Za-z0-9]/g, '').slice(-40) + '_' + i); cacheFoto.set(k, url); return url;
  }
  const feeCache = new Map();
  async function precioPro(U, cu, cat) {   // U = costo final + envío; busca el precio que deja el mismo margen con la comisión Premium
    const Q = cu === 'MARCOS' || cu === 'DARIO' ? .18 : .17; let P = U / (1 - .22 - .04 - .05 - Q);
    for (let n = 0; n < 4; n++) { const k = cat + '|' + Math.round(P / 5000); let pct = feeCache.get(k);
      if (pct == null) { try { const r = await ml(cu, '/sites/MLA/listing_prices?price=' + Math.round(P) + '&listing_type_id=gold_pro&category_id=' + cat); const o = Array.isArray(r) ? r[0] : r; pct = (o.sale_fee_amount || 0) / Math.round(P) } catch (e) { pct = .22 } feeCache.set(k, pct) }
      P = U / (1 - pct - .04 - .05 - Q) }
    return Math.round(P * (M[cu] || 1)) }
  function limpiarDesc(d) {   // saca datos de contacto y links que Mercado Libre no deja publicar
    return String(d || '').split('\n').filter(l => !/(whats|wsp|wpp|tel[eé]f|celular|@|www\.|https?:|\.com|instagram|facebook|\b\d{8,}\b|\d{2,4}-\d{3,4}-\d{4})/i.test(l)).join('\n').replace(/\n{3,}/g, '\n\n') }
  async function plantilla(t) {
    for (const [cu, id] of t.tpl) {
      try { const it = await ml(cu, '/items/' + id); if (!it || !it.id || it.deleted || (it.sub_status || []).includes('deleted') || !['active', 'paused'].includes(it.status)) continue;
        let desc = ''; try { desc = (await ml(cu, '/items/' + id + '/description')).plain_text || '' } catch (e) { }
        const ca = await ml(cu, '/categories/' + it.category_id + '/attributes'); return { cu, it, desc, ca } } catch (e) { }
    }
    return null;
  }
  function armarAttrs(it, ca, cod) {   // atributos válidos de la plantilla + medidas del paquete + IVA/arancel + condición + marca/modelo
    const okA = new Map(ca.map(a => [a.id, a]));
    const attrs = (it.attributes || []).filter(a => okA.has(a.id) && !(okA.get(a.id).tags || {}).read_only && (a.value_id || a.value_name))
      .map(a => { const d = okA.get(a.id), vs = d.values || []; if (a.value_id && vs.some(v => v.id === a.value_id)) return { id: a.id, value_id: a.value_id };
        if (vs.length && d.value_type === 'list') { const v = vs.find(v => sinT(v.name) === sinT(a.value_name)); return v ? { id: a.id, value_id: v.id } : null } return { id: a.id, value_name: a.value_name } }).filter(Boolean);
    for (const x of medidas(it.title)) if (!attrs.some(a => a.id === x.id)) attrs.push(x);
    for (const [aid, nom] of [['VALUE_ADDED_TAX', '21 %'], ['IMPORT_DUTY', '0 %']]) { const d = okA.get(aid); if (d && !attrs.some(a => a.id === aid)) { const v = (d.values || []).find(v => v.name === nom); if (v) attrs.push({ id: aid, value_id: v.id }) } }
    if (okA.has('ITEM_CONDITION') && !attrs.some(a => a.id === 'ITEM_CONDITION')) { const v = (okA.get('ITEM_CONDITION').values || []).find(v => /nuevo/i.test(v.name)); if (v) attrs.push({ id: 'ITEM_CONDITION', value_id: v.id }) }
    for (let k = attrs.length - 1; k >= 0; k--) if (!attrs[k].value_id && !/[A-Za-z0-9]/.test(String(attrs[k].value_name || ''))) attrs.splice(k, 1);   // vacíos o solo signos (".")
    { const b = attrs.find(a => a.id === 'BRAND'); if (b && !b.value_id && (/^\d+$/.test(String(b.value_name).trim()) || String(b.value_name).trim().length < 2)) b.value_name = 'Genérica';
      if (okA.has('MODEL') && ((okA.get('MODEL').tags || {}).required || (okA.get('MODEL').tags || {}).conditional_required) && !attrs.some(a => a.id === 'MODEL')) attrs.push({ id: 'MODEL', value_name: cod }) }
    return attrs }
  async function una(t) {
    const P = await plantilla(t); if (!P) { E.saltadas.push([t.cu, t.cod, 'no hay publicación del código para copiar']); return }
    const { it, desc, ca } = P; if ((it.variations || []).length) { E.saltadas.push([t.cu, t.cod, 'la plantilla tiene variantes']); return }
    const attrs = armarAttrs(it, ca, t.cod);
    const Tbase = String(it.title || it.family_name || '').replace(/(?<!\d)\.|\.(?!\d)/g, ' ').replace(/\s+/g, ' ').trim();   // ML no acepta puntos sueltos en el título
    const tits = titulos(Tbase, t.n, t.evitar);
    const P0 = (it.tags || []).includes('pcj-co-funded'); const U = it.price / (M[P.cu] || 1) * den(P.cu, P0);
    const pics = (it.pictures || []).slice(0, 10).map(p => p.id);
    { const pr0 = Math.round(U / den(t.cu, false) * (M[t.cu] || 1)); let cost = null;
      try { const j = await post('/api/costos/codigos', { codigos: [t.cod] }); const L = (j.costos || {})[t.cod] || []; const e = L.find(x => x.p === t.p) || L.sort((a, b) => a.cost - b.cost)[0]; cost = e ? e.cost : null } catch (e) { }
      const esp = cost ? (cost + 10890 + (cost < 33000 ? 3320 : 0)) / den(t.cu, false) : null;
      if (!cost) { E.saltadas.push([t.cu, t.cod, 'el código ya no existe en ningún proveedor (re-codificar)']); return }
      const espMin = cost ? cost / den(t.cu, false) : null;   // sin envío (publicaciones con "acordar"/retiro)
      if ((esp && (pr0 > esp * 2.5 || pr0 < espMin * .6)) || (!esp && pr0 > 1500000)) { E.saltadas.push([t.cu, t.cod, 'precio raro en la plantilla: $' + pr0 + (esp ? ' (esperado ~$' + Math.round(esp) + ')' : ' sin costo')]); return } }
    for (let i = 0; i < t.n; i++) {
      if (E.parar) return; const tipo = ['C', 'CF', 'PR'][(i + (t.k0 || 0)) % 3]; const prem = tipo === 'CF';
      const web = await fotosWeb(t.cod);
      let main; try { main = await portada(pics, i + (t.k0 || 0), tits[i], t.raw, web) } catch (e) { E.err.push([t.cu, t.cod, 'foto: ' + e.message]); continue }
      const prodF = await fotosProducto(web, pics, i);
      let inf = []; try { const f0 = web[0] || (await limpiasML(pics))[0]; if (f0) inf = [{ source: await placaDatos(t.cu, tits[i], f0) }] } catch (e) { }
      try { const l = await placaLado(t.cu, tits[i]); if (l) inf.unshift({ source: l }) } catch (e) { }
      const item = { family_name: tits[i], category_id: it.category_id, price: tipo === 'PR' ? await precioPro(U, t.cu, it.category_id) : Math.round(U / den(t.cu, prem) * (M[t.cu] || 1)), currency_id: 'ARS', available_quantity: Math.max(1, Math.round(t.q || 1)),
        buying_mode: 'buy_it_now', condition: 'new', listing_type_id: tipo === 'PR' ? 'gold_pro' : 'gold_special', pictures: [{ source: main }, ...inf, ...prodF.slice(0, 9 - inf.length - 1), ...PLACAS(t.cu).map(source => ({ source }))], attributes: attrs,
        sale_terms: (it.sale_terms || []).filter(s => ['WARRANTY_TYPE', 'WARRANTY_TIME'].includes(s.id)).map(s => s.value_id ? { id: s.id, value_id: s.value_id } : { id: s.id, value_name: s.value_name }),
        shipping: { mode: 'me2', local_pick_up: t.cu !== 'ANTO', free_shipping: true } };
      if (prem) item.tags = ['pcj-co-funded'];
      let c = await post('/api/items/crear', { cuenta: t.cu, item, descripcion: desc, aplicar: true });
      if (!(c.id || (c.item && c.item.id)) && /Borr. o modific/i.test(String(c.error || ''))) c = await post('/api/items/crear', { cuenta: t.cu, item, descripcion: limpiarDesc(desc), aplicar: true });
      if (!(c.id || (c.item && c.item.id)) && /"Modelo"/.test(String(c.error || '')) && !item.attributes.some(a => a.id === 'MODEL')) { item.attributes.push({ id: 'MODEL', value_name: t.cod }); c = await post('/api/items/crear', { cuenta: t.cu, item, descripcion: limpiarDesc(desc), aplicar: true }) }
      if (!(c.id || (c.item && c.item.id)) && /universal/i.test(String(c.error || ''))) { item.attributes = item.attributes.filter(a => a.id !== 'GTIN' && a.id !== 'EMPTY_GTIN_REASON'); item.attributes.push({ id: 'EMPTY_GTIN_REASON', value_id: '17055160' }); c = await post('/api/items/crear', { cuenta: t.cu, item, descripcion: limpiarDesc(desc), aplicar: true }) }
      const id = c.id || (c.item && c.item.id);
      if (!id) { E.err.push([t.cu, t.cod, String(c.error || 'error').slice(0, 300)]); continue }
      try { await post('/api/compat/copiar', { items: [{ a: id, de: [it.id] }], aplicar: true }) } catch (e) { }
      try { await post('/api/listado/agregar', { hoja: t.cu, filas: [[id, 'not_available', 'No', 'MERCADO ENVIO', tits[i], tits[i], ...t.filas]] }) } catch (e) { }
      E.ok.push([t.cu, t.cod, id, tits[i], tipo]); E.ultimo = t.cu + ' ' + t.cod + ' ' + id;
      try { const k = 'stockpub_' + LISTA; const prev = JSON.parse(localStorage.getItem(k) || '[]'); prev.push(t.cu + '|' + t.cod + '|' + tipo + '|' + tits[i]); localStorage.setItem(k, JSON.stringify(prev)) } catch (e) { }
    }
  }
  let LISTA = '';
  // Corrige publicaciones de stock ya creadas: portada nueva + fotos limpias del producto + las 3 placas de SU cuenta; precio desde el costo si quedó raro
  const A = { hechos: 0, total: 0, ok: [], err: [], sinfoto: [], corriendo: false };
  async function costoDe(cod, prov) { try { const j = await post('/api/costos/codigos', { codigos: [cod] }); const L = (j.costos || {})[cod] || []; const e = L.find(x => x.p === prov) || L.sort((a, b) => a.cost - b.cost)[0]; return e ? e.cost : null } catch (e) { return null } }
  async function arreglarUna(x, TT) {
    const t = TT.get(x.cu + '|' + x.cod); if (!t) { A.err.push([x.id, 'sin tarea']); return }
    const it = await ml(x.cu, '/items/' + x.id); if (!it || !it.id) { A.err.push([x.id, 'no leo la publicación']); return }
    const P = await plantilla(t); const tp = P ? (P.it.pictures || []).slice(0, 10).map(p => p.id) : [];
    const pics = tp.length ? tp : ['x'].concat((it.pictures || []).slice(1).map(p => p.id));
    const i = Math.abs([...x.id].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7)) % 4;
    const web = await fotosWeb(x.cod);
    let main; try { main = await portada(pics, i, it.family_name || it.title, t.raw, web) } catch (e) { A.sinfoto.push([x.cu, x.cod, x.id]); return }
    let inf = []; try { const f0 = web[0] || (await limpiasML(pics))[0]; if (f0) inf = [{ source: await placaDatos(x.cu, it.family_name || it.title, f0) }] } catch (e) { }
    try { const l = await placaLado(x.cu, it.family_name || it.title); if (l) inf.unshift({ source: l }) } catch (e) { }
    const body = { pictures: [{ source: main }, ...inf, ...(await fotosProducto(web, pics, i)).slice(0, 9 - inf.length - 1), ...PLACAS(x.cu).map(source => ({ source }))] };
    if (it.price > 1500000) { const cost = await costoDe(t.cod, t.p); if (!cost) { A.err.push([x.id, 'precio raro y sin costo']); }
      else { const U = cost + 10890 + (cost < 33000 ? 3320 : 0); const cf = (it.tags || []).includes('pcj-co-funded'); body.price = it.listing_type_id === 'gold_pro' ? await precioPro(U, x.cu, it.category_id) : Math.round(U / den(x.cu, cf) * (M[x.cu] || 1)) } }
    const j = await post('/api/pub/item/put', { id: x.id, confirmar: true, body }); if (j.ok) A.ok.push([x.id, body.price || '']); else A.err.push([x.id, String(j.error || JSON.stringify(j)).slice(0, 200)]);
  }
  async function arreglar(items, lista) {
    A.corriendo = true; A.total = items.length; const TT = new Map((await (await fetch('/api/atributos/archivo?n=' + (lista || 'tareas_stock2'))).json()).map(t => [t.cu + '|' + t.cod, t]));
    try { for (const t of await (await fetch('/api/atributos/archivo?n=tareas_stock')).json()) if (!TT.has(t.cu + '|' + t.cod)) TT.set(t.cu + '|' + t.cod, t) } catch (e) { }
    const porCu = {}; for (const x of items) (porCu[x.cu] = porCu[x.cu] || []).push(x);
    await Promise.all(Object.values(porCu).map(async L => { for (const x of L) { if (E.parar) break; try { await Promise.race([arreglarUna(x, TT), new Promise((_, er) => setTimeout(() => er(new Error('tiempo')), 180000))]) } catch (e) { A.err.push([x.id, String(e.message || e).slice(0, 200)]) } A.hechos++ } }));
    A.corriendo = false }
  // Completa publicaciones existentes (vencidas recreadas): portada con la infografía de la cuenta, placa de la pieza/lado, fotos de la web, placas de la cuenta y descripción nueva.
  // Si el código ya no existe en ningún proveedor, la pausa y la anota para re-codificar.
  const C = { hechos: 0, total: 0, ok: [], pausadas: [], sinfoto: [], err: [], corriendo: false };
  // Publicación nueva confirmada desde el ASISTENTE (crear desde un código o copiar a otra cuenta):
  // copia atributos, descripción y compatibilidades de la plantilla; fotos: portada con la infografía de la cuenta, placa de lado/pieza,
  // fotos del producto y las 3 placas de la cuenta; el precio ya viene calculado por el servidor con la fórmula.
  async function crearAsis(j) {
    const it = await ml(j.plantilla.cu, '/items/' + j.plantilla.id); if (!it || !it.id) throw new Error('no pude leer la publicación modelo ' + j.plantilla.id);
    if ((it.variations || []).length) throw new Error('la publicación modelo tiene variantes');
    let desc = ''; try { desc = (await ml(j.plantilla.cu, '/items/' + it.id + '/description')).plain_text || '' } catch (e) { }
    const ca = await ml(j.cu, '/categories/' + it.category_id + '/attributes'); const attrs = armarAttrs(it, ca, j.cod);
    if (j.juego) {   // juego: lado "Ambos lados" y SKU con los dos códigos (el paquete es uno solo: las medidas no se duplican)
      for (const aid of ['SIDE_POSITION', 'SIDE']) { const def = ca.find(a => a.id === aid); if (!def) continue; const v = (def.values || []).find(v => /ambos/i.test(v.name)); const k = attrs.findIndex(a => a.id === aid); const nv = v ? { id: aid, value_id: v.id } : { id: aid, value_name: 'Ambos lados' }; if (k >= 0) attrs[k] = nv; else attrs.push(nv) }
      const k = attrs.findIndex(a => a.id === 'SELLER_SKU'); if (k >= 0) attrs.splice(k, 1); if (ca.some(a => a.id === 'SELLER_SKU')) attrs.push({ id: 'SELLER_SKU', value_name: j.juego.izq + '+' + j.juego.der }) }
    const tit = String(j.titulo || it.title || it.family_name || '').replace(/(?<!\d)\.|\.(?!\d)/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
    const cur = (it.pictures || []).slice(0, 10).map(p => p.id); const pics = [];
    if (j.juego) {   // portada con los DOS lados (en delanteras el izquierdo va a la derecha de la foto) y después fotos de UN SOLO lado
      const wi = await fotosWeb(j.juego.izq), wd = await fotosWeb(j.juego.der);
      if (!wi[0] || !wd[0]) throw new Error('faltan fotos de ' + (!wi[0] ? j.juego.izq : j.juego.der) + ' en el catálogo para armar la portada del juego');
      const d = Object.assign(await datosTitulo(tit), { cuenta: j.cu, delantero: j.delantero !== false });
      pics.push({ source: await FOTOSML.subir(await FOTOSML.info(wi[0], wd[0], d), 'JGA_' + j.cu + '_' + String(j.juego.izq).replace(/[^A-Za-z0-9]/g, '')) });
      try { const l = await placaLado(j.cu, tit); if (l) pics.push({ source: l }) } catch (e) { }
      pics.push(...(await fotosProducto(wi, [], 0)).slice(0, 9 - pics.length));
    } else {
      const web = await fotosWeb(j.cod.split(/[_+ ]/)[0]); const f0 = web[0] || (await limpiasML(cur))[0];
      if (f0) { try { pics.push({ source: await placaDatos(j.cu, tit, f0) }) } catch (e) { } }
      try { const l = await placaLado(j.cu, tit); if (l) pics.push({ source: l }) } catch (e) { }
      pics.push(...(await fotosProducto(web, cur, 0)).slice(0, 9 - pics.length));
    }
    pics.push(...PLACAS(j.cu).map(source => ({ source })));
    const item = { family_name: tit, category_id: it.category_id, price: j.precio, currency_id: 'ARS', available_quantity: Math.max(1, j.q || 1), buying_mode: 'buy_it_now', condition: 'new',
      listing_type_id: j.tipo === 'PR' ? 'gold_pro' : 'gold_special', pictures: pics.map(p => p.source && p.source.startsWith('/') ? { source: location.origin + p.source } : p), attributes: attrs,
      sale_terms: (it.sale_terms || []).filter(s => ['WARRANTY_TYPE', 'WARRANTY_TIME'].includes(s.id)).map(s => s.value_id ? { id: s.id, value_id: s.value_id } : { id: s.id, value_name: s.value_name }),
      shipping: { mode: 'me2', local_pick_up: j.cu !== 'ANTO', free_shipping: true } };
    if (j.tipo === 'CF') item.tags = ['pcj-co-funded'];
    if (j.descripcion) desc = j.descripcion;   // descripción con el formato de la cuenta (la arma el servidor)
    let c = await post('/api/items/crear', { cuenta: j.cu, item, descripcion: desc, aplicar: true });
    if (!(c.id || (c.item && c.item.id)) && /Borr. o modific/i.test(String(c.error || ''))) c = await post('/api/items/crear', { cuenta: j.cu, item, descripcion: limpiarDesc(desc), aplicar: true });
    if (!(c.id || (c.item && c.item.id)) && /"Modelo"/.test(String(c.error || '')) && !item.attributes.some(a => a.id === 'MODEL')) { item.attributes.push({ id: 'MODEL', value_name: j.cod }); c = await post('/api/items/crear', { cuenta: j.cu, item, descripcion: limpiarDesc(desc), aplicar: true }) }
    if (!(c.id || (c.item && c.item.id)) && /universal/i.test(String(c.error || ''))) { item.attributes = item.attributes.filter(a => a.id !== 'GTIN' && a.id !== 'EMPTY_GTIN_REASON'); item.attributes.push({ id: 'EMPTY_GTIN_REASON', value_id: '17055160' }); c = await post('/api/items/crear', { cuenta: j.cu, item, descripcion: limpiarDesc(desc), aplicar: true }) }
    const id = c.id || (c.item && c.item.id); if (!id) throw new Error(String(c.error || 'Mercado Libre no la aceptó').slice(0, 300));
    try { await post('/api/compat/copiar', { items: [{ a: id, de: [it.id] }], aplicar: true }) } catch (e) { }
    let listado = false; for (let k = 0; k < 3 && !listado; k++) { try { const r = await post('/api/listado/agregar', { hoja: j.cu, filas: [[id, 'not_available', 'No', 'MERCADO ENVIO', tit, tit, ...(j.filas || [])]] }); listado = !!(r && r.ok) } catch (e) { } if (!listado) await new Promise(r => setTimeout(r, 3000)) }
    return { id, titulo: tit, fotos: item.pictures.length, listado };
  }
  async function completarUna(id, x) {
    const it = await ml(x.cu, '/items/' + id); if (!it || !it.id) { C.err.push([id, 'no leo']); return } if (it.status === 'closed') { C.err.push([id, 'cerrada']); return }
    const cost = await costoDe(x.codcat, x.prov) || await costoDe(x.cod, x.prov);
    if (!cost) { if (it.status !== 'paused') await post('/api/pub/item/put', { id, confirmar: true, body: { status: 'paused' } }); C.pausadas.push([x.cu, id, x.cod, x.t]); return }
    const tit = it.title || it.family_name || x.t; const web = await fotosWeb(x.codcat); const cur = (it.pictures || []).map(p => p.id);
    let f0 = web[0] || (await limpiasML(cur))[0]; const pics = [];
    if (f0) { const d = Object.assign(await datosTitulo(tit), { cuenta: x.cu }); const u0 = /^https?:/.test(f0) ? f0 : 'https://http2.mlstatic.com/D_' + f0 + '-O.jpg';
      pics.push({ source: await FOTOSML.subir(await FOTOSML.info(u0, null, d), 'CMP_' + id + '_0') });
      try { const l = await placaLado(x.cu, tit); if (l) pics.push({ source: l }) } catch (e) { }
      pics.push(...(await fotosProducto(web, cur, 0)).slice(0, 9 - pics.length)); pics.push(...PLACAS(x.cu).map(source => ({ source })));
      const r = await post('/api/pub/item/put', { id, confirmar: true, body: { pictures: pics.map(p => p.source && p.source.startsWith('/') ? { source: location.origin + p.source } : p) } });
      if (!r.ok) C.err.push([id, 'fotos: ' + String(r.error || '').slice(0, 120)]) } else C.sinfoto.push([x.cu, id, x.cod, tit]);
    const dj = await post('/api/pub/item/texto', { id, descripcion: x.desc, confirmar: true }); if (!(dj && dj.descripcion === 'ok')) C.err.push([id, 'desc: ' + JSON.stringify(dj).slice(0, 120)]);
    C.ok.push(id) }
  async function completar(lista, desde) {
    C.corriendo = true; const J = await (await fetch('/' + (lista || 'completar.json') + '?' + Date.now())).json(); const ids = Object.keys(J).slice(desde || 0); C.total = ids.length;
    const porCu = {}; for (const id of ids) (porCu[J[id].cu] = porCu[J[id].cu] || []).push(id);
    await Promise.all(Object.values(porCu).map(async L => { for (const id of L) { if (E.parar) break; try { await Promise.race([completarUna(id, J[id]), new Promise((_, er) => setTimeout(() => er(new Error('tiempo')), 180000))]) } catch (e) { C.err.push([id, String(e.message || e).slice(0, 150)]) } C.hechos++ } }));
    C.corriendo = false }
  async function iniciar(lista, cuentas) {
    LISTA = lista; E.parar = false; E.corriendo = true;
    let hechos = new Set(); try { hechos = new Set(JSON.parse(localStorage.getItem('stockpub_' + LISTA) || '[]').map(x => x.split('|').slice(0, 2).join('|'))) } catch (e) { }
    const T = (await (await fetch('/api/atributos/archivo?n=' + lista)).json()).filter(t => !cuentas || cuentas.includes(t.cu)).filter(t => !hechos.has(t.cu + '|' + t.cod));
    E.total = T.length;
    const porCu = {}; for (const t of T) (porCu[t.cu] = porCu[t.cu] || []).push(t);
    await Promise.all(Object.values(porCu).map(async L => { for (const t of L) { if (E.parar) break; try { await una(t) } catch (e) { E.err.push([t.cu, t.cod, String(e.message || e).slice(0, 200)]) } E.hechos++ } }));
    E.corriendo = false;
  }
  return { E, A, C, crearAsis, completar, arreglar, fotosWeb, datosTitulo, placaDatos, placaLado, esProducto, cargar, iniciar, parar: () => { E.parar = true }, titulos, portada, precioPro };
})();
