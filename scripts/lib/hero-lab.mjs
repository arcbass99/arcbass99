import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const W = 280;
const H = 84;
const SCALE = 3;
const OUT_W = W * SCALE; // 840
const OUT_H = H * SCALE; // 252
const FPS = 12;

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

class PixelCanvas {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.buf = Buffer.alloc(w * h * 3);
  }

  clone() {
    const copy = new PixelCanvas(this.w, this.h);
    this.buf.copy(copy.buf);
    return copy;
  }

  set(x, y, rgb, alpha = 1) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= this.w || iy < 0 || iy >= this.h) return;
    const idx = (iy * this.w + ix) * 3;
    if (alpha >= 1) {
      this.buf[idx] = rgb[0];
      this.buf[idx + 1] = rgb[1];
      this.buf[idx + 2] = rgb[2];
    } else if (alpha > 0) {
      const inv = 1 - alpha;
      this.buf[idx] = Math.min(255, Math.round(this.buf[idx] * inv + rgb[0] * alpha));
      this.buf[idx + 1] = Math.min(255, Math.round(this.buf[idx + 1] * inv + rgb[1] * alpha));
      this.buf[idx + 2] = Math.min(255, Math.round(this.buf[idx + 2] * inv + rgb[2] * alpha));
    }
  }

  addLight(x, y, rgb, strength) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= this.w || iy < 0 || iy >= this.h || strength <= 0) return;
    const idx = (iy * this.w + ix) * 3;
    this.buf[idx] = Math.min(255, Math.round(this.buf[idx] + rgb[0] * strength));
    this.buf[idx + 1] = Math.min(255, Math.round(this.buf[idx + 1] + rgb[1] * strength));
    this.buf[idx + 2] = Math.min(255, Math.round(this.buf[idx + 2] + rgb[2] * strength));
  }

  rect(x, y, w, h, rgb, alpha = 1) {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        this.set(x + dx, y + dy, rgb, alpha);
      }
    }
  }

  hline(x, y, len, rgb, alpha = 1) {
    this.rect(x, y, len, 1, rgb, alpha);
  }

  vline(x, y, len, rgb, alpha = 1) {
    this.rect(x, y, 1, len, rgb, alpha);
  }

  glowCircle(cx, cy, radius, rgb, maxStrength) {
    const r2 = radius * radius;
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const d2 = dx * dx + dy * dy;
        if (d2 <= r2) {
          const falloff = 1 - Math.sqrt(d2) / radius;
          this.addLight(cx + dx, cy + dy, rgb, maxStrength * falloff * falloff);
        }
      }
    }
  }

  drawSprite(x, y, rows, palette, flipX = false) {
    for (let ry = 0; ry < rows.length; ry++) {
      const row = rows[ry];
      for (let rx = 0; rx < row.length; rx++) {
        const ch = row[rx];
        if (ch === '.' || ch === ' ') continue;
        const col = palette[ch];
        if (!col) continue;
        const px = flipX ? x + (row.length - 1 - rx) : x + rx;
        this.set(px, y + ry, col);
      }
    }
  }
}

const C = {
  // Architectural tones (cool realistic lab slate)
  ceilDark: hexToRgb('#090d13'),
  ceilMid: hexToRgb('#101722'),
  ceilRim: hexToRgb('#1c2738'),
  lampGlow: hexToRgb('#e6f4f1'),
  lampWarm: hexToRgb('#cde8e3'),

  wallBase: hexToRgb('#141c28'),
  wallTileA: hexToRgb('#17202e'),
  wallTileB: hexToRgb('#151e2b'),
  wallGrout: hexToRgb('#101721'),
  wallLower: hexToRgb('#111823'),
  baseboard: hexToRgb('#0b1017'),

  // Window & outside night
  winFrame: hexToRgb('#243042'),
  winFrameHi: hexToRgb('#34455e'),
  winNightTop: hexToRgb('#070b14'),
  winNightMid: hexToRgb('#0c1424'),
  winNightLow: hexToRgb('#132136'),
  winGlassHi: hexToRgb('#6488a8'),

  // Stainless steel & cabinets
  benchTopHi: hexToRgb('#64768c'),
  benchTop: hexToRgb('#4b5c70'),
  benchEdge: hexToRgb('#324052'),
  benchShadow: hexToRgb('#0c1118'),
  cabDark: hexToRgb('#161f2b'),
  cabMid: hexToRgb('#1d2736'),
  cabEdge: hexToRgb('#2a374b'),
  cabHandle: hexToRgb('#71859c'),

  // Floor corridor
  floorA: hexToRgb('#131a24'),
  floorB: hexToRgb('#17202c'),
  floorGrout: hexToRgb('#0d121a'),
  floorFar: hexToRgb('#0f151e'),

  // Lab instruments & glassware
  metalDark: hexToRgb('#222d3b'),
  metalMid: hexToRgb('#3b4b60'),
  metalHi: hexToRgb('#8fa3b8'),
  metalBright: hexToRgb('#c8d6e5'),
  glassOutline: hexToRgb('#7d9db5'),
  glassHi: hexToRgb('#d7ecf7'),

  // Biology & tech accents
  bioDeep: hexToRgb('#065f46'),
  bioMid: hexToRgb('#10b981'),
  bioBright: hexToRgb('#34d399'),
  bioGlow: hexToRgb('#6ee7b7'),
  amberDeep: hexToRgb('#92400e'),
  amberMid: hexToRgb('#d97706'),
  amberBright: hexToRgb('#fbbf24'),
  cyanDeep: hexToRgb('#075985'),
  cyanMid: hexToRgb('#0ea5e9'),
  cyanBright: hexToRgb('#38bdf8'),
  roseMid: hexToRgb('#e11d48'),
  screenBg: hexToRgb('#091119'),
  screenBezel: hexToRgb('#1b2430'),
  screenStand: hexToRgb('#2a3646'),
  woodRack: hexToRgb('#5c4636'),
  woodRackHi: hexToRgb('#7d614b'),
  paper: hexToRgb('#cbd5e1'),
  paperLine: hexToRgb('#64748b'),

  // Border
  frameBorder: hexToRgb('#232c3b'),
};

