// Pintar de rojo (o despintar) filas del Excel de stock en Google Drive, con una cuenta de servicio.
// Sin dependencias: JWT con crypto, ZIP con zlib. Solo toca el relleno de las celdas A..E de las filas pedidas.
'use strict';
const crypto = require('crypto');
const zlib = require('zlib');

// ---------- cuenta de servicio ----------
function saCred() {
  let raw = process.env.GOOGLE_SA_JSON || '';
  if (!raw) return null;
  raw = raw.trim();
  if (!raw.startsWith('{')) { try { raw = Buffer.from(raw, 'base64').toString('utf8') } catch (e) { return null } }
  try { const j = JSON.parse(raw); if (j.client_email && j.private_key) return j } catch (e) { }
  return null;
}
let _tok = null;
async function saToken() {
  if (_tok && _tok.exp > Date.now() + 60e3) return _tok.t;
  const c = saCred(); if (!c) throw new Error('Falta GOOGLE_SA_JSON en Render');
  const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: 'RS256', typ: 'JWT' });
  const body = b64({ iss: c.client_email, scope: 'https://www.googleapis.com/auth/drive', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
  const sig = crypto.sign('RSA-SHA256', Buffer.from(head + '.' + body), c.private_key).toString('base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + head + '.' + body + '.' + sig });
  const j = await r.json(); if (!j.access_token) throw new Error('Google no dio el token: ' + (j.error_description || j.error || r.status));
  _tok = { t: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
  return _tok.t;
}
async function driveMeta(id) {
  const t = await saToken();
  const r = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?fields=id,name,modifiedTime,capabilities(canEdit),lastModifyingUser(displayName,emailAddress)&supportsAllDrives=true`, { headers: { Authorization: 'Bearer ' + t } });
  const j = await r.json(); if (!r.ok) throw new Error('Drive: ' + ((j.error || {}).message || r.status)); return j;
}
async function driveBajar(id) {
  const t = await saToken();
  const r = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media&supportsAllDrives=true`, { headers: { Authorization: 'Bearer ' + t } });
  if (!r.ok) throw new Error('Drive (bajar): ' + r.status + ' ' + (await r.text()).slice(0, 200));
  return Buffer.from(await r.arrayBuffer());
}
async function driveSubir(id, buf) {
  const t = await saToken();
  const r = await fetch(`https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media&supportsAllDrives=true&fields=id,modifiedTime`, { method: 'PATCH', headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }, body: buf });
  const j = await r.json(); if (!r.ok) throw new Error('Drive (subir): ' + ((j.error || {}).message || r.status)); return j;
}

// ---------- ZIP ----------
const CRC = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c } return t })();
function crc32(b) { if (zlib.crc32) return zlib.crc32(b) >>> 0; let c = -1; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ -1) >>> 0 }
function zipLeer(buf) {
  let eocd = -1; for (let i = buf.length - 22; i >= 0 && i > buf.length - 22 - 65536; i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break }
  if (eocd < 0) throw new Error('xlsx inválido');
  const n = buf.readUInt16LE(eocd + 10); let p = buf.readUInt32LE(eocd + 16); const L = [];
  for (let i = 0; i < n; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('zip: directorio dañado');
    const e = { method: buf.readUInt16LE(p + 10), time: buf.readUInt16LE(p + 12), date: buf.readUInt16LE(p + 14), crc: buf.readUInt32LE(p + 16), csize: buf.readUInt32LE(p + 20), usize: buf.readUInt32LE(p + 24), flags: buf.readUInt16LE(p + 8) };
    const nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), lh = buf.readUInt32LE(p + 42);
    e.name = buf.toString('utf8', p + 46, p + 46 + nl);
    const lnl = buf.readUInt16LE(lh + 26), lxl = buf.readUInt16LE(lh + 28); const ds = lh + 30 + lnl + lxl;
    e.raw = buf.slice(ds, ds + e.csize);
    L.push(e); p += 46 + nl + xl + cl;
  }
  return L;
}
const zipDato = e => e.method === 0 ? e.raw : zlib.inflateRawSync(e.raw);
function zipEscribir(L) {
  const partes = [], cd = []; let off = 0;
  for (const e of L) {
    const nb = Buffer.from(e.name, 'utf8');
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(e.flags & 0x0800, 6); h.writeUInt16LE(e.method, 8); h.writeUInt16LE(e.time, 10); h.writeUInt16LE(e.date, 12);
    h.writeUInt32LE(e.crc, 14); h.writeUInt32LE(e.raw.length, 18); h.writeUInt32LE(e.usize, 22); h.writeUInt16LE(nb.length, 26); h.writeUInt16LE(0, 28);
    partes.push(h, nb, e.raw);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(e.flags & 0x0800, 8); c.writeUInt16LE(e.method, 10); c.writeUInt16LE(e.time, 12); c.writeUInt16LE(e.date, 14);
    c.writeUInt32LE(e.crc, 16); c.writeUInt32LE(e.raw.length, 20); c.writeUInt32LE(e.usize, 24); c.writeUInt16LE(nb.length, 28); c.writeUInt32LE(off, 42);
    cd.push(c, nb); off += 30 + nb.length + e.raw.length;
  }
  const cdb = Buffer.concat(cd); const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(L.length, 8); end.writeUInt16LE(L.length, 10); end.writeUInt32LE(cdb.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...partes, cdb, end]);
}
function zipPoner(e, txt) { const d = Buffer.from(txt, 'utf8'); e.raw = zlib.deflateRawSync(d); e.method = 8; e.crc = crc32(d); e.usize = d.length; e.flags = e.flags & 0x0800 }

