// Etapa 4. Editor de cableado sobre planta, simulación y validación.
const Planta = (() => {
  const esc = Sim.esc;
  let main, nv, est, undo, redo, tool, pend, sel, sim, simOn, verCond, vb, esp, activo = false;

  function iniciar(m, id) {
    main = m; activo = false;
    if (id) { const n = NIVELES.find(x => x.id === id); if (n) return abrir(n); }
    const j = Datos.jugador();
    main.innerHTML = `<section class="ej">
      <div class="cab"><button class="btn link" data-volver>← Menú</button><span>Etapa 4 · Cableado en planta</span></div>
      <h1>Cableado en planta</h1>
      <p class="lead">Las luminarias ya están distribuidas. Ubica los controles, elige el tipo de cableado y conecta los elementos. Después simula y valida.</p>
      <div class="etapas">${NIVELES.map((n, i) => `<button class="etapa" data-n="${n.id}"><span class="et-n">Nivel ${i + 1}</span><span class="et-t">${n.titulo}</span><span class="et-d">${n.objetivo}</span><span class="et-bar"><i style="width:${j.e4[n.id] || 0}%"></i></span><span class="et-s">${j.e4[n.id] || 0} / 100 XP</span></button>`).join('')}</div>
      ${App.convenciones(true)}
    </section>`;
    main.querySelectorAll('[data-n]').forEach(b => b.onclick = () => abrir(NIVELES.find(n => n.id === b.dataset.n)));
  }

  function abrir(n) {
    nv = n; est = { devices: [], tramos: [] }; undo = []; redo = []; tool = { t: 'sel' }; pend = null; sel = null;
    sim = { sw: {}, occ: {}, normal: true }; simOn = false; verCond = false; vb = [...n.vb]; esp = new Set(['F', 'T']); activo = true;
    const paleta = n.paleta.map(k => `<button class="tl" data-dev="${k}" title="${NOMBRE_DISP[k]}"><svg viewBox="0 0 44 40" width="44" height="40">${Sim.dispositivo(k, 22, 20)}</svg><span>${NOMBRE_DISP[k]}</span></button>`).join('');
    const cables = Object.entries(TIPOS_CABLE).map(([k, t]) => `<button class="tl cab-b" data-cab="${k}"><svg viewBox="0 0 44 14" width="44" height="14"><line x1="2" y1="7" x2="42" y2="7" stroke="${t.color}" stroke-width="4"${t.dash ? ` stroke-dasharray="${t.dash}"` : ''}/></svg><span>${t.nombre}<small>${t.cond ? t.cond.join('+') : 'eliges'}</small></span></button>`).join('');
    main.innerHTML = `<section class="planta">
      <div class="cab"><button class="btn link" id="p-volver">← Niveles</button><span>Etapa 4 · ${esc(n.titulo)}</span></div>
      <div class="pl-bar" role="toolbar" aria-label="Modo">
        <div class="seg"><button id="m-dis" aria-pressed="true">Diseñar</button><button id="m-sim" aria-pressed="false">Simular</button></div>
        <button class="btn" id="p-undo" title="Deshacer (Ctrl+Z)">Deshacer</button><button class="btn" id="p-redo">Rehacer</button><button class="btn" id="p-del" disabled>Eliminar</button>
        <label class="chk"><input type="checkbox" id="p-cond"> Ver conductores</label>
        <span class="zoom"><button class="btn" id="z-mas" aria-label="Acercar">+</button><button class="btn" id="z-menos" aria-label="Alejar">−</button><button class="btn" id="z-fit">Ajustar</button></span>
        <button class="btn prim" id="p-val">Validar</button>
      </div>
      <div class="pl-g">
        <aside class="pl-izq">
          <h3>Seleccionar</h3><button class="tl" data-sel><svg viewBox="0 0 44 40" width="44" height="40"><path d="M15 8l16 14-8 1 5 9-4 2-5-9-5 6z" fill="#222"/></svg><span>Seleccionar y mover la vista</span></button>
          <h3>Controles</h3>${paleta}
          <h3>Cableado</h3>${cables}
          <div id="p-esp" class="esp" hidden><p>Conductores del tramo especial:</p>${['F', 'N', 'T', 'R', 'R1', 'R2'].map(k => `<label class="chip"><input type="checkbox" value="${k}"><span><b style="color:${CONDUCTORES[k].c}">${k}</b> ${CONDUCTORES[k].n}</span></label>`).join('')}</div>
        </aside>
        <div class="pl-c">
          <div class="lienzo papel"><svg id="p-svg" class="plano" role="img" aria-label="Planta para cablear"></svg></div>
          <p class="ayuda" id="p-hint"></p>
          <div id="p-simc" class="simc" hidden></div>
        </div>
        <aside class="pl-der" id="p-insp"></aside>
      </div>
      <div id="p-fb" class="fb" aria-live="polite"></div>
    </section>`;
    const $ = s => main.querySelector(s);
    $('#p-volver').onclick = () => { activo = false; iniciar(main); };
    $('#m-dis').onclick = () => { simOn = false; pinta(); };
    $('#m-sim').onclick = () => { simOn = true; pend = null; pinta(); };
    $('#p-undo').onclick = deshacer; $('#p-redo').onclick = rehacer; $('#p-del').onclick = eliminar;
    $('#p-cond').onchange = e => { verCond = e.target.checked; pinta(); };
    $('#z-mas').onclick = () => zoom(0.8); $('#z-menos').onclick = () => zoom(1.25); $('#z-fit').onclick = () => { vb = [...nv.vb]; pinta(); };
    $('#p-val').onclick = validar;
    main.querySelector('[data-sel]').onclick = () => { tool = { t: 'sel' }; pend = null; simOn = false; pinta(); };
    main.querySelectorAll('[data-dev]').forEach(b => b.onclick = () => { tool = { t: 'dev', k: b.dataset.dev }; pend = null; simOn = false; pinta(); });
    main.querySelectorAll('[data-cab]').forEach(b => b.onclick = () => { tool = { t: 'cab', k: b.dataset.cab }; simOn = false; pinta(); });
    main.querySelectorAll('#p-esp input').forEach(c => { c.checked = esp.has(c.value); c.onchange = () => { c.checked ? esp.add(c.value) : esp.delete(c.value); }; });
    eventosSVG($('#p-svg'));
    pinta();
  }

  // ---------- Edición ----------
  const snap = () => JSON.stringify(est);
  function cambio(fn) { undo.push(snap()); redo = []; fn(); }
  function deshacer() { if (undo.length) { redo.push(snap()); est = JSON.parse(undo.pop()); sel = null; pinta(); } }
  function rehacer() { if (redo.length) { undo.push(snap()); est = JSON.parse(redo.pop()); sel = null; pinta(); } }
  function eliminar() {
    if (!sel) return;
    if (sel.tr != null) cambio(() => { est.tramos = est.tramos.filter(t => t.id !== sel.tr); });
    else if (sel.el && est.devices.some(d => d.id === sel.el)) cambio(() => { est.devices = est.devices.filter(d => d.id !== sel.el); est.tramos = est.tramos.filter(t => t.a !== sel.el && t.b !== sel.el); });
    sel = null; pinta();
  }
  function zoom(f) {
    const cx = vb[0] + vb[2] / 2, cy = vb[1] + vb[3] / 2;
    vb[2] = Math.min(nv.vb[2] * 1.5, Math.max(nv.vb[2] / 4, vb[2] * f)); vb[3] = vb[2] * nv.vb[3] / nv.vb[2];
    vb[0] = cx - vb[2] / 2; vb[1] = cy - vb[3] / 2; pinta();
  }

  function tocarEl(id) {
    if (simOn) {
      const d = est.devices.find(x => x.id === id);
      if (!d) return;
      if (d.kind === 'OS') sim.occ[id] = !sim.occ[id];
      else if (d.kind !== 'PP') sim.sw[id] = !sim.sw[id];
      return pinta();
    }
    if (tool.t === 'cab') {
      if (!pend) { pend = id; sel = null; return pinta(); }
      if (pend === id) { pend = null; return pinta(); }
      const cond = tool.k === 'especial' ? ['F', 'N', 'T', 'R', 'R1', 'R2'].filter(k => esp.has(k)) : [...TIPOS_CABLE[tool.k].cond];
      if (!cond.length) { aviso('Marca al menos un conductor para el tramo especial.'); return; }
      const dup = est.tramos.some(t => t.tipo === tool.k && ((t.a === pend && t.b === id) || (t.a === id && t.b === pend)));
      if (!dup) cambio(() => est.tramos.push({ id: 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), a: pend, b: id, tipo: tool.k, cond }));
      pend = id; // permite seguir cableando en cadena desde el último elemento
      return pinta();
    }
    sel = { el: id }; pinta();
  }
  function tocarSpot(id) {
    const sp = nv.spots.find(s => s.id === id);
    if (tool.t !== 'dev' || !sp.al.includes(tool.k)) return;
    const ya = est.devices.find(d => d.id === id);
    cambio(() => {
      if (ya) { ya.kind = tool.k; est.tramos = est.tramos.filter(t => t.a !== id && t.b !== id); }
      else est.devices.push({ id, kind: tool.k });
    });
    sel = { el: id }; pinta();
  }

  function eventosSVG(svg) {
    let drag = null;
    svg.addEventListener('pointerdown', e => {
      if (e.target.closest('[data-el],[data-spot],[data-tr]')) return;
      drag = { x: e.clientX, y: e.clientY, vb: [...vb], mov: false };
    });
    svg.addEventListener('pointermove', e => {
      if (!drag) return;
      const k = vb[2] / svg.clientWidth, dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.mov && Math.hypot(dx, dy) < 6) return;
      if (!drag.mov) { drag.mov = true; try { svg.setPointerCapture(e.pointerId); } catch (x) { } }
      vb[0] = drag.vb[0] - dx * k; vb[1] = drag.vb[1] - dy * k;
      svg.setAttribute('viewBox', vb.join(' '));
    });
    const fin = () => { setTimeout(() => drag = null, 0); };
    svg.addEventListener('pointerup', fin); svg.addEventListener('pointercancel', fin);
    svg.addEventListener('click', e => {
      if (drag && drag.mov) return;
      const el = e.target.closest('[data-el]'), sp = e.target.closest('[data-spot]'), tr = e.target.closest('[data-tr]');
      if (sp) return tocarSpot(sp.dataset.spot);
      if (el) return tocarEl(el.dataset.el);
      if (tr && !simOn) { sel = { tr: tr.dataset.tr }; pend = null; return pinta(); }
      pend = null; sel = null; pinta();
    });
  }
  document.addEventListener('keydown', e => {
    if (!activo || !main || !main.querySelector('#p-svg')) return;
    if (e.target.matches('input,select,textarea')) return;
    if (e.key === 'Escape') { pend = null; sel = null; pinta(); }
    if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { e.preventDefault(); eliminar(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? rehacer() : deshacer(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); rehacer(); }
  });
  function aviso(t) { const h = main.querySelector('#p-hint'); h.textContent = t; h.classList.add('alerta'); setTimeout(() => h.classList.remove('alerta'), 1600); }

  // ---------- Dibujo ----------
  function pinta() {
    const svg = main.querySelector('#p-svg');
    const E = Motor.elementos(nv, est);
    const lit = simOn ? Motor.luces(nv, est, sim) : {};
    let s = Sim.reticula([-2000, -2000, 5000, 5000]) + Sim.muros(nv.muros) + nv.puertas.map(Sim.puerta).join('');
    s += nv.textos.map(t => `<text x="${t.x}" y="${t.y}" class="t-cuarto" text-anchor="middle">${esc(t.t)}</text>`).join('');

    // Tramos
    const grupos = {};
    est.tramos.forEach(t => { const k = [t.a, t.b].sort().join('|'); (grupos[k] = grupos[k] || []).push(t.id); });
    for (const t of est.tramos) {
      const A = E.get(t.a), B = E.get(t.b); if (!A || !B) continue;
      const g = grupos[[t.a, t.b].sort().join('|')], i = g.indexOf(t.id), off = (i - (g.length - 1) / 2) * 12;
      const pts = Sim.ruta(A, B, off), dd = Sim.d(pts), tc = TIPOS_CABLE[t.tipo];
      const isSel = sel && sel.tr === t.id;
      s += `<g data-tr="${t.id}" class="tramo">`;
      if (isSel) s += `<path d="${dd}" fill="none" stroke="#10b3ad" stroke-width="11" opacity=".55" stroke-linejoin="round"/>`;
      s += `<path d="${dd}" fill="none" stroke="transparent" stroke-width="14"/>`;
      if (verCond) {
        const n = t.cond.length;
        t.cond.forEach((c, k) => { s += `<path d="${Sim.d(Sim.paralela(pts, (k - (n - 1) / 2) * 3.2))}" fill="none" stroke="${CONDUCTORES[c].c}" stroke-width="2.4" stroke-linejoin="round"/>`; });
      } else s += `<path d="${dd}" fill="none" stroke="${tc.color}" stroke-width="3" stroke-linejoin="round"${tc.dash ? ` stroke-dasharray="${tc.dash}"` : ''}/>`;
      const m = Sim.medio(pts), txt = t.cond.join(' ') + ((t.a === 'TA' || t.b === 'TA') && t.tipo === 'cola' ? '  TA-1' : '');
      const w = txt.length * 6.4 + 8;
      const lx = m[2] ? m[0] - w / 2 : m[0] + 6, ly = m[2] ? m[1] - 19 : m[1] - 7;
      s += `<rect x="${lx}" y="${ly}" width="${w}" height="14" rx="3" fill="#fff" stroke="${tc.color}" stroke-width=".8" opacity=".95"/><text x="${lx + 4}" y="${ly + 11}" font-size="10.5" font-weight="700" fill="${tc.color}" class="mono">${esc(txt)}</text></g>`;
    }

    // Puntos de ubicación
    if (tool.t === 'dev' && !simOn) {
      for (const sp of nv.spots) {
        if (!sp.al.includes(tool.k)) continue;
        const ocup = est.devices.some(d => d.id === sp.id);
        s += `<g data-spot="${sp.id}" class="spot"><circle cx="${sp.x}" cy="${sp.y}" r="19" fill="#10b3ad" fill-opacity=".12" stroke="#10b3ad" stroke-width="2" stroke-dasharray="4 3"/>${ocup ? '' : `<text x="${sp.x}" y="${sp.y + 6}" font-size="18" font-weight="700" text-anchor="middle" fill="#0b8c87">+</text>`}</g>`;
      }
    }

    // Elementos
    const elAttr = id => `data-el="${id}"`;
    const marca = id => (pend === id ? `<circle cx="${E.get(id).x}" cy="${E.get(id).y}" r="34" fill="none" stroke="#10b3ad" stroke-width="3"/>` : '') + (sel && sel.el === id ? `<circle cx="${E.get(id).x}" cy="${E.get(id).y}" r="34" fill="none" stroke="#3b1f7a" stroke-width="2.5" stroke-dasharray="5 3"/>` : '');
    s += `<g ${elAttr('TA')} class="el">${Sim.tablero(nv.tablero.x, nv.tablero.y, { label: 'TA' })}<rect x="${nv.tablero.x - 36}" y="${nv.tablero.y - 30}" width="72" height="46" fill="transparent"/></g>` + marca('TA');
    for (const l of nv.lums) s += `<g ${elAttr(l.id)} class="el">${Sim.lum(l.x, l.y, { emerg: l.e, lit: lit[l.id], label: l.id, zona: l.z })}</g>` + marca(l.id);
    for (const d of est.devices) {
      const el = E.get(d.id);
      const on = d.kind === 'OS' ? sim.occ[d.id] : d.kind === 'PP' ? false : sim.sw[d.id];
      const pos = d.kind === 'S3' && simOn ? (sim.sw[d.id] ? 2 : 1) : null;
      s += `<g ${elAttr(d.id)} class="el">${Sim.dispositivo(d.kind, el.x, el.y, { on: simOn && on, label: el.z, pos })}<circle cx="${el.x}" cy="${el.y}" r="22" fill="transparent"/></g>` + marca(d.id);
    }
    if (!simOn && !nv.lums.some(l => lit[l.id])) { /* sin brillo en diseño */ }
    if (!sim.normal && simOn) s += `<rect x="-2000" y="-2000" width="5000" height="5000" fill="#0b1030" opacity=".28" pointer-events="none"/>`;

    svg.setAttribute('viewBox', vb.join(' '));
    svg.innerHTML = s;
    svg.classList.toggle('modo-sim', simOn);

    // Barra y paneles
    const q = x => main.querySelector(x);
    q('#m-dis').setAttribute('aria-pressed', !simOn); q('#m-sim').setAttribute('aria-pressed', simOn);
    q('#p-del').disabled = !sel || simOn;
    main.querySelectorAll('.pl-izq .tl').forEach(b => b.setAttribute('aria-pressed', !simOn && ((b.dataset.dev && tool.t === 'dev' && tool.k === b.dataset.dev) || (b.dataset.cab && tool.t === 'cab' && tool.k === b.dataset.cab) || (b.hasAttribute('data-sel') && tool.t === 'sel'))));
    q('#p-esp').hidden = !(tool.t === 'cab' && tool.k === 'especial');
    q('#p-hint').textContent = simOn ? 'Simulación: toca los apagadores para operarlos y los sensores para simular ocupación.'
      : tool.t === 'dev' ? `Toca un punto marcado para colocar: ${NOMBRE_DISP[tool.k]}. Elige bien la ubicación: también se califica.`
      : tool.t === 'cab' ? (pend ? `Tramo ${TIPOS_CABLE[tool.k].nombre}: toca el elemento de destino. Puedes seguir en cadena; Esc o tocar el fondo para terminar.` : `Tramo ${TIPOS_CABLE[tool.k].nombre}: toca el elemento de origen (tablero, luminaria o control).`)
      : 'Toca un elemento o un tramo para ver su información. Arrastra el fondo para mover la vista.';
    const sc = q('#p-simc');
    sc.hidden = !simOn;
    if (simOn) {
      sc.innerHTML = `<button class="btn ${sim.normal ? '' : 'prim'}" id="p-falla">${sim.normal ? 'Simular falla de energía normal' : 'Restablecer energía normal'}</button>
        <span>${sim.normal ? 'Energía normal presente.' : 'Sin energía normal: solo encienden luminarias de emergencia con batería cargada.'}</span>`;
      sc.querySelector('#p-falla').onclick = () => { sim.normal = !sim.normal; pinta(); };
    }
    inspector(E);
  }

  function inspector(E) {
    const box = main.querySelector('#p-insp');
    const contenido = id => { const L = [...Motor.letras(est, id)]; return L.length ? L.map(k => `<b style="color:${CONDUCTORES[k].c}">${k}</b>`).join(' ') : '<em>sin conductores</em>'; };
    if (sel && sel.tr) {
      const t = est.tramos.find(x => x.id === sel.tr); if (!t) { sel = null; return inspector(E); }
      const tc = TIPOS_CABLE[t.tipo];
      box.innerHTML = `<h3>Tramo seleccionado</h3>
        <p><span class="sw-c" style="background:${tc.color}"></span><b>${tc.nombre}</b>${tc.provisional ? ' <span class="prov">provisional</span>' : ''}</p>
        <p class="ayuda">${esc(E.get(t.a).nom)} → ${esc(E.get(t.b).nom)}</p>
        <label class="fld">Tipo de cableado<select id="i-tipo">${Object.entries(TIPOS_CABLE).map(([k, x]) => `<option value="${k}"${k === t.tipo ? ' selected' : ''}>${x.nombre}</option>`).join('')}</select></label>
        <h4>Conductores en la canalización</h4><ul class="cl">${t.cond.map(k => `<li><b style="color:${CONDUCTORES[k].c}">${k}</b> ${CONDUCTORES[k].n}<br><span>${CONDUCTORES[k].d}</span></li>`).join('')}</ul>
        <button class="btn" id="i-del">Eliminar tramo</button>`;
      box.querySelector('#i-tipo').onchange = e => {
        const k = e.target.value;
        cambio(() => { t.tipo = k; if (TIPOS_CABLE[k].cond) t.cond = [...TIPOS_CABLE[k].cond]; });
        pinta();
      };
      box.querySelector('#i-del').onclick = eliminar;
      return;
    }
    if (sel && sel.el && E.get(sel.el)) {
      const el = E.get(sel.el), z = nv.zonas.find(x => x.id === el.z);
      const tipo = el.k === 'TAB' ? 'Tablero de alumbrado' : el.k === 'LUM' ? (el.e ? 'Luminaria con driver de emergencia' : 'Luminaria') : NOMBRE_DISP[el.k];
      box.innerHTML = `<h3>${esc(el.k === 'LUM' ? el.id : tipo)}</h3><p>${tipo}${z ? ` · zona <b>${z.id}</b> (${esc(z.nombre)})` : ''}${el.k === 'TAB' ? ' · circuito TA-1' : ''}</p>
        <h4>Conductores en la caja</h4><p class="caja-c">${contenido(el.id)}</p>
        <h4>Tramos conectados</h4><ul class="cl">${est.tramos.filter(t => t.a === el.id || t.b === el.id).map(t => `<li><span class="sw-c" style="background:${TIPOS_CABLE[t.tipo].color}"></span>${esc(E.get(t.a === el.id ? t.b : t.a).nom)} · ${t.cond.join('+')}</li>`).join('') || '<li><em>ninguno</em></li>'}</ul>
        ${est.devices.some(d => d.id === el.id) ? '<button class="btn" id="i-del">Eliminar dispositivo</button>' : ''}`;
      const d = box.querySelector('#i-del'); if (d) d.onclick = eliminar;
      return;
    }
    box.innerHTML = `<h3>Objetivo</h3><p>${esc(nv.objetivo)}</p>
      <h4>Zonas</h4><ul class="cl">${nv.zonas.map(z => `<li><b>${z.id}</b> ${esc(z.nombre)} — ${{ S: 'apagador sencillo', S3: 'three-way desde dos accesos', PP: 'sensor de ocupación + Power Pack' }[z.control]}</li>`).join('')}</ul>
      <h4>Pasos sugeridos</h4><ol>${nv.pasos.map(p => `<li>${esc(p)}</li>`).join('')}</ol>
      <p class="ayuda">Tip: activa "Ver conductores" para ver cada conductor dentro de la canalización.</p>`;
  }

  // ---------- Validación ----------
  function validar() {
    const r = Motor.validar(nv, est), fb = main.querySelector('#p-fb');
    const fila = (n, v, m) => `<div class="crit"><span>${n}</span><span class="cb"><i style="width:${100 * v / m}%"></i></span><b>${v}/${m}</b></div>`;
    if (r.aprobado) { Datos.registrar('e4', nv.id, r.total); App.encabezado(); }
    const i = NIVELES.indexOf(nv);
    fb.className = 'fb ' + (r.aprobado ? 'bien' : 'mal');
    fb.innerHTML = `<h3>${r.aprobado ? `¡Nivel aprobado! ${r.total} XP` : `No aprobado · ${r.total} / 100`}</h3>
      <div class="crits">${fila('Tipo de cableado y conductores', r.pts.sel, 35)}${fila('Conexiones y funcionamiento', r.pts.fun, 35)}${fila('Ubicación de controles', r.pts.ubi, 20)}${fila('Identificación y tierra', r.pts.ide, 10)}</div>
      ${r.err.length ? `<h4>Errores${r.aprobado ? '' : ' (corrígelos para aprobar)'}</h4><ul>${r.err.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      ${r.adv.length ? `<h4>Observaciones</h4><ul>${r.adv.map(x => `<li class="adv">${esc(x)}</li>`).join('')}</ul>` : ''}
      ${r.ok.length ? `<h4>Correcto</h4><ul>${r.ok.map(x => `<li class="okk">${esc(x)}</li>`).join('')}</ul>` : ''}
      ${r.aprobado ? `<div class="acc">${i < NIVELES.length - 1 ? '<button class="btn prim" id="p-sig">Siguiente nivel</button>' : '<button class="btn prim" id="p-rank">Ver ranking</button>'}</div>` : '<p class="ayuda">Un error de funcionamiento o de seguridad (como la falta de tierra) impide aprobar aunque el puntaje sea alto.</p>'}`;
    const sg = fb.querySelector('#p-sig'); if (sg) sg.onclick = () => abrir(NIVELES[i + 1]);
    const rk = fb.querySelector('#p-rank'); if (rk) rk.onclick = () => { activo = false; App.ir('ranking'); };
    fb.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return { iniciar };
})();