function drawBaseLab() {
  const cv = new PixelCanvas(W, H);

  // 1. Ceiling & recessed overhead lab lamps (y = 0..7)
  cv.rect(0, 0, W, 7, C.ceilDark);
  cv.hline(0, 6, W, C.ceilRim);
  const lampXs = [44, 126, 214];
  for (const lx of lampXs) {
    cv.rect(lx - 2, 2, 34, 4, C.ceilMid);
    cv.rect(lx, 3, 30, 2, C.lampGlow);
    cv.hline(lx + 2, 5, 26, C.lampWarm, 0.8);
  }

  // 2. Ceramic tiled laboratory wall (y = 7..63)
  for (let y = 7; y < 64; y++) {
    for (let x = 0; x < W; x++) {
      const isGroutY = (y - 7) % 8 === 0;
      const tileRow = Math.floor((y - 7) / 8);
      const isGroutX = (x + (tileRow % 2) * 7) % 14 === 0;
      if (isGroutY || isGroutX) {
        cv.set(x, y, C.wallGrout);
      } else {
        const checker = (Math.floor(x / 14) + tileRow) % 2 === 0;
        cv.set(x, y, y > 44 ? C.wallLower : (checker ? C.wallTileA : C.wallTileB));
      }
    }
  }

  // Subtle volumetric light cones from overhead ceiling lamps onto wall
  for (const lx of lampXs) {
    const cx = lx + 15;
    for (let y = 7; y < 46; y++) {
      const spread = 14 + (y - 7) * 0.62;
      const intensity = Math.max(0, (1 - (y - 7) / 42)) * 0.11;
      for (let x = Math.floor(cx - spread); x <= Math.ceil(cx + spread); x++) {
        const edge = 1 - Math.abs(x - cx) / spread;
        cv.addLight(x, y, C.lampWarm, intensity * edge);
      }
    }
  }

  // 3. Large Observation Window (left wall, x = 10..68, y = 10..37)
  cv.rect(10, 10, 58, 27, C.winFrame);
  cv.hline(10, 10, 58, C.winFrameHi);
  cv.hline(10, 36, 58, C.winFrameHi);
  for (let y = 12; y < 35; y++) {
    const t = (y - 12) / 23;
    const sky = [
      Math.round(C.winNightTop[0] * (1 - t) + C.winNightLow[0] * t),
      Math.round(C.winNightTop[1] * (1 - t) + C.winNightLow[1] * t),
      Math.round(C.winNightTop[2] * (1 - t) + C.winNightLow[2] * t),
    ];
    cv.hline(12, y, 54, sky);
  }
  // Distant building silhouettes & calm night campus lights through window
  cv.rect(14, 26, 12, 9, hexToRgb('#09111c'));
  cv.rect(28, 22, 16, 13, hexToRgb('#0b1523'));
  cv.rect(47, 25, 16, 10, hexToRgb('#09121e'));
  const cityLights = [[17, 29], [21, 31], [31, 25], [35, 25], [39, 28], [33, 30], [51, 28], [56, 30], [60, 27]];
  for (const [cx, cy] of cityLights) {
    cv.set(cx, cy, C.amberBright, 0.55);
  }
  // Subtle stars
  for (const [sx, sy] of [[18, 15], [30, 14], [44, 16], [58, 14], [24, 19]]) {
    cv.set(sx, sy, C.metalBright, 0.45);
  }
  // Vertical window mullion & soft diagonal glass reflection bands
  cv.rect(38, 12, 2, 23, C.winFrame);
  for (let d = 0; d < 16; d++) {
    cv.hline(16 + d, 32 - d, 2, C.winGlassHi, 0.12);
    cv.hline(45 + d, 31 - d, 2, C.winGlassHi, 0.11);
  }
  // Small potted botanical specimen on left window sill
  cv.rect(15, 32, 6, 3, hexToRgb('#7c4a32'));
  cv.hline(14, 32, 8, hexToRgb('#9c5f42'));
  cv.set(17, 31, C.bioDeep); cv.set(18, 31, C.bioMid);
  cv.set(16, 30, C.bioMid); cv.set(18, 30, C.bioBright); cv.set(19, 30, C.bioMid);
  cv.set(17, 29, C.bioBright); cv.set(19, 29, C.bioDeep);

  // 4. Wall Reagent Shelf (x = 76..134, y = 12..25)
  cv.rect(76, 23, 58, 2, C.metalMid);
  cv.hline(76, 23, 58, C.metalHi);
  cv.rect(82, 25, 2, 3, C.metalDark);
  cv.rect(126, 25, 2, 3, C.metalDark);
  // Reagent bottles on shelf
  const bottles = [
    { x: 79, w: 5, h: 8, body: C.amberDeep, hi: C.amberBright, cap: C.metalDark },
    { x: 86, w: 5, h: 7, body: C.amberDeep, hi: C.amberMid, cap: C.metalDark },
    { x: 93, w: 6, h: 9, body: C.glassOutline, hi: C.glassHi, cap: C.cyanMid, liquid: C.cyanDeep },
    { x: 101, w: 5, h: 8, body: C.glassOutline, hi: C.glassHi, cap: C.bioMid, liquid: C.bioMid },
    { x: 109, w: 7, h: 6, body: C.metalMid, hi: C.paper, cap: C.metalDark }, // media jar
    { x: 118, w: 5, h: 8, body: C.amberDeep, hi: C.amberBright, cap: C.metalDark },
    { x: 125, w: 6, h: 5, body: C.glassOutline, hi: C.glassHi, cap: C.metalHi }, // stacked petri dishes
  ];
  for (const b of bottles) {
    const by = 23 - b.h;
    cv.rect(b.x, by + 2, b.w, b.h - 2, b.body);
    if (b.liquid) cv.rect(b.x + 1, by + Math.floor(b.h * 0.52), b.w - 2, b.h - Math.floor(b.h * 0.52) - 1, b.liquid);
    cv.vline(b.x + 1, by + 3, Math.max(2, b.h - 4), b.hi, 0.7);
    cv.rect(b.x + 1, by, b.w - 2, 2, b.cap);
    // tiny white paper label
    if (b.h >= 7) cv.rect(b.x + 1, by + 4, b.w - 2, 2, C.paper, 0.75);
  }

  // 5. Framed Biology DNA / Cellular Chart on Wall (x = 144..184, y = 10..34)
  cv.rect(144, 10, 40, 24, C.metalDark);
  cv.rect(145, 11, 38, 22, hexToRgb('#0e1722'));
  cv.hline(144, 10, 40, C.metalMid);
  // Pixel DNA Double Helix (vertical left side of chart)
  for (let i = 0; i < 18; i++) {
    const y = 13 + i;
    const wave = Math.round(Math.sin(i * 0.65) * 4);
    const x1 = 154 + wave;
    const x2 = 154 - wave;
    cv.set(x1, y, C.bioBright);
    cv.set(x2, y, C.cyanBright);
    if (i % 2 === 0 && Math.abs(x1 - x2) > 1) {
      const lo = Math.min(x1, x2) + 1;
      const hi = Math.max(x1, x2) - 1;
      for (let rx = lo; rx <= hi; rx++) {
        cv.set(rx, y, i % 4 === 0 ? C.bioDeep : C.cyanDeep);
      }
    }
  }
  // Cell cross-section & legend lines on right side of chart
  cv.rect(167, 14, 10, 8, C.bioDeep, 0.6);
  cv.rect(168, 15, 8, 6, hexToRgb('#102826'));
  cv.rect(170, 17, 3, 2, C.amberBright, 0.85);
  cv.hline(166, 25, 13, C.metalHi, 0.6);
  cv.hline(166, 27, 10, C.metalMid, 0.7);
  cv.hline(166, 29, 12, C.bioMid, 0.7);

  // 6. Wall Digital Temp/Humidity Sensor & Conduit (x = 196..268, y = 10..36)
  cv.rect(196, 12, 24, 11, C.screenBezel);
  cv.rect(197, 13, 22, 9, C.screenBg);
  // Crisp green pixel digits "22°C"
  cv.hline(199, 15, 3, C.bioBright); cv.set(201, 16, C.bioBright); cv.hline(199, 17, 3, C.bioBright); cv.set(199, 18, C.bioBright); cv.hline(199, 19, 3, C.bioBright);
  cv.hline(204, 15, 3, C.bioBright); cv.set(206, 16, C.bioBright); cv.hline(204, 17, 3, C.bioBright); cv.set(204, 18, C.bioBright); cv.hline(204, 19, 3, C.bioBright);
  cv.set(209, 15, C.cyanBright);
  cv.hline(212, 15, 3, C.cyanBright); cv.vline(212, 15, 5, C.cyanBright); cv.hline(212, 19, 3, C.cyanBright);

  // Wall pegboard / tech schematic panel behind workstation
  cv.rect(228, 11, 42, 13, hexToRgb('#121a26'));
  cv.hline(228, 11, 42, C.metalDark);
  cv.hline(228, 23, 42, C.metalDark);
  // Small pegboard holes & hanging tool silhouette
  for (let py = 14; py <= 20; py += 3) {
    for (let px = 231; px <= 266; px += 4) {
      cv.set(px, py, C.wallGrout);
    }
  }
  cv.rect(234, 13, 7, 9, C.paper, 0.8); // clipboard
  cv.rect(236, 12, 3, 2, C.metalHi);
  cv.hline(235, 16, 5, C.paperLine);
  cv.hline(235, 18, 4, C.paperLine);
  cv.rect(246, 14, 18, 7, C.screenBg); // wall diagnostics bar
  cv.hline(248, 16, 10, C.bioMid);
  cv.hline(248, 18, 14, C.cyanMid);

  // 7. Continuous Lab Workbench & Under-Bench Cabinets (y = 43..64)
  cv.rect(0, 43, W, 1, C.benchTopHi);
  cv.rect(0, 44, W, 2, C.benchTop);
  cv.rect(0, 46, W, 2, C.benchEdge);
  cv.hline(0, 48, W, C.benchShadow);

  // Under-bench cabinets (left & center biology section x = 4..196)
  cv.rect(0, 49, W, 15, C.baseboard);
  const cabinets = [
    { x: 6, w: 34 },
    { x: 42, w: 36 },
    { x: 80, w: 38 },
    { x: 120, w: 38 },
    { x: 160, w: 36 },
  ];
  for (const cab of cabinets) {
    cv.rect(cab.x, 49, cab.w, 14, C.cabMid);
    cv.hline(cab.x, 49, cab.w, C.cabEdge);
    cv.vline(cab.x, 49, 14, C.cabEdge);
    cv.vline(cab.x + cab.w - 1, 49, 14, C.cabDark);
    // Upper drawer + lower door
    cv.hline(cab.x + 1, 54, cab.w - 2, C.benchShadow);
    cv.rect(cab.x + Math.floor(cab.w / 2) - 4, 51, 8, 1, C.cabHandle);
    cv.rect(cab.x + Math.floor(cab.w / 2) - 4, 57, 8, 1, C.cabHandle);
  }

  // Right Tech Workstation under-desk knee alcove + lab stool + mini server tower (x = 198..276)
  cv.rect(198, 49, 54, 15, hexToRgb('#0b1017'));
  // Ergonomic lab stool tucked neatly under desk
  cv.rect(218, 53, 14, 2, C.metalMid);
  cv.hline(219, 52, 12, C.metalHi);
  cv.rect(224, 55, 2, 7, C.metalDark);
  cv.hline(219, 62, 12, C.metalMid);
  // Desktop mini-server / lab controller unit (x = 254..272, y = 49..63)
  cv.rect(254, 49, 18, 14, C.cabMid);
  cv.rect(255, 50, 16, 12, C.metalDark);
  cv.hline(256, 52, 14, C.cabDark);
  cv.hline(256, 54, 14, C.cabDark);
  cv.hline(256, 56, 14, C.cabDark);
  cv.hline(256, 59, 14, C.cabEdge);

  // 8. Station 1: Binocular Compound Microscope & Slide Bench (x = 24..72, on bench y = 43)
  // Glass slide tray
  cv.rect(24, 41, 14, 2, C.metalMid);
  cv.hline(26, 40, 10, C.glassHi, 0.75);
  // Microscope (x = 43..58, y = 25..43)
  cv.rect(43, 41, 15, 2, C.metalMid);      // heavy base
  cv.hline(44, 40, 13, C.metalHi);
  cv.rect(52, 31, 3, 10, C.metalBright);   // main curved arm
  cv.rect(51, 29, 4, 3, C.metalHi);        // upper neck
  cv.rect(46, 26, 5, 3, C.metalDark);      // binocular head
  cv.set(45, 25, C.metalHi);               // eyepiece 1
  cv.set(47, 25, C.metalHi);               // eyepiece 2
  cv.rect(46, 29, 3, 4, C.metalMid);       // objective turret
  cv.set(47, 33, C.metalHi);               // objective lens
  cv.rect(44, 35, 8, 2, C.metalDark);      // specimen stage
  cv.hline(45, 34, 6, C.glassHi);          // glass specimen slide
  cv.set(48, 34, C.bioBright);             // stained specimen dot
  cv.rect(47, 38, 3, 2, C.metalDark);      // condenser lamp housing
  cv.set(54, 37, C.metalDark);             // focus knob
  cv.set(55, 37, C.amberBright);           // fine focus ring accent
  // Open lab notebook beside microscope
  cv.rect(62, 41, 12, 2, C.paper);
  cv.vline(68, 41, 2, C.paperLine);
  cv.hline(63, 41, 4, C.paperLine, 0.7);
  cv.hline(69, 41, 4, C.paperLine, 0.7);

  // 9. Station 2: Wet-Lab Biology Glassware, Test Tubes & Incubator (x = 88..194)
  // 3 Erlenmeyer flasks (x = 92, 106, 120)
  const flasks = [
    { cx: 95, liquid: C.bioMid, top: C.bioGlow },
    { cx: 109, liquid: C.cyanMid, top: C.cyanBright },
    { cx: 123, liquid: C.amberMid, top: C.amberBright },
  ];
  for (const f of flasks) {
    // Neck
    cv.rect(f.cx - 1, 31, 3, 4, C.glassOutline, 0.65);
    cv.hline(f.cx - 2, 31, 5, C.glassHi);
    // Conical body (y = 35..42)
    for (let dy = 0; dy < 8; dy++) {
      const halfW = 1 + Math.floor(dy * 0.55);
      const y = 35 + dy;
      cv.set(f.cx - halfW, y, C.glassOutline);
      cv.set(f.cx + halfW, y, C.glassOutline);
      if (dy >= 3) {
        const col = dy === 3 ? f.top : f.liquid;
        for (let px = f.cx - halfW + 1; px <= f.cx + halfW - 1; px++) {
          cv.set(px, y, col);
        }
      }
      // Glass specular highlight on left slope
      cv.set(f.cx - halfW + 1, y, C.glassHi, 0.45);
    }
    cv.hline(f.cx - 4, 42, 9, C.glassOutline);
  }

  // Test-tube rack (x = 135..155, y = 32..43)
  cv.rect(135, 41, 20, 2, C.woodRack);
  cv.hline(135, 36, 20, C.woodRackHi);
  cv.vline(136, 36, 6, C.woodRack);
  cv.vline(153, 36, 6, C.woodRack);
  const tubeColors = [C.bioBright, C.amberBright, C.cyanBright, C.roseMid, C.bioMid];
  for (let i = 0; i < 5; i++) {
    const tx = 138 + i * 3;
    cv.vline(tx, 32, 9, C.glassOutline);
    cv.vline(tx + 1, 32, 9, C.glassHi, 0.45);
    cv.rect(tx, 36 + (i % 2), 2, 4 - (i % 2), tubeColors[i]);
    cv.hline(tx, 32, 2, C.glassHi);
  }

  // Micropipette stand (x = 158..164, y = 32..43)
  cv.rect(158, 42, 7, 1, C.metalHi);
  cv.vline(161, 33, 9, C.metalMid);
  cv.hline(158, 33, 7, C.metalHi);
  cv.vline(159, 34, 6, C.cyanBright);
  cv.vline(163, 34, 6, C.bioBright);

  // Benchtop Incubator / Bio-Chamber (x = 169..195, y = 26..43)
  cv.rect(169, 26, 26, 17, C.metalMid);
  cv.hline(169, 26, 26, C.metalHi);
  cv.rect(171, 28, 22, 4, C.screenBezel); // top control panel
  cv.rect(172, 29, 14, 2, C.screenBg);    // temp readout bay
  // Subtle green pixel readout bars ("37.0")
  cv.set(173, 29, C.bioBright); cv.set(174, 30, C.bioBright);
  cv.set(176, 29, C.bioBright); cv.set(177, 29, C.bioBright); cv.set(177, 30, C.bioBright);
  cv.set(179, 30, C.bioGlow);
  cv.set(181, 29, C.bioBright); cv.set(182, 29, C.bioBright); cv.set(181, 30, C.bioBright); cv.set(182, 30, C.bioBright);
  // Tinted glass chamber door with glowing sample jars inside
  cv.rect(171, 33, 22, 8, hexToRgb('#0c1e1c'));
  cv.hline(171, 33, 22, C.metalDark);
  cv.rect(174, 36, 4, 4, C.bioMid);
  cv.rect(180, 35, 4, 5, C.bioBright);
  cv.rect(186, 37, 4, 3, C.amberMid);
  cv.vline(172, 34, 6, C.glassHi, 0.25);

  // 10. Station 3: Dual-Monitor Tech Workstation (x = 204..268, on bench y = 43)
  // Left monitor (x = 205..233, y = 24..40)
  cv.rect(205, 24, 28, 16, C.screenBezel);
  cv.hline(205, 24, 28, C.metalMid);
  cv.rect(207, 26, 24, 12, C.screenBg);
  cv.rect(217, 40, 4, 2, C.screenStand);
  cv.hline(214, 42, 10, C.metalMid);

  // Right monitor (x = 237..265, y = 24..40)
  cv.rect(237, 24, 28, 16, C.screenBezel);
  cv.hline(237, 24, 28, C.metalMid);
  cv.rect(239, 26, 24, 12, C.screenBg);
  cv.rect(249, 40, 4, 2, C.screenStand);
  cv.hline(246, 42, 10, C.metalMid);

  // Keyboard & mouse on desk
  cv.rect(217, 41, 22, 2, C.metalDark);
  cv.hline(218, 41, 20, C.metalHi, 0.55);
  cv.rect(243, 41, 4, 2, C.metalMid);

  // 11. Foreground Tiled Lab Floor Corridor (y = 64..83)
  cv.hline(0, 64, W, C.baseboard);
  for (let y = 65; y < H; y++) {
    const rowBand = y < 70 ? 0 : (y < 77 ? 1 : 2);
    const isHLine = y === 70 || y === 77;
    for (let x = 0; x < W; x++) {
      const tileW = rowBand === 0 ? 18 : (rowBand === 1 ? 22 : 26);
      const isVLine = (x + rowBand * 6) % tileW === 0;
      if (isHLine || isVLine) {
        cv.set(x, y, C.floorGrout);
      } else {
        const alt = (Math.floor(x / tileW) + rowBand) % 2 === 0;
        cv.set(x, y, y < 68 ? C.floorFar : (alt ? C.floorA : C.floorB));
      }
    }
  }

  // Soft ambient floor reflections from stations
  cv.glowCircle(49, 69, 14, C.bioMid, 0.08);
  cv.glowCircle(110, 69, 18, C.bioBright, 0.07);
  cv.glowCircle(182, 69, 14, C.bioMid, 0.09);
  cv.glowCircle(235, 69, 24, C.cyanBright, 0.08);

  return cv;
}

