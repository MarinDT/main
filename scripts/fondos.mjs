// Genera las escenas ilustradas de /public/fondos (SVG, 390×844, se recortan
// abajo-centro). Uso: node scripts/fondos.mjs
// Son dibujos propios: San Francisco al atardecer (Golden Gate), San Francisco
// de noche (skyline y Bay Bridge) y montañas nevadas al amanecer.

import { writeFileSync } from "node:fs";

const W = 390;
const H = 844;

// Números al azar pero siempre iguales (para que el archivo no cambie solo).
function azar(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r1 = (n) => Math.round(n * 10) / 10;

const ESTILO = `<style>
@keyframes tw{0%,100%{opacity:.85}50%{opacity:.15}}
@keyframes dr{to{transform:translateX(var(--d))}}
@keyframes brillo{0%,100%{opacity:var(--o,.35)}50%{opacity:calc(var(--o,.35)*.35)}}
@keyframes luz{0%,100%{opacity:.9}50%{opacity:.25}}
.tw{animation:tw 4s ease-in-out infinite}
.mist{animation:dr 30s ease-in-out infinite alternate}
.px1{animation:dr 46s ease-in-out infinite alternate;--d:-10px}
.px2{animation:dr 46s ease-in-out infinite alternate;--d:-22px}
.br{animation:brillo 5s ease-in-out infinite}
.luz{animation:luz 3s ease-in-out infinite}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>`;

function abrir(defs) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="xMidYMax slice">${ESTILO}<defs>${defs}</defs>`;
}

function estrellas(rnd, n, hastaY, color = "#EDE9E1") {
  let s = "";
  for (let i = 0; i < n; i++) {
    const x = r1(rnd() * W);
    const y = r1(rnd() * hastaY);
    const r = r1(0.4 + rnd() * 0.9);
    const o = r1(0.25 + rnd() * 0.6);
    const anim = rnd() < 0.35 ? ` class="tw" style="animation-delay:${r1(rnd() * 4)}s"` : "";
    s += `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity="${o}"${anim}/>`;
  }
  return s;
}

/** Ventanas encendidas dentro de un rectángulo. */
function ventanas(rnd, x, y, w, h, densidad, colores) {
  let s = "";
  for (let yy = y + 6; yy < y + h - 4; yy += 7) {
    for (let xx = x + 3; xx < x + w - 3; xx += 5) {
      if (rnd() > densidad) continue;
      const c = colores[Math.floor(rnd() * colores.length)];
      const o = r1(0.3 + rnd() * 0.6);
      const anim = rnd() < 0.05 ? ` class="tw" style="animation-delay:${r1(rnd() * 5)}s"` : "";
      s += `<rect x="${r1(xx)}" y="${r1(yy)}" width="2" height="3" fill="${c}" opacity="${o}"${anim}/>`;
    }
  }
  return s;
}

/** Bruma que se mueve despacio. */
function bruma(rnd, n, y0, y1, color, opacidad) {
  let s = "";
  for (let i = 0; i < n; i++) {
    const cx = r1(rnd() * (W + 200) - 100);
    const cy = r1(y0 + rnd() * (y1 - y0));
    const rx = r1(90 + rnd() * 120);
    const ry = r1(8 + rnd() * 14);
    const d = Math.round(-30 - rnd() * 50);
    s += `<ellipse class="mist" style="--d:${d}px;animation-duration:${Math.round(24 + rnd() * 20)}s" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${color}" opacity="${opacidad}"/>`;
  }
  return s;
}

// ---------- 1. San Francisco al atardecer, con el Golden Gate ----------

