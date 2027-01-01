// Clonar publicaciones vencidas/inactivas: crea una nueva igual (fotos, atributos, descripción, compatibilidades) y elimina la vieja.
window.CLONAR = (() => {
  const E = { hechos: 0, ok: [], err: [], saltadas: [], corriendo: false };
  const post = async (u, b) => { for (let t = 0; t < 4; t++) { try { const r = await fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); if (r.status >= 500) throw new Error(r.status); return await r.json() } catch (e) { await new Promise(z => setTimeout(z, 8000)) } } throw new Error('sin respuesta ' + u) };
  const ml = async (cu, p) => { const j = await post('/api/pub/ml', { cuenta: cu, paths: [p] }); const o = j.out[0]; if (o.error) throw new Error(o.error); return o.r };
  const REF = { ANTO: 'MLA2104884620' };
  const sinHy = s => String(s || '').replace(/\bHYUNDAI\b\s*[-–\/]?\s*/gi, '').replace(/ {2,}/g, ' ');
  function nuevoTitulo(t) {
    let n = String(t || '').replace(/\bHyundai\b\s*/i, 'Adaptable A ').replace(/ {2,}/g, ' ').trim();
    if (!/adaptable a/i.test(n)) return null;
    const pasos = [x => x.replace(/\b(\d{4}) (?:\d{4} )*(?:Al|A) (\d{4})\b/gi, '$1/$2'), x => x.replace(/\b(\d{2}) (?:\d{2} )*(?:Al|A) (\d{2,4})\b/gi, '$1/$2'),
      x => x.replace(/\bDelantero\b/i, 'Del').replace(/\bDelantera\b/i, 'Del'), x => x.replace(/\bTrasero\b/i, 'Tras').replace(/\bTrasera\b/i, 'Tras'),
      x => x.replace(/\bIzquierdo\b/i, 'Izq').replace(/\bDerecho\b/i, 'Der')];
    for (const f of pasos) { if (n.length <= 60) break; n = f(n).replace(/ {2,}/g, ' ').trim() }
    return n.length <= 60 ? n : null;
  }
  const DIMS = {"FARO TRASERO":[39,18,26,1245],"PARAGOLPE TRASERO":[41,12,21,1036],"RADIADOR":[44,13,26,2000],"FARO AUXILIAR":[32,16,21,1000],"SOPORTE DE PARAGOLPE TRASERO":[34,9,17,400],"MAQUINA LEVANTA CRISTAL":[55,9,25,1530],"MANIJA EXTERIOR":[25,7,15,275],"MANIJA INTERIOR":[23,7,14,182],"SPOILER DE PARAGOLPE DELANTERO":[46,12,23,990],"OPTICA":[45,21,29,2180],"FARO DELANTERO":[30,13,18,580],"PARAGOLPE DELANTERO":[45,14,25,1260],"PARRILLA SUPERIOR":[50,9,19,890],"ZOCALOS PLASTICOS":[44,9,24,1269],"PUNTERA DE PARAGOLPE TRASERO":[35,12,19,738],"FARO LUZ ESPEJO":[25,9,15,220],"MOLDURA DE PARAGOLPE":[48,8,20,652],"TAPA DE TANQUE":[24,9,17,220],"MOLDURA LATERAL":[38,10,22,900],"GUARDAPLAST DELANTERO":[58,25,37,1156],"FARO GIRO LATERAL":[22,9,15,307],"RIENDA DE PORTON":[25,7,15,270],"TAPA DE ESPEJO":[28,11,18,300],"SOPORTE DE PARAGOLPE DELANTERO":[31,8,17,380],"RADIADOR DE CALEFACCION":[33,11,21,850],"OJO DE GATO":[27,8,14,210],"GUARDAPLAST TRASERO":[53,24,36,1300],"GUARDABARRO DELANTERO":[48,19,30,1825],"VIDRIO DE ESPEJO CON BASE":[22,7,16,290],"REJILLA/GRILLA LATERAL":[37,10,18,400],"PASTILLA DE FRENO":[20,8,14,1400],"VIDRIO DE ESPEJO SIN BASE":[24,7,18,260],"VIDRIO DE OPTICA":[41,15,24,1452],"TECLA BALIZA":[21,8,16,211],"ESPEJO EXTERIOR":[32,16,23,1125],"TECLA LEVANTA CRISTAL":[26,9,18,810],"FARO LATERAL":[25,10,16,392],"MANIJA PORTON":[24,8,14,360],"LENTE DELANTERO":[34,13,22,1325],"MANIJA LEVANTA CRISTAL":[20,6,13,130],"ZOCALO CHAPA":[41,11,21,1300],"FARO PATENTE":[24,9,16,250],"PUNTERA DE PARAGOLPE DELANTERO":[48,15,25,1337],"MANIJA APERTURA BAUL":[17,9,15,250],"TAPA DE DISTRIBUCION":[37,9,25,500],"GUARDABARRO TRASERO/LATERAL":[42,16,26,1900],"LLAVE CONMUTADORA DE LUCES":[29,10,17,400],"REJILLA/GRILLA CENTRAL":[52,9,17,997],"ARO DE FARO":[30,11,21,490],"PANEL DE PUERTA EXTERIOR":[32,8,18,1555],"ACCESORIOS":[31,11,17,1975],"MANIJA APERTURA CAPOT":[23,6,14,140],"PEDALIN":[21,6,14,247],"MOLDURA":[40,10,20,650],"RETEN DE PUERTA":[23,8,15,379],"GANCHO DE CAJA":[49,16,21,552],"INTERRUPTOR DE IGNICION":[23,8,14,238],"PUERTA":[43,10,27,996],"RESORTE NEUMATICO PORTON/BAUL":[34,7,16,560],"TAZAS DE RUEDA":[24,7,15,720],"MOLDURA DE PASARRUEDA":[50,9,20,444],"FARO PLAFON INTERIOR":[26,12,18,586],"TAPA REMOLQUE":[25,8,18,280],"TECLA ESPEJOS":[32,10,19,352],"VISERA PARASOL":[39,6,18,570],"RIENDA DE PUERTA":[26,7,15,614],"PORTAPATENTE":[64,11,27,1072],"CIRCUITO IMPRESO":[30,10,18,673],"MARCO DE REJILLA":[34,9,19,1110],"TAPICERIA":[30,11,22,838],"FRENTE":[60,30,56,3225],"TRABA DIRECCION":[42,12,22,1539],"PORTON":[46,13,25,7912],"RETEN DE OPTICA":[29,10,18,380],"PASARRUEDA":[58,26,38,1464],"CILINDRO DE IGNICION":[23,8,16,658],"PALETA ELECTROVENTILADOR":[37,9,30,746],"SOPORTE FARO AUXILIAR":[22,10,16,272],"TAPA DE BAUL":[40,11,30,2110],"BANDA DE PARAGOLPE DELANTERO":[35,9,17,500],"FENDERS":[48,10,25,705],"FUNDA ASIENTO":[54,11,39,1702],"REJILLA SOBRE CAPOT":[23,9,14,686],"LENTE TRASERO":[34,14,22,606],"FARO STOP":[39,14,20,572],"LAMPARAS LED":[20,6,12,333],"TAPA DE PARAGOLPE":[30,7,16,200],"GUIA DE VIDRIO":[40,10,22,878],"ADHESIVO":[24,8,14,1526],"KIT CIERRE CENTRALIZADO":[31,10,21,1485],"RETEN DE BAUL":[21,7,14,265],"LIMPIEZA":[32,13,20,1000],"TECLA FARO AUXILIAR":[24,8,17,300],"SPOILER DE PARAGOLPE TRASERO":[42,12,20,818],"SOPORTE DE FRENTE":[36,7,17,556],"PANEL DE COLA":[37,15,32,850],"MOLDURA DE ZOCALO":[41,14,24,1300],"RESORTE NEUMATICO CAPOT":[24,5,12,412],"ANTENA":[45,8,18,503],"BANDEAU":[40,19,28,1254],"ELECTROVENTILADOR":[37,12,25,2000],"CERRADURA DE PUERTA":[24,8,16,520],"CADENA PARA NIEVE":[38,9,33,1848],"CERRADURA DE PORTON":[21,7,15,300],"BISAGRA DE CAPOT":[26,8,17,592],"CAPOT":[43,14,26,1760],"BISAGRA DE PUERTA":[23,7,16,274],"DEFLECTOR DE VENTANILLA":[35,10,21,883],"BANDEJA LUNETA":[62,12,24,3195],"ESCOBILLA DELANTERA":[61,7,10,425],"CERRADURA DE BAUL":[21,7,15,300],"CONDENSADOR":[38,12,22,1917],"CABLE DE BUJIA":[24,6,19,500],"ALMA DE PARAGOLPE DELANTERO":[54,16,29,15000],"BRAZO DE ESCOBILLA DELANTERO":[48,7,12,325],"CUBRECARTER":[42,12,26,1775],"CERRADURA DE CAPOT":[24,8,17,300],"ENCAUZADOR":[36,11,22,1246],"PERILLA PALANCA DE CAMBIO":[20,6,15,200],"LLAVE RUEDA":[21,8,19,300],"FARO AGRICOLA":[32,14,20,835],"ESCOBILLA TRASERA":[45,5,12,250],"CUBRE ALFOMBRA":[48,8,35,2875],"DEFLECTOR DE CAPOT":[33,8,20,554],"CUNA DE MOTOR":[29,13,23,2202],"CUBRERUEDA":[51,35,48,4890],"CRIQUE":[42,11,14,2300],"GUANTERA/GAVETA/CONSOLA":[52,14,35,935],"CUBREVOLANTE":[39,5,38,513],"CILINDRO DE PUERTA":[23,8,15,658],"CILINDRO DE BAUL":[19,7,12,324],"CASCO DE OPTICA":[36,16,23,573],"BURLETE DE PORTON/BAUL":[36,7,36,1400],"COMANDO DE CAPOT":[30,8,20,748],"BISAGRA DE GUANTERA":[22,6,16,165],"BISAGRA DE PORTON":[24,10,16,285],"BOMBA DE AGUA":[21,8,16,280],"BARRERO":[56,8,33,1953],"BANDA DE PARAGOLPE TRASERO":[34,10,19,1000],"APOYABRAZO":[41,9,14,635],"ALTERNADOR":[27,15,20,3502],"ALMA DE PARAGOLPE TRASERO":[46,16,31,5350],"ALERON":[53,19,31,3050],"SEDE DE OPTICA":[24,9,17,1114],"PISO":[45,10,31,2260],"LAMPARA":[24,7,18,220],"BISAGRA BAUL":[24,9,9,500],"APOYA CRIQUE":[30,5,17,2100],"KIT DE DISTRIBUCION":[27,6,19,242],"CINTA REFLECTIVA":[21,7,20,1710],"CINTURON DE SEGURIDAD":[23,9,13,1250],"BANDA PROTECTORAS DE PARAGOLPE":[48,8,25,606],"JUEGO DE MOLDURAS":[44,8,22,770],"CILINDRO DE PORTON":[20,8,14,324],"MINI COMPRESOR":[43,16,38,6100],"BURLETE DE PUERTA":[41,8,37,2550],"RODILLO DE PORTON":[24,7,16,225],"BOCINA":[24,8,15,553],"ESPEJO INTERIOR":[34,14,24,532],"LLAVE CONMUTADORA DE LIMPIAPARABRISAS":[23,10,14,1048],"CERRADURA DE CABINA":[22,12,17,1400],"TUERCA ANTIRROBO":[22,6,18,485],"TECLA LUZ":[21,8,16,340],"REFUERZO DE CARROCERIA":[59,12,25,800],"PERNO DE PUERTA":[18,7,11,186],"MOLDURA BAUL/PORTON":[35,10,18,1152],"JUEGO DE CILINDROS":[22,9,16,210],"COMANDO DE PUERTA":[30,7,19,240],"REPARACION MAQUINA LEVANTA CRISTAL":[58,9,27,1450],"BATERIA":[23,12,18,875],"TRAVESAÑO":[60,30,46,15000],"SOPORTE BAJO OPTICA":[37,15,22,636],"PORTA FILTRO":[48,30,36,2500],"INTERRUPTOR":[18,5,14,287],"MANIJA REGULADOR/ALTURA/TRABA RESPALDO":[24,9,12,160],"ESTRIBERAS":[45,22,33,3219],"MOTOR APERTURA DE PUERTA":[22,8,16,492],"FARO TECHO":[27,13,20,657],"DEPOSITO RECUPERADOR DE AGUA":[28,16,22,856],"DEFLECTOR DE PARAGOLPE INFERIOR":[60,31,39,600],"BRAZO DE ESCOBILLA TRASERO":[20,5,12,300]};
  const sinT = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  function medidas(titulo) { const T = ' ' + sinT(titulo) + ' '; let best = null; for (const r in DIMS) if (T.includes(' ' + sinT(r) + ' ') && (!best || r.length > best.length)) best = r; const d = best ? DIMS[best] : [30, 25, 15, 1000];
    return [{ id: 'SELLER_PACKAGE_HEIGHT', value_name: d[0] + ' cm' }, { id: 'SELLER_PACKAGE_LENGTH', value_name: d[1] + ' cm' }, { id: 'SELLER_PACKAGE_WIDTH', value_name: d[2] + ' cm' }, { id: 'SELLER_PACKAGE_WEIGHT', value_name: Math.round(d[3]) + ' g' }] }
  const CUS = ['MARA', 'EXPRESS', 'MARCOS', 'DARIO', 'ANTO', 'JORGE'];
  async function una([cu0, id]) {
    let it = null, cu = cu0;
    for (const c of [cu0, ...CUS.filter(x => x !== cu0)].filter(Boolean)) { try { const r = await ml(c, '/items/' + id); if (r && r.id) { it = r; cu = c; break } } catch (e) { } }
    if (!it) { E.saltadas.push([cu0, id, 'no la pude leer']); return }
    if (it.status === 'active' || (it.sub_status || []).includes('deleted') || it.deleted) { E.saltadas.push([cu, id, 'está ' + it.status + ' ' + (it.sub_status || []).join(',')]); return }

    const fam = String(it.family_name || it.title || '').slice(0, 60);
    let desc = ''; try { desc = (await ml(cu, '/items/' + id + '/description')).plain_text || '' } catch (e) { }
    const ca = await ml(cu, '/categories/' + it.category_id + '/attributes'); const okA = new Map(ca.map(a => [a.id, a]));
    const attrs = (it.attributes || []).filter(a => okA.has(a.id) && !(okA.get(a.id).tags || {}).read_only && a.id !== 'ITEM_CONDITION' && (a.value_id || a.value_name))
      .map(a => { const def = okA.get(a.id), vs = def.values || [];
        if (a.value_id && vs.some(v => v.id === a.value_id)) return { id: a.id, value_id: a.value_id };
        if (vs.length && def.value_type === 'list') { const v = vs.find(v => sinT(v.name) === sinT(a.value_name)) || vs.find(v => sinT(v.name).startsWith(sinT(a.value_name).slice(0, 3))); return v ? { id: a.id, value_id: v.id } : null }   // lista cerrada: se elige el valor válido o se saca
        return { id: a.id, value_name: sinHy(a.value_name) || a.value_name } }).filter(Boolean);
    { const viejas = (it.attributes || []).filter(a => /^SELLER_PACKAGE_/.test(a.id) && a.value_name); const m = medidas(it.title);   // medidas del paquete: las de la vieja, si no por rubro
      for (const x of m) if (!attrs.some(a => a.id === x.id)) { const v = viejas.find(a => a.id === x.id); attrs.push(v ? { id: x.id, value_name: v.value_name } : x) } }
    const item = { family_name: fam, category_id: it.category_id, price: it.price, currency_id: it.currency_id, available_quantity: Math.max(1, it.available_quantity || 1), buying_mode: it.buying_mode || 'buy_it_now',
      condition: it.condition || 'new', listing_type_id: it.listing_type_id, pictures: (it.pictures || []).slice(0, 10).map(p => ({ id: p.id })), attributes: attrs,
      sale_terms: (it.sale_terms || []).filter(s => ['WARRANTY_TYPE', 'WARRANTY_TIME'].includes(s.id)).map(s => s.value_id ? { id: s.id, value_id: s.value_id } : { id: s.id, value_name: s.value_name }),
      shipping: { mode: (it.shipping || {}).mode || 'me2', local_pick_up: !!(it.shipping || {}).local_pick_up, free_shipping: !!(it.shipping || {}).free_shipping } };
    if ((it.tags || []).includes('pcj-co-funded')) item.tags = ['pcj-co-funded'];
    if ((it.variations || []).length) {   // variantes: ML ya no las acepta, se crea una publicación por variante (mismo family_name)
      const ids = [], errs = [];
      for (const v of it.variations) {
        const comb = (v.attribute_combinations || []).map(a => { const def = okA.get(a.id), vs = (def && def.values) || [];
          if (a.value_id && vs.some(x => x.id === a.value_id)) return { id: a.id, value_id: a.value_id };
          const x = vs.find(x => sinT(x.name) === sinT(a.value_name)) || vs.find(x => sinT(x.name).startsWith(sinT(a.value_name).slice(0, 3)));
          if (x) return { id: a.id, value_id: x.id }; if (def && vs.length && def.value_type === 'list') return null; return { id: a.id, value_name: a.value_name } }).filter(Boolean);
        const sku = (v.attributes || []).filter(a => a.id === 'SELLER_SKU' && a.value_name).map(a => ({ id: a.id, value_name: a.value_name }));
        const iv = { ...item, price: v.price || it.price, available_quantity: Math.max(1, v.available_quantity || 1),
          attributes: [...item.attributes.filter(a => !comb.some(b => b.id === a.id) && !(sku.length && a.id === 'SELLER_SKU')), ...comb, ...sku],
          pictures: (v.picture_ids || []).length ? v.picture_ids.slice(0, 10).map(id => ({ id })) : item.pictures };
        const r = await post('/api/items/crear', { cuenta: cu, item: iv, descripcion: sinHy(desc), aplicar: true });
        if (r.id) ids.push(r.id); else errs.push(String(r.error || '').slice(0, 200));
      }
      if (!ids.length) { E.err.push([cu, id, 'variantes: ' + errs.join(' | ')]); return }
      try { const cp = await ml(cu, '/items/' + id + '/compatibilities'); const L = ((cp && (cp.products || cp.compatibilities)) || []).map(x => x.catalog_product_id || x.product_id || x.id).filter(Boolean); if (L.length) await post('/api/compat/cargar', { items: ids.map(n => ({ id: n, productos: L })), aplicar: true }) } catch (e) { }
      const d = await post('/api/items/eliminar', { ids: [id], confirmar: true }); const de = (d.resultados || [])[0] || {};
      E.ok.push([cu, id, ids[0], fam, de.estado || 'error al eliminar', '', ids.slice(1)]); try { localStorage.setItem('clonar_' + LISTA, JSON.stringify(E.ok)) } catch (e) { }
      return;
    }
    let c = await post('/api/items/crear', { cuenta: cu, item, descripcion: sinHy(desc), aplicar: true });
    if (!c.id) {   // ML pide atributos que faltan: valores por defecto y un reintento
      const er = String(c.error || ''); const sku = ((it.attributes || []).find(a => a.id === 'SELLER_SKU') || {}).value_name || '';
      const DEF = { BRAND: 'Genérica', PART_NUMBER: sku.replace(/_.*$/, '') || id, MODEL: fam.replace(/^.*Adaptable A\s*/i, '').split(' ')[0] || 'Universal', VALUE_ADDED_TAX: '21 %', IMPORT_DUTY: '0 %', IS_COMPLETE_SET: 'No', VEHICLE_TYPE: 'Auto/Camioneta' };
      let cambio = false; for (const m of er.matchAll(/\[([A-Z_,\s]+)\] (?:are|is) (?:conditionally )?required/g)) for (const a of m[1].split(',').map(x => x.trim())) if (DEF[a] && !item.attributes.some(z => z.id === a)) { item.attributes.push({ id: a, value_name: DEF[a] }); cambio = true }
      if (cambio) c = await post('/api/items/crear', { cuenta: cu, item, descripcion: sinHy(desc), aplicar: true });
    }
    if (!c.id && /universal/i.test(String(c.error || ''))) { item.attributes = item.attributes.filter(a => a.id !== 'GTIN' && a.id !== 'EMPTY_GTIN_REASON'); item.attributes.push({ id: 'EMPTY_GTIN_REASON', value_id: '17055160' }); c = await post('/api/items/crear', { cuenta: cu, item, descripcion: sinHy(desc), aplicar: true }) }
    if (!c.id) { E.err.push([cu, id, String(c.error || '').slice(0, 300)]); return }
    // compatibilidades
    try { const cp = await ml(cu, '/items/' + id + '/compatibilities'); const L = ((cp && (cp.products || cp.compatibilities)) || []).map(x => x.catalog_product_id || x.product_id || x.id).filter(Boolean); if (L.length) await post('/api/compat/cargar', { items: [{ id: c.id, productos: L }], aplicar: true }) } catch (e) { }
    // mismo estado que la vieja
    if (REF[cu]) { try { await post('/api/pub/stock', { ids: [c.id], qty: it.available_quantity || 20, confirmar: true, activar: true, ref: REF[cu] }) } catch (e) { } }
    // recién ahora se elimina la vieja
    const d = await post('/api/items/eliminar', { ids: [id], confirmar: true }); const de = (d.resultados || [])[0] || {};
    E.ok.push([cu, id, c.id, fam, de.estado || 'error al eliminar', (it.attributes.find(a => a.id === 'SELLER_SKU') || {}).value_name || '']); try { localStorage.setItem('clonar_' + LISTA, JSON.stringify(E.ok)) } catch (e) { }
  }
  let LISTA = '';
  async function iniciar(lista, arr) {
    LISTA = lista; try { E.ok = JSON.parse(localStorage.getItem('clonar_' + LISTA) || '[]') } catch (e) { }
    const hechos = new Set(E.ok.map(x => x[1]));
    const L = (arr || await (await fetch('/api/atributos/archivo?n=' + lista)).json()).filter(x => !hechos.has(x[1])); E.total = L.length; E.corriendo = true;
    for (const x of L) { if (E.parar) break; try { await una(x) } catch (e) { E.err.push([x[0], x[1], String(e.message || e).slice(0, 200)]) } E.hechos++ }
    E.corriendo = false;
  }
  return { iniciar, E, parar: () => { E.parar = true } };
})();
