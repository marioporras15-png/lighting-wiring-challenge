// Simbología gráfica del plano (SVG). Simbología provisional: homologar con la simbología interna aprobada por ingeniería.
const Sim = (() => {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Luminaria 2x4 (60 x 120 cm) vista en planta
  function lum(x, y, o = {}) {
    const w = 56, h = 26, lit = o.lit;
    let s = `<g class="sym lum${lit ? ' on' : ''}" ${o.attr || ''}>`;
    if (lit) s += `<rect x="${x - w / 2 - 9}" y="${y - h / 2 - 9}" width="${w + 18}" height="${h + 18}" rx="12" fill="#ffd84d" opacity=".45"/>`;
    s += `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" fill="${lit ? '#fff3b0' : '#fff'}" stroke="#222" stroke-width="1.6"/>`;
    s += `<line x1="${x - w / 2}" y1="${y}" x2="${x + w / 2}" y2="${y}" stroke="#222" stroke-width="1"/>`;
    if (o.emerg) s += `<path d="M${x - w / 2} ${y - h / 2}h${w / 3}v${h}h-${w / 3}z" fill="#222"/><text x="${x - w / 2 + w / 6}" y="${y + 4}" font-size="11" font-weight="700" fill="#fff" text-anchor="middle">E</text>`;
    if (o.label) s += `<text x="${x + w / 2 + 4}" y="${y - h / 2 - 2}" class="t-lbl">${esc(o.label)}</text>`;
    if (o.zona) s += `<text x="${x + w / 2 + 4}" y="${y + h / 2 + 2}" class="t-zona">${esc(o.zona)}</text>`;
    return s + '</g>';
  }

  // Apagadores: S, S3, S4, SD
  function sw(x, y, kind, o = {}) {
    const sub = { S: '', S3: '3', S4: '4', SD: 'D' }[kind] ?? '';
    let s = `<g class="sym sw${o.on ? ' on' : ''}" ${o.attr || ''}>`;
    s += `<circle cx="${x}" cy="${y}" r="15" fill="${o.on ? '#ffe9a6' : '#fff'}" stroke="#222" stroke-width="1.6"/>`;
    s += `<text x="${x - (sub ? 3 : 0)}" y="${y + 6}" font-size="17" font-weight="700" text-anchor="middle" fill="#111">S</text>`;
    if (sub) s += `<text x="${x + 6}" y="${y + 10}" font-size="10" font-weight="700" fill="#111">${sub}</text>`;
    if (o.pos) s += `<text x="${x}" y="${y - 20}" font-size="10" text-anchor="middle" class="t-pos">pos ${o.pos}</text>`;
    if (o.label) s += `<text x="${x + 18}" y="${y - 10}" class="t-lbl">${esc(o.label)}</text>`;
    return s + '</g>';
  }

  // Power Pack
  function pp(x, y, o = {}) {
    let s = `<g class="sym pp${o.on ? ' on' : ''}" ${o.attr || ''}>`;
    s += `<rect x="${x - 18}" y="${y - 12}" width="36" height="24" fill="${o.on ? '#d9f5f3' : '#fff'}" stroke="#222" stroke-width="1.6"/>`;
    s += `<text x="${x}" y="${y + 5}" font-size="13" font-weight="700" text-anchor="middle" fill="#111">PP</text>`;
    if (o.label) s += `<text x="${x + 21}" y="${y - 8}" class="t-lbl">${esc(o.label)}</text>`;
    return s + '</g>';
  }

  // Sensor de ocupación (techo)
  function os(x, y, o = {}) {
    let s = `<g class="sym os${o.on ? ' on' : ''}" ${o.attr || ''}>`;
    if (o.on) s += `<circle cx="${x}" cy="${y}" r="26" fill="none" stroke="#10b3ad" stroke-width="2" stroke-dasharray="4 4"/>`;
    s += `<circle cx="${x}" cy="${y}" r="16" fill="${o.on ? '#d9f5f3' : '#fff'}" stroke="#222" stroke-width="1.6"/>`;
    s += `<text x="${x}" y="${y + 4}" font-size="11" font-weight="700" text-anchor="middle" fill="#111">OS</text>`;
    if (o.label) s += `<text x="${x + 19}" y="${y - 10}" class="t-lbl">${esc(o.label)}</text>`;
    return s + '</g>';
  }

  // Fotocelda
  function pc(x, y, o = {}) {
    let s = `<g class="sym" ${o.attr || ''}>`;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      s += `<line x1="${x + Math.cos(a) * 19}" y1="${y + Math.sin(a) * 19}" x2="${x + Math.cos(a) * 25}" y2="${y + Math.sin(a) * 25}" stroke="#222" stroke-width="1.5"/>`;
    }
    s += `<circle cx="${x}" cy="${y}" r="16" fill="#fff" stroke="#222" stroke-width="1.6"/><text x="${x}" y="${y + 4}" font-size="11" font-weight="700" text-anchor="middle" fill="#111">PC</text>`;
    return s + '</g>';
  }

  // Tablero
  function tablero(x, y, o = {}) {
    let s = `<g class="sym tab" ${o.attr || ''}>`;
    s += `<rect x="${x - 32}" y="${y - 11}" width="64" height="22" fill="#fff" stroke="#222" stroke-width="1.6"/>`;
    s += `<path d="M${x - 32} ${y - 11}L${x + 32} ${y + 11}V${y - 11}z" fill="#222"/>`;
    s += `<text x="${x}" y="${y - 16}" font-size="13" font-weight="700" text-anchor="middle" fill="#111">${esc(o.label || 'TA')}</text>`;
    return s + '</g>';
  }

  function dispositivo(kind, x, y, o = {}) {
    if (kind === 'PP') return pp(x, y, o);
    if (kind === 'OS') return os(x, y, o);
    if (kind === 'PC') return pc(x, y, o);
    return sw(x, y, kind, o);
  }

  // Trayectoria de cableado: tramos rectos con cambio de dirección a 90° y chaflán a 45°
  function ruta(a, b, desplaz = 0) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const pts = [];
    if (Math.abs(dx) < 2 || Math.abs(dy) < 2) {
      const ox = Math.abs(dx) < 2 ? desplaz : 0, oy = Math.abs(dy) < 2 ? desplaz : 0;
      pts.push([a.x + ox, a.y + oy], [b.x + ox, b.y + oy]);
    } else {
      const sx = Math.sign(dx), sy = Math.sign(dy);
      const c = Math.min(16, Math.abs(dx) / 2, Math.abs(dy) / 2);
      if (Math.abs(dx) >= Math.abs(dy)) {
        const y0 = a.y + desplaz, x1 = b.x + desplaz;
        pts.push([a.x, y0], [x1 - sx * c, y0], [x1, y0 + sy * c], [x1, b.y]);
      } else {
        const x0 = a.x + desplaz, y1 = b.y + desplaz;
        pts.push([x0, a.y], [x0, y1 - sy * c], [x0 + sx * c, y1], [b.x, y1]);
      }
    }
    return pts;
  }
  const d = pts => 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');

  // Punto medio del segmento más largo (para etiquetas)
  function medio(pts) {
    let best = 0, m = pts[0];
    for (let i = 1; i < pts.length; i++) {
      const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (l > best) { best = l; m = [(pts[i][0] + pts[i - 1][0]) / 2, (pts[i][1] + pts[i - 1][1]) / 2, Math.abs(pts[i][0] - pts[i - 1][0]) > Math.abs(pts[i][1] - pts[i - 1][1])]; }
    }
    return m;
  }

  // Desplaza una polilínea ortogonal/45° en paralelo
  function paralela(pts, off) {
    const segs = [];
    for (let i = 1; i < pts.length; i++) {
      const [x1, y1] = pts[i - 1], [x2, y2] = pts[i];
      const L = Math.hypot(x2 - x1, y2 - y1) || 1;
      const nx = -(y2 - y1) / L * off, ny = (x2 - x1) / L * off;
      segs.push([[x1 + nx, y1 + ny], [x2 + nx, y2 + ny]]);
    }
    const out = [segs[0][0]];
    for (let i = 0; i < segs.length; i++) out.push(segs[i][1]);
    return out;
  }

  // Muros (rectángulos) y puertas con abatimiento. s = 1 abre hacia un lado del vano, -1 hacia el otro.
  function muros(lista) {
    return lista.map(([x1, y1, x2, y2]) => `<rect x="${x1}" y="${y1}" width="${x2 - x1}" height="${y2 - y1}" fill="none" stroke="#4a4a4a" stroke-width="7"/>`).join('');
  }
  function puerta(p) {
    const [hx, hy] = p.h, [ox, oy] = p.o;
    const w = Math.hypot(ox - hx, oy - hy), ux = (ox - hx) / w, uy = (oy - hy) / w;
    const nx = uy * p.s, ny = -ux * p.s;
    const px = hx + nx * w, py = hy + ny * w;
    const sweep = (nx * uy - ny * ux) > 0 ? 1 : 0;
    return `<line x1="${hx}" y1="${hy}" x2="${ox}" y2="${oy}" stroke="#fff" stroke-width="10"/>` +
      `<line x1="${hx}" y1="${hy}" x2="${px}" y2="${py}" stroke="#333" stroke-width="2.5"/>` +
      `<path d="M${px} ${py}A${w} ${w} 0 0 ${sweep} ${ox} ${oy}" fill="none" stroke="#777" stroke-width="1.2" stroke-dasharray="4 3"/>`;
  }
  // Retícula de plafón
  function reticula(vb) {
    return `<defs><pattern id="ret" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M30 0H0V30" fill="none" stroke="#e6e9ee" stroke-width="1"/></pattern></defs><rect x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" fill="url(#ret)"/>`;
  }

  return { esc, lum, sw, pp, os, pc, tablero, dispositivo, ruta, d, medio, paralela, muros, puerta, reticula };
})();