function sanFrancisco() {
  const rnd = azar(415);
  const horizonte = 600;
  const deck = 648;
  const torres = [92, 298];
  const topeY = 455;
  const naranja = "#8E3A28";
  const naranjaLuz = "#C4532F";

  let s = abrir(`
<linearGradient id="cielo" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#0B0B10"/><stop offset=".3" stop-color="#171320"/><stop offset=".5" stop-color="#36202D"/>
<stop offset=".62" stop-color="#6E3530"/><stop offset=".68" stop-color="#B65A35"/><stop offset=".711" stop-color="#EBA75C"/>
</linearGradient>
<linearGradient id="agua" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#7A3F2E"/><stop offset=".12" stop-color="#3D2128"/><stop offset=".5" stop-color="#18131B"/><stop offset="1" stop-color="#0C0C0D"/>
</linearGradient>
<radialGradient id="halo" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#F2B56A" stop-opacity=".75"/><stop offset=".4" stop-color="#E2A24B" stop-opacity=".25"/><stop offset="1" stop-color="#E2A24B" stop-opacity="0"/></radialGradient>`);

  s += `<rect width="${W}" height="${H}" fill="url(#cielo)"/>`;
  s += estrellas(rnd, 46, 260);
  // Sol y su halo, bajando detrás del puente.
  s += `<circle cx="205" cy="${horizonte}" r="190" fill="url(#halo)"/>`;
  s += `<circle cx="205" cy="${horizonte - 4}" r="30" fill="#F6C987" opacity=".95"/>`;
  // Gaviotas.
  s += `<g fill="none" stroke="#2A1820" stroke-width="1.3" stroke-linecap="round" opacity=".8">`;
  for (const [x, y, k] of [[150, 520, 1], [168, 510, 0.8], [250, 470, 0.9]]) {
    s += `<path d="M${x - 6 * k} ${y - 3 * k}q${3 * k} ${-1 * k} ${6 * k} ${3 * k}q${3 * k} ${-4 * k} ${6 * k} ${-3 * k}"/>`;
  }
  s += `</g>`;
  // Cerros de Marin (izquierda) y de la ciudad (derecha).
  s += `<path d="M-10 ${horizonte} L-10 552 Q20 540 45 546 Q80 528 118 552 Q150 566 178 ${horizonte} Z" fill="#2B1A24"/>`;
  s += `<path d="M-10 ${horizonte} L-10 572 Q30 560 70 574 Q110 582 150 ${horizonte} Z" fill="#22151E"/>`;
  s += `<path d="M232 ${horizonte} Q262 586 300 588 Q350 580 400 590 L400 ${horizonte} Z" fill="#2B1A24"/>`;
  // Skyline chico a la derecha, con la pirámide.
  let ciudad = "";
  let x = 318;
  while (x < 400) {
    const w = 6 + Math.round(rnd() * 8);
    const h = 8 + Math.round(rnd() * 26);
    ciudad += `<rect x="${x}" y="${horizonte - 10 - h}" width="${w}" height="${h + 10}" fill="#26171F"/>`;
    ciudad += ventanas(rnd, x - 2, horizonte - 10 - h, w + 4, h, 0.35, ["#F2B56A"]);
    x += w + 1;
  }
  ciudad += `<path d="M352 ${horizonte - 4} L357 ${horizonte - 66} L362 ${horizonte - 4} Z" fill="#26171F"/>`;
  s += `<g class="px1">${ciudad}</g>`;
  // Agua y el reflejo del sol.
  s += `<rect x="0" y="${horizonte}" width="${W}" height="${H - horizonte}" fill="url(#agua)"/>`;
  for (let i = 0; i < 14; i++) {
    const y = horizonte + 6 + i * 11 + Math.round(rnd() * 4);
    const w = Math.max(8, 120 - i * 8 + Math.round(rnd() * 20));
    const o = r1(Math.max(0.06, 0.5 - i * 0.032));
    s += `<rect class="br" style="--o:${o};animation-delay:${r1(rnd() * 3)}s" x="${205 - w / 2 + Math.round(rnd() * 14 - 7)}" y="${y}" width="${w}" height="1.6" rx=".8" fill="#F2B56A" opacity="${o}"/>`;
  }
  // Reflejo de las torres.
  for (const cx of torres) {
    s += `<rect x="${cx - 10}" y="712" width="6" height="90" fill="${naranja}" opacity=".16"/><rect x="${cx + 4}" y="712" width="6" height="90" fill="${naranja}" opacity=".16"/>`;
  }
  // Bruma baja de la bahía.
  s += bruma(rnd, 5, 610, 690, "#EDE9E1", 0.06);

  // El puente: cables, tensores, tablero y torres.
  let puente = "";
  const [a, b] = torres;
  const cableY = topeY + 4;
  const flecha = 728; // cuánto cuelga el cable entre torres (y = cableY + flecha·t·(1−t))
  // Tensores del tramo central.
  for (let xx = a + 8; xx < b - 4; xx += 7) {
    const t = (xx - a) / (b - a);
    const y = cableY + flecha * t * (1 - t);
    if (deck - y > 2) puente += `<line x1="${xx}" y1="${r1(y)}" x2="${xx}" y2="${deck}"/>`;
  }
  // Tensores de los tramos laterales (cable recto aproximado).
  for (const [desde, hasta, signo] of [[a, -30, -1], [b, 420, 1]]) {
    for (let k = 1; k < 12; k++) {
      const xx = desde + signo * k * 7;
      const t = (xx - desde) / (hasta - desde);
      const y = cableY + (deck - cableY) * Math.pow(t, 1.25);
      if (deck - y > 2) puente += `<line x1="${xx}" y1="${r1(y)}" x2="${xx}" y2="${deck}"/>`;
    }
  }
  s += `<g stroke="${naranja}" stroke-width=".7" opacity=".85">${puente}</g>`;
  s += `<g fill="none" stroke="${naranjaLuz}" stroke-width="1.6" stroke-linecap="round">`;
  s += `<path d="M${a} ${cableY} Q${(a + b) / 2} ${cableY + flecha / 2} ${b} ${cableY}"/>`;
  s += `<path d="M${a} ${cableY} Q${a - 40} ${deck - 40} -30 ${deck}"/>`;
  s += `<path d="M${b} ${cableY} Q${b + 40} ${deck - 40} 420 ${deck}"/>`;
  s += `</g>`;
  s += `<rect x="-20" y="${deck}" width="${W + 40}" height="6" fill="${naranja}"/>`;
  s += `<rect x="-20" y="${deck + 6}" width="${W + 40}" height="3" fill="#5A2219"/>`;
  // Luces de los autos sobre el tablero.
  for (let xx = -10; xx < W + 10; xx += 9 + Math.round(rnd() * 10)) {
    const c = rnd() < 0.5 ? "#F6E3B4" : "#E26B4B";
    s += `<circle class="luz" style="animation-delay:${r1(rnd() * 3)}s" cx="${xx}" cy="${deck + 2}" r=".9" fill="${c}"/>`;
  }
  for (const cx of torres) {
    let t = "";
    t += `<rect x="${cx - 10}" y="${topeY}" width="6" height="${712 - topeY}" fill="${naranja}"/>`;
    t += `<rect x="${cx + 4}" y="${topeY}" width="6" height="${712 - topeY}" fill="${naranja}"/>`;
    t += `<rect x="${cx - 10}" y="${topeY}" width="1.6" height="${712 - topeY}" fill="${naranjaLuz}" opacity=".7"/>`;
    for (const y of [topeY + 8, topeY + 40, topeY + 82, topeY + 132, 676]) t += `<rect x="${cx - 10}" y="${y}" width="20" height="4" fill="${naranja}"/>`;
    t += `<rect x="${cx - 11}" y="${topeY - 6}" width="8" height="6" fill="${naranja}"/><rect x="${cx + 3}" y="${topeY - 6}" width="8" height="6" fill="${naranja}"/>`;
    t += `<circle class="tw" cx="${cx - 7}" cy="${topeY - 8}" r="1.3" fill="#E26B4B"/><circle class="tw" style="animation-delay:1.5s" cx="${cx + 7}" cy="${topeY - 8}" r="1.3" fill="#E26B4B"/>`;
    s += t;
  }
  // Costa en primer plano (Fort Point), oscura.
  s += `<path d="M-10 ${H} L-10 772 Q30 760 64 776 Q96 790 120 812 Q140 830 150 ${H} Z" fill="#0A0908"/>`;
  s += `<path d="M300 ${H} Q320 812 352 800 Q380 792 400 796 L400 ${H} Z" fill="#0A0908"/>`;
  s += `<circle class="tw" cx="58" cy="780" r="1.2" fill="#F2B56A"/><circle cx="364" cy="804" r="1.1" fill="#F2B56A" opacity=".7"/>`;
  s += bruma(rnd, 3, 560, 610, "#F6C987", 0.05);
  return s + `</svg>`;
}