// Realistic full-scale adult pixel-art male scientist in standard lab PPE (18 cols x 46 rows)
// Top of hair at y = 29, soles of shoes on floor at y = 74..75 -> waist & gloved hands align naturally with benchtop (y = 43)!
const SCIENTIST_PAL = {
  H: hexToRgb('#0e131b'), // dark hair deep
  h: hexToRgb('#253042'), // dark hair wave highlight
  S: hexToRgb('#e5b08a'), // skin mid
  s: hexToRgb('#bf845c'), // skin shadow
  G: hexToRgb('#18212e'), // safety glasses/goggles rim
  g: hexToRgb('#e0f2fe'), // goggles specular glass highlight
  M: hexToRgb('#e2eefc'), // surgical mask bright
  m: hexToRgb('#93c5fd'), // surgical mask fold shadow
  W: hexToRgb('#f0f5fa'), // white lab coat highlight
  w: hexToRgb('#cfdbe7'), // white lab coat mid
  c: hexToRgb('#95a8bc'), // white lab coat shadow fold
  o: hexToRgb('#677b91'), // lab coat seam/outline shadow
  D: hexToRgb('#1a2330'), // inner collar / dark shirt
  N: hexToRgb('#2dd4bf'), // teal nitrile glove highlight
  n: hexToRgb('#0f766e'), // teal nitrile glove shade
  P: hexToRgb('#273447'), // front trouser leg
  p: hexToRgb('#161f2c'), // back trouser leg
  B: hexToRgb('#0c1118'), // dark lab shoe
  b: hexToRgb('#3a4a5e'), // shoe highlight/sole
  K: hexToRgb('#38bdf8'), // micropipette / lab pen accent
  E: hexToRgb('#34d399'), // pipette sample tip
};

