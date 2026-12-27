// Arreglo masivo de publicaciones en revisión (compatibilidades, fotos, categoría incorrecta) — corre en el navegador.
// Uso: MASIVO.iniciar([['MARCOS','marcos'],['MARA','mara'],['DARIO','dario2']])  → estado en MASIVO.estado()
window.MASIVO = (() => {
  const n = r => ((r.mod || [])[0] || {}).n;
  const FOT = ['MULTIPLE', 'PICTURE_WATERMARK_ERROR', 'INCONSISTENCY_CHECK', 'POOR_QUALITY_THUMBNAIL'];
  const CN = { RUIZDARIO20220906163653: 'DARIO', AUTOCHAPAUTOPARTES07: 'MARCOS', MARA_PRATO_8: 'MARA', REPUESTOSEXPRESS_1: 'EXPRESS', ANTOCHAP: 'ANTO', SAEZJORGE34: 'JORGE' };
  const FAM = {}, FAMID = {}, HS = {}, CU = {}, LOG = {}; let prep = 'pendiente';
  const ham = (a, b) => { let q = 0; for (let k = 0; k < 64; k++) if (a[k] !== b[k]) q++; return q };
  const cv = document.createElement('canvas'); cv.width = 9; cv.height = 8; const cx = cv.getContext('2d', { willReadFrequently: true });
  let LG = null;
  async function hashOf(p) { if (HS[p]) return HS[p]; try { const im = new Image(); im.src = '/api/fotosml/mini?id=' + p; await im.decode(); cx.drawImage(im, 0, 0, 9, 8); const d = cx.getImageData(0, 0, 9, 8).data; let h = ''; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const a = (y * 9 + x) * 4, b = a + 4; h += (d[a] + d[a + 1] + d[a + 2]) > (d[b] + d[b + 1] + d[b + 2]) ? 1 : 0 } HS[p] = h; return h } catch (e) { return null } }
  async function clase(p) { const h = await hashOf(p); if (!h) return 'prod'; if (LG.H.some(x => ham(x, h) <= 8)) return 'logo'; if (LG.HF.some(x => ham(x, h) <= 8)) return 'placa'; return 'prod' }
  const espera = ms => new Promise(z => setTimeout(z, ms));
  async function cargarFam() {
    prep = 'cargando';
    const j = await (await fetch('/api/pub/log?n=items_creados.jsonl')).json();
    const L = j.lineas.filter(l => l.t > Date.parse('2026-12-26T19:00:00Z'));
    for (const l of L) { const cu = CN[l.cuenta]; if (!cu) continue; (FAM[cu] = FAM[cu] || new Set()) }
    const porCu = {}; L.forEach(l => { const cu = CN[l.cuenta]; if (cu) (porCu[cu] = porCu[cu] || []).push(l.id) });
    for (const [cu, ids] of Object.entries(porCu)) for (let i = 0; i < ids.length; i += 20) {
      try { const r = await ARR.post('/api/pub/ml', { cuenta: cu, paths: ids.slice(i, i + 20).map(id => '/items/' + id + '?attributes=id,family_name,title') }); r.out.forEach(o => { if (o.r) { const f = ((o.r.family_name || o.r.title) || '').trim().toLowerCase(); FAM[cu].add(f); FAMID[cu + '|' + f] = o.r.id } }) } catch (e) { }
    }
    prep = 'ok';
  }
  async function scan(cu, file) {
    const ids = await (await fetch('/api/atributos/archivo?n=' + file + '_ids')).json(); const o = CU[file] = { cu, ids, M: [] };
    for (let i = 0; i < ids.length; i += 100) for (let t = 0; t < 3; t++) { try { o.M.push(...(await ARR.post('/api/pub/moderacion', { cuenta: cu, ids: ids.slice(i, i + 100), urls: 1 })).resultados); break } catch (e) { await espera(10000) } }
  }
  async function arreglar(file) {
    const o = CU[file]; const cu = o.cu; FAM[cu] = FAM[cu] || new Set();
    const fo = await (await fetch('/api/atributos/archivo?n=' + file + '_fotos')).json();
    const co = await (await fetch('/api/atributos/archivo?n=' + file + '_compat')).json();
    const R = o.M.filter(r => r.st === 'under_review');
    const S = LOG[file] = { compat: { ok: 0, err: 0 }, fotos: { ok: 0, err: 0, errs: [] }, clon: { ok: 0, err: 0, skip: 0, map: [], ya: [], errs: [] } };
    const comp = R.filter(r => n(r) === 'WITHOUT_COMPATS' && co[r.id]); const fot = R.filter(r => FOT.includes(n(r)));
    const seen = new Set(); const wc = R.filter(r => n(r) === 'DOMAIN_WRONG_CATEG_V2' && !seen.has(r.id) && seen.add(r.id));
    S.tot = { compat: comp.length, fotos: fot.length, clon: wc.length };
    const save = () => ARR.post('/api/pub/archivo', { n: 'reemplazos_' + file + '.json', texto: JSON.stringify({ map: S.clon.map, ya: S.clon.ya }) }).catch(() => { });
    const jC = (async () => { for (let i = 0; i < comp.length; i += 3) { const items = comp.slice(i, i + 3).map(r => ({ id: r.id, productos: co[r.id] })); for (let t = 0; t < 5; t++) { try { const r = await fetch('/api/compat/cargar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items, aplicar: true }) }); if (!r.ok) { await espera(20000); continue } const j = await r.json(); j.resultados.forEach(x => /hecho|ya est/.test(x.estado) ? S.compat.ok++ : S.compat.err++); break } catch (e) { await espera(20000) } } } })();
    const jF = (async () => { for (const r of fot) { try { const ps = (r.purl || []).map(u => u.split(' ')[0]); const c = []; for (const p of ps) c.push(await clase(p)); const t = n(r); const sup = fo[r.id] || []; const prod = ps.filter((p, k) => c[k] === 'prod'); const reempl = (t === 'PICTURE_WATERMARK_ERROR' || t === 'INCONSISTENCY_CHECK') && sup.length > 0; if (!reempl && !prod.length && !sup.length) throw new Error('sin fotos de producto'); const nuevas = (reempl || !prod.length) ? sup : []; const sacar = new Set(ps.filter((p, k) => c[k] === 'logo' || (nuevas.length && c[k] === 'prod'))); await ARR.fotos(r.id, { cuenta: cu, sacar, alFinal: new Set(ps.filter((p, k) => c[k] === 'placa')), nuevas, limpia: true }); S.fotos.ok++ } catch (e) { S.fotos.err++; S.fotos.errs.push(r.id + ' ' + String(e.message || e).slice(0, 80)) } } })();
    const jW = (async () => { for (const r of wc) { try {
      const it = await ARR.ml(cu, '/items/' + r.id + '?attributes=family_name,title'); const fam = ((it.family_name || it.title) || '').trim().toLowerCase();
      if (FAM[cu].has(fam)) { S.clon.skip++; S.clon.ya.push(r.id + '>' + (FAMID[cu + '|' + fam] || '?')); continue }
      const d = await ARR.ml(cu, '/sites/MLA/domain_discovery/search?limit=5&q=' + encodeURIComponent(r.t)); const cs = [...new Set(d.map(x => x.category_id))].filter(c => c !== r.cat);
      let cat = null; for (const c of cs) { const v = await ARR.clonar(cu, r.id, { categoria: c, aplicar: false }); const e = (v.valida && v.valida.error) || ''; if (/"type":"error"/.test(e) || /lost_me2/.test(e)) continue; cat = c; break }
      if (!cat) throw new Error('sin categoria con envios');
      FAM[cu].add(fam); const x = await ARR.clonar(cu, r.id, { categoria: cat, compat: co[r.id], aplicar: true }); FAMID[cu + '|' + fam] = x.nuevo;
      S.clon.ok++; S.clon.map.push(r.id + '>' + x.nuevo); if (S.clon.ok % 10 === 0) save()
    } catch (e) { S.clon.err++; S.clon.errs.push(r.id + ' ' + String(e.message || e).slice(0, 60)) } } save() })();
    await Promise.all([jC, jF, jW]); S.fin = true; save();
  }
  async function iniciar(orden) {
    LG = await (await fetch('/api/pub/archivo?n=logos.json')).json();
    await cargarFam();
    for (const [cu, f] of orden) { await scan(cu, f); await arreglar(f) }
    return 'fin';
  }
  function estado() {
    return { prep, fam: Object.fromEntries(Object.entries(FAM).map(([k, s]) => [k, s.size])), scan: Object.fromEntries(Object.entries(CU).map(([k, o]) => [k, o.M.length + '/' + o.ids.length])),
      log: Object.fromEntries(Object.entries(LOG).map(([k, S]) => [k, { tot: S.tot, compat: S.compat.ok, fotos: S.fotos.ok + '+' + S.fotos.err, clon: S.clon.ok + '+' + S.clon.err + ' salteadas ' + S.clon.skip, fin: !!S.fin }])) };
  }
  return { iniciar, estado, LOG, CU };
})();