// ---------- 2. San Francisco de noche: skyline y Bay Bridge ----------

function sfNoche() {
  const rnd = azar(1906);
  const horizonte = 628;
  const deck = 664;
  let s = abrir(`
<linearGradient id="cieloN" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#06070C"/><stop offset=".45" stop-color="#0D1120"/><stop offset=".66" stop-color="#1A1D33"/><stop offset=".744" stop-color="#3A2C3A"/>
</linearGradient>
<linearGradient id="aguaN" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#1B1A2A"/><stop offset=".4" stop-color="#10111B"/><stop offset="1" stop-color="#0C0C0D"/>
</linearGradient>
<radialGradient id="luna" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#EDE9E1" stop-opacity=".35"/><stop offset="1" stop-color="#EDE9E1" stop-opacity="0"/></radialGradient>
<radialGradient id="resplandor" cx=".5" cy="1" r=".8"><stop offset="0" stop-color="#E2A24B" stop-opacity=".32"/><stop offset="1" stop-color="#E2A24B" stop-opacity="0"/></radialGradient>`);
  s += `<rect width="${W}" height="${H}" fill="url(#cieloN)"/>`;
  s += estrellas(rnd, 70, 380);
  s += `<circle cx="300" cy="150" r="70" fill="url(#luna)"/><circle cx="300" cy="150" r="15" fill="#EDE9E1" opacity=".92"/><circle cx="295" cy="146" r="3" fill="#C9C4BA" opacity=".5"/><circle cx="305" cy="156" r="2" fill="#C9C4BA" opacity=".4"/>`;
  s += `<rect x="0" y="420" width="${W}" height="${horizonte - 420}" fill="url(#resplandor)"/>`;

  // Edificios del fondo.
  const colores = ["#F2B56A", "#F2B56A", "#F6E3B4", "#A9C1E8"];
  let fondo = "";
  let x = -20;
  while (x < W + 20) {
    const w = 14 + Math.round(rnd() * 16);
    const h = 40 + Math.round(rnd() * 90);
    fondo += `<rect x="${x}" y="${horizonte - h}" width="${w}" height="${h}" fill="#141624"/>`;
    fondo += ventanas(rnd, x, horizonte - h, w, h, 0.12, colores);
    x += w + 2;
  }
  s += `<g class="px1">${fondo}</g>`;

  // Edificios del frente, con la pirámide y la torre Salesforce.
  let frente = "";
  const altos = [
    [10, 24, 150], [36, 20, 110], [58, 26, 175], [150, 22, 130], [175, 30, 190], [262, 24, 160], [288, 30, 120], [320, 22, 205], [345, 28, 140], [376, 24, 100],
  ];
  for (const [bx, bw, bh] of altos) {
    frente += `<rect x="${bx}" y="${horizonte - bh}" width="${bw}" height="${bh}" fill="#1A1C2B"/>`;
    frente += ventanas(rnd, bx, horizonte - bh, bw, bh, 0.2, colores);
  }
  // Pirámide Transamerica.
  frente += `<path d="M104 ${horizonte} L120 ${horizonte - 250} L136 ${horizonte} Z" fill="#1E2030"/>`;
  frente += `<path d="M108 ${horizonte - 70} L102 ${horizonte - 40} L110 ${horizonte - 40} Z M132 ${horizonte - 70} L138 ${horizonte - 40} L130 ${horizonte - 40} Z" fill="#1E2030"/>`;
  for (let k = 0; k < 18; k++) {
    const yy = horizonte - 12 - k * 12;
    const half = 16 * (1 - (horizonte - yy) / 250) - 3;
    if (half < 2) break;
    for (let xx = 120 - half; xx < 120 + half; xx += 4) if (rnd() < 0.45) frente += `<rect x="${r1(xx)}" y="${yy}" width="1.6" height="2.5" fill="#F6E3B4" opacity="${r1(0.3 + rnd() * 0.5)}"/>`;
  }
  frente += `<circle class="luz" cx="120" cy="${horizonte - 252}" r="1.6" fill="#E26B4B"/>`;
  // Torre Salesforce: alta, de punta redondeada, con corona de luz.
  const sx = 214;
  const sTop = horizonte - 285;
  frente += `<path d="M${sx} ${horizonte} L${sx} ${sTop + 30} Q${sx} ${sTop} ${sx + 17} ${sTop - 6} Q${sx + 34} ${sTop} ${sx + 34} ${sTop + 30} L${sx + 34} ${horizonte} Z" fill="#1B1E2E"/>`;
  frente += `<path class="br" style="--o:.45" d="M${sx + 2} ${sTop + 28} Q${sx + 2} ${sTop + 2} ${sx + 17} ${sTop - 3} Q${sx + 32} ${sTop + 2} ${sx + 32} ${sTop + 28} Z" fill="#A9C1E8" opacity=".45"/>`;
  frente += ventanas(rnd, sx, sTop + 34, 34, 250, 0.22, colores);
  s += `<g class="px2">${frente}</g>`;

  // Coit Tower sobre su cerro, a la izquierda.
  s += `<path d="M-10 ${horizonte} L-10 586 Q20 572 50 578 Q80 590 96 ${horizonte} Z" fill="#10121C"/>`;
  s += `<rect x="40" y="540" width="9" height="40" fill="#10121C"/><rect x="38" y="536" width="13" height="5" fill="#10121C"/>`;
  s += `<rect x="42" y="544" width="1.5" height="3" fill="#F6E3B4" opacity=".7"/><rect x="46" y="544" width="1.5" height="3" fill="#F6E3B4" opacity=".5"/>`;

  // Agua y reflejos de la ciudad.
  s += `<rect x="0" y="${horizonte}" width="${W}" height="${H - horizonte}" fill="url(#aguaN)"/>`;
  for (let i = 0; i < 60; i++) {
    const rx = r1(rnd() * W);
    const ry = r1(horizonte + 4 + rnd() * 150);
    const rw = r1(2 + rnd() * 10);
    const o = r1(0.08 + rnd() * 0.25 * (1 - (ry - horizonte) / 170));
    const c = rnd() < 0.8 ? "#F2B56A" : "#A9C1E8";
    s += `<rect class="br" style="--o:${o};animation-delay:${r1(rnd() * 4)}s" x="${rx}" y="${ry}" width="${rw}" height="1.3" fill="${c}" opacity="${o}"/>`;
  }
  s += bruma(rnd, 5, horizonte - 30, horizonte + 10, "#A9C1E8", 0.05);

  // Bay Bridge en primer plano, con sus luces.
  const t1 = 205;
  const t2 = 330;
  const topY = 560;
  let bb = `<g fill="none" stroke="#2A2D40" stroke-width="1.3">`;
  bb += `<path d="M60 ${deck} Q${(60 + t1) / 2} ${deck - 6} ${t1} ${topY}"/>`;
  bb += `<path d="M${t1} ${topY} Q${(t1 + t2) / 2} ${deck + 40} ${t2} ${topY}"/>`;
  bb += `<path d="M${t2} ${topY} Q${(t2 + 420) / 2} ${deck - 6} 420 ${deck}"/>`;
  bb += `</g>`;
  // Luces sobre los cables (las "Bay Lights").
  const enCable = (x0, y0, cx, cy, x1, y1, n, desfase) => {
    let l = "";
    for (let k = 1; k < n; k++) {
      const t = k / n;
      const px = (1 - t) * (1 - t) * x0 + 2 * t * (1 - t) * cx + t * t * x1;
      const py = (1 - t) * (1 - t) * y0 + 2 * t * (1 - t) * cy + t * t * y1;
      l += `<circle class="luz" style="animation-delay:${r1((k * 0.12 + desfase) % 3)}s" cx="${r1(px)}" cy="${r1(py)}" r=".9" fill="#EDE9E1"/>`;
    }
    return l;
  };
  bb += enCable(60, deck, (60 + t1) / 2, deck - 6, t1, topY, 18, 0);
  bb += enCable(t1, topY, (t1 + t2) / 2, deck + 40, t2, topY, 22, 1);
  bb += enCable(t2, topY, (t2 + 420) / 2, deck - 6, 420, deck, 12, 2);
  for (const tx of [t1, t2]) bb += `<rect x="${tx - 3}" y="${topY - 4}" width="6" height="${deck - topY + 30}" fill="#24273A"/><circle class="tw" cx="${tx}" cy="${topY - 6}" r="1.4" fill="#E26B4B"/>`;
  bb += `<rect x="40" y="${deck}" width="${W}" height="4" fill="#1D2030"/>`;
  for (let xx = 46; xx < W; xx += 6 + Math.round(rnd() * 6)) bb += `<circle cx="${xx}" cy="${deck + 1.5}" r=".7" fill="${rnd() < 0.5 ? "#F6E3B4" : "#E26B4B"}" opacity=".85"/>`;
  s += bb;
  // Muelle en primer plano.
  s += `<path d="M-10 ${H} L-10 790 L120 786 Q160 800 170 ${H} Z" fill="#08080B"/>`;
  s += `<rect x="30" y="772" width="2" height="16" fill="#08080B"/><circle class="tw" cx="31" cy="771" r="2" fill="#F2B56A" opacity=".8"/>`;
  s += `<rect x="96" y="770" width="2" height="18" fill="#08080B"/><circle class="tw" style="animation-delay:2s" cx="97" cy="769" r="2" fill="#F2B56A" opacity=".8"/>`;
  return s + `</svg>`;
}