// Side-profile walking head (18 cols x 12 rows, facing right)
const HEAD_WALK = [
  '......HHHHHH......',
  '....HHhhhhhhHH....',
  '...HHhhHHHHhhHH...',
  '...HHHSSSSSSHHH...',
  '...HHsSSSSSSSHH...',
  '...HsSSGGgGGGgG...',
  '...HsSSGgGGggGG...',
  '....sSSMMMMMMmm...',
  '....ssSMMMMMMmm...',
  '.....sssmmmmmm....',
  '......sDDDDs......',
  '.....oWDDDDWo.....',
];

// 4-frame anatomical walk cycle body (18 cols x 34 rows, facing right)
const BODY_WALK_FRAMES = [
  // Frame 0: right leg forward, left arm forward
  [
    '....oWWWDDWWWo....',
    '...oWWWWDDWWWWo...',
    '...oWwWWWWWWwWo...',
    '...oWwWWWWWWwWo...',
    '...ocWWWWWWWWco...',
    '...ocWWWKKWWWco...',
    '...ocWWWWWWWWco...',
    '...ocWWWWWWWWWc...',
    '...ocWWWWWWWWwWN..',
    '...ocWWWWWWWWwNNn.',
    '...ocWWWWWWWWWwn..',
    '...ocWWWWWWWWw....',
    '...ocWWWWWWWWw....',
    '...ocWWWccWWWw....',
    '...ocWWWccWWWw....',
    '...ocWWWooWWWw....',
    '...ocWWo..oWWw....',
    '...oWWo....oWWo...',
    '....cco....oww....',
    '....ppP....PPP....',
    '...pppP....PPPp...',
    '...ppp.....PPPp...',
    '...ppp......PPP...',
    '..ppp.......PPP...',
    '..ppp.......PPP...',
    '..ppp.......PPP...',
    '..pp........PPP...',
    '..pp........PPP...',
    '.ppp........PPp...',
    '.pp.........PPp...',
    '.Bbb........BBbb..',
    '.BBBB.......BBBBB.',
    '.BBBB.......BBBBB.',
  ],
  // Frame 1: passing stride
  [
    '....oWWWDDWWWo....',
    '...oWWWWDDWWWWo...',
    '...oWwWWWWWWwWo...',
    '...oWwWWWWWWwWo...',
    '...ocWWWWWWWWco...',
    '...ocWWWKKWWWco...',
    '...ocWWWWWWWWco...',
    '...ocWWWWWWWWco...',
    '...ocWWWWWWNNco...',
    '...ocWWWWWWNNco...',
    '...ocWWWWWWnnwo...',
    '...ocWWWWWWWWw....',
    '...ocWWWWWWWWw....',
    '...ocWWWccWWWw....',
    '...ocWWWccWWWw....',
    '...ocWWWooWWWw....',
    '....cWWo..oWWw....',
    '....cWWo..oWWo....',
    '.....cc....ww.....',
    '.....pPPPPPp......',
    '.....pPPPPPp......',
    '.....pPPPPPp......',
    '.....pPPPPPp......',
    '.....pPPPPPp......',
    '.....pPPPPPp......',
    '.....pPPPPPp......',
    '.....pPPPPPp......',
    '.....pPPPPPp......',
    '.....pPPPPPp......',
    '.....pPPPPPp......',
    '.....BBBbbb.......',
    '.....BBBBBB.......',
    '.....BBBBBB.......',
  ],
  // Frame 2: left leg forward, right arm forward
  [
    '....oWWWDDWWWo....',
    '...oWWWWDDWWWWo...',
    '...oWwWWWWWWwWo...',
    '...oWwWWWWWWwWo...',
    '...ocWWWWWWWWco...',
    '...ocWWWKKWWWco...',
    '...ocWWWWWWWWco...',
    '...cWWWWWWWWWco...',
    '..NWwWWWWWWWWco...',
    '.nNNwWWWWWWWWco...',
    '..nwWWWWWWWWWco...',
    '....wWWWWWWWWco...',
    '....wWWWWWWWWco...',
    '...ocWWWccWWWw....',
    '...ocWWWccWWWw....',
    '...ocWWWooWWWw....',
    '...ocWWo..oWWw....',
    '...oWWo....oWWo...',
    '....cco....oww....',
    '....PPP....ppP....',
    '...PPPp....pppP...',
    '...PPPp.....ppp...',
    '...PPP......ppp...',
    '...PPP.......ppp..',
    '...PPP.......ppp..',
    '...PPP.......ppp..',
    '...PPP........pp..',
    '...PPP........pp..',
    '...PPp........ppp.',
    '...PPp.........pp.',
    '...BBbb........Bbb',
    '...BBBBB......BBBB',
    '...BBBBB......BBBB',
  ],
  // Frame 3: passing stride
  [
    '....oWWWDDWWWo....',
    '...oWWWWDDWWWWo...',
    '...oWwWWWWWWwWo...',
    '...oWwWWWWWWwWo...',
    '...ocWWWWWWWWco...',
    '...ocWWWKKWWWco...',
    '...ocWWWWWWWWco...',
    '...ocWWWWWWWWco...',
    '...ocWWWWWWWWco...',
    '...ocWWWWWWNNno...',
    '...ocWWWWWWnnwo...',
    '...ocWWWWWWWWw....',
    '...ocWWWWWWWWw....',
    '...ocWWWccWWWw....',
    '...ocWWWccWWWw....',
    '...ocWWWooWWWw....',
    '....cWWo..oWWw....',
    '....cWWo..oWWo....',
    '.....cc....ww.....',
    '.....pPPPPPp......',
    '.....pPPPPPp......',
    '.....pPPPPPp......',
    '.....pPPPPPp......',
    '.....pPPPPPp......',
    '.....pPPPPPp......',
    '.....pPPPPPp......',
    '.....pPPPPPp......',
    '.....pPPPPPp......',
    '.....pPPPPPp......',
    '.....pPPPPPp......',
    '.....BBBbbb.......',
    '.....BBBBBB.......',
    '.....BBBBBB.......',
  ],
];

