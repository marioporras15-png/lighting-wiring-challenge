// Pantallas: inicio (nombre), menú, etapas 1 y 2, ranking. Las etapas 3 y 4 están en terminales.js y planta.js.
const App = (() => {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = Sim.esc;
  let main;

  // ---------- Dibujos ----------
  function elemSVG(e) {
    if (e.k === 'tab') return Sim.tablero(e.x, e.y);
    if (e.k === 'hr') return `<text x="${e.x}" y="${e.y + (e.y < 40 ? 4 : 20)}" dx="${e.y < 40 ? 8 : 0}" font-size="13" font-weight="700" fill="#555" text-anchor="${e.y < 40 ? 'start' : 'middle'}">${esc(e.l || '')}</text>`;
    if (e.k === 'lum' || e.k === 'lumE') return Sim.lum(e.x, e.y, { emerg: e.k === 'lumE', label: e.l, zona: e.z });
    return Sim.dispositivo(e.k, e.x, e.y, { label: e.l });
  }
  // Etiqueta de conductores como en la capacitación ECD01: "R,F+T", "R1,R2,N,F+T"
  const ORD_ETQ = ['R', 'R1', 'R2', 'N', 'F', 'C'];
  const etiqueta = c => { const v = ORD_ETQ.filter(k => c.includes(k)).join(','); return c.includes('T') ? v + '+T' : v; };
  function tramoSVG(a, b, t, o = {}) {
    const tc = TIPOS_CABLE[t], cond = o.cond || tc.cond;
    const pts = Sim.ruta(a, b, o.off || 0, o.pref);
    const op = o.tenue ? ' opacity=".3"' : '';
    let s = '';
    if (o.hl) s += `<path d="${Sim.d(pts)}" fill="none" stroke="#ffd84d" stroke-width="12" stroke-linejoin="round" opacity=".8"/>`;
    s += `<path d="${Sim.d(pts)}" fill="none" stroke="${tc.color}" stroke-width="${o.hl ? 3.5 : 2.4}" stroke-linejoin="round"${tc.dash ? ` stroke-dasharray="${tc.dash}"` : ''}${op}/>`;
    if (o.flecha) {   // home run: flecha abierta hacia el tablero
      const [x2, y2] = pts[pts.length - 1], [x1, y1] = pts[pts.length - 2], an = Math.atan2(y2 - y1, x2 - x1);
      const P = da => `${(x2 - 10 * Math.cos(an + da)).toFixed(1)} ${(y2 - 10 * Math.sin(an + da)).toFixed(1)}`;
      s += `<path d="M${P(.45)}L${x2} ${y2}L${P(-.45)}" fill="none" stroke="${tc.color}" stroke-width="2"/>`;
    }
    if (o.marcas && cond) s += Sim.marcas(pts, cond, tc.color, o.k || 1);
    if (o.lbl) {
      const [mx, my, horiz] = Sim.medio(pts), q = o.lbl === '?', k = o.k || 1;
      const at = horiz ? `x="${mx}" y="${my + ((o.lado || -1) < 0 ? -6 - 9 * k : 12 + 10 * k)}" text-anchor="middle"` : `x="${mx + 5 + 10 * k}" y="${my + 4}" text-anchor="start"`;
      s += `<text ${at} class="t-cond${q ? ' q' : ''}">${esc(o.lbl)}</text>`;
    }
    if (o.tag) { const m = Sim.medio(pts); s += `<text x="${m[0] - (o.marcas ? 22 : 0)}" y="${m[1] - 8}" font-size="12" font-weight="700" fill="${tc.color}" text-anchor="middle">${esc(o.tag)}</text>`; }
    return s;
  }
  // rev = true muestra también las marcas y la etiqueta del tramo preguntado
  function miniDib(sp, rev) {
    let s = `<svg class="plano mini" viewBox="0 0 420 180" role="img" aria-label="Detalle de plano">`;
    sp.tramos.forEach(t => {
      const A = sp.elems[t.a], B = sp.elems[t.b], cond = t.c || TIPOS_CABLE[t.t].cond, ver = !t.hl || rev;
      s += tramoSVG(A, B, t.t, { hl: t.hl, off: t.off, pref: t.pref, cond, lado: t.lado, flecha: B.k === 'hr', marcas: ver, k: 1.4, lbl: ver ? (cond ? etiqueta(cond) : '') : '?' });
    });
    sp.elems.forEach(e => s += elemSVG(e));
    return s + '</svg>';
  }

  function escena(n) {
    const W = (x1, y1, x2, y2) => Sim.muros([[x1, y1, x2, y2]]);
    let s = '';
    if (n.startsWith('sym:')) {
      const k = n.slice(4);
      s = `<g transform="translate(210 95) scale(2.6) translate(-210 -95)">${Sim.dispositivo(k, 210, 95)}</g>`;
    } else if (n === 'pasillo2' || n === 'pasillo3') {
      s = W(30, 60, 390, 130) + Sim.puerta({ h: [30, 75], o: [30, 115], s: 1 }) + Sim.puerta({ h: [390, 75], o: [390, 115], s: -1 });
      if (n === 'pasillo3') s += Sim.puerta({ h: [190, 60], o: [230, 60], s: -1 });
      [110, 210, 310].forEach(x => s += Sim.lum(x, 95, {}));
      s += `<text x="55" y="160" class="t-q">¿?</text><text x="355" y="160" class="t-q">¿?</text>` + (n === 'pasillo3' ? `<text x="200" y="40" class="t-q">¿?</text>` : '');
    } else if (n === 'cuarto') {
      s = W(60, 25, 360, 165) + Sim.puerta({ h: [90, 165], o: [140, 165], s: 1 }) + Sim.tablero(300, 50, { label: 'TA' });
      [[150, 75], [260, 75], [150, 125], [260, 125]].forEach(([x, y]) => s += Sim.lum(x, y, { lit: true }));
      s += `<text x="210" y="15" class="t-cap" text-anchor="middle">CUARTO ELÉCTRICO · nadie adentro, luz encendida</text>`;
    } else if (n === 'exterior') {
      s = `<rect x="0" y="0" width="420" height="180" fill="#1d2440"/><circle cx="360" cy="40" r="18" fill="#f4f0c8"/><circle cx="368" cy="34" r="16" fill="#1d2440"/>`;
      s += `<rect x="40" y="80" width="140" height="90" fill="#3a4466"/><rect x="0" y="165" width="420" height="15" fill="#2c3352"/>`;
      [230, 310].forEach(x => s += `<line x1="${x}" y1="165" x2="${x}" y2="90" stroke="#9aa3c7" stroke-width="4"/><circle cx="${x}" cy="88" r="9" fill="#ffd84d"/>`);
      s += `<text x="110" y="70" class="t-cap" style="fill:#dfe3f5" text-anchor="middle">ACCESO VEHICULAR</text>`;
    } else if (n === 'sala') {
      s = W(40, 20, 380, 165) + `<rect x="130" y="70" width="160" height="50" rx="6" fill="#e9e3d6" stroke="#777"/><line x1="370" y1="45" x2="370" y2="140" stroke="#222" stroke-width="5"/>`;
      [[100, 50], [320, 50], [100, 140], [320, 140]].forEach(([x, y]) => s += Sim.lum(x, y, {}));
      s += `<text x="210" y="100" class="t-cap" text-anchor="middle">SALA DE JUNTAS</text><text x="350" y="160" class="t-cap" text-anchor="end">pantalla</text>`;
    } else if (n === 'puerta') {
      s = W(40, 25, 380, 165) + Sim.puerta({ h: [150, 165], o: [230, 165], s: 1 });
      const m = (x, y, l) => `<circle cx="${x}" cy="${y}" r="13" fill="#fff" stroke="#3b1f7a" stroke-width="2" stroke-dasharray="3 2"/><text x="${x}" y="${y + 5}" font-size="14" font-weight="700" text-anchor="middle" fill="#3b1f7a">${l}</text>`;
      s += m(115, 150, 'A') + m(262, 150, 'B') + m(365, 60, 'C');
      s += `<text x="190" y="100" class="t-cap" text-anchor="middle">bisagras ← | → manija</text>`;
    } else if (n === 'marcas') {
      const a = { x: 70, y: 90 }, b = { x: 350, y: 90 }, pts = Sim.ruta(a, b);
      s = `<path d="${Sim.d(pts)}" fill="none" stroke="#111" stroke-width="2"/><g transform="translate(210 90) scale(2.4) translate(-210 -90)">${Sim.marcas(pts, ['F', 'R', 'T'])}</g>`;
      s += Sim.lum(a.x, a.y, { zona: 'a' }) + Sim.sw(b.x, b.y, 'S', { label: 'a' });
    } else if (n === 'ppos') {
      const el = [{ k: 'OS', x: 70, y: 60, l: 'OS-1' }, { k: 'PP', x: 210, y: 60, l: 'PP-1' }, { k: 'lum', x: 320, y: 60 }, { k: 'lum', x: 320, y: 140 }];
      s = tramoSVG(el[0], el[1], 'control', { marcas: true }) + tramoSVG(el[1], el[2], 'controlado', { marcas: true }) + tramoSVG(el[2], el[3], 'controlado', { marcas: true }) + el.map(elemSVG).join('');
    }
    return `<svg class="plano mini" viewBox="0 0 420 180" role="img" aria-label="Escena">${s}</svg>`;
  }

  // ---------- Encabezado ----------
  function encabezado() {
    const j = Datos.jugador();
    $('#jug').textContent = j ? j.nombre : '';
    $('#xp').textContent = j ? `${Datos.total(j)} / 400 XP` : '';
    $('#barra-jug').hidden = !j;
  }

  function ir(p, arg) {
    window.scrollTo(0, 0);
    if (p !== 'inicio' && !Datos.jugador()) p = 'inicio';
    encabezado();
    main.className = 'pant-' + p;
    ({ inicio, menu, e1: etapa1, e2: etapa2, e3: () => Terminales.iniciar(main), e4: () => Planta.iniciar(main, arg), ranking })[p]();
  }

  // ---------- Inicio ----------
  function inicio() {
    const j = Datos.jugador();
    main.innerHTML = `
      <section class="hero">
        <div class="hero-txt">
          <h1>Lighting Wiring Challenge</h1>
          <p class="lead">Simulador de cableado de iluminación para ingenieros junior y modeladores BIM. Identifica conductores, reconoce controles, conecta terminales y cablea plantas como en Revit, luego simula y valida.</p>
          <form id="f-nombre" class="f-nombre" autocomplete="off">
            <label for="nombre">Escribe tu nombre para comenzar</label>
            <div class="fila">
              <input id="nombre" name="nombre" maxlength="40" required minlength="2" placeholder="Nombre y apellido" value="${j ? esc(j.nombre) : ''}">
              <button class="btn prim" type="submit">Comenzar</button>
            </div>
            <p class="ayuda" id="msg-nombre">Tu nombre aparece en el ranking junto con tu puntaje.</p>
          </form>
        </div>
        <div class="hero-plano">${heroPlano()}</div>
      </section>`;
    $('#f-nombre').addEventListener('submit', e => {
      e.preventDefault();
      const v = $('#nombre').value.trim();
      if (v.length < 2) { $('#msg-nombre').textContent = 'Escribe al menos 2 letras.'; return; }
      Datos.entrar(v); ir('menu');
    });
  }
  function heroPlano() {
    const el = [{ k: 'tab', x: 60, y: 210 }, { k: 'lum', x: 180, y: 90, z: 'a' }, { k: 'lum', x: 330, y: 90, z: 'a' }, { k: 'lumE', x: 330, y: 210, z: 'a' }, { k: 'S', x: 180, y: 290 }];
    let s = Sim.muros([[120, 40, 400, 320]]) + Sim.puerta({ h: [140, 320], o: [210, 320], s: 1 });
    const M = { marcas: true };
    s += tramoSVG(el[0], el[1], 'cola', { tag: 'TA-1', marcas: true }) + tramoSVG(el[1], el[2], 'controlado', M) + tramoSVG(el[2], el[3], 'controlado', M) + tramoSVG(el[2], el[3], 'emergencia', { off: 12, marcas: true }) + tramoSVG(el[1], el[4], 'apagador', { off: -20, marcas: true });
    el[1].lit = el[2].lit = el[3].lit = true;
    s += Sim.tablero(60, 210) + Sim.lum(180, 90, { lit: 1, zona: 'a' }) + Sim.lum(330, 90, { lit: 1, zona: 'a' }) + Sim.lum(330, 210, { lit: 1, emerg: 1, zona: 'a' }) + Sim.sw(180, 290, 'S', { on: 1, label: 'a' });
    return `<svg class="plano" viewBox="0 0 440 340" role="img" aria-label="Ejemplo de planta cableada">${Sim.reticula([0, 0, 440, 340])}${s}</svg>`;
  }

  // ---------- Menú ----------
  function menu() {
    const j = Datos.jugador(), e = Datos.etapas(j);
    const et = [
      { k: 'e1', n: 'Etapa 1', t: 'Tipos de cableado', d: 'Qué conductores lleva cada tramo: cola, potencia controlada, apagador, emergencia, control y three-way.', s: e.e1 },
      { k: 'e2', n: 'Etapa 2', t: 'Dispositivos de control', d: 'Reconoce apagadores, three-way, four-way, dimmer, Power Pack, sensores y fotocelda, y cuándo usar cada uno.', s: e.e2 },
      { k: 'e3', n: 'Etapa 3', t: 'Conexión de terminales', d: 'Conecta fase, neutro, tierra, retorno y puentes en apagador sencillo, three-way y four-way, y pruébalos.', s: e.e3 },
      { k: 'e4', n: 'Etapa 4', t: 'Cableado en planta', d: 'Ubica controles y cablea plantas: zonas, circuitos, three-way, sensores con Power Pack y emergencia.', s: e.e4 }
    ];
    main.innerHTML = `
      <section class="menu">
        <h1>Hola, ${esc(j.nombre)}</h1>
        <p class="lead">Avanza en orden o entra a la etapa que quieras. Cada etapa vale 100 XP; se guarda tu mejor puntaje.</p>
        <div class="etapas">${et.map(x => `
          <button class="etapa" data-ir="${x.k}">
            <span class="et-n">${x.n}</span><span class="et-t">${x.t}</span><span class="et-d">${x.d}</span>
            <span class="et-bar"><i style="width:${x.s}%"></i></span><span class="et-s">${x.s} / 100 XP</span>
          </button>`).join('')}
        </div>
        ${convenciones()}
        <p class="nota">Plantas, nombres e identificadores ficticios. Los colores son convenciones gráficas del plano, no colores de aislamiento. Las convenciones marcadas como provisionales están pendientes de definir por ingeniería. Basado en la capacitación ECD01 – Criterio de Diseño: Cableado de Iluminación.</p>
      </section>`;
    main.querySelectorAll('[data-ir]').forEach(b => b.onclick = () => ir(b.dataset.ir));
  }
  function convenciones(abierto) {
    return `<details class="conv"${abierto ? ' open' : ''}><summary>Convenciones de cableado</summary><div class="conv-l">${Object.values(TIPOS_CABLE).map(t => `
      <div class="conv-i"><svg viewBox="0 0 60 14" width="60" height="14"><line x1="2" y1="7" x2="58" y2="7" stroke="${t.color}" stroke-width="4"${t.dash ? ` stroke-dasharray="${t.dash}"` : ''}/></svg>
      <div><b>${t.nombre}</b> <code>${t.cond ? t.cond.join(' + ') : 'según tramo'}</code>${t.provisional ? ' <span class="prov">provisional</span>' : ''}<br><span>${t.uso}</span></div></div>`).join('')}
      </div><div class="conv-c">${Object.entries(CONDUCTORES).map(([k, c]) => `<span><i class="dot" style="background:${c.c}"></i><b>${k}</b> ${c.n}</span>`).join('')}</div></details>`;
  }

  // ---------- Etapa 1 ----------
  function etapa1() {
    let i = 0, aciertos = 0, intento = false;
    const pinta = () => {
      if (i >= ETAPA1.length) return fin('e1', aciertos, ETAPA1.length, 'Tipos de cableado');
      const ex = ETAPA1[i], tc = TIPOS_CABLE[ex.tipo];
      intento = false;
      main.innerHTML = `
        <section class="ej">
          ${cabeza('Etapa 1 · Tipos de cableado', i, ETAPA1.length)}
          <div class="ej-g">
            <div class="ej-dib">${miniDib(ex.dib)}<p class="cap"><span class="sw-c" style="background:${tc.color}"></span>${tc.nombre}${ex.nota ? ` · <em>${ex.nota}</em>` : ''}</p></div>
            <div class="ej-p">
              <h2>${ex.titulo}</h2>
              <p>${ex.pregunta}</p>
              <div class="chips" role="group" aria-label="Conductores">${OPC_CONDUCTORES.map(k => `
                <label class="chip"><input type="checkbox" value="${k}"><span><i class="dot" style="background:${CONDUCTORES[k].c}"></i><b>${k}</b> ${CONDUCTORES[k].n}</span></label>`).join('')}
              </div>
              <div class="acc"><button class="btn prim" id="val">Validar</button><button class="btn" id="sig" hidden>Siguiente</button></div>
              <div id="fb" class="fb" aria-live="polite"></div>
            </div>
          </div>
          ${convenciones()}
        </section>`;
      $('#val').onclick = () => {
        const sel = [...main.querySelectorAll('.chip input:checked')].map(x => x.value);
        const falta = ex.ok.filter(k => !sel.includes(k)), sobra = sel.filter(k => !ex.ok.includes(k));
        const fb = $('#fb');
        if (!falta.length && !sobra.length) {
          if (!intento) aciertos++;
          fb.className = 'fb bien';
          fb.innerHTML = `<h3>Correcto: ${ex.ok.join(' + ')}</h3><ul>${ex.ok.map(k => `<li><b>${k}</b> — ${CONDUCTORES[k].d}</li>`).join('')}</ul>`;
          $('.ej-dib svg').outerHTML = miniDib(ex.dib, true);
          $('#val').hidden = true; $('#sig').hidden = false; $('#sig').focus();
          main.querySelectorAll('.chip input').forEach(x => x.disabled = true);
        } else {
          intento = true;
          fb.className = 'fb mal';
          fb.innerHTML = `<h3>Todavía no. Revisa esto:</h3><ul>${falta.map(k => `<li><b>Falta ${k}.</b> ${(ex.falta && ex.falta[k]) || FALTA[k]}</li>`).join('')}${sobra.map(k => `<li><b>Sobra ${k}.</b> ${(ex.sobra && ex.sobra[k]) || SOBRA[k]}</li>`).join('')}</ul><p class="ayuda">Corrige tu selección y vuelve a validar.</p>`;
        }
      };
      $('#sig').onclick = () => { i++; pinta(); };
    };
    pinta();
  }

  // ---------- Etapa 2 ----------
  function etapa2() {
    let i = 0, aciertos = 0, intento = false;
    const pinta = () => {
      if (i >= ETAPA2.length) return fin('e2', aciertos, ETAPA2.length, 'Dispositivos de control');
      const q = ETAPA2[i]; intento = false;
      main.innerHTML = `
        <section class="ej">
          ${cabeza('Etapa 2 · Dispositivos de control', i, ETAPA2.length)}
          <div class="ej-g">
            <div class="ej-dib">${escena(q.escena)}</div>
            <div class="ej-p">
              <h2>${q.pregunta}</h2>
              <div class="ops">${q.op.map((o, k) => `<button class="op" data-k="${k}">${esc(o.t)}</button>`).join('')}</div>
              <div class="acc"><button class="btn prim" id="sig" hidden>Siguiente</button></div>
              <div id="fb" class="fb" aria-live="polite"></div>
            </div>
          </div>
          ${i < 3 ? simbologia() : ''}
        </section>`;
      main.querySelectorAll('.op').forEach(b => b.onclick = () => {
        const o = q.op[+b.dataset.k], fb = $('#fb');
        if (o.ok) {
          if (!intento) aciertos++;
          b.classList.add('ok'); main.querySelectorAll('.op').forEach(x => x.disabled = true);
          fb.className = 'fb bien'; fb.innerHTML = `<h3>Correcto</h3><p>${o.por}</p>`;
          $('#sig').hidden = false; $('#sig').focus();
        } else {
          intento = true; b.classList.add('no'); b.disabled = true;
          fb.className = 'fb mal'; fb.innerHTML = `<h3>No es correcto</h3><p>${o.por}</p><p class="ayuda">Intenta con otra opción.</p>`;
        }
      });
      $('#sig').onclick = () => { i++; pinta(); };
    };
    pinta();
  }
  function simbologia() {
    const ks = ['S', 'S3', 'S4', 'SD', 'PP', 'OS', 'PC'];
    const linea = (cond, col) => { const pts = [[4, 30], [66, 30]]; return `<path d="M4 30H66" stroke="${col}" stroke-width="1.6"/>${Sim.marcas(pts, cond, col)}`; };
    return `<details class="conv"><summary>Simbología (estilo de los planos de la empresa; PP, OS y PC provisionales)</summary><div class="simb">${ks.map(k => `
      <div><svg viewBox="0 0 70 60" width="70" height="60">${Sim.dispositivo(k, 35, 30)}</svg><span>${NOMBRE_DISP[k]}</span></div>`).join('')}
      <div><svg viewBox="0 0 70 60" width="70" height="60">${Sim.lum(35, 30, {})}</svg><span>Luminaria panel LED 2x4</span></div>
      <div><svg viewBox="0 0 70 60" width="70" height="60">${Sim.lum(35, 30, { emerg: 1 })}</svg><span>Luminaria con balastro de emergencia</span></div>
      <div><svg viewBox="0 0 70 60" width="70" height="60">${Sim.tablero(35, 36)}</svg><span>Tablero</span></div>
      <div><svg viewBox="0 0 70 60" width="70" height="60">${linea(['F', 'R', 'T'], '#111')}</svg><span>Canalización: una raya por conductor, "_/" = tierra</span></div>
      <div><svg viewBox="0 0 70 60" width="70" height="60">${linea(['F'], '#d32f2f')}</svg><span>Cableado de luminaria de emergencia</span></div></div></details>`;
  }

  function cabeza(t, i, n) {
    return `<div class="cab"><button class="btn link" data-volver>← Menú</button><span>${t}</span><span class="prog">${i + 1} / ${n}</span></div><div class="pbar"><i style="width:${100 * i / n}%"></i></div>`;
  }
  function fin(et, a, n, nombre) {
    const s = Math.round(100 * a / n);
    Datos.registrar(et, null, s); encabezado();
    main.innerHTML = `<section class="fin"><h1>${nombre}: ${s} XP</h1><p class="lead">Acertaste ${a} de ${n} al primer intento. Se guarda tu mejor puntaje.</p>
      <div class="acc"><button class="btn prim" data-ir="${et === 'e1' ? 'e2' : 'e3'}">Siguiente etapa</button><button class="btn" data-ir="${et}">Repetir</button><button class="btn" data-ir="menu">Menú</button></div></section>`;
    main.querySelectorAll('[data-ir]').forEach(b => b.onclick = () => ir(b.dataset.ir));
  }

  // ---------- Ranking ----------
  async function ranking() {
    main.innerHTML = `<section class="rank"><div class="cab"><button class="btn link" data-volver>← Menú</button><span>Ranking</span></div><h1>Ranking</h1><p id="rk-msg" class="lead">Cargando…</p><div id="rk"></div></section>`;
    const r = await Ranking.listar();
    const yo = Datos.jugador();
    $('#rk-msg').textContent = r.compartido ? 'Puntajes de todos los participantes.' : 'Puntajes guardados en este dispositivo. Para un ranking compartido entre todos, configura Firebase (ver README).';
    $('#rk').innerHTML = r.filas.length ? `<div class="scroll"><table><thead><tr><th>#</th><th>Nombre</th><th>Etapa 1</th><th>Etapa 2</th><th>Etapa 3</th><th>Etapa 4</th><th>Total</th></tr></thead><tbody>${r.filas.map((f, k) => `
      <tr${yo && Datos.clave(f.nombre) === Datos.clave(yo.nombre) ? ' class="yo"' : ''}><td>${k + 1}</td><td>${esc(f.nombre)}</td><td>${+f.e1 || 0}</td><td>${+f.e2 || 0}</td><td>${+f.e3 || 0}</td><td>${+f.e4 || 0}</td><td><b>${+f.total || 0}</b></td></tr>`).join('')}</tbody></table></div>` : '<p>Aún no hay puntajes.</p>';
  }

  function init() {
    main = $('#app');
    document.addEventListener('click', e => { if (e.target.closest('[data-volver]')) ir('menu'); });
    $('#b-menu').onclick = () => ir('menu');
    $('#b-rank').onclick = () => ir('ranking');
    $('#b-salir').onclick = () => { Datos.salir(); ir('inicio'); };
    ir(Datos.jugador() ? 'menu' : 'inicio');
  }
  document.addEventListener('DOMContentLoaded', init);

  return { ir, encabezado, tramoSVG, miniDib, convenciones, cabeza };
})();
