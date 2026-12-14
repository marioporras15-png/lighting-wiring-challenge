// Motor eléctrico y de validación, separado de la interfaz.
// Modelo: cada caja (tablero, luminaria, dispositivo) tiene un nodo por conductor ("L1:F", "L1:R"...).
// Un tramo une el mismo conductor en sus dos extremos. Los controles unen nodos según su estado.
const Motor = (() => {
  class UF {
    constructor() { this.p = new Map(); }
    f(x) {
      if (!this.p.has(x)) this.p.set(x, x);
      let r = x;
      while (this.p.get(r) !== r) r = this.p.get(r);
      while (this.p.get(x) !== r) { const n = this.p.get(x); this.p.set(x, r); x = n; }
      return r;
    }
    u(a, b) { const ra = this.f(a), rb = this.f(b); if (ra !== rb) this.p.set(ra, rb); }
    s(a, b) { return this.f(a) === this.f(b); }
  }

  // ---------- Planta ----------
  function elementos(nivel, est) {
    const m = new Map();
    m.set('TA', { id: 'TA', k: 'TAB', x: nivel.tablero.x, y: nivel.tablero.y, nom: 'el tablero TA' });
    for (const l of nivel.lums) m.set(l.id, { id: l.id, k: 'LUM', x: l.x, y: l.y, z: l.z, e: !!l.e, nom: l.id });
    for (const d of est.devices) {
      const sp = nivel.spots.find(s => s.id === d.id);
      m.set(d.id, { id: d.id, k: d.kind, x: sp.x, y: sp.y, z: sp.z, spot: sp, nom: `${NOMBRE_DISP[d.kind]} (${d.id})` });
    }
    return m;
  }

  function letras(est, id) {
    const s = new Set();
    for (const t of est.tramos) if (t.a === id || t.b === id) t.cond.forEach(c => s.add(c));
    return s;
  }

  // Construye la red para un estado de entradas: sw {id: bool}, occ {id: bool}, normal: bool
  function red(nivel, est, ent) {
    const uf = new UF();
    for (const t of est.tramos) for (const c of t.cond) uf.u(`${t.a}:${c}`, `${t.b}:${c}`);
    for (const d of est.devices) {
      const on = !!(ent.sw && ent.sw[d.id]);
      if (d.kind === 'S' || d.kind === 'SD') { if (on) uf.u(`${d.id}:F`, `${d.id}:R`); }
      if (d.kind === 'S3') {
        const com = letras(est, d.id).has('F') ? 'F' : 'R';
        uf.u(`${d.id}:${com}`, `${d.id}:${on ? 'R2' : 'R1'}`);
      }
    }
    // Power Packs (después de los apagadores)
    for (const d of est.devices) {
      if (d.kind !== 'PP') continue;
      const alim = ent.normal && uf.s(`${d.id}:F`, 'TA:F') && uf.s(`${d.id}:N`, 'TA:N');
      const ocup = est.devices.some(o => o.kind === 'OS' && ent.occ && ent.occ[o.id] && uf.s(`${o.id}:C`, `${d.id}:C`));
      if (alim && ocup) uf.u(`${d.id}:F`, `${d.id}:R`);
    }
    return uf;
  }

  const APAGADO = { sw: {}, occ: {}, normal: true };

  function luces(nivel, est, ent) {
    const uf = red(nivel, est, ent);
    const base = red(nivel, est, APAGADO);
    const r = {};
    for (const l of nivel.lums) {
      if (ent.normal) r[l.id] = uf.s(`${l.id}:R`, 'TA:F') && uf.s(`${l.id}:N`, 'TA:N');
      else r[l.id] = !!l.e && base.s(`${l.id}:F`, 'TA:F') && base.s(`${l.id}:N`, 'TA:N');
    }
    return r;
  }

  const NECESITA = { S: { S: 1 }, S3: { S3: 2 }, PP: { PP: 1, OS: 1 } };
  const CONTROL_TXT = { S: 'un apagador sencillo', S3: 'dos three-way, uno junto a cada acceso', PP: 'un Power Pack y un sensor de ocupación' };

  function validar(nivel, est) {
    const E = elementos(nivel, est);
    const err = [], adv = [], ok = [];
    let critico = false, penSel = 0;
    const E_ = (m, crit, sel) => { err.push(m); if (crit) critico = true; if (sel) penSel++; };
    const lista = a => a.join(', ');
    const zonaDe = id => nivel.zonas.find(z => z.id === id);

    // 1. Dispositivos por zona y ubicación
    let requeridos = 0, bienUbicados = 0;
    for (const z of nivel.zonas) {
      const need = NECESITA[z.control];
      const devs = est.devices.filter(d => E.get(d.id).z === z.id);
      for (const [k, n] of Object.entries(need)) {
        requeridos += n;
        const tiene = devs.filter(d => d.kind === k);
        bienUbicados += Math.min(n, tiene.filter(d => E.get(d.id).spot.ok).length);
        if (tiene.length < n) E_(`Zona ${z.id} (${z.nombre}): falta ${n - tiene.length > 1 ? (n - tiene.length) + ' ' : ''}${NOMBRE_DISP[k]}. Esta zona se controla con ${CONTROL_TXT[z.control]}.`, true);
        if (tiene.length > n) E_(`Zona ${z.id} (${z.nombre}): sobra ${NOMBRE_DISP[k]}. Se requiere ${CONTROL_TXT[z.control]}.`, false, true);
      }
      for (const d of devs) {
        if (!need[d.kind]) {
          const por = z.control === 'S3' && d.kind === 'S' ? ' Dos apagadores sencillos no pueden controlar la misma zona: el que quede apagado corta la fase sin importar el otro.'
            : z.control === 'S' && d.kind === 'S3' ? ' Con un solo acceso basta un apagador sencillo; el three-way necesita su pareja y los puentes.'
            : z.control === 'PP' ? ' Esta zona debe apagarse sola por falta de ocupación.' : '';
          E_(`Zona ${z.id} (${z.nombre}): no corresponde un ${NOMBRE_DISP[d.kind]}. Se requiere ${CONTROL_TXT[z.control]}.${por}`, true);
        }
        if (!E.get(d.id).spot.ok) adv.push(`${E.get(d.id).nom}: ${E.get(d.id).spot.why}`);
      }
    }

    // 2. Revisión de cada tramo (selección del tipo de cableado)
    const desdeTA = est.tramos.filter(t => t.a === 'TA' || t.b === 'TA');
    if (!desdeTA.length) E_('No sale ninguna cola del tablero TA: el circuito TA-1 no tiene alimentación.', true);
    const esSw = k => k === 'S' || k === 'S3' || k === 'SD';
    for (const t of est.tramos) {
      const A = E.get(t.a), B = E.get(t.b);
      if (!A || !B) continue;
      const c = new Set(t.cond), ks = [A.k, B.k], tag = `Tramo ${A.nom} – ${B.nom}`;
      if (ks.includes('TAB') && t.tipo !== 'cola') E_(`${tag}: del tablero sale la cola (verde) F+N+T, identificada con tablero y circuito TA-1.`, false, true);
      if (c.has('C')) {
        if (!(ks.includes('OS') && ks.includes('PP'))) E_(`${tag}: el cable de control solo une un sensor con su Power Pack.`, false, true);
        if (c.size > 1) E_(`${tag}: no mezcles el control con conductores de potencia en el mismo tramo.`, false, true);
      } else if (ks.includes('OS')) E_(`${tag}: al sensor no le llega potencia del circuito; solo el cable de control (azul) desde el Power Pack.`, false, true);
      if (ks.some(esSw) && c.has('N')) { adv.push(`${tag}: el apagador no lleva neutro (ECD01, p. 8). Quita N de este tramo.`); penSel++; }
      if (A.k === 'LUM' && B.k === 'LUM' && A.z !== B.z && c.has('R')) E_(`${tag}: une el retorno de la zona ${A.z} con la zona ${B.z}. Entre zonas solo pasa la cola (verde) F+N+T (ECD01, p. 5–6).`, true, true);
      if (A.k === 'S3' && B.k === 'S3' && !(c.has('R1') && c.has('R2'))) E_(`${tag}: entre los dos three-way viajan dos puentes, R1 y R2.`, false, true);
      if (ks.includes('S') && ks.includes('LUM') && !(c.has('F') && c.has('R'))) E_(`${tag}: el tramo al apagador sencillo lleva F+R+T: sube la fase y regresa el retorno.`, false, true);
      if (ks.includes('PP') && ks.includes('LUM') && A.z === B.z && t.tipo === 'cola') E_(`${tag}: del Power Pack a las luminarias sale potencia controlada (negro) R+N+T, no cola.`, false, true);
    }

    // 3. Revisión de cada caja
    const base = red(nivel, est, APAGADO);
    for (const t of est.tramos) {
      if (!t.cond.includes('F') || base.s(`${t.a}:F`, 'TA:F')) continue;
      const A = E.get(t.a), B = E.get(t.b); if (!A || !B) continue;
      E_(`Tramo ${A.nom} – ${B.nom}: lleva F, pero a ninguna de sus dos cajas le llega la fase del tablero. Sácalo desde una caja que ya tenga la fase permanente (la que recibe la cola), no desde una que solo tenga potencia controlada R+N+T.`, true, true);
    }
    const sinTierra = [];
    for (const el of E.values()) {
      const L = letras(est, el.id);
      if (el.k === 'TAB' || el.k === 'OS') continue;
      if (L.size && !(L.has('T') && base.s(`${el.id}:T`, 'TA:T'))) sinTierra.push(el.nom);
    }
    if (sinTierra.length) E_(`Falta continuidad de tierra en: ${lista(sinTierra)}. Aunque enciendan, no se aprueba sin conductor de protección.`, true);

    for (const l of nivel.lums) {
      const L = letras(est, l.id);
      if (!L.size) { E_(`${l.id} no está cableada.`, true); continue; }
      if (!L.has('R')) E_(L.has('F') ? `${l.id} recibe cola (F+N+T) pero ningún control le entrega retorno. Dentro de la zona usa potencia controlada R+N+T.` : `${l.id} no recibe retorno (R): no hay nada que la encienda.`, true);
      if (!(L.has('N') && base.s(`${l.id}:N`, 'TA:N'))) E_(`${l.id} no tiene neutro conectado al tablero: no puede encender.`, true);
      if (l.e && !(L.has('F') && base.s(`${l.id}:F`, 'TA:F'))) E_(`${l.id} tiene driver de emergencia pero no recibe fase permanente (rojo). Sin ella la batería no se carga y al faltar la energía normal se queda apagada (ECD01, p. 12).`, true);
    }

    for (const d of est.devices) {
      const L = letras(est, d.id), nom = E.get(d.id).nom;
      if (!L.size) { E_(`${nom} no está cableado.`, true); continue; }
      if (d.kind === 'S') {
        if (!(L.has('F') && base.s(`${d.id}:F`, 'TA:F'))) E_(`${nom}: no le llega fase permanente. Es lo que el apagador interrumpe.`, true);
        if (!L.has('R')) E_(`${nom}: no sale retorno hacia las luminarias.`, true);
      }
      if (d.kind === 'PP') {
        if (!(L.has('F') && L.has('N') && base.s(`${d.id}:F`, 'TA:F') && base.s(`${d.id}:N`, 'TA:N'))) E_(`${nom}: necesita alimentación permanente F+N+T (cola) para operar y alimentar al sensor.`, true);
        if (!L.has('R')) E_(`${nom}: no sale potencia controlada (negro) R+N+T hacia las luminarias.`, true);
      }
      if (d.kind === 'OS') {
        const pps = est.devices.filter(p => p.kind === 'PP' && base.s(`${d.id}:C`, `${p.id}:C`));
        if (!pps.length) E_(`${nom}: no está conectado a ningún Power Pack con el cable de control (azul).`, true);
      }
    }

    for (const z of nivel.zonas.filter(z => z.control === 'S3')) {
      const s3 = est.devices.filter(d => d.kind === 'S3' && E.get(d.id).z === z.id);
      if (s3.length !== 2) continue;
      const conF = s3.filter(d => letras(est, d.id).has('F') && base.s(`${d.id}:F`, 'TA:F'));
      if (!conF.length) E_(`Zona ${z.id}: la fase permanente debe llegar al común de uno de los three-way.`, true);
      if (conF.length === 2) E_(`Zona ${z.id}: solo un three-way recibe la fase; del común del otro sale el retorno (R) hacia las luminarias.`, true);
      const t = new UF();
      for (const tr of est.tramos) for (const c of tr.cond) t.u(`${tr.a}:${c}`, `${tr.b}:${c}`);
      if (!(t.s(`${s3[0].id}:R1`, `${s3[1].id}:R1`) && t.s(`${s3[0].id}:R2`, `${s3[1].id}:R2`))) E_(`Zona ${z.id}: faltan los puentes. Se requieren dos puentes independientes, R1 y R2, entre los three-way (ECD01, p. 9).`, true);
      const sinF = s3.find(d => !conF.includes(d));
      if (conF.length === 1 && sinF && !letras(est, sinF.id).has('R')) E_(`Zona ${z.id}: del común del segundo three-way debe salir el retorno (R) hacia las luminarias.`, true);
    }

    // 4. Pruebas funcionales (simulación)
    const pruebas = [];
    const todos = nivel.lums.map(l => l.id);
    const cambia = (a, b, ids) => ids.filter(id => a[id] !== b[id]);
    for (const z of nivel.zonas) {
      const zl = nivel.lums.filter(l => l.z === z.id).map(l => l.id);
      const otros = todos.filter(id => !zl.includes(id));
      const devs = est.devices.filter(d => E.get(d.id).z === z.id);
      let pasa = true; const msgs = [];
      if (z.control === 'S') {
        const s = devs.find(d => d.kind === 'S');
        if (!s) pasa = false;
        else {
          const off = luces(nivel, est, { sw: {}, occ: {}, normal: true }), on = luces(nivel, est, { sw: { [s.id]: true }, occ: {}, normal: true });
          const noEnc = zl.filter(id => !on[id]), siempre = zl.filter(id => off[id]), otras = cambia(off, on, otros);
          if (noEnc.length) msgs.push(`con el apagador encendido no encienden ${lista(noEnc)}`);
          if (siempre.length) msgs.push(`${lista(siempre)} siguen encendidas con el apagador apagado`);
          if (otras.length) msgs.push(`el apagador también cambia ${lista(otras)}, que son de otra zona`);
          pasa = !msgs.length;
        }
      } else if (z.control === 'S3') {
        const s3 = devs.filter(d => d.kind === 'S3');
        if (s3.length !== 2) pasa = false;
        else {
          const [a, b] = s3.map(d => d.id);
          const st = (x, y) => luces(nivel, est, { sw: { [a]: x, [b]: y }, occ: {}, normal: true });
          const s00 = st(false, false), s10 = st(true, false), s01 = st(false, true), s11 = st(true, true);
          const sinA = zl.filter(id => s00[id] === s10[id] || s01[id] === s11[id]);
          const sinB = zl.filter(id => s00[id] === s01[id] || s10[id] === s11[id]);
          const nunca = zl.filter(id => !s00[id] && !s10[id] && !s01[id] && !s11[id]);
          if (nunca.length) msgs.push(`${lista(nunca)} no encienden en ninguna combinación`);
          else {
            if (sinA.length) msgs.push(`${lista(sinA)} no cambian siempre al operar el three-way ${a}`);
            if (sinB.length) msgs.push(`${lista(sinB)} no cambian siempre al operar el three-way ${b}`);
          }
          const otras = [...new Set([...cambia(s00, s10, otros), ...cambia(s00, s01, otros)])];
          if (otras.length) msgs.push(`los three-way también cambian ${lista(otras)}, que son de otra zona`);
          pasa = !msgs.length;
        }
      } else if (z.control === 'PP') {
        const sens = devs.filter(d => d.kind === 'OS');
        if (!sens.length || !devs.some(d => d.kind === 'PP')) pasa = false;
        else {
          const vac = luces(nivel, est, { sw: {}, occ: {}, normal: true });
          const occ = luces(nivel, est, { sw: {}, occ: Object.fromEntries(sens.map(s => [s.id, true])), normal: true });
          const noEnc = zl.filter(id => !occ[id]), siempre = zl.filter(id => vac[id]), otras = cambia(vac, occ, otros);
          if (noEnc.length) msgs.push(`al detectar ocupación no encienden ${lista(noEnc)}`);
          if (siempre.length) msgs.push(`${lista(siempre)} siguen encendidas sin ocupación`);
          if (otras.length) msgs.push(`el sensor también cambia ${lista(otras)}, que son de otra zona`);
          pasa = !msgs.length;
        }
      }
      pruebas.push({ n: `Zona ${z.id} — ${z.nombre}`, pasa });
      if (msgs.length) E_(`Simulación zona ${z.id} (${z.nombre}): ${msgs.join('; ')}.`, true);
      else if (pasa) ok.push(`Zona ${z.id} (${z.nombre}) funciona correctamente en la simulación.`);
    }
    const emerg = nivel.lums.filter(l => l.e);
    if (emerg.length) {
      const falla = luces(nivel, est, { sw: {}, occ: {}, normal: false });
      const apag = emerg.filter(l => !falla[l.id]).map(l => l.id);
      pruebas.push({ n: 'Falla de energía normal', pasa: !apag.length });
      if (!apag.length) ok.push(`Con falla de energía normal encienden ${lista(emerg.map(l => l.id))} con su batería.`);
    }
    if (!sinTierra.length && est.tramos.length) ok.push('Hay continuidad de tierra en todas las cajas.');

    // 5. Puntuación
    const pasan = pruebas.filter(p => p.pasa).length;
    const pts = {
      sel: Math.max(0, 35 - 7 * penSel),
      fun: Math.round(35 * pasan / Math.max(1, pruebas.length)),
      ubi: Math.round(20 * bienUbicados / Math.max(1, requeridos)),
      ide: (desdeTA.some(t => t.tipo === 'cola') ? 5 : 0) + (sinTierra.length ? 0 : 5)
    };
    if (!est.tramos.length) { pts.sel = 0; pts.ide = 0; }
    const total = pts.sel + pts.fun + pts.ubi + pts.ide;
    return { err, adv, ok, pts, total, pruebas, aprobado: !critico && total >= 70 };
  }

  // ---------- Terminales (etapa 3) ----------
  // ej: {disp:[{id,k}], ...}; cons: [{a,b,lab}]; estado: {id: bool}
  function redTerm(ej, cons, estado) {
    const uf = new UF();
    for (const c of cons) uf.u(c.a, c.b);
    if (estado) for (const d of ej.disp) {
      const on = !!(estado && estado[d.id]);
      if (d.k === 'S') { if (on) uf.u(`${d.id}.C`, `${d.id}.1`); }
      if (d.k === 'S3') uf.u(`${d.id}.C`, `${d.id}.${on ? 'P2' : 'P1'}`);
      if (d.k === 'S4') {
        if (on) { uf.u(`${d.id}.A1`, `${d.id}.B2`); uf.u(`${d.id}.A2`, `${d.id}.B1`); }
        else { uf.u(`${d.id}.A1`, `${d.id}.B1`); uf.u(`${d.id}.A2`, `${d.id}.B2`); }
      }
    }
    return uf;
  }
  function combos(ids) {
    const out = [];
    for (let m = 0; m < (1 << ids.length); m++) out.push(Object.fromEntries(ids.map((id, i) => [id, !!(m & (1 << i))])));
    return out;
  }
  function encendida(ej, cons, estado) {
    const uf = redTerm(ej, cons, estado);
    if (uf.s('TA.F', 'TA.N')) return false;
    return uf.s('LUM.L', 'TA.F') && uf.s('LUM.N', 'TA.N');
  }
  // Función eléctrica de un conductor (para revisar cómo lo marcó el jugador)
  function funcion(ej, cons, c) {
    const uf = redTerm(ej, cons, null);
    for (const s of ['F', 'N', 'T']) if (uf.s(c.a, 'TA.' + s)) return s;
    const pu = x => /\.(P1|P2|A1|A2|B1|B2)$/.test(x);
    if (pu(c.a) && pu(c.b)) return 'P';
    return 'R';
  }

  function validarTerm(ej, cons) {
    const err = [], adv = [], ok = [];
    const ids = ej.disp.map(d => d.id);
    const nomD = id => ej.disp.find(d => d.id === id).nom;
    const todas = combos(ids);
    const b = redTerm(ej, cons, null);
    if (todas.some(st => redTerm(ej, cons, st).s('TA.F', 'TA.N'))) err.push('Cortocircuito: en alguna posición la fase queda unida directamente al neutro. Revisa que el neutro solo llegue a la luminaria.');
    const terms = ej.terms.map(t => t.id);
    const swTerms = terms.filter(t => !t.startsWith('TA.') && !t.startsWith('LUM.') && !t.endsWith('.T'));
    if (swTerms.some(t => b.s(t, 'TA.N'))) err.push('El apagador no lleva neutro: el neutro va directo del tablero a la luminaria (ECD01, p. 8).');
    if (!b.s('LUM.N', 'TA.N')) err.push('La luminaria necesita el neutro directo del tablero (terminal N).');
    if (b.s('LUM.L', 'TA.F')) err.push('La luminaria quedó conectada directo a la fase: estaría siempre encendida y el apagador no serviría.');
    const sinT = ej.disp.filter(d => !b.s(`${d.id}.T`, 'TA.T')).map(d => d.nom);
    if (!b.s('LUM.T', 'TA.T')) sinT.unshift('la luminaria');
    if (sinT.length) err.push(`Falta continuidad de tierra en ${sinT.join(', ')}. Aunque la luminaria encienda, no se aprueba sin conductor de protección.`);

    const comunes = ej.disp.filter(d => d.k !== 'S4').map(d => `${d.id}.C`);
    const puentes = terms.filter(t => /\.(P1|P2|A1|A2|B1|B2)$/.test(t));
    if (ej.disp.some(d => d.k === 'S3')) {
      if (puentes.some(p => b.s(p, 'TA.F'))) err.push('La fase debe llegar al terminal común (el oscuro) del three-way, no a un terminal de puente.');
      const cf = comunes.filter(c => b.s(c, 'TA.F'));
      if (!cf.length) err.push('La fase no llega al común de ningún three-way.');
      if (cf.length > 1) err.push('La fase llegó a los dos comunes: del común del otro three-way debe salir el retorno hacia la luminaria.');
      const otro = comunes.find(c => !b.s(c, 'TA.F'));
      if (cf.length === 1 && otro && !b.s(otro, 'LUM.L')) err.push('El retorno (R) sale del común del otro three-way hacia la luminaria (terminal L).');
      // Puentes: cada par debe ir a un terminal distinto del siguiente dispositivo
      for (const [x, tx, y, ty] of ej.pares) {
        const px = tx.map(t => `${x}.${t}`), py = ty.map(t => `${y}.${t}`);
        const m = px.map(p => py.filter(q => b.s(p, q)).length);
        const dist = !b.s(px[0], px[1]) && !b.s(py[0], py[1]);
        if (!(m[0] === 1 && m[1] === 1 && dist)) err.push(`Puentes entre ${nomD(x)} y ${nomD(y)}: se requieren dos puentes independientes, con un terminal distinto en cada extremo.`);
      }
    } else {
      const s = ej.disp[0].id;
      const fC = b.s(`${s}.C`, 'TA.F') || b.s(`${s}.1`, 'TA.F');
      if (!fC) err.push('No llega fase al apagador: la fase es lo que el apagador interrumpe.');
      else if (!(b.s(`${s}.C`, 'LUM.L') || b.s(`${s}.1`, 'LUM.L'))) err.push('Del otro terminal del apagador debe salir el retorno (R) hacia la luminaria (terminal L).');
    }

    // Prueba funcional: cada apagador debe cambiar la luminaria desde cualquier posición de los demás
    let funciona = true;
    for (const st of todas) {
      const e0 = encendida(ej, cons, st);
      for (const id of ids) {
        if (encendida(ej, cons, { ...st, [id]: !st[id] }) === e0) funciona = false;
      }
    }
    if (!funciona && !err.length) err.push('La luminaria no cambia de estado desde todos los apagadores en todas las posiciones. Revisa el recorrido de fase, puentes y retorno.');
    if (funciona) ok.push('La luminaria cambia de estado desde cualquier apagador, sin importar la posición de los demás.');

    // Marcas de conductores
    for (const c of cons) {
      const f = funcion(ej, cons, c);
      const lab = c.lab === 'R1' || c.lab === 'R2' ? 'P' : c.lab;
      if (lab !== f) {
        const nf = { F: 'fase (F)', N: 'neutro (N)', T: 'tierra (T)', R: 'retorno (R)', P: 'puente' };
        adv.push(`Un conductor funciona como ${nf[f]} pero lo marcaste como ${nf[lab] || lab}.`);
      }
    }
    return { err, adv, ok, aprobado: !err.length && funciona };
  }

  return { red, luces, validar, letras, elementos, redTerm, encendida, validarTerm };
})();