// 3/4 rear-side working head (clean lab collar & mask)
const HEAD_WORK = [
  '......HHHHHH......',
  '....HHhhhhhhHH....',
  '...HHhhHHHHhhHH...',
  '...HHHSSSSSSHHH...',
  '...HHsSSGGgGGHH...',
  '....HsSSGggGGH....',
  '....ssSMMMMMm.....',
  '.....ssMMMMmm.....',
  '......ssmmss......',
  '.....oWWDDWWo.....',
  '....oWWWDDWWWo....',
  '....oWWWWWWWWo....',
];

// Working pose (microscope / computer): pipette-free nitrile gloved hand adjusting knob or typing
const BODY_WORK_A = [
  '...oWWWWWWWWWwo...',
  '...oWwWWWWWWwWWw..',
  '...ocWWWWWWWWwWWN.',
  '...ocWWWWWWWWwNNN.',
  '...ocWWWWWWWWw.nn.',
  '...ocWWWWWWWWwo...',
  '...ocWWWWWWWWwo...',
  '...ocWWWWWWWWwo...',
  '...ocWWWWWWWWwo...',
  '...ocWWWWWWWWwo...',
  '...ocWWWWWWWWwo...',
  '...ocWWWWWWWWwo...',
  '...ocWWWccWWWwo...',
  '...ocWWWccWWWwo...',
  '...ocWWWooWWWwo...',
  '...ocWWWooWWWwo...',
  '....cWWo..oWWw....',
  '....cWWo..oWWo....',
  '.....cc....ww.....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....BBbb...BBbb...',
  '....BBBB...BBBB...',
  '....BBBB...BBBB...',
];

