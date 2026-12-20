import fs from 'node:fs';
import path from 'node:path';
import { PALETTES, PROFILE, FONT_SANS, FONT_MONO, escapeXml, wrapLines, assertValidSvg } from './theme.mjs';

function renderMotif(motif, p, mode) {
  const gridStroke = mode === 'dark' ? '#1c2635' : '#dde4ec';
  if (motif === 'scatter') {
    // Minimalist scientific scatter plot + error bars + regression line inside right bay (x: 344..470, y: 42..156)
    return `<g aria-hidden="true">
    <line x1="336" y1="22" x2="336" y2="162" stroke="${p.border}" stroke-width="1" stroke-dasharray="2 3"/>
    <rect x="350" y="34" width="118" height="114" rx="7" fill="${p.cardAlt}" stroke="${p.border}" stroke-width="0.8"/>
    <path d="M364 56 H456 M364 78 H456 M364 100 H456 M364 122 H456" stroke="${gridStroke}" stroke-width="0.8"/>
    <path d="M364 46 V134 H458" fill="none" stroke="${p.faint}" stroke-width="1"/>
    <!-- Regression line -->
    <line x1="368" y1="124" x2="452" y2="54" stroke="${p.accent}" stroke-width="1.2" stroke-dasharray="3 2" stroke-opacity="0.85"/>
    <!-- Error bars + data points -->
    <g stroke="${p.cyan}" stroke-width="1" stroke-opacity="0.8">
      <line x1="378" y1="108" x2="378" y2="124"/><line x1="375" y1="108" x2="381" y2="108"/><line x1="375" y1="124" x2="381" y2="124"/>
      <line x1="398" y1="90" x2="398" y2="108"/><line x1="395" y1="90" x2="401" y2="90"/><line x1="395" y1="108" x2="401" y2="108"/>
      <line x1="418" y1="74" x2="418" y2="90"/><line x1="415" y1="74" x2="421" y2="74"/><line x1="415" y1="90" x2="421" y2="90"/>
      <line x1="439" y1="54" x2="439" y2="72"/><line x1="436" y1="54" x2="442" y2="54"/><line x1="436" y1="72" x2="442" y2="72"/>
    </g>
    <circle cx="378" cy="116" r="2.8" fill="${p.accent}"/>
    <circle cx="398" cy="99" r="2.8" fill="${p.accent}"/>
    <circle cx="418" cy="82" r="2.8" fill="${p.accent}"/>
    <circle cx="439" cy="63" r="2.8" fill="${p.accent}"/>
    <text x="357" y="45" font-family="${FONT_MONO}" font-size="6.8" fill="${p.faint}">SVG · 300 DPI</text>
    <text x="456" y="143" text-anchor="end" font-family="${FONT_MONO}" font-size="6.8" fill="${p.accent}">R² = 0.98</text>
  </g>`;
  }

  if (motif === 'nodes') {
    // Minimalist lab telemetry node grid inside right bay (x: 344..470, y: 34..148)
    return `<g aria-hidden="true">
    <line x1="336" y1="22" x2="336" y2="162" stroke="${p.border}" stroke-width="1" stroke-dasharray="2 3"/>
    <rect x="350" y="34" width="118" height="114" rx="7" fill="${p.cardAlt}" stroke="${p.border}" stroke-width="0.8"/>
    <path d="M366 56 H452 M366 80 H452 M366 104 H452 M366 128 H452" stroke="${gridStroke}" stroke-width="0.75"/>
    <path d="M380 46 V136 M408 46 V136 M436 46 V136" stroke="${gridStroke}" stroke-width="0.75"/>
    <path d="M376 116 L404 92 L426 102 L446 66" fill="none" stroke="${p.cyan}" stroke-width="1.3" stroke-opacity="0.85"/>
    <path d="M404 92 L386 64 L446 66" fill="none" stroke="${p.accent}" stroke-width="1.1" stroke-dasharray="2 2" stroke-opacity="0.8"/>
    <circle cx="376" cy="116" r="3" fill="${p.cyan}"/>
    <circle cx="404" cy="92" r="3.4" fill="${p.accent}"/>
    <circle cx="426" cy="102" r="2.6" fill="${p.amber}"/>
    <circle cx="386" cy="64" r="2.6" fill="${p.accent}"/>
    <circle cx="446" cy="66" r="3.2" fill="${p.accent}"/>
    <text x="358" y="46" font-family="${FONT_MONO}" font-size="6.8" fill="${p.faint}">UI · ADMIN · DB</text>
    <text x="458" y="142" text-anchor="end" font-family="${FONT_MONO}" font-size="6.8" fill="${p.accent}">ONLINE</text>
  </g>`;
  }

  return '';
}

