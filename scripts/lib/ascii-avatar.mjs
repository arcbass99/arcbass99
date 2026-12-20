import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { PALETTES, FONT_MONO, escapeXml, assertValidSvg } from './theme.mjs';

const COLS = 48;
const ROWS = 26;

// Strictly XML-safe ASCII ramps (no <, >, &)
const RAMP_DARK = '.:-=+*#%@';
const RAMP_LIGHT = '@%#*+=-:.';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function quantizeHex(r, g, b) {
  const qr = clamp(Math.round(r / 8) * 8, 0, 255);
  const qg = clamp(Math.round(g / 8) * 8, 0, 255);
  const qb = clamp(Math.round(b / 8) * 8, 0, 255);
  return `#${qr.toString(16).padStart(2, '0')}${qg.toString(16).padStart(2, '0')}${qb.toString(16).padStart(2, '0')}`;
}

function tuneColor(r, g, b, mode) {
  // Slight saturation boost for crisp colored ASCII feel
  const avg = (r + g + b) / 3;
  const sat = 1.18;
  let nr = avg + (r - avg) * sat;
  let ng = avg + (g - avg) * sat;
  let nb = avg + (b - avg) * sat;

  if (mode === 'dark') {
    // Lift very dark shadows so wavy hair & glasses frames stay legible on #0d1117
    const lum = 0.299 * nr + 0.587 * ng + 0.114 * nb;
    if (lum < 48) {
      const lift = (48 - lum) * 0.82;
      nr += lift * 0.9;
      ng += lift * 0.95;
      nb += lift * 1.1;
    } else {
      nr *= 1.04;
      ng *= 1.04;
      nb *= 1.04;
    }
  } else {
    // Darken bright highlights slightly so glasses reflection & skin remain crisp on #f6f8fa
    const lum = 0.299 * nr + 0.587 * ng + 0.114 * nb;
    if (lum > 205) {
      const drop = (lum - 205) * 0.65;
      nr -= drop;
      ng -= drop;
      nb -= drop * 0.85;
    } else {
      nr *= 0.9;
      ng *= 0.9;
      nb *= 0.92;
    }
  }

  return quantizeHex(nr, ng, nb);
}

function decodeAvatarRgb(avatarPath) {
  const buf = execFileSync(
    'ffmpeg',
    [
      '-v', 'error',
      '-i', avatarPath,
      '-vf', `scale=${COLS}:${ROWS}:flags=area`,
      '-f', 'rawvideo',
      '-pix_fmt', 'rgb24',
      'pipe:1',
    ],
    { maxBuffer: 4 * 1024 * 1024 }
  );
  if (buf.length !== COLS * ROWS * 3) {
    throw new Error(`Unexpected avatar RGB buffer length: ${buf.length}`);
  }
  return buf;
}

function renderAsciiSvg(rgbBuf, mode) {
  const p = PALETTES[mode];
  const ramp = mode === 'dark' ? RAMP_DARK : RAMP_LIGHT;
  const linesXml = [];

  const startX = 14;
  const startY = 18.5;
  const lineHeight = 6.75;

  for (let y = 0; y < ROWS; y++) {
    const runs = [];
    let currentColor = null;
    let currentChars = '';

    for (let x = 0; x < COLS; x++) {
      const idx = (y * COLS + x) * 3;
      const r = rgbBuf[idx];
      const g = rgbBuf[idx + 1];
      const b = rgbBuf[idx + 2];

      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const rampIdx = clamp(Math.floor(lum * (ramp.length - 1) + 0.5), 0, ramp.length - 1);
      const ch = ramp[rampIdx];
      const hex = tuneColor(r, g, b, mode);

      if (hex === currentColor) {
        currentChars += ch;
      } else {
        if (currentChars) runs.push({ hex: currentColor, text: currentChars });
        currentColor = hex;
        currentChars = ch;
      }
    }
    if (currentChars) runs.push({ hex: currentColor, text: currentChars });

    const tspans = runs
      .map((run) => `<tspan fill="${run.hex}">${escapeXml(run.text)}</tspan>`)
      .join('');
    const py = (startY + y * lineHeight).toFixed(1);
    linesXml.push(`    <text x="${startX}" y="${py}" xml:space="preserve">${tspans}</text>`);
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="216" height="216" viewBox="0 0 216 216" role="img" aria-label="Colored ASCII portrait of Muhammad Nafis Alfa Rizky">
  <defs>
    <clipPath id="ascii-inner-clip">
      <rect x="7" y="7" width="202" height="184" rx="7"/>
    </clipPath>
  </defs>
  <rect x="0.5" y="0.5" width="215" height="215" rx="12" fill="${p.card}" stroke="${p.border}" stroke-width="1"/>
  <rect x="6" y="6" width="204" height="186" rx="8" fill="${mode === 'dark' ? '#090d12' : '#eef2f6'}" stroke="${p.border}" stroke-width="0.75"/>
  <!-- Corner instrument ticks -->
  <path d="M10 15 V10 H15 M201 10 H206 V15 M10 183 V188 H15 M201 188 H206 V183" fill="none" stroke="${p.accent}" stroke-width="1" stroke-opacity="0.7"/>
  <g clip-path="url(#ascii-inner-clip)" font-family="${FONT_MONO}" font-size="6.15" font-weight="600" letter-spacing="0">
${linesXml.join('\n')}
  </g>
  <circle cx="15" cy="204" r="2.5" fill="${p.accent}"/>
  <text x="23" y="206.5" font-family="${FONT_MONO}" font-size="7.5" fill="${p.muted}" letter-spacing="0.5">SPECIMEN // arcbass99</text>
  <text x="206" y="206.5" text-anchor="end" font-family="${FONT_MONO}" font-size="7" fill="${p.faint}">ASCII</text>
</svg>
`;

  assertValidSvg(svg, `ascii-avatar-${mode}.svg`);
  return svg;
}

export function generateAsciiAvatar(avatarPath, outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const rgbBuf = decodeAvatarRgb(avatarPath);
  const darkPath = path.join(outDir, 'ascii-avatar-dark.svg');
  const lightPath = path.join(outDir, 'ascii-avatar-light.svg');

  fs.writeFileSync(darkPath, renderAsciiSvg(rgbBuf, 'dark'), 'utf8');
  fs.writeFileSync(lightPath, renderAsciiSvg(rgbBuf, 'light'), 'utf8');
  return { darkPath, lightPath };
}