const BODY_WORK_B = [
  '...oWWWWWWWWWwo...',
  '...oWwWWWWWWwWwo..',
  '...ocWWWWWWWWwWwo.',
  '...ocWWWWWWWWwWWNN',
  '...ocWWWWWWWWw.nn.',
  '...ocWWWWWWWWwo...',
  '...ocWWWWWWWWwo...',
  '...ocWWWWWWWWwo...',
  '...ocWWWWWWWWwo...',
  '...ocWWWWWWWWwo...',
  '...ocWWWWWWWWwo...',
  '...ocWWWWWWWWwo...',
  '...ocWWWccWWWwo...',
  '...ocWWWccWWWwo...',
  '...ocWWWooWWWwo...',
  '...ocWWWooWWWwo...',
  '....cWWo..oWWw....',
  '....cWWo..oWWo....',
  '.....cc....ww.....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....BBbb...BBbb...',
  '....BBBB...BBBB...',
  '....BBBB...BBBB...',
];

// Pipetting pose (wet-lab flasks only): raised gloved hand holding precision micropipette (K/E)
const BODY_PIPETTE_A = [
  '...oWWWWWWWWWwWNK.',
  '...oWwWWWWWWwWNNK.',
  '...ocWWWWWWWWw.nE.',
  '...ocWWWWWWWWwo...',
  '...ocWWWWWWWWwo...',
  '...ocWWWWWWWWwo...',
  '...ocWWWWWWWWwo...',
  '...ocWWWWWWWWwo...',
  '...ocWWWWWWWWwo...',
  '...ocWWWWWWWWwo...',
  '...ocWWWWWWWWwo...',
  '...ocWWWWWWWWwo...',
  '...ocWWWccWWWwo...',
  '...ocWWWccWWWwo...',
  '...ocWWWooWWWwo...',
  '...ocWWWooWWWwo...',
  '....cWWo..oWWw....',
  '....cWWo..oWWo....',
  '.....cc....ww.....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....BBbb...BBbb...',
  '....BBBB...BBBB...',
  '....BBBB...BBBB...',
];