function renderBentoCard(project, mode) {
  const p = PALETTES[mode];
  const isWide = project.size === 'wide';
  const w = isWide ? 488 : 336;
  const h = 212;

  const maxChars = isWide ? 43 : 35;
  const summaryLines = wrapLines(project.summary, maxChars);
  if (summaryLines.length > 3) {
    throw new Error(`Bento card ${project.id} summary wrapped to ${summaryLines.length} lines (max 3)`);
  }
  const summaryTspans = summaryLines
    .map((line, i) => `    <tspan class="summary-line" x="22" dy="${i === 0 ? 0 : 18.5}">${escapeXml(line)}</tspan>`)
    .join('\n');

  // Compact stack pills positioned cleanly above bottom divider
  let tagX = 22;
  const tagY = 148;
  const maxTagRight = isWide ? 328 : w - 22;
  const tagItems = [];
  for (const tech of project.stack) {
    const tw = Math.round(tech.length * 5.8 + 14);
    if (tagX + tw > maxTagRight) break;
    tagItems.push(
      `  <rect x="${tagX}" y="${tagY}" width="${tw}" height="20" rx="5" fill="${p.cardAlt}" stroke="${p.border}" stroke-width="0.8"/>` +
      `\n  <text x="${tagX + 7}" y="${tagY + 13.2}" font-family="${FONT_MONO}" font-size="9" fill="${p.muted}">${escapeXml(tech)}</text>`
    );
    tagX += tw + 6;
  }

  // Top-right LIVE badge + external arrow
  const liveRight = isWide ? 324 : w - 22;
  const liveBadgeX = liveRight - 46;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${escapeXml(project.title)}">
  <rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="12" fill="${p.card}" stroke="${p.border}" stroke-width="1"/>
  <!-- Corner precision ticks -->
  <path d="M10 17 V10 H17 M${w - 17} ${h - 10} H${w - 10} V${h - 17}" fill="none" stroke="${p.accent}" stroke-width="1" stroke-opacity="0.55"/>

  <!-- Top telemetry header -->
  <text x="22" y="30" font-family="${FONT_MONO}" font-size="9.5" font-weight="600" fill="${p.accent}" letter-spacing="0.6">${escapeXml(project.code)}</text>
  <rect x="${liveBadgeX}" y="19" width="46" height="16" rx="8" fill="${p.accentSoft}" stroke="${p.borderAccent}" stroke-width="0.8"/>
  <circle cx="${liveBadgeX + 9}" cy="27" r="2.3" fill="${p.accent}"/>
  <text x="${liveBadgeX + 16}" y="30.2" font-family="${FONT_MONO}" font-size="8.2" font-weight="700" fill="${p.accent}">LIVE</text>

  <!-- Project Title -->
  <text x="22" y="61" font-family="${FONT_SANS}" font-size="20" font-weight="700" fill="${p.text}" letter-spacing="-0.3">${escapeXml(project.title)}</text>

  <!-- Concise Indonesian Summary -->
  <text x="22" y="85" font-family="${FONT_SANS}" font-size="12.3" fill="${p.muted}">
${summaryTspans}
  </text>

  <!-- Tech Stack Tags -->
${tagItems.join('\n')}

  ${renderMotif(project.motif, p, mode)}

  <!-- Bottom Telemetry Bar -->
  <line x1="22" y1="178" x2="${w - 22}" y2="178" stroke="${p.border}" stroke-width="0.8"/>
  <text x="22" y="196" font-family="${FONT_MONO}" font-size="9.2" fill="${p.faint}">${escapeXml(project.metric)}</text>
  <text x="${w - 22}" y="196" text-anchor="end" font-family="${FONT_MONO}" font-size="9.2" fill="${p.muted}">${escapeXml(project.liveHost)}  ↗</text>
</svg>
`;
  assertValidSvg(svg, `bento-${project.id}-${mode}.svg`);
  return svg;
}

export function generateBentoCards(outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const written = [];
  for (const project of PROFILE.projects) {
    for (const mode of ['dark', 'light']) {
      const filePath = path.join(outDir, `bento-${project.id}-${mode}.svg`);
      fs.writeFileSync(filePath, renderBentoCard(project, mode), 'utf8');
      written.push(filePath);
    }
  }
  return written;
}