// ---------- pintar ----------
// ops: [{ hoja, fila, accion: 'rojo' | 'quitar' }]. Devuelve el xlsx nuevo.
function pintarXlsx(buf, ops, RED) {
  const L = zipLeer(buf); const E = n => L.find(e => e.name === n);
  const wb = zipDato(E('xl/workbook.xml')).toString('utf8'), rels = zipDato(E('xl/_rels/workbook.xml.rels')).toString('utf8');
  const rid = {}; { let m; const re = /<Relationship\b[^>]*>/g; while ((m = re.exec(rels))) { const i = (m[0].match(/Id="([^"]+)"/) || [])[1], t = (m[0].match(/Target="([^"]+)"/) || [])[1]; if (i && t) rid[i] = t } }
  const hojaArch = {}; { let m; const re = /<sheet\b[^>]*>/g; while ((m = re.exec(wb))) { const nm = (m[0].match(/name="([^"]*)"/) || [])[1], r = (m[0].match(/r:id="([^"]*)"/) || [])[1]; let t = rid[r]; if (nm && t) { t = t.startsWith('/') ? t.slice(1) : (t.startsWith('xl/') ? t : 'xl/' + t); hojaArch[nm] = t } } }
  const stE = E('xl/styles.xml'); let st = zipDato(stE).toString('utf8');
  // relleno rojo
  const fillsM = st.match(/<fills\b[^>]*>([\s\S]*?)<\/fills>/); if (!fillsM) throw new Error('styles sin <fills>');
  const fills = fillsM[1].match(/<fill\b[^>]*\/>|<fill\b[^>]*>[\s\S]*?<\/fill>/g) || [];
  let rojo = fills.findIndex(f => new RegExp('fgColor[^>]*rgb="' + RED + '"', 'i').test(f) && /solid/.test(f));
  if (rojo < 0) { fills.push(`<fill><patternFill patternType="solid"><fgColor rgb="${RED}"/><bgColor indexed="64"/></patternFill></fill>`); rojo = fills.length - 1 }
  { const nf = `<fills count="${fills.length}">` + fills.join('') + '</fills>'; st = st.replace(fillsM[0], () => nf) }
  const xfsM = st.match(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/); if (!xfsM) throw new Error('styles sin <cellXfs>');
  const xfs = xfsM[1].match(/<xf\b[^>]*\/>|<xf\b[^>]*>[\s\S]*?<\/xf>/g) || [];
  const cache = {};
  const estilo = (s, fill) => { const k = s + '|' + fill; if (cache[k] != null) return cache[k];
    let x = xfs[s] || xfs[0] || '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>';
    x = /fillId="\d+"/.test(x) ? x.replace(/fillId="\d+"/, `fillId="${fill}"`) : x.replace(/^<xf\b/, `<xf fillId="${fill}"`);
    x = /applyFill="\d"/.test(x) ? x.replace(/applyFill="\d"/, 'applyFill="1"') : x.replace(/^<xf\b/, '<xf applyFill="1"');
    const ya = xfs.indexOf(x); if (ya >= 0) return (cache[k] = ya);
    xfs.push(x); return (cache[k] = xfs.length - 1) };
  const porHoja = {}; for (const o of ops) (porHoja[o.hoja] = porHoja[o.hoja] || []).push(o);
  for (const h in porHoja) {
    const f = hojaArch[h]; const e = f && E(f); if (!e) throw new Error('No encontré la hoja ' + h);
    let xml = zipDato(e).toString('utf8');
    for (const o of porHoja[h]) {
      if (o.accion === 'cantidad') {   // cambiar la cantidad (columna B) de la fila, sin pintar
        const rr = new RegExp('<row\\b[^>]*\\br="' + o.fila + '"[^>]*>([\\s\\S]*?)</row>'); const rm = xml.match(rr); if (!rm) { o.error = 'fila no encontrada'; continue }
        const cr = new RegExp('<c\\b([^>]*\\br="B' + o.fila + '"[^>]*?)(?:/>|>([\\s\\S]*?)</c>)'); const cm = rm[1].match(cr); if (!cm) { o.error = 'la fila no tiene cantidad'; continue }
        const at = cm[1].replace(/\s+t="[^"]*"/, '').replace(/\/$/, '');
        const nuevoC = '<c' + at + '><v>' + Number(o.valor) + '</v></c>';
        const nr = rm[0].replace(cm[0], () => nuevoC); xml = xml.replace(rm[0], () => nr); o.ok = true; continue;
      }
      const fill = o.accion === 'quitar' ? 0 : rojo;
      const rowRe = new RegExp('<row\\b[^>]*\\br="' + o.fila + '"[^>]*>([\\s\\S]*?)</row>'); const rm = xml.match(rowRe); if (!rm) { o.error = 'fila no encontrada'; continue }
      const nuevo = rm[1].replace(/<c\b([^>]*?)(\/>|>)/g, (all, at, cierre) => {
        const ref = (at.match(/\br="([A-Z]+)\d+"/) || [])[1]; if (!ref || ref.length > 1 || ref > 'E') return all;
        const s = parseInt((at.match(/\bs="(\d+)"/) || [, '0'])[1], 10); const ns = estilo(s, fill);
        return '<c' + (/\bs="\d+"/.test(at) ? at.replace(/\bs="\d+"/, `s="${ns}"`) : at + ` s="${ns}"`) + cierre;
      });
      { const apertura = rm[0].slice(0, rm[0].length - rm[1].length - 6); const nr = apertura + nuevo + '</row>'; xml = xml.replace(rm[0], () => nr) } o.ok = true;
    }
    zipPoner(e, xml);
  }
  { const nx = `<cellXfs count="${xfs.length}">` + xfs.join('') + '</cellXfs>'; st = st.replace(xfsM[0], () => nx) }
  zipPoner(stE, st);
  // que Excel recalcule al abrir (no hace falta, pero evita caché viejo de calcChain): no se toca nada más
  return zipEscribir(L);
}

