// Etapa 3. Conexión de terminales: apagador sencillo, three-way y four-way.
const Terminales = (() => {
  const esc = Sim.esc;
  const UP = [0, -1], DN = [0, 1], RT = [1, 0];

  const TAB = [
    { id: 'TA.F', x: 170, y: 225, lab: 'F', tipo: 'F', out: RT },
    { id: 'TA.N', x: 170, y: 265, lab: 'N', tipo: 'N', out: RT },
    { id: 'TA.T', x: 170, y: 305, lab: 'T', tipo: 'T', out: RT }
  ];
  const LUM = [
    { id: 'LUM.L', x: 415, y: 110, lab: 'L', tipo: 'L', out: DN },
    { id: 'LUM.N', x: 460, y: 110, lab: 'N', tipo: 'N', out: DN },
    { id: 'LUM.T', x: 505, y: 110, lab: 'T', tipo: 'T', out: DN }
  ];
  const caja = (id, k, x, nom, ts) => ({ id, k, x, y: 390, w: 160, h: 90, nom, ts });
  const t3 = (id, x) => [
    { id: `${id}.C`, x: x + 22, y: 390, lab: 'C', tipo: 'C', out: UP },
    { id: `${id}.P1`, x: x + 62, y: 390, lab: '1', tipo: 'P', out: UP },
    { id: `${id}.P2`, x: x + 100, y: 390, lab: '2', tipo: 'P', out: UP },
    { id: `${id}.T`, x: x + 138, y: 390, lab: 'T', tipo: 'T', out: UP }
  ];

  const EJ = [
    {
      id: 'sencillo', titulo: 'Apagador sencillo',
      intro: 'Conecta el tablero, la luminaria y el apagador sencillo. La luminaria debe encender y apagar con el apagador.',
      cajas: [caja('S1', 'S', 640, 'Apagador sencillo', [
        { id: 'S1.C', x: 665, y: 390, lab: '1', tipo: 'C', out: UP },
        { id: 'S1.1', x: 715, y: 390, lab: '2', tipo: 'C', out: UP },
        { id: 'S1.T', x: 775, y: 390, lab: 'T', tipo: 'T', out: UP }])]
    },
    {
      id: 'threeway', titulo: 'Three-way',
      intro: 'Dos three-way controlan la misma luminaria. La fase llega al común de uno, entre ellos van dos puentes y del común del otro sale el retorno.',
      cajas: [caja('S3A', 'S3', 260, 'Three-way 1', t3('S3A', 260)), caja('S3B', 'S3', 640, 'Three-way 2', t3('S3B', 640))],
      pares: [['S3A', ['P1', 'P2'], 'S3B', ['P1', 'P2']]]
    },
    {
      id: 'fourway', titulo: 'Four-way',
      intro: 'Tres puntos de control: three-way en los extremos y four-way en medio. Los puentes entran por un lado del four-way y salen por el otro.',
      cajas: [caja('S3A', 'S3', 230, 'Three-way 1', t3('S3A', 230)),
        caja('S4', 'S4', 450, 'Four-way', [
          { id: 'S4.A1', x: 468, y: 390, lab: 'A1', tipo: 'P', out: UP }, { id: 'S4.A2', x: 500, y: 390, lab: 'A2', tipo: 'P', out: UP },
          { id: 'S4.B1', x: 545, y: 390, lab: 'B1', tipo: 'P', out: UP }, { id: 'S4.B2', x: 577, y: 390, lab: 'B2', tipo: 'P', out: UP },
          { id: 'S4.T', x: 530, y: 480, lab: 'T', tipo: 'T', out: DN }]),
        caja('S3B', 'S3', 680, 'Three-way 2', t3('S3B', 680))],
      pares: [['S3A', ['P1', 'P2'], 'S4', ['A1', 'A2']], ['S4', ['B1', 'B2'], 'S3B', ['P1', 'P2']]]
    }
  ];
  EJ.forEach(e => {
    e.disp = e.cajas.map(c => ({ id: c.id, k: c.k, nom: c.nom }));
    e.terms = [...TAB, ...LUM, ...e.cajas.flatMap(c => c.ts)];
  });

  const ETQ = { F: 'Fase', N: 'Neutro', T: 'Tierra', R: 'Retorno', P: 'Puente' };
  // Color del conductor = color de aislamiento (código 208/120V: fase negro, neutro blanco; tierra verde).
  // Las terminales se dibujan todas iguales (tornillo metálico) para no confundirlas con los cables.
  const COL = { F: CONDUCTORES.F.c, N: CONDUCTORES.N.c, T: CONDUCTORES.T.c, R: CONDUCTORES.R.c, P: CONDUCTORES.R1.c };
  const AIS = { F: CONDUCTORES.F.ais, N: CONDUCTORES.N.ais, T: CONDUCTORES.T.ais, R: CONDUCTORES.R.ais, P: `${CONDUCTORES.R1.ais} / ${CONDUCTORES.R2.ais}` };

  let main, ej, cons, hist, lab, pend, sel, estado, fallos, res;

  function iniciar(m) {
    main = m;
    const j = Datos.jugador();
    main.innerHTML = `<section class="ej">
      <div class="cab"><button class="btn link" data-volver>← Menú</button><span>Etapa 3 · Conexión de terminales</span></div>
      <h1>Conexión de terminales</h1>
      <p class="lead">Elige el conductor, toca una terminal y luego la otra para unirlas. Prueba los apagadores tocándolos y valida cuando termines.</p>
      <div class="etapas">${EJ.map(e => `<button class="etapa" data-e="${e.id}"><span class="et-t">${e.titulo}</span><span class="et-d">${e.intro}</span><span class="et-bar"><i style="width:${j.e3[e.id] || 0}%"></i></span><span class="et-s">${j.e3[e.id] || 0} / 100 XP</span></button>`).join('')}</div>
    </section>`;
    main.querySelectorAll('[data-e]').forEach(b => b.onclick = () => abrir(EJ.find(e => e.id === b.dataset.e)));
  }

  function abrir(e) {
    ej = e; cons = []; hist = []; lab = 'F'; pend = null; sel = null; estado = {}; fallos = 0; res = null;
    ej.disp.forEach(d => estado[d.id] = false);
    main.innerHTML = `<section class="ej term">
      <div class="cab"><button class="btn link" id="t-volver">← Ejercicios</button><span>Etapa 3 · ${ej.titulo}</span></div>
      <p class="lead">${ej.intro}</p>
      <div class="herr" role="toolbar" aria-label="Conductor">
        ${Object.keys(ETQ).map(k => `<button class="cond" data-l="${k}" style="--c:${COL[k]}"><b>${k === 'P' ? 'R1/R2' : k}</b> ${ETQ[k]} <span class="ais">${AIS[k]}</span></button>`).join('')}
        <span class="sep"></span>
        <button class="btn" id="t-undo">Deshacer</button><button class="btn" id="t-del" disabled>Eliminar conductor</button><button class="btn" id="t-clear">Borrar todo</button>
        <button class="btn prim" id="t-val">Validar</button>
      </div>
      <div class="lienzo"><svg id="t-svg" class="plano" viewBox="0 0 900 520" role="img" aria-label="Diagrama de conexiones"></svg></div>
      <p class="ayuda" id="t-hint">Toca una terminal para empezar un conductor.</p>
      <div id="t-fb" class="fb" aria-live="polite"></div>
    </section>`;
    main.querySelector('#t-volver').onclick = () => iniciar(main);
    main.querySelectorAll('.cond').forEach(b => b.onclick = () => { lab = b.dataset.l; pinta(); });
    main.querySelector('#t-undo').onclick = () => { if (hist.length) { cons = hist.pop(); sel = null; pinta(); } };
    main.querySelector('#t-clear').onclick = () => { if (cons.length) { hist.push(cons); cons = []; sel = null; pinta(); } };
    main.querySelector('#t-del').onclick = () => { if (sel != null) { hist.push(cons); cons = cons.filter((_, i) => i !== sel); sel = null; pinta(); } };
    main.querySelector('#t-val').onclick = validar;
    const svg = main.querySelector('#t-svg');
    svg.addEventListener('click', ev => {
      const t = ev.target.closest('[data-t]'), w = ev.target.closest('[data-w]'), d = ev.target.closest('[data-d]');
      if (t) return tocarTerm(t.dataset.t);
      if (w) { sel = +w.dataset.w; pend = null; return pinta(); }
      if (d) { estado[d.dataset.d] = !estado[d.dataset.d]; return pinta(); }
      pend = null; sel = null; pinta();
    });
    pinta();
  }

  function tocarTerm(id) {
    if (!pend) { pend = id; sel = null; return pinta(); }
    if (pend === id) { pend = null; return pinta(); }
    const ya = cons.some(c => (c.a === pend && c.b === id) || (c.a === id && c.b === pend));
    if (!ya) { hist.push(cons); cons = [...cons, { a: pend, b: id, lab }]; }
    pend = null; pinta();
  }

  function rutaTerm(ta, tb, k) {
    const st = 16 + (k % 5) * 7;
    const a2 = { x: ta.x + ta.out[0] * st, y: ta.y + ta.out[1] * st }, b2 = { x: tb.x + tb.out[0] * st, y: tb.y + tb.out[1] * st };
    const mid = Sim.ruta(a2, b2);
    return [[ta.x, ta.y], ...mid, [tb.x, tb.y]];
  }

  function pinta() {
    const T = Object.fromEntries(ej.terms.map(t => [t.id, t]));
    const lit = Motor.encendida(ej, cons, estado);
    let s = Sim.reticula([0, 0, 900, 520]);
    // Tablero y luminaria
    s += `<rect x="30" y="185" width="140" height="150" fill="#fff" stroke="#222" stroke-width="2"/>
      ${Sim.tablero(95, 205, { label: '' })}<text x="70" y="250" font-size="11" fill="#555">interruptor</text><text x="70" y="264" font-size="11" fill="#555">TA-1</text>
      <text x="100" y="176" class="t-cap" text-anchor="middle">TABLERO TA · TA-1</text>`;
    s += `<rect x="380" y="30" width="160" height="80" fill="#fff" stroke="#222" stroke-width="2"/>${Sim.lum(460, 62, { lit })}
      <text x="460" y="22" class="t-cap" text-anchor="middle">LUMINARIA ${lit ? '· ENCENDIDA' : '· APAGADA'}</text>`;
    // Cajas de apagadores con contactos internos
    for (const c of ej.cajas) {
      const on = estado[c.id];
      s += `<g data-d="${c.id}" class="caja-sw"><rect x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="6" fill="${on ? '#fff6d8' : '#fff'}" stroke="#222" stroke-width="2"/>
        <text x="${c.x + c.w / 2}" y="${c.y + c.h + 18}" class="t-cap" text-anchor="middle">${esc(c.nom.toUpperCase())} · tocar para operar</text>
        <g transform="translate(${c.x + 20} ${c.y + c.h - 22}) scale(.8)">${Sim.sw(0, 0, c.k, {})}</g>`;
      const P = id => T[`${c.id}.${id}`];
      const ln = (p, q) => `<line x1="${p.x}" y1="${p.y + 12}" x2="${q.x}" y2="${q.y + 12}" stroke="#555" stroke-width="3" stroke-linecap="round"/>`;
      if (c.k === 'S') s += on ? ln(P('C'), P('1')) : `<line x1="${P('C').x}" y1="${P('C').y + 12}" x2="${P('C').x + 35}" y2="${P('C').y + 32}" stroke="#555" stroke-width="3" stroke-linecap="round"/>`;
      if (c.k === 'S3') s += ln(P('C'), on ? P('P2') : P('P1'));
      if (c.k === 'S4') s += on ? ln(P('A1'), P('B2')) + ln(P('A2'), P('B1')) : ln(P('A1'), P('B1')) + ln(P('A2'), P('B2'));
      s += `<text x="${c.x + c.w / 2}" y="${c.y + c.h - 12}" font-size="12" text-anchor="middle" fill="#555">${c.k === 'S' ? (on ? 'encendido' : 'apagado') : c.k === 'S3' ? 'posición ' + (on ? 2 : 1) : (on ? 'cruzado' : 'directo')}</text></g>`;
    }
    // Conductores
    let np = 0;
    cons.forEach((c, k) => {
      const pts = rutaTerm(T[c.a], T[c.b], k), dd = Sim.d(pts);
      const pn = c.lab === 'P' ? np++ % 2 : 0;
      const col = c.lab === 'P' && pn ? CONDUCTORES.R2.c : COL[c.lab], txt = c.lab === 'P' ? (pn ? 'R2' : 'R1') : c.lab;
      if (sel === k) s += `<path d="${dd}" fill="none" stroke="#ffd84d" stroke-width="11" stroke-linejoin="round"/>`;
      // el neutro es blanco: se dibuja como cable blanco con borde gris para que se vea sobre el papel
      const cuerpo = c.lab === 'N'
        ? `<path d="${dd}" fill="none" stroke="#6f6f6f" stroke-width="5.4" stroke-linejoin="round"/><path d="${dd}" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>`
        : `<path d="${dd}" fill="none" stroke="${col}" stroke-width="3.2" stroke-linejoin="round"/>`;
      s += `<g data-w="${k}" class="cable"><path d="${dd}" fill="none" stroke="transparent" stroke-width="14"/>${cuerpo}</g>`;
      const m = Sim.medio(pts);
      s += `<text x="${m[0] + (m[2] ? 0 : 6)}" y="${m[1] - (m[2] ? 5 : 0)}" font-size="11" font-weight="700" fill="${col}">${txt}</text>`;
    });
    // Terminales
    for (const t of ej.terms) {
      const p = pend === t.id;
      s += `<g data-t="${t.id}" class="term"><circle cx="${t.x}" cy="${t.y}" r="16" fill="transparent"/>
        ${p ? `<circle cx="${t.x}" cy="${t.y}" r="13" fill="none" stroke="#10b3ad" stroke-width="4"/>` : ''}
        <circle cx="${t.x}" cy="${t.y}" r="8" fill="#e9e9e9" stroke="#444" stroke-width="1.6"/><line x1="${t.x - 5}" y1="${t.y}" x2="${t.x + 5}" y2="${t.y}" stroke="#444" stroke-width="1.6"/>
        <text x="${t.x + (t.out === RT ? -16 : 0)}" y="${t.out === UP ? t.y + 26 : t.out === DN ? t.y - 14 : t.y + 4}" font-size="12" font-weight="700" text-anchor="${t.out === RT ? 'end' : 'middle'}" fill="#222">${t.lab}</text></g>`;
    }
    main.querySelector('#t-svg').innerHTML = s;
    main.querySelectorAll('.cond').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === lab));
    main.querySelector('#t-del').disabled = sel == null;
    main.querySelector('#t-hint').textContent = pend ? `Conductor ${ETQ[lab]}: ahora toca la terminal de destino.` : sel != null ? 'Conductor seleccionado: puedes eliminarlo.' : `Conductor activo: ${ETQ[lab]}. Toca una terminal para empezar. Lee la letra de cada terminal: C = común, 1 y 2 = puentes, T = tierra, L = línea de la luminaria.`;
  }

  function validar() {
    const r = Motor.validarTerm(ej, cons), fb = main.querySelector('#t-fb');
    if (r.aprobado) {
      const s = Math.max(40, 100 - 15 * fallos - 5 * r.adv.length);
      Datos.registrar('e3', ej.id, s); App.encabezado();
      fb.className = 'fb bien';
      fb.innerHTML = `<h3>¡Aprobado! ${s} XP</h3><ul>${r.ok.map(x => `<li>${x}</li>`).join('')}${r.adv.map(x => `<li class="adv">${x}</li>`).join('')}</ul>
        <div class="acc"><button class="btn prim" id="t-sig">${ej === EJ[EJ.length - 1] ? 'Ir a la etapa 4' : 'Siguiente ejercicio'}</button></div>`;
      fb.querySelector('#t-sig').onclick = () => { const i = EJ.indexOf(ej); if (i < EJ.length - 1) abrir(EJ[i + 1]); else App.ir('e4'); };
    } else {
      fallos++;
      fb.className = 'fb mal';
      fb.innerHTML = `<h3>Todavía no se aprueba. Revisa esto:</h3><ul>${r.err.map(x => `<li>${x}</li>`).join('')}${r.adv.map(x => `<li class="adv">${x}</li>`).join('')}</ul>`;
    }
    fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  return { iniciar, EJ };
})();
