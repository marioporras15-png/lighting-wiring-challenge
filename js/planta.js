// Etapa 4. Editor de cableado sobre planta, simulación y validación.
const Planta = (() => {
  const esc = Sim.esc;
  let main, nv, est, undo, redo, tool, pend, sel, sim, simOn, verCond, vb, esp, activo = false, estiloPlano = false;
  // En "estilo de plano" todo el cableado va en negro y la emergencia en rojo, como en los planos de la empresa.
  const colorTramo = t => estiloPlano ? (t.tipo === 'emergencia' ? '#d32f2f' : '#111') : TIPOS_CABLE[t.tipo].color;
  // Tipos de cableado que tienen sentido en el nivel (no se ofrece control de Power Pack si el nivel no tiene PP, etc.)
  function cablesNivel(n) {
    const k = ['cola', 'controlado'];
    if (n.paleta.includes('S')) k.push('apagador');
    if (n.lums.some(l => l.e)) k.push('emergencia');
    if (n.paleta.includes('PP')) k.push('control');
    if (n.paleta.includes('S3')) k.push('especial');
    return k;
  }
  // Dibujo de trazos: vértices del trazo en curso, punto del cursor y edición de tramos
  let traza = [], redib = null, arrastre = null;
  const REJ = 10;
  const rej = v => Math.round(v / REJ) * REJ;
  // Ajusta un punto para que el segmento desde "prev" quede horizontal, vertical o a 45°
  function ajusta(prev, p) {
    const dx = p.x - prev.x, dy = p.y - prev.y, ax = Math.abs(dx), ay = Math.abs(dy);
    if (ax >= 2 * ay) return { x: rej(p.x), y: prev.y };
    if (ay >= 2 * ax) return { x: prev.x, y: rej(p.y) };
    const d = rej((ax + ay) / 2);
    return { x: prev.x + Math.sign(dx) * d, y: prev.y + Math.sign(dy) * d };
  }
  // Puntos del tramo: trazo dibujado por el jugador o ruta automática que evita pasar sobre otros elementos
  function puntos(t, A, B, off, E) {
    if (t.pts && t.pts.length) {
      // Cada segmento queda horizontal, vertical o a 45°; si no, se resuelve con quiebre a 90° y chaflán a 45°
      const seq = [{ x: A.x, y: A.y }, ...t.pts, { x: B.x, y: B.y }];
      const out = [[A.x, A.y]];
      for (let i = 1; i < seq.length; i++) {
        const p = seq[i - 1], r = seq[i], ax = Math.abs(r.x - p.x), ay = Math.abs(r.y - p.y);
        if (ax < 2 || ay < 2 || Math.abs(ax - ay) < 2) { out.push([r.x, r.y]); continue; }
        const ops = ['h', 'v'].map(o => Sim.ruta(p, r, 0, o));
        const best = cruces(ops[0], E, [t.a, t.b]).length <= cruces(ops[1], E, [t.a, t.b]).length ? ops[0] : ops[1];
        out.push(...best.slice(1));
      }
      return out;
    }
    const ops = ['h', 'v'].map(p => Sim.ruta(A, B, off, p));
    const choques = pts => cruces(pts, E, [t.a, t.b]).length;
    const def = Sim.ruta(A, B, off);
    return choques(def) <= Math.min(...ops.map(choques)) ? def : ops.sort((a, b) => choques(a) - choques(b))[0];
  }
  // Elementos sobre los que pasa una polilínea sin conectarse a ellos
  function cruces(pts, E, excl) {
    const out = [];
    for (const [id, el] of E) {
      if (excl.includes(id)) continue;
      const hw = el.k === 'LUM' ? 27 : el.k === 'TAB' ? 36 : 17, hh = el.k === 'LUM' ? 15 : el.k === 'TAB' ? 9 : 17;
      for (let i = 1; i < pts.length; i++) {
        const [x1, y1] = pts[i - 1], [x2, y2] = pts[i];
        let hit = false;
        for (let k = 0; k <= 20 && !hit; k++) {
          const x = x1 + (x2 - x1) * k / 20, y = y1 + (y2 - y1) * k / 20;
          if (Math.abs(x - el.x) < hw && Math.abs(y - el.y) < hh) hit = true;
        }
        if (hit) { out.push(id); break; }
      }
    }
    return out;
  }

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
    traza = []; redib = null; arrastre = null;
    const cables = Object.entries(TIPOS_CABLE).filter(([k]) => cablesNivel(n).includes(k)).map(([k, t]) => `<button class="tl cab-b" data-cab="${k}"><svg viewBox="0 0 44 14" width="44" height="14"><line x1="2" y1="7" x2="42" y2="7" stroke="${t.color}" stroke-width="4"${t.dash ? ` stroke-dasharray="${t.dash}"` : ''}/></svg><span>${t.nombre}<small>${t.cond ? t.cond.join('+') : 'eliges'}</small></span></button>`).join('');
    main.innerHTML = `<section class="planta">
      <div class="cab"><button class="btn link" id="p-volver">← Niveles</button><span>Etapa 4 · ${esc(n.titulo)}</span></div>
      <div class="pl-bar" role="toolbar" aria-label="Modo">
        <div class="seg"><button id="m-dis" aria-pressed="true">Diseñar</button><button id="m-sim" aria-pressed="false">Simular</button></div>
        <button class="btn" id="p-undo" title="Deshacer (Ctrl+Z)">Deshacer</button><button class="btn" id="p-redo">Rehacer</button><button class="btn" id="p-del" disabled>Eliminar</button>
        <label class="chk"><input type="checkbox" id="p-cond"> Ver conductores</label>
        <label class="chk" title="Cableado en negro y emergencia en rojo, como en los planos de la empresa"><input type="checkbox" id="p-est"${estiloPlano ? ' checked' : ''}> Estilo de plano</label>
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
    $('#p-est').onchange = e => { estiloPlano = e.target.checked; pinta(); };
    $('#z-mas').onclick = () => zoom(0.8); $('#z-menos').onclick = () => zoom(1.25); $('#z-fit').onclick = () => { vb = [...nv.vb]; pinta(); };
    $('#p-val').onclick = validar;
    main.querySelector('[data-sel]').onclick = () => { tool = { t: 'sel' }; pend = null; traza = []; redib = null; simOn = false; pinta(); };
    main.querySelectorAll('[data-dev]').forEach(b => b.onclick = () => { tool = { t: 'dev', k: b.dataset.dev }; pend = null; traza = []; redib = null; simOn = false; pinta(); });
    main.querySelectorAll('[data-cab]').forEach(b => b.onclick = () => { tool = { t: 'cab', k: b.dataset.cab }; redib = null; simOn = false; pinta(); });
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
    if (redib) {
      // Redibujar el trazo de un tramo existente: termina al tocar el elemento final del tramo
      const t = est.tramos.find(x => x.id === redib);
      if (t && id === t.b) { const pts = traza.map(p => ({ ...p })); cambio(() => { t.pts = pts; }); redib = null; traza = []; pend = null; sel = { tr: t.id }; return pinta(); }
      aviso(`Toca puntos del plano para hacer los quiebres y termina en ${Motor.elementos(nv, est).get(t.b).nom}.`); return;
    }
    if (tool.t === 'cab') {
      if (!pend) { pend = id; traza = []; sel = null; return pinta(); }
      if (pend === id) { pend = null; traza = []; return pinta(); }
      const cond = tool.k === 'especial' ? ['F', 'N', 'T', 'R', 'R1', 'R2'].filter(k => esp.has(k)) : [...TIPOS_CABLE[tool.k].cond];
      if (!cond.length) { aviso('Marca al menos un conductor para el tramo especial.'); return; }
      const dup = est.tramos.some(t => t.tipo === tool.k && ((t.a === pend && t.b === id) || (t.a === id && t.b === pend)));
      const pts = traza.map(p => ({ ...p }));
      if (!dup) cambio(() => est.tramos.push({ id: 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), a: pend, b: id, tipo: tool.k, cond, ...(pts.length ? { pts } : {}) }));
      pend = id; traza = []; // permite seguir cableando en cadena desde el último elemento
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

  // Coordenadas del plano a partir del puntero
  function aPlano(svg, e) {
    const m = svg.getScreenCTM(); if (!m) return { x: 0, y: 0 };
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  }
  const dibujando = () => !simOn && pend && (tool.t === 'cab' || redib);
  function ultimo() { if (traza.length) return traza[traza.length - 1]; const el = Motor.elementos(nv, est).get(pend); return el ? { x: el.x, y: el.y } : null; }

  function eventosSVG(svg) {
    let drag = null;
    svg.addEventListener('pointerdown', e => {
      const h = e.target.closest('[data-h]');
      if (h && sel && sel.tr && !simOn) {
        // arrastrar un quiebre del tramo seleccionado
        const t = est.tramos.find(x => x.id === sel.tr);
        if (t && t.pts) { arrastre = { t, i: +h.dataset.h, antes: snap(), mov: false }; try { svg.setPointerCapture(e.pointerId); } catch (x) { } e.preventDefault(); return; }
      }
      if (e.target.closest('[data-el],[data-spot],[data-tr]')) return;
      drag = { x: e.clientX, y: e.clientY, vb: [...vb], mov: false };
    });
    svg.addEventListener('pointermove', e => {
      if (arrastre) {
        const p = aPlano(svg, e);
        arrastre.t.pts[arrastre.i] = { x: rej(p.x), y: rej(p.y) }; arrastre.mov = true;
        return pinta();
      }
      if (dibujando() && !drag) {
        const u = ultimo(); if (!u) return;
        const q = ajusta(u, aPlano(svg, e)), pv = svg.querySelector('#p-prev');
        if (pv) pv.setAttribute('d', `M${u.x} ${u.y}L${q.x} ${q.y}`);
      }
      if (!drag) return;
      const k = vb[2] / svg.clientWidth, dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.mov && Math.hypot(dx, dy) < 6) return;
      if (!drag.mov) { drag.mov = true; try { svg.setPointerCapture(e.pointerId); } catch (x) { } }
      vb[0] = drag.vb[0] - dx * k; vb[1] = drag.vb[1] - dy * k;
      svg.setAttribute('viewBox', vb.join(' '));
    });
    const fin = () => {
      if (arrastre) {
        if (arrastre.mov) { undo.push(arrastre.antes); redo = []; }
        const a = arrastre; setTimeout(() => { if (arrastre === a) arrastre = null; }, 0);
        arrastre.fin = true;
      }
      setTimeout(() => drag = null, 0);
    };
    svg.addEventListener('pointerup', fin); svg.addEventListener('pointercancel', fin);
    svg.addEventListener('click', e => {
      if (drag && drag.mov) return;
      if (arrastre) { arrastre = null; return; }
      const el = e.target.closest('[data-el]'), sp = e.target.closest('[data-spot]'), tr = e.target.closest('[data-tr]');
      if (sp) return tocarSpot(sp.dataset.spot);
      if (el) return tocarEl(el.dataset.el);
      // Mientras se dibuja un tramo, tocar el plano agrega un quiebre (90° o 45°)
      if (dibujando()) { const u = ultimo(); if (u) traza.push(ajusta(u, aPlano(svg, e))); return pinta(); }
      if (tr && !simOn) { sel = { tr: tr.dataset.tr }; pend = null; return pinta(); }
      pend = null; sel = null; pinta();
    });
  }
  document.addEventListener('keydown', e => {
    if (!activo || !main || !main.querySelector('#p-svg')) return;
    if (e.target.matches && e.target.matches('input,select,textarea')) return;
    if ((e.key === 'Backspace' || e.key === 'Delete') && dibujando() && traza.length) { e.preventDefault(); traza.pop(); return pinta(); }
    if (e.key === 'Escape') { pend = null; traza = []; redib = null; sel = null; pinta(); }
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
      const pts = puntos(t, A, B, off, E), dd = Sim.d(pts), tc = TIPOS_CABLE[t.tipo];
      const isSel = sel && sel.tr === t.id;
      s += `<g data-tr="${t.id}" class="tramo">`;
      if (isSel) s += `<path d="${dd}" fill="none" stroke="#10b3ad" stroke-width="11" opacity=".55" stroke-linejoin="round"/>`;
      s += `<path d="${dd}" fill="none" stroke="transparent" stroke-width="14"/>`;
      if (verCond) {
        const n = t.cond.length;
        t.cond.forEach((c, k) => { s += `<path d="${Sim.d(Sim.paralela(pts, (k - (n - 1) / 2) * 3.2))}" fill="none" stroke="${CONDUCTORES[c].c}" stroke-width="2.4" stroke-linejoin="round"/>`; });
      } else {
        const col = colorTramo(t), dash = estiloPlano && t.tipo !== 'control' ? '' : tc.dash;
        s += `<path d="${dd}" fill="none" stroke="${col}" stroke-width="${estiloPlano ? 1.6 : 2.2}" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ''}/>` + Sim.marcas(pts, t.cond, col);
      }
      const col = colorTramo(t), m = Sim.medio(pts), txt = t.cond.join(' ') + ((t.a === 'TA' || t.b === 'TA') && t.tipo === 'cola' ? '  TA-1' : '');
      const w = txt.length * 6.4 + 8;
      // la etiqueta va del lado opuesto a las marcas de conductores
      const lx = m[2] ? m[0] - w / 2 : m[0] + 12, ly = m[2] ? m[1] - 25 : m[1] - 7;
      s += `<rect x="${lx}" y="${ly}" width="${w}" height="14" rx="3" fill="#fff" stroke="${col}" stroke-width=".8" opacity=".95"/><text x="${lx + 4}" y="${ly + 11}" font-size="10.5" font-weight="700" fill="${col}" class="mono">${esc(txt)}</text></g>`;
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
    // Quiebres editables del tramo seleccionado (se arrastran)
    if (sel && sel.tr && !simOn) {
      const t = est.tramos.find(x => x.id === sel.tr);
      if (t && t.pts) t.pts.forEach((p, i) => { s += `<g data-h="${i}" class="quiebre"><circle cx="${p.x}" cy="${p.y}" r="14" fill="transparent"/><rect x="${p.x - 6}" y="${p.y - 6}" width="12" height="12" fill="#fff" stroke="#10b3ad" stroke-width="2.5"/></g>`; });
    }
    // Trazo en curso: quiebres ya marcados y vista previa hasta el cursor
    if (dibujando()) {
      const u0 = E.get(pend);
      if (u0) {
        const pl = [[u0.x, u0.y], ...traza.map(p => [p.x, p.y])];
        if (pl.length > 1) s += `<path d="${Sim.d(pl)}" fill="none" stroke="#10b3ad" stroke-width="2.5" stroke-linejoin="round"/>`;
        traza.forEach(p => s += `<circle cx="${p.x}" cy="${p.y}" r="4" fill="#10b3ad"/>`);
        s += `<path id="p-prev" d="" fill="none" stroke="#10b3ad" stroke-width="2" stroke-dasharray="6 4" pointer-events="none"/>`;
      }
    }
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
      : redib ? 'Redibujando el trazo: toca puntos del plano para cada quiebre (se ajustan a 90° o 45°) y termina tocando el elemento final. Retroceso borra el último quiebre; Esc cancela.'
      : tool.t === 'cab' ? (pend ? `Tramo ${TIPOS_CABLE[tool.k].nombre}: toca puntos del plano para hacer quiebres (opcional) y luego el elemento de destino. Retroceso borra el último quiebre. Puedes seguir en cadena; Esc o tocar de nuevo el elemento de origen para terminar.` : `Tramo ${TIPOS_CABLE[tool.k].nombre}: toca el elemento de origen (tablero, luminaria o control).`)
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
        <label class="fld">Tipo de cableado<select id="i-tipo">${Object.entries(TIPOS_CABLE).filter(([k]) => cablesNivel(nv).includes(k) || k === t.tipo).map(([k, x]) => `<option value="${k}"${k === t.tipo ? ' selected' : ''}>${x.nombre}</option>`).join('')}</select></label>
        <h4>Conductores en la canalización</h4><ul class="cl">${t.cond.map(k => `<li><b style="color:${CONDUCTORES[k].c}">${k}</b> ${CONDUCTORES[k].n}<br><span>${CONDUCTORES[k].d}</span></li>`).join('')}</ul>
        <h4>Trazo</h4>${(() => { const A = E.get(t.a), B = E.get(t.b), c = cruces(puntos(t, A, B, 0, E), E, [t.a, t.b]); return c.length ? `<p class="aviso-c">El trazo pasa por encima de ${c.map(x => esc(E.get(x).nom)).join(', ')} sin conectarse. Muévelo para que no se confunda con una conexión.</p>` : ''; })()}
        <p class="ayuda">${t.pts && t.pts.length ? 'Arrastra los cuadros turquesa para mover los quiebres.' : 'Trazo automático. Puedes dibujarlo tú.'}</p>
        <div class="acc-i"><button class="btn" id="i-redib">Redibujar trazo</button><button class="btn" id="i-quie">Agregar quiebre</button>${t.pts && t.pts.length ? '<button class="btn" id="i-auto">Trazo automático</button>' : ''}</div>
        <button class="btn" id="i-del">Eliminar tramo</button>`;
      box.querySelector('#i-tipo').onchange = e => {
        const k = e.target.value;
        cambio(() => { t.tipo = k; if (TIPOS_CABLE[k].cond) t.cond = [...TIPOS_CABLE[k].cond]; });
        pinta();
      };
      box.querySelector('#i-redib').onclick = () => { redib = t.id; pend = t.a; traza = []; pinta(); };
      box.querySelector('#i-quie').onclick = () => {
        const A = E.get(t.a), B = E.get(t.b), p = puntos(t, A, B, 0, E);
        // nuevo quiebre en el centro del segmento más largo; si el trazo era automático, se fijan sus esquinas
        const m = Sim.medio(p);
        cambio(() => {
          if (!t.pts || !t.pts.length) t.pts = p.slice(1, -1).map(([x, y]) => ({ x, y }));
          let best = 0, at = 0;
          const full = [[A.x, A.y], ...t.pts.map(q => [q.x, q.y]), [B.x, B.y]];
          for (let i = 1; i < full.length; i++) { const l = Math.hypot(full[i][0] - full[i - 1][0], full[i][1] - full[i - 1][1]); if (l > best) { best = l; at = i - 1; } }
          t.pts.splice(at, 0, { x: rej(m[0]), y: rej(m[1]) });
        });
        pinta();
      };
      const au = box.querySelector('#i-auto'); if (au) au.onclick = () => { cambio(() => { delete t.pts; }); pinta(); };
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
    // Legibilidad del plano: un trazo encima de un elemento al que no se conecta parece una conexión
    const E = Motor.elementos(nv, est);
    for (const t of est.tramos) {
      const A = E.get(t.a), B = E.get(t.b); if (!A || !B) continue;
      const c = cruces(puntos(t, A, B, 0, E), E, [t.a, t.b]);
      if (c.length) r.adv.push(`Tramo ${A.nom} – ${B.nom}: el trazo pasa por encima de ${c.map(x => E.get(x).nom).join(', ')} sin conectarse. En el plano parece una conexión; selecciónalo y redibuja el trazo.`);
    }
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
