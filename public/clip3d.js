// Clip 3D para Mercado Libre: foto real -> fondo quitado -> relieve (profundidad) -> giro en WebGL -> MP4 1080x1920
window.CLIP = (() => {
  const W = 1080, H = 1920, FPS = 30;
  const prox = u => '/api/pub/proxy?u=' + encodeURIComponent(u);
  const load = u => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = prox(u) });

  // 1) quitar fondo blanco: relleno desde los bordes + huecos blancos internos, limpieza de pelusa y borde suave sin halo
  function recortar(img) {
    const S = 1000, k = S / Math.max(img.width, img.height);
    const w = Math.round(img.width * k), h = Math.round(img.height * k), n = w * h;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h), p = d.data;
    const mn = new Uint8Array(n), sa = new Uint8Array(n);
    for (let i = 0; i < n; i++) { const r = p[i * 4], g = p[i * 4 + 1], b = p[i * 4 + 2], lo = Math.min(r, g, b); mn[i] = lo; sa[i] = Math.max(r, g, b) - lo }
    const cand = i => mn[i] > 226 && sa[i] < 24;
    // a) fondo conectado al borde
    const bg = new Uint8Array(n), q = new Int32Array(n * 2); let qn = 0;
    const push = i => { if (!bg[i] && cand(i)) { bg[i] = 1; q[qn++] = i } };
    for (let i = 0; i < w; i++) { push(i); push((h - 1) * w + i) } for (let j = 0; j < h; j++) { push(j * w); push(j * w + w - 1) }
    while (qn) { const i = q[--qn], X = i % w; if (X > 0) push(i - 1); if (X < w - 1) push(i + 1); if (i >= w) push(i - w); if (i < n - w) push(i + w) }
    // b) huecos blancos encerrados (entre cables, soportes): manchas grandes y muy blancas
    const vis = new Uint8Array(n);
    for (let s0 = 0; s0 < n; s0++) {
      if (bg[s0] || vis[s0] || !(mn[s0] > 248 && sa[s0] < 10)) continue;
      const comp = []; let tn = 0; q[tn++] = s0; vis[s0] = 1;
      while (tn) { const i = q[--tn]; comp.push(i); const X = i % w;
        for (const j of [X > 0 ? i - 1 : -1, X < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !vis[j] && !bg[j] && mn[j] > 244 && sa[j] < 14) { vis[j] = 1; q[tn++] = j } }
      let plano = 0; for (const i of comp) if (mn[i] > 250) plano++;   // fondo de estudio: blanco parejo; un vidrio/espejo tiene matices
      if (comp.length > n * 0.0012 && plano / comp.length > .85) for (const i of comp) bg[i] = 1;
    }
    // c) máscara del producto, abrir (quita pelusa/púas finas) y cerrar (tapa agujeritos)
    let m = new Uint8Array(n); for (let i = 0; i < n; i++) m[i] = bg[i] ? 0 : 1;
    const morph = (src, erode) => { const o = new Uint8Array(n);
      for (let y = 0; y < h; y++) for (let X = 0; X < w; X++) { const i = y * w + X; let v = erode ? 1 : 0;
        for (let dy = -1; dy <= 1 && (erode ? v : !v); dy++) for (let dx = -1; dx <= 1; dx++) { const yy = y + dy, xx = X + dx;
          const t = (yy < 0 || yy >= h || xx < 0 || xx >= w) ? 0 : src[yy * w + xx]; if (erode && !t) { v = 0; break } if (!erode && t) { v = 1; break } }
        o[i] = v } return o };
    m = morph(morph(m, true), true); m = morph(morph(m, false), false);      // apertura 2px
    m = morph(morph(m, false), true);                                          // cierre 1px
    // d) borde: alfa según cuánto "blanco" tiene el píxel del borde y descontaminar el color (sin halo claro)
    const edge = morph(m, true);
    for (let i = 0; i < n; i++) {
      let a = m[i] ? 1 : 0;
      if (m[i] && !edge[i]) { a = Math.max(0, Math.min(1, (250 - mn[i]) / 70)); if (sa[i] > 30) a = Math.max(a, .85) }
      if (a > 0 && a < 1) { for (let ch = 0; ch < 3; ch++) p[i * 4 + ch] = Math.max(0, Math.min(255, (p[i * 4 + ch] - (1 - a) * 255) / a)) }
      p[i * 4 + 3] = Math.round(a * 255);
    }
    x.putImageData(d, 0, 0);
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (let i = 0; i < n; i++) if (p[i * 4 + 3] > 20) { const X = i % w, Y = (i / w) | 0; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y }
    // suavizado mínimo del alfa (0.6px) para que el borde no se vea serrucho
    const sm = document.createElement('canvas'); sm.width = w; sm.height = h; const sx = sm.getContext('2d');
    sx.filter = 'blur(0.6px)'; sx.drawImage(c, 0, 0); sx.filter = 'none';
    sx.globalCompositeOperation = 'source-in'; sx.drawImage(c, 0, 0);
    const pad = 4, cw = x1 - x0 + 1 + pad * 2, chh = y1 - y0 + 1 + pad * 2;
    const o = document.createElement('canvas'); o.width = cw; o.height = chh; o.getContext('2d').drawImage(sm, x0 - pad, y0 - pad, cw, chh, 0, 0, cw, chh);
    return o;
  }

  // 2) mapa de profundidad: silueta "inflada" (bordes bajos, centro alto) + algo de detalle de la foto
  function profundidad(o) {
    const w = o.width, h = o.height, c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true });
    const s = document.createElement('canvas'); s.width = w; s.height = h; const sx = s.getContext('2d');
    sx.drawImage(o, 0, 0); sx.globalCompositeOperation = 'source-in'; sx.fillStyle = '#fff'; sx.fillRect(0, 0, w, h);
    // silueta achicada: la profundidad empieza a subir recién adentro del borde
    const e = document.createElement('canvas'); e.width = w; e.height = h; const ex = e.getContext('2d');
    ex.fillStyle = '#000'; ex.fillRect(0, 0, w, h); ex.filter = `blur(${Math.max(w, h) * .012}px)`; ex.drawImage(s, 0, 0); ex.filter = 'none';
    const id = ex.getImageData(0, 0, w, h), q = id.data;
    for (let i = 0; i < q.length; i += 4) { const v = Math.max(0, (q[i] - 200) / 55) * 255; q[i] = q[i + 1] = q[i + 2] = v }
    ex.putImageData(id, 0, 0);
    x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
    const r = Math.max(w, h) * 0.07;
    for (const [bl, al] of [[r * 2.4, .6], [r, .3], [r * .5, .1]]) { x.filter = `blur(${bl}px)`; x.globalAlpha = al; x.globalCompositeOperation = 'lighter'; x.drawImage(e, 0, 0) }
    x.filter = 'none'; x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    return c;
  }

  // 3) WebGL: malla desplazada por la profundidad, girada y con luz
  const gl_c = document.createElement('canvas'); gl_c.width = W; gl_c.height = H;
  const gl = gl_c.getContext('webgl', { premultipliedAlpha: false, alpha: true, preserveDrawingBuffer: true });
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(o); return o };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, `attribute vec2 a; uniform sampler2D D; uniform mat4 M; uniform vec2 S; uniform float Z; varying vec2 v; varying float dz;
    void main(){ v=a; float d=texture2D(D,a).r; dz=d; vec3 p=vec3((a.x-.5)*S.x,(.5-a.y)*S.y,d*Z); gl_Position=M*vec4(p,1.); }`));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, `precision highp float; uniform sampler2D T; uniform sampler2D D; uniform vec2 px; uniform vec3 L; uniform float al; varying vec2 v; varying float dz;
    void main(){ vec4 c=texture2D(T,v); if(c.a<.05) discard;
      float dx=texture2D(D,v+vec2(px.x,0.)).r-texture2D(D,v-vec2(px.x,0.)).r; float dy=texture2D(D,v+vec2(0.,px.y)).r-texture2D(D,v-vec2(0.,px.y)).r;
      vec3 n=normalize(vec3(-dx*9.,dy*9.,1.)); float di=clamp(dot(n,normalize(L)),0.,1.);
      float sp=pow(clamp(dot(reflect(-normalize(L),n),vec3(0.,0.,1.)),0.,1.),24.);
      vec3 col=c.rgb*(.90+.14*di)+vec3(sp*.07); gl_FragColor=vec4(col,c.a*al); }`));
  gl.linkProgram(prog); gl.useProgram(prog);
  const N = 256, vs = [], ix = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) vs.push(i / N, j / N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; ix.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1) }
  const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vs), gl.STATIC_DRAW);
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(ix), gl.STATIC_DRAW);
  gl.getExtension('OES_element_index_uint');
  const la = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(la); gl.vertexAttribPointer(la, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(prog, n);
  const tex = (img, unit) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t };
  function mat(ry, rx, s, tx = 0) {   // perspectiva * traslación * rotY * rotX
    const f = 1 / Math.tan(.42), a = W / H, n = 10, fa = 6000, z = -2600 / s;
    const P = [f / a, 0, 0, 0, 0, f, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, 2 * fa * n / (n - fa), 0];
    const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx);
    const R = [cy, sx * sy, -cx * sy, 0, 0, cx, sx, 0, sy, -sx * cy, cx * cy, 0, tx, -60, z, 1];
    const o = new Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[i * 4 + j] += R[i * 4 + k] * P[k * 4 + j];
    return new Float32Array(o) }
  function dibujar3D(o, ry, rx, s, alpha, tx = 0) {
    const ar = o.c.width / o.c.height, k0 = Math.min(980 / ar, 1050), sw = k0 * ar, shh = k0;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, o.t); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, o.d);
    gl.uniform1i(U('T'), 0); gl.uniform1i(U('D'), 1); gl.uniformMatrix4fv(U('M'), false, mat(ry, rx, s, tx));
    gl.uniform2f(U('S'), sw, shh); gl.uniform1f(U('Z'), Math.max(sw, shh) * .075); gl.uniform2f(U('px'), 2 / o.c.width, 2 / o.c.height);
    gl.uniform3f(U('L'), Math.sin(ry * 2.2) * .9 - .3, .6, 1.); gl.uniform1f(U('al'), alpha);
    gl.drawElements(gl.TRIANGLES, ix.length, gl.UNSIGNED_INT, 0) }

  // 4) fondo y textos (2D)
  function fondo(x, t) {
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#22262d'); g.addColorStop(.62, '#121418'); g.addColorStop(1, '#08090b');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    const r = x.createRadialGradient(W / 2 + Math.sin(t * .6) * 120, 900, 40, W / 2, 900, 820);
    r.addColorStop(0, 'rgba(215,20,26,.34)'); r.addColorStop(.55, 'rgba(215,20,26,.08)'); r.addColorStop(1, 'rgba(215,20,26,0)');
    x.fillStyle = r; x.fillRect(0, 0, W, H);
    // piso
    const p = x.createLinearGradient(0, 1380, 0, H); p.addColorStop(0, 'rgba(255,255,255,.05)'); p.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = p; x.fillRect(0, 1380, W, H - 1380);
    x.fillStyle = 'rgba(0,0,0,.55)'; x.beginPath(); x.ellipse(W / 2, 1420, 380, 46, 0, 0, Math.PI * 2); x.filter = 'blur(26px)'; x.fill(); x.filter = 'none';
  }
  function textos(x, L, t) {
    const a = Math.min(1, t / .6);
    x.globalAlpha = a; x.textAlign = 'center'; x.fillStyle = '#fff';
    x.font = '800 74px Arial, sans-serif'; x.fillText(L.t1, W / 2, 250);
    x.font = '600 56px Arial, sans-serif'; x.fillStyle = '#e8e8e8'; x.fillText(L.t2, W / 2, 335);
    x.fillStyle = '#D7141A'; x.fillRect(W / 2 - 70, 380, 140, 8);
    let y = 1600; x.font = '700 50px Arial, sans-serif';
    for (const c of L.chips || []) { const w = x.measureText(c).width + 80; x.fillStyle = 'rgba(255,255,255,.10)'; x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 3;
      x.beginPath(); x.roundRect(W / 2 - w / 2, y - 58, w, 84, 42); x.fill(); x.stroke(); x.fillStyle = '#fff'; x.fillText(c, W / 2, y); y += 108 }
    x.globalAlpha = 1;
  }

  // 5) armar y grabar
  async function preparar(urls) {
    const out = [];
    for (const u of urls) { const c = recortar(await load(u)); const d = profundidad(c); out.push({ c, t: tex(c, 0), d: tex(d, 1) }) }
    return out }
  let BG = null;
  function fondoFijo() {   // fondo pre-dibujado una vez (el brillo rojo se mueve aparte)
    if (BG) return BG; BG = document.createElement('canvas'); BG.width = W; BG.height = H; const x = BG.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#22262d'); g.addColorStop(.62, '#121418'); g.addColorStop(1, '#08090b');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    const p = x.createLinearGradient(0, 1380, 0, H); p.addColorStop(0, 'rgba(255,255,255,.05)'); p.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = p; x.fillRect(0, 1380, W, H - 1380);
    x.fillStyle = 'rgba(0,0,0,.55)'; x.filter = 'blur(26px)'; x.beginPath(); x.ellipse(W / 2, 1420, 380, 46, 0, 0, Math.PI * 2); x.fill(); x.filter = 'none';
    return BG }
  function fondoRapido(x, t) {
    x.drawImage(fondoFijo(), 0, 0);
    const r = x.createRadialGradient(W / 2 + Math.sin(t * .6) * 120, 900, 40, W / 2, 900, 820);
    r.addColorStop(0, 'rgba(215,20,26,.34)'); r.addColorStop(.55, 'rgba(215,20,26,.08)'); r.addColorStop(1, 'rgba(215,20,26,0)');
    x.fillStyle = r; x.fillRect(0, 0, W, 1380) }
  async function muxerLib() {
    if (window.Mp4Muxer) return window.Mp4Muxer;
    await new Promise((ok, ko) => { const s = document.createElement('script'); s.src = '/mp4-muxer.js'; s.onload = ok; s.onerror = ko; document.head.appendChild(s) });
    return window.Mp4Muxer }
  function cuadro(x, fotos, cfg, t, seg) {
    fondoRapido(x, t);
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const i = Math.min(fotos.length - 1, Math.floor(t / seg)), u = (t - i * seg) / seg;
    const ease = z => z < .5 ? 2 * z * z : 1 - Math.pow(-2 * z + 2, 2) / 2;
    const fadeIn = i > 0 ? Math.min(1, u / .12) : Math.min(1, t / .4), fadeOut = i < fotos.length - 1 ? Math.min(1, (1 - u) / .12) : 1;
    const ar = fotos[i].c.width / fotos[i].c.height;
    if (ar > 1.9) {   // producto ancho (paragolpe, radiador...): barrido con zoom de punta a punta y después se abre el plano
      const sw = Math.min(980 / ar, 1050) * ar, Z = 1.75, V = (2600 / Z) * (W / H) * Math.tan(.42), amp = Math.max(0, sw / 2 - V * .78);
      const dir = i % 2 ? -1 : 1;
      let s, tx, ry;
      if (u < .68) { const z = ease(u / .68); s = Z; tx = dir * amp * (1 - 2 * z); ry = dir * (.10 - .2 * z) }
      else { const z = ease((u - .68) / .32); s = Z + (1 - Z) * z; tx = -dir * amp * (1 - z); ry = -dir * .10 * (1 - z) }
      dibujar3D(fotos[i], ry, -.03, s, Math.min(fadeIn, fadeOut), tx);
    } else {
      const ry = (ease(u) - .5) * 2 * .34 * (i % 2 ? -1 : 1), rx = Math.sin(u * Math.PI) * .07 - .03, s = .92 + .1 * u;
      dibujar3D(fotos[i], ry, rx, s, Math.min(fadeIn, fadeOut));
    }
    x.drawImage(gl_c, 0, 70);
    textos(x, cfg, t) }
  // música de fondo generada acá (sin derechos de autor) + voz opcional, con la música bajando cuando habla
  async function pistaAudio(dur, vozBuf) {
    const SR = 48000, ctx = new OfflineAudioContext(2, Math.ceil(SR * dur), SR);
    const master = ctx.createGain(); master.gain.value = .9; master.connect(ctx.destination);
    const mus = ctx.createGain(); mus.connect(master);
    const bpm = 100, beat = 60 / bpm;
    const acordes = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];   // Am F C G
    const hz = m => 440 * Math.pow(2, (m - 69) / 12);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.connect(mus);
    for (let t = 0, k = 0; t < dur; t += beat * 4, k++) {
      const ac = acordes[k % 4];
      for (const m of ac) for (const det of [-6, 6]) {   // colchón
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = det;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.018, t + .4); g.gain.setValueAtTime(.018, t + beat * 4 - .3); g.gain.linearRampToValueAtTime(0, t + beat * 4 + .2);
        o.connect(g); g.connect(lp); o.start(t); o.stop(t + beat * 4 + .3) }
      const bajo = ctx.createOscillator(), gb = ctx.createGain(); bajo.type = 'sine'; bajo.frequency.value = hz(ac[0] - 24);
      gb.gain.setValueAtTime(0, t); gb.gain.linearRampToValueAtTime(.12, t + .05); gb.gain.exponentialRampToValueAtTime(.02, t + beat * 4); bajo.connect(gb); gb.connect(mus); bajo.start(t); bajo.stop(t + beat * 4);
      for (let j = 0; j < 8; j++) {   // arpegio suave
        const tt = t + j * beat / 2; if (tt > dur) break;
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = hz(ac[j % 3] + 12 + (j > 3 ? 12 : 0));
        g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(.045, tt + .01); g.gain.exponentialRampToValueAtTime(.001, tt + .45);
        o.connect(g); g.connect(mus); o.start(tt); o.stop(tt + .5) }
      for (let j = 0; j < 4; j++) {   // pulso grave
        const tt = t + j * beat; if (tt > dur) break;
        const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(110, tt); o.frequency.exponentialRampToValueAtTime(45, tt + .15);
        g.gain.setValueAtTime(.18, tt); g.gain.exponentialRampToValueAtTime(.001, tt + .25); o.connect(g); g.connect(mus); o.start(tt); o.stop(tt + .3) }
    }
    const base = vozBuf ? .32 : .75;
    mus.gain.setValueAtTime(0, 0); mus.gain.linearRampToValueAtTime(base, .8); mus.gain.setValueAtTime(base, dur - 1.5); mus.gain.linearRampToValueAtTime(0, dur);
    if (vozBuf) {
      const vb = await ctx.decodeAudioData(vozBuf.slice(0)); const src = ctx.createBufferSource(), gv = ctx.createGain();
      src.buffer = vb; gv.gain.value = 1.0; src.connect(gv); gv.connect(master); src.start(.7);
    }
    return ctx.startRendering();
  }
  async function codificarAudio(buf, mux) {
    let err = null;
    const enc = new AudioEncoder({ output: (c, m) => mux.addAudioChunk(c, m), error: e => err = e });
    enc.configure({ codec: 'mp4a.40.2', sampleRate: buf.sampleRate, numberOfChannels: 2, bitrate: 160000 });
    const L = buf.getChannelData(0), R = buf.getChannelData(1), N = 1024;
    for (let i = 0; i < buf.length; i += N) {
      const n = Math.min(N, buf.length - i), d = new Float32Array(n * 2); d.set(L.subarray(i, i + n), 0); d.set(R.subarray(i, i + n), n);
      const ad = new AudioData({ format: 'f32-planar', sampleRate: buf.sampleRate, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(i * 1e6 / buf.sampleRate), data: d });
      enc.encode(ad); ad.close(); if (err) throw err;
    }
    await enc.flush();
  }
  // grabación cuadro por cuadro (30 fps exactos, MP4 H.264 con índice: se puede adelantar y Mercado Libre lo lee bien)
  async function grabar(cfg) {
    const fotos = await preparar(cfg.fotos), seg = cfg.seg || 4.2, dur = seg * fotos.length, nf = Math.round(dur * FPS);
    const M = await muxerLib();
    const target = new M.ArrayBufferTarget();
    let sonido = null;
    if (cfg.musica !== false && window.AudioEncoder) {
      const sup = await AudioEncoder.isConfigSupported({ codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 160000 }).catch(() => ({}));
      if (sup.supported) sonido = await pistaAudio(dur, cfg.vozBuf || null);
    }
    const mux = new M.Muxer({ target, video: { codec: 'avc', width: W, height: H, frameRate: FPS }, ...(sonido ? { audio: { codec: 'aac', sampleRate: 48000, numberOfChannels: 2 } } : {}), fastStart: 'in-memory' });
    if (sonido) await codificarAudio(sonido, mux);
    let err = null;
    const enc = new VideoEncoder({ output: (ch, meta) => mux.addVideoChunk(ch, meta), error: e => err = e });
    enc.configure({ codec: 'avc1.640028', width: W, height: H, bitrate: 8e6, framerate: FPS, avc: { format: 'avc' } });
    const C = document.createElement('canvas'); C.width = W; C.height = H; const x = C.getContext('2d');
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    for (let f = 0; f < nf; f++) {
      if (err) throw err;
      cuadro(x, fotos, cfg, f / FPS, seg);
      const vf = new VideoFrame(C, { timestamp: Math.round(f * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
      enc.encode(vf, { keyFrame: f % 60 === 0 }); vf.close();
      if (enc.encodeQueueSize > 8) await new Promise(r => setTimeout(r, 5));
    }
    await enc.flush(); mux.finalize();
    const blob = new Blob([target.buffer], { type: 'video/mp4' });
    const b64 = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob) });
    const j = await (await fetch('/api/pub/clip', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ n: cfg.n, ext: 'mp4', data: b64 }) })).json();
    return { mime: 'video/mp4', bytes: blob.size, dur, frames: nf, audio: !!sonido, ...j };
  }
  // fotograma de prueba (para revisar sin grabar)
  async function foto(cfg, t = 2) {
    const fotos = await preparar(cfg.fotos.slice(0, 1));
    const C = document.createElement('canvas'); C.width = W; C.height = H; const x = C.getContext('2d');
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    fondo(x, t); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    dibujar3D(fotos[0], cfg.ry ?? .35, -.03, 1, 1); x.drawImage(gl_c, 0, 70); textos(x, cfg, 5);
    return C }
  return { grabar, foto, recortar, load };
})();
'ok'