const BODY_PIPETTE_B = [
  '...oWWWWWWWWWwo...',
  '...oWwWWWWWWwWWNK.',
  '...ocWWWWWWWWwNNK.',
  '...ocWWWWWWWWw.nE.',
  '...ocWWWWWWWWwo...',
  '...ocWWWWWWWWwo...',
  '...ocWWWWWWWWwo...',
  '...ocWWWWWWWWwo...',
  '...ocWWWWWWWWwo...',
  '...ocWWWWWWWWwo...',
  '...ocWWWWWWWWwo...',
  '...ocWWWWWWWWwo...',
  '...ocWWWccWWWwo...',
  '...ocWWWccWWWwo...',
  '...ocWWWooWWWwo...',
  '...ocWWWooWWWwo...',
  '....cWWo..oWWw....',
  '....cWWo..oWWo....',
  '.....cc....ww.....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....PPP....PPP....',
  '....BBbb...BBbb...',
  '....BBBB...BBBB...',
  '....BBBB...BBBB...',
];

export function getWorkBodySprite(action, alt) {
  if (action === 'pipette') {
    return alt ? BODY_PIPETTE_A : BODY_PIPETTE_B;
  }
  return alt ? BODY_WORK_A : BODY_WORK_B;
}

export function buildTimeline() {
  // Exact 192-frame seamless loop (divisible by 24, 16, 12, 8) starting & ending at x = 24
  const timeline = [];

  // 1. Walk right: x = 24 -> 57 (11 frames)
  for (let i = 0; i < 11; i++) {
    timeline.push({ x: 24 + i * 3, action: 'walk', dir: 1, step: i });
  }
  // 2. Inspect microscope at x = 57 (18 frames)
  for (let i = 0; i < 18; i++) {
    timeline.push({ x: 57, action: 'microscope', dir: -1, step: i });
  }
  // 3. Walk right: x = 57 -> 102 (15 frames)
  for (let i = 0; i < 15; i++) {
    timeline.push({ x: 57 + i * 3, action: 'walk', dir: 1, step: i });
  }
  // 4. Pipette sample at flasks x = 102 (20 frames)
  for (let i = 0; i < 20; i++) {
    timeline.push({ x: 102, action: 'pipette', dir: 1, step: i });
  }
  // 5. Walk right: x = 102 -> 216 (38 frames)
  for (let i = 0; i < 38; i++) {
    timeline.push({ x: 102 + i * 3, action: 'walk', dir: 1, step: i });
  }
  // 6. Analyze / type at dual monitors x = 216 (22 frames)
  for (let i = 0; i < 22; i++) {
    timeline.push({ x: 216, action: 'computer', dir: 1, step: i });
  }
  // 7. Walk left smoothly back: x = 216 -> 24 (65 frames)
  for (let i = 0; i < 65; i++) {
    timeline.push({ x: 216 - i * 3, action: 'walk', dir: -1, step: i });
  }
  // 8. Smooth turnaround beat at x = 24 (3 frames -> total 192 frames; wraps cleanly to x = 24)
  for (let i = 0; i < 3; i++) {
    timeline.push({ x: 24, action: 'turn', dir: 1, step: i });
  }

  return timeline;
}

