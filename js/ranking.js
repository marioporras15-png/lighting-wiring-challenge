// Progreso del jugador (en el navegador) y ranking (local o Firebase si está configurado).
const Datos = (() => {
  const KEY = 'lwc_v1';
  let mem = { actual: null, jugadores: {} };
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.jugadores) mem = s; } catch (e) { }
  const guardarLocal = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { } };
  const clave = n => n.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  function nuevo(nombre) { return { nombre, e1: { s: 0, done: 0 }, e2: { s: 0, done: 0 }, e3: {}, e4: {}, fecha: Date.now() }; }

  const N3 = 3, N4 = () => NIVELES.length;
  function etapas(j) {
    const prom = (o, n) => Math.round(Object.values(o).reduce((a, b) => a + b, 0) / n);
    return { e1: j.e1.s, e2: j.e2.s, e3: prom(j.e3, N3), e4: prom(j.e4, N4()) };
  }
  function total(j) { const e = etapas(j); return e.e1 + e.e2 + e.e3 + e.e4; }

  return {
    clave,
    entrar(nombre) {
      const k = clave(nombre);
      if (!mem.jugadores[k]) mem.jugadores[k] = nuevo(nombre.trim());
      mem.jugadores[k].nombre = nombre.trim();
      mem.actual = k; guardarLocal();
      return mem.jugadores[k];
    },
    salir() { mem.actual = null; guardarLocal(); },
    jugador() { return mem.actual ? mem.jugadores[mem.actual] : null; },
    etapas, total,
    // Guarda el mejor puntaje de una etapa o ejercicio
    registrar(etapa, item, s) {
      const j = this.jugador(); if (!j) return;
      if (item == null) { j[etapa].s = Math.max(j[etapa].s, s); j[etapa].done = 1; }
      else j[etapa][item] = Math.max(j[etapa][item] || 0, s);
      j.fecha = Date.now(); guardarLocal();
      Ranking.subir(j);
    },
    locales() { return Object.values(mem.jugadores); }
  };
})();

const Ranking = (() => {
  let db = null, cargando = null;
  function cargar(src) {
    return new Promise((ok, mal) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = mal; document.head.appendChild(s); });
  }
  async function conectar() {
    if (!window.FIREBASE_CONFIG) return null;
    if (db) return db;
    if (!cargando) cargando = (async () => {
      const v = '10.12.2';
      await cargar(`https://www.gstatic.com/firebasejs/${v}/firebase-app-compat.js`);
      await cargar(`https://www.gstatic.com/firebasejs/${v}/firebase-firestore-compat.js`);
      firebase.initializeApp(window.FIREBASE_CONFIG);
      db = firebase.firestore();
      return db;
    })().catch(e => { console.warn('Firebase no disponible', e); return null; });
    return cargando;
  }
  return {
    compartido: () => !!window.FIREBASE_CONFIG,
    async subir(j) {
      const d = await conectar(); if (!d) return;
      const e = Datos.etapas(j);
      try { await d.collection('puntajes').doc(Datos.clave(j.nombre)).set({ nombre: j.nombre.slice(0, 40), total: Datos.total(j), ...e, fecha: Date.now() }); }
      catch (err) { console.warn('No se pudo guardar el puntaje', err); }
    },
    async listar() {
      const d = await conectar();
      if (d) {
        try {
          const q = await d.collection('puntajes').orderBy('total', 'desc').limit(100).get();
          return { compartido: true, filas: q.docs.map(x => x.data()) };
        } catch (err) { console.warn(err); }
      }
      return { compartido: false, filas: Datos.locales().map(j => ({ nombre: j.nombre, total: Datos.total(j), ...Datos.etapas(j) })).sort((a, b) => b.total - a.total) };
    }
  };
})();
