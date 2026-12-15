// Simbología gráfica del plano (SVG), con el estilo de los planos de la empresa:
// luminaria = círculo con diagonal, apagador = "$" (S cruzada) con subíndice, canalización = línea con
// marcas de conductores y gancho de tierra, letra minúscula que asocia apagador y luminarias que controla.
const Sim = (() => {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Luminaria tipo panel LED 2x4 (como en los planos de iluminación de data center):
  // rectángulo con puntos en las esquinas y doble línea central. Emergencia: color turquesa con "E" al centro.
  const TURQ = '#0e8f8a';
  function lum(x, y, o = {}) {
    const w = 50, h = 26, lit = o.lit, c = o.emerg ? TURQ : '#111';
    const x0 = x - w / 2, y0 = y - h / 2;
    let s = `<g class="sym lum${lit ? ' on' : ''}" ${o.attr || ''}>`;
    if (lit) s += `<rect x="${x0 - 9}" y="${y0 - 9}" width="${w + 18}" height="${h + 18}" rx="12" fill="#ffd84d" opacity=".5"/>`;
    s += `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="${lit ? '#fff3b0' : '#fff'}" stroke="${c}" stroke-width="1.5"/>`;
    s += `<g stroke="${c}" stroke-width="1"><line x1="${x0 + 5}" y1="${y0}" x2="${x0 + 5}" y2="${y0 + h}"/><line x1="${x0 + w - 5}" y1="${y0}" x2="${x0 + w - 5}" y2="${y0 + h}"/>`;
    if (o.emerg) s += `<line x1="${x0 + 5}" y1="${y - 1.5}" x2="${x - 7}" y2="${y - 1.5}"/><line x1="${x0 + 5}" y1="${y + 1.5}" x2="${x - 7}" y2="${y + 1.5}"/><line x1="${x + 7}" y1="${y - 1.5}" x2="${x0 + w - 5}" y2="${y - 1.5}"/><line x1="${x + 7}" y1="${y + 1.5}" x2="${x0 + w - 5}" y2="${y + 1.5}"/>`;
    else s += `<line x1="${x0 + 5}" y1="${y - 1.5}" x2="${x0 + w - 5}" y2="${y - 1.5}"/><line x1="${x0 + 5}" y1="${y + 1.5}" x2="${x0 + w - 5}" y2="${y + 1.5}"/>`;
    s += '</g>';
    [[2.5, 2.5], [w - 2.5, 2.5], [2.5, h - 2.5], [w - 2.5, h - 2.5]].forEach(([dx, dy]) => s += `<circle cx="${x0 + dx}" cy="${y0 + dy}" r="1.1" fill="${c}"/>`);
    if (o.emerg) s += `<text x="${x}" y="${y + 5}" font-size="13" font-family="Arial, sans-serif" fill="${TURQ}" text-anchor="middle">E</text>`;
    if (o.label) s += `<text x="${x + w / 2 + 4}" y="${y0 + 2}" class="t-lbl">${esc(o.label)}</text>`;
    if (o.zona) s += `<text x="${x + w / 2 + 4}" y="${y0 + h + 2}" class="t-zona">${esc(o.zona)}</text>`;
    return s + '</g>';
  }

  // Apagadores: $ (S cruzada) con subíndice 3, 4 o D. La letra de control va junto al símbolo.
  function sw(x, y, kind, o = {}) {
    const sub = { S: '', S3: '3', S4: '4', SD: 'D' }[kind] ?? '';
    let s = `<g class="sym sw${o.on ? ' on' : ''}" ${o.attr || ''}>`;
    s += `<circle cx="${x}" cy="${y}" r="15" fill="${o.on ? '#ffe9a6' : '#fff'}" stroke="${o.on ? '#e0a800' : 'none'}" stroke-width="1.4"/>`;
    const sx = x - (sub ? 3 : 0);
    s += `<text x="${sx}" y="${y + 8}" font-size="23" font-family="Arial, sans-serif" text-anchor="middle" fill="#111">S</text>`;
    s += `<line x1="${sx + 1.5}" y1="${y - 13}" x2="${sx - 1.5}" y2="${y + 12}" stroke="#111" stroke-width="1.3"/>`;
    if (sub) s += `<text x="${sx + 7}" y="${y + 12}" font-size="11" font-family="Arial, sans-serif" fill="#111">${sub}</text>`;
    if (o.pos) s += `<text x="${x}" y="${y - 20}" font-size="10" text-anchor="middle" class="t-pos">pos ${o.pos}</text>`;
    if (o.label) s += `<text x="${x + 15}" y="${y - 7}" class="t-zona">${esc(o.label)}</text>`;
    return s + '</g>';
  }

  // Marcas de conductores sobre la canalización (estilo de planos de la empresa):
  // una raya por conductor y, si lleva T, la marca de tierra en diagonal con pie "_/".
  function marcas(pts, cond, color = '#111', k = 1) {
    const m = medio(pts); if (!m) return '';
    const [cx, cy, horiz] = m;
    const ux = horiz ? 1 : 0, uy = horiz ? 0 : 1;     // dirección del tramo
    const nx = -uy * k, ny = ux * k;                   // normal (escalada)
    const vivos = cond.filter(c => c !== 'T'), n = vivos.length, sep = 4 * k;
    let s = `<g class="marcas" stroke="${color}" stroke-width="${1.3 * Math.sqrt(k)}" fill="none">`;
    vivos.forEach((c, i) => {
      const t = (i - (n - 1) / 2) * sep, px = cx + ux * t, py = cy + uy * t;
      const L = c === 'C' ? 4 : 7;
      s += `<line x1="${px - nx * L}" y1="${py - ny * L}" x2="${px + nx * L}" y2="${py + ny * L}"/>`;
    });
    if (cond.includes('T')) {
      const t = ((n - 1) / 2) * sep + sep + 3 * k, px = cx + ux * t, py = cy + uy * t;
      // punto en coordenadas locales (a lo largo del tramo, normal)
      const P = (a, b) => `${(px + ux * a * k + nx * b).toFixed(1)} ${(py + uy * a * k + ny * b).toFixed(1)}`;
      s += `<path d="M${P(-1, 9)}L${P(5, 9)}L${P(-1, -9)}"/>`;
    }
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

  // Tablero de distribución eléctrica (simbología general de potencia): rectángulo largo y delgado con su nombre
  function tablero(x, y, o = {}) {
    let s = `<g class="sym tab" ${o.attr || ''}>`;
    s += `<rect x="${x - 34}" y="${y - 7}" width="68" height="14" fill="#fff" stroke="#111" stroke-width="1.6"/>`;
    s += `<line x1="${x - 34}" y1="${y - 3}" x2="${x + 34}" y2="${y - 3}" stroke="#111" stroke-width=".8"/>`;
    s += `<text x="${x}" y="${y - 12}" font-size="13" font-weight="700" text-anchor="middle" fill="#111">${esc(o.label || 'TA')}</text>`;
    return s + '</g>';
  }

  function dispositivo(kind, x, y, o = {}) {
    if (kind === 'PP') return pp(x, y, o);
    if (kind === 'OS') return os(x, y, o);
    if (kind === 'PC') return pc(x, y, o);
    return sw(x, y, kind, o);
  }

  // Trayectoria de cableado: tramos rectos con cambio de dirección a 90° y chaflán a 45°
  // pref: 'h' = primero horizontal, 'v' = primero vertical (por defecto según la dirección dominante)
  function ruta(a, b, desplaz = 0, pref) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const pts = [];
    if (Math.abs(dx) < 2 || Math.abs(dy) < 2) {
      const ox = Math.abs(dx) < 2 ? desplaz : 0, oy = Math.abs(dy) < 2 ? desplaz : 0;
      pts.push([a.x + ox, a.y + oy], [b.x + ox, b.y + oy]);
    } else {
      const sx = Math.sign(dx), sy = Math.sign(dy);
      const c = Math.min(16, Math.abs(dx) / 2, Math.abs(dy) / 2);
      if (pref ? pref === 'h' : Math.abs(dx) >= Math.abs(dy)) {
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

  return { esc, lum, sw, pp, os, pc, tablero, dispositivo, ruta, d, medio, paralela, muros, puerta, reticula, marcas };
})();