function drawLiveLabEffects(cv, frameIdx, totalFrames, state) {
  const twoPiT = (2 * Math.PI * frameIdx) / totalFrames;

  // 1. Animated microscope illuminator lamp (brightens when scientist inspects)
  const microBoost = state.action === 'microscope' ? 0.36 + 0.08 * Math.sin(twoPiT * 12) : 0.18;
  cv.set(48, 37, C.bioGlow);
  cv.glowCircle(48, 35, 8, C.bioBright, microBoost);

  // 2. Bubbling Erlenmeyer flasks (period 12 divides 192 evenly)
  const flaskSpecs = [
    { cx: 95, col: C.bioGlow, phase: 0 },
    { cx: 109, col: C.glassHi, phase: 4 },
    { cx: 123, col: C.amberBright, phase: 8 },
  ];
  for (const f of flaskSpecs) {
    const t = (frameIdx + f.phase) % 12;
    const by = 41 - Math.floor(t / 3);
    const bx = f.cx + ((t % 3) - 1);
    if (by >= 37 && by <= 41) {
      cv.set(bx, by, f.col);
    }
    // Droplet dispensing from raised micropipette tip directly into middle flask (x = 109)
    if (state.action === 'pipette' && f.cx === 109) {
      const dropPhase = state.step % 10;
      if (dropPhase < 5) {
        cv.set(109, 36 + Math.floor(dropPhase * 0.8), C.bioGlow);
      } else {
        cv.set(108, 38, C.bioGlow);
        cv.set(110, 38, C.bioGlow);
        cv.glowCircle(109, 39, 6, C.bioBright, 0.24);
      }
    }
  }
  cv.glowCircle(95, 39, 7, C.bioMid, 0.14);
  cv.glowCircle(123, 39, 7, C.amberBright, 0.12);

  // 3. Benchtop incubator blinking status LEDs (periods 16 and 24 both divide 192)
  cv.set(189, 29, frameIdx % 16 < 11 ? C.bioBright : C.bioDeep);
  cv.set(191, 29, frameIdx % 24 < 6 ? C.amberBright : C.amberDeep);
  cv.glowCircle(182, 37, 9, C.bioMid, 0.12 + 0.04 * Math.sin(twoPiT * 6));

  // 4. Dual tech monitors: periodic scrolling waveform (exact 8 cycles over 192 frames -> zero seam!)
  const activeTech = state.action === 'computer';
  for (let mx = 0; mx < 22; mx++) {
    const px = 208 + mx;
    const phase = (mx * 0.45) + twoPiT * 8;
    const py = 32 + Math.round(Math.sin(phase) * 3.1 + Math.cos(phase * 0.5) * 1.1);
    cv.set(px, py, C.bioBright);
    if (py + 1 <= 36) cv.set(px, py + 1, C.bioDeep, 0.8);
  }
  cv.hline(208, 36, 22, C.cyanDeep, 0.65);

  // Right monitor scrolling code lines (exact 8-step cycle over 192 frames -> wraps seamlessly)
  const codeLengths = [12, 17, 9, 15, 19, 11, 14, 8];
  const scrollOffset = Math.floor((frameIdx * codeLengths.length) / totalFrames);
  for (let row = 0; row < 5; row++) {
    const len = codeLengths[(row + scrollOffset) % codeLengths.length];
    const ry = 27 + row * 2;
    const lineCol = row % 3 === 0 ? C.cyanBright : (row % 3 === 1 ? C.bioBright : C.metalHi);
    cv.hline(241, ry, Math.min(18, len), lineCol, 0.85);
  }
  if (frameIdx % 8 < 4) {
    cv.rect(241, 36, 2, 1, C.amberBright);
  }
  cv.glowCircle(235, 32, 18, C.cyanBright, activeTech ? 0.12 : 0.07);

  // 5. Under-desk mini server LEDs (periods 12, 16, 4 all divide 192)
  cv.set(268, 51, frameIdx % 12 < 8 ? C.bioBright : C.bioDeep);
  cv.set(266, 51, frameIdx % 16 < 6 ? C.cyanBright : C.cyanDeep);
  cv.set(264, 51, activeTech && frameIdx % 4 < 2 ? C.amberBright : C.amberDeep);
}

function drawScientist(cv, state) {
  const sx = Math.round(state.x) - 9; // sprite width 18, centered on state.x
  const bob = state.action === 'walk' && (state.step % 2 === 1) ? -1 : 0;
  const sy = 31 + bob; // 12px head + 33px body = 45px tall -> feet solidly on floor at y = 75!

  // Soft elliptical translucent floor contact shadow
  cv.rect(sx + 3, 74, 12, 2, hexToRgb('#04070c'), 0.55);
  cv.rect(sx + 2, 75, 14, 1, hexToRgb('#04070c'), 0.35);

  if (state.action === 'walk') {
    const flip = state.dir < 0;
    const walkFrame = BODY_WALK_FRAMES[Math.floor(state.step / 2) % 4];
    cv.drawSprite(sx, sy, HEAD_WALK, SCIENTIST_PAL, flip);
    cv.drawSprite(sx, sy + 12, walkFrame, SCIENTIST_PAL, flip);
  } else if (state.action === 'turn') {
    cv.drawSprite(sx, sy, HEAD_WORK, SCIENTIST_PAL, false);
    cv.drawSprite(sx, sy + 12, BODY_WALK_FRAMES[1], SCIENTIST_PAL, false);
  } else {
    const flip = state.dir < 0;
    const workAlt = Math.floor(state.step / 4) % 2 === 0;
    const leanY = state.action === 'microscope' ? 1 : 0;
    cv.drawSprite(sx, sy + leanY, HEAD_WORK, SCIENTIST_PAL, flip);
    cv.drawSprite(sx, sy + 12, getWorkBodySprite(state.action, workAlt), SCIENTIST_PAL, flip);
  }
}

function drawOuterFrame(cv) {
  cv.hline(0, 0, W, C.frameBorder);
  cv.hline(0, H - 1, W, C.frameBorder);
  cv.vline(0, 0, H, C.frameBorder);
  cv.vline(W - 1, 0, H, C.frameBorder);
}

export function generateHeroLab(outPath) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const baseLab = drawBaseLab();
  const timeline = buildTimeline();

  const allFrames = Buffer.alloc(timeline.length * W * H * 3);
  for (let i = 0; i < timeline.length; i++) {
    const frame = baseLab.clone();
    const state = timeline[i];
    drawLiveLabEffects(frame, i, timeline.length, state);
    drawScientist(frame, state);
    drawOuterFrame(frame);
    frame.buf.copy(allFrames, i * W * H * 3);
  }

  const filter = `scale=${OUT_W}:${OUT_H}:flags=neighbor,split[s0][s1];[s0]palettegen=max_colors=128:stats_mode=full[p];[s1][p]paletteuse=dither=none`;
  const result = spawnSync(
    'ffmpeg',
    [
      '-y',
      '-v', 'error',
      '-f', 'rawvideo',
      '-pix_fmt', 'rgb24',
      '-s', `${W}x${H}`,
      '-r', String(FPS),
      '-i', 'pipe:0',
      '-lavfi', filter,
      '-loop', '0',
      outPath,
    ],
    { input: allFrames, maxBuffer: 64 * 1024 * 1024 }
  );

  if (result.status !== 0) {
    throw new Error(`ffmpeg failed (${result.status}): ${result.stderr?.toString('utf8')}`);
  }

  return { outPath, frames: timeline.length, width: OUT_W, height: OUT_H };
}