module.exports = { saCred, saToken, driveMeta, driveBajar, driveSubir, pintarXlsx, zipLeer, zipDato };

// Arma las operaciones sobre el Excel para la lista de "rojo".
// Salió de stock: descuenta las unidades vendidas; la fila que queda en 0 se pinta de rojo (puede tocar varias filas del mismo código).
// Vuelve a stock (despintar): deshace lo hecho (saca el rojo o devuelve las unidades).
function planear(P, pend, { norm, normProv }) {
  const ops = [], plan = [], resto = {};
  const K = (h, f) => h + '|' + f;
  const libre = (h, r) => { const k = K(h, r.fila); if (resto[k] == null) resto[k] = r.red ? 0 : Number(r.cant || 0); return resto[k] };
  const opDe = (h, f) => ops.find(o => o.hoja === h && o.fila === f);
  for (const it of pend) {
    const filas = P[it.hoja] || []; const cod = norm(it.codigo), prov = normProv(it.proveedor);
    const ok = r => r && norm(r.cod) === cod && (!prov || normProv(r.prov) === prov);
    const mias = [], locales = []; let motivo = '';
    if (it.estado === 'despintar') {
      const hechas = it.pintado_ops && it.pintado_ops.length ? it.pintado_ops : (it.pintado_filas || (it.filas || []).map(f => f.fila)).map(f => ({ fila: f, accion: 'rojo' }));
      for (const h of hechas) {
        let r = filas.find(x => x.fila === h.fila);
        if (h.accion === 'cantidad') { if (!ok(r)) { motivo = 'la fila ' + h.fila + ' ya no es de ' + it.codigo; break } locales.push({ hoja: it.hoja, fila: r.fila, accion: 'cantidad', valor: Number(r.cant || 0) + (Number(h.antes) - Number(h.valor)) }); continue }
        if (!ok(r) || !r.red || opDe(it.hoja, r.fila) || locales.some(o => o.fila === r.fila)) r = filas.find(x => ok(x) && x.red && !opDe(it.hoja, x.fila) && !locales.some(o => o.fila === x.fila));
        if (!r) { motivo = 'no encontré en el Excel una fila roja de ' + it.codigo; break }
        locales.push({ hoja: it.hoja, fila: r.fila, accion: 'quitar' });
      }
      if (!motivo) for (const o of locales) { ops.push(o); mias.push({ fila: o.fila, accion: o.accion }) }
      plan.push({ it, mias, motivo }); continue;
    }
    let falta = Number(it.cantidad || 0) || (it.filas || []).reduce((a, f) => a + Number(f.cant || 0), 0) || 1;
    const pref = (it.filas || []).map(f => f.fila);
    const orden = [...pref.map(n => filas.find(x => x.fila === n)), ...filas.filter(x => !pref.includes(x.fila))].filter(ok);
    const tomo = [];
    for (const r of orden) { if (falta <= 0) break; const q = libre(it.hoja, r) - (tomo.find(t => t.r === r) || { t: 0 }).t; if (q <= 0) continue; const t = Math.min(q, falta); tomo.push({ r, q, t }); falta -= t }
    if (falta > 0) {
      const yaRojo = pref.length && pref.every(n => { const r = filas.find(x => x.fila === n); return ok(r) && r.red });
      if (yaRojo) mias.push({ ya: true }); else motivo = 'en el Excel no alcanzan las unidades de ' + it.codigo + (prov ? ' (' + prov + ')' : '') + ' sin rojo (faltan ' + falta + ')';
      plan.push({ it, mias, motivo }); continue;
    }
    for (const { r, q, t } of tomo) {
      const k = K(it.hoja, r.fila); resto[k] = q - t; const prev = opDe(it.hoja, r.fila);
      if (q - t <= 0) { if (prev) { prev.accion = 'rojo'; delete prev.valor } else ops.push({ hoja: it.hoja, fila: r.fila, accion: 'rojo' }); mias.push({ fila: r.fila, accion: 'rojo', antes: q }) }
      else { if (prev) prev.valor = q - t; else ops.push({ hoja: it.hoja, fila: r.fila, accion: 'cantidad', valor: q - t }); mias.push({ fila: r.fila, accion: 'cantidad', antes: q, valor: q - t }) }
    }
    plan.push({ it, mias, motivo });
  }
  return { ops, plan };
}
module.exports.planear = planear;

// ---------- Google Sheets (LISTADOS_TODOS) ----------
async function sheets(path, opt = {}) {
  const t = await saToken();
  const r = await fetch('https://sheets.googleapis.com/v4/spreadsheets/' + path, Object.assign({}, opt, { headers: Object.assign({ Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, opt.headers || {}) }));
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error('Sheets: ' + ((j.error || {}).message || r.status)); return j;
}
module.exports.sheets = sheets;