// ---------- 3. Montañas nevadas al amanecer ----------

function montanas() {
  const rnd = azar(8848);
  const lago = 640;
  let s = abrir(`
<linearGradient id="cieloM" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#0B0E18"/><stop offset=".3" stop-color="#1B2238"/><stop offset=".48" stop-color="#3B3550"/><stop offset=".6" stop-color="#8A5A63"/><stop offset=".7" stop-color="#E2A24B"/>
</linearGradient>
<linearGradient id="lagoM" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#3B3550"/><stop offset=".3" stop-color="#1C2033"/><stop offset="1" stop-color="#0C0C0D"/>
</linearGradient>
<radialGradient id="sol" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#F6C987" stop-opacity=".7"/><stop offset="1" stop-color="#F6C987" stop-opacity="0"/></radialGradient>`);
  s += `<rect width="${W}" height="${H}" fill="url(#cieloM)"/>`;
  s += estrellas(rnd, 40, 230);
  s += `<circle cx="250" cy="560" r="170" fill="url(#sol)"/>`;

  // Cordillera: [picos (x, y)], color de roca, color de nieve, luz de amanecer.
  const cordillera = (picos, base, roca, nieve, luz) => {
    let d = `M-20 ${base}`;
    for (const [px, py] of picos) d += ` L${px} ${py}`;
    d += ` L410 ${base} Z`;
    let g = `<path d="${d}" fill="${roca}"/>`;
    // Nieve en cada pico: un triángulo con borde inferior irregular.
    for (let i = 0; i < picos.length; i++) {
      const [px, py] = picos[i];
      const ant = picos[i - 1] ?? [-20, base];
      const sig = picos[i + 1] ?? [410, base];
      // La nieve cubre la parte alta del pico: hasta un poco menos de la mitad
      // de lo que baja hasta el valle más alto de al lado.
      const alto = (Math.min(ant[1], sig[1]) - py) * 0.42;
      if (alto < 10) continue;
      const izq = [px + (ant[0] - px) * (alto / (ant[1] - py || 1)), py + alto];
      const der = [px + (sig[0] - px) * (alto / (sig[1] - py || 1)), py + alto];
      let borde = "";
      const pasos = 5;
      for (let k = pasos - 1; k > 0; k--) {
        const t = k / pasos;
        const bx = izq[0] + (der[0] - izq[0]) * t;
        const by = izq[1] + (k % 2 ? -alto * 0.25 : alto * 0.05) * (0.6 + rnd() * 0.6);
        borde += ` L${r1(bx)} ${r1(by)}`;
      }
      g += `<path d="M${px} ${py} L${r1(der[0])} ${r1(der[1])}${borde} L${r1(izq[0])} ${r1(izq[1])} Z" fill="${nieve}"/>`;
      // Cara iluminada por el sol (lado derecho del pico).
      g += `<path d="M${px} ${py} L${r1(der[0])} ${r1(der[1])} L${r1(px + (der[0] - px) * 0.3)} ${r1(py + alto * 0.9)} Z" fill="${luz}" opacity=".55"/>`;
    }
    return g;
  };

  const lejos = cordillera([[20, 470], [70, 400], [120, 455], [175, 360], [230, 430], [280, 380], [330, 445], [380, 405]], lago, "#2E3550", "#C9CFDC", "#F0C9B0");
  s += `<g id="lejos">${lejos}</g>`;
  s += bruma(rnd, 4, 470, 560, "#EDE9E1", 0.06);
  const medio = cordillera([[-10, 560], [50, 500], [110, 545], [160, 490], [215, 555], [270, 505], [330, 560], [395, 515]], lago, "#1E2236", "#A9B1C6", "#E8B49A");
  s += `<g id="medio">${medio}</g>`;
  s += bruma(rnd, 4, 560, 630, "#EDE9E1", 0.05);

  // Lago con el reflejo de las montañas.
  s += `<rect x="0" y="${lago}" width="${W}" height="${H - lago}" fill="url(#lagoM)"/>`;
  s += `<g opacity=".22" transform="translate(0 ${2 * lago}) scale(1 -1)">${lejos}${medio}</g>`;
  s += `<rect x="0" y="${lago}" width="${W}" height="${H - lago}" fill="#0C0C0D" opacity=".35"/>`;
  for (let i = 0; i < 10; i++) {
    const y = lago + 8 + i * 9;
    const w = 90 - i * 7;
    s += `<rect class="br" style="--o:${r1(0.35 - i * 0.03)}" x="${250 - w / 2}" y="${y}" width="${w}" height="1.3" fill="#F6C987" opacity="${r1(0.35 - i * 0.03)}"/>`;
  }

  // Pinos en las dos orillas.
  const pinos = (x0, x1, base, alto, color) => {
    let p = "";
    for (let x = x0; x < x1; x += 7 + rnd() * 9) {
      const h = alto * (0.6 + rnd() * 0.6);
      const w = h * 0.32;
      p += `<path d="M${r1(x)} ${r1(base - h)} L${r1(x + w / 2)} ${base} L${r1(x - w / 2)} ${base} Z" fill="${color}"/>`;
    }
    return p;
  };
  s += `<path d="M-10 ${H} L-10 690 Q60 676 120 700 Q160 720 180 ${H} Z" fill="#0B0D15"/>`;
  s += pinos(-10, 150, 700, 46, "#0B0D15");
  s += `<path d="M280 ${H} Q300 720 340 712 Q370 706 400 712 L400 ${H} Z" fill="#0B0D15"/>`;
  s += pinos(290, 400, 716, 40, "#0B0D15");
  // Una cabaña con la luz prendida.
  s += `<rect x="62" y="716" width="22" height="14" fill="#0B0D15"/><path d="M58 717 L73 706 L88 717 Z" fill="#0B0D15"/><rect class="tw" x="68" y="720" width="4" height="4" fill="#F2B56A" opacity=".85"/>`;
  return s + `</svg>`;
}

const escenas = { sanfrancisco: sanFrancisco(), "sf-noche": sfNoche(), montanas: montanas() };
for (const [nombre, svg] of Object.entries(escenas)) {
  const limpio = svg.replace(/\n/g, "");
  writeFileSync(new URL(`../public/fondos/${nombre}.svg`, import.meta.url), limpio);
  console.log(nombre, `${(limpio.length / 1024).toFixed(1)} KB`);
}
