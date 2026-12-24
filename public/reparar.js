// Reparación de fotos de la carga masiva: vuelve a cargar la principal (con info) + fotos originales + placas, sin borrar nada hasta que ML las bajó.
window.REPARAR = (() => {
  const post = (u, b) => fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(r => r.json());
  const lotes = {}; const E = { hechas: 0, err: 0, ult: '', corriendo: false, lista: [] };
  async function lote(n) { if (!lotes[n]) lotes[n] = await (await fetch('/api/pub/lote?n=' + n)).json(); return lotes[n] }
  async function una(r) {
    const [n, i] = r.key.split('|'); const x = (await lote(n))[+i];
    const d = Object.assign({ delantero: x.del, cuenta: x.cu }, x.info);
    const main = await FOTOSML.subir(await FOTOSML.info(x.prod[0], x.otroFoto ? x.otroFoto[0] : null, d), 'L_R_' + n + '_' + i);
    const fotos = [main].concat(x.juego ? x.prod : x.prod.slice(1)).concat(x.placas || []);
    const j = await post('/api/fotosml/urls', { aplicar: true, items: [{ id: r.id, fotos }] });
    const z = (j.resultados || [])[0] || {}; if (z.error) throw new Error(String(z.error).slice(0, 150));
    return z }
  async function iniciar(lista, par = 4) {
    E.corriendo = true; E.lista = lista; let k = 0;
    async function w() { while (k < lista.length) { const r = lista[k++]; try { await una(r); E.hechas++; E.ult = r.id } catch (e) { E.err++; E.ult = r.id + ' ERROR ' + e.message } } }
    await Promise.all(Array.from({ length: par }, w)); E.corriendo = false }
  return { iniciar, E };
})();
'ok'
