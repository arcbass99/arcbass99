import fs from 'node:fs';
import path from 'node:path';
import { PALETTES, PROFILE, FONT_SANS, FONT_MONO, escapeXml, assertValidSvg } from './theme.mjs';

function renderTechStackSvg(mode) {
  const p = PALETTES[mode];
  const w = 840;
  const h = 172;

  const colWidth = 198;
  const startX = 22;

  // Format each group's items neatly into up to 4 rows of 1-2 items per column
  const formattedCols = [
    {
      title: 'LANGUAGES',
      rows: [
        { label: 'TypeScript', primary: true },
        { label: 'JavaScript', primary: false },
        { label: 'HTML / CSS', primary: false },
      ],
    },
    {
      title: 'FRONTEND & VIZ',
      rows: [
        { label: 'React 19  ·  Next.js', primary: true },
        { label: 'Vite  ·  Tailwind CSS', primary: false },
        { label: 'D3.js  ·  Framer Motion', primary: false },
        { label: 'Leaflet', primary: false },
      ],
    },
    {
      title: 'DATA, BACKEND & AI',
      rows: [
        { label: 'Supabase  ·  Zod', primary: true },
        { label: 'Gemini API', primary: true },
        { label: 'Upstash Redis', primary: false },
        { label: 'Dexie (IndexedDB)', primary: false },
      ],
    },
    {
      title: 'TOOLING & DEPLOY',
      rows: [
        { label: 'Vercel', primary: true },
        { label: 'Vitest', primary: false },
        { label: 'Git  ·  GitHub Actions', primary: false },
      ],
    },
  ];

  const colsXml = formattedCols.map((col, idx) => {
    const cx = startX + idx * colWidth;
    const divider = idx > 0
      ? `  <line x1="${cx - 12}" y1="42" x2="${cx - 12}" y2="124" stroke="${p.border}" stroke-width="0.8"/>`
      : '';
    const rowsXml = col.rows.map((r, rIdx) => {
      const ry = 71 + rIdx * 16.5;
      const dotColor = r.primary ? p.accent : p.faint;
      const textColor = r.primary ? p.text : p.muted;
      return `  <circle cx="${cx + 3}" cy="${ry - 3.3}" r="2" fill="${dotColor}"/>\n  <text x="${cx + 11}" y="${ry}" font-family="${FONT_SANS}" font-size="11.2" font-weight="${r.primary ? '600' : '400'}" fill="${textColor}">${escapeXml(r.label)}</text>`;
    }).join('\n');

    return `${divider}\n  <text x="${cx}" y="52" font-family="${FONT_MONO}" font-size="9" font-weight="700" fill="${p.accent}" letter-spacing="0.7">${escapeXml(col.title)}</text>\n${rowsXml}`;
  }).join('\n');

  // Language proportion bar (normalized, reserving >= 4px per remaining segment so small languages stay visible inside clip)
  const barX = 22;
  const barY = 138;
  const barW = 796;
  const barH = 6;
  const minSegW = 4;
  const pctTotal = PROFILE.languageRatios.reduce((sum, l) => sum + l.pct, 0);
  let segX = barX;
  const segmentsXml = [];
  const legendXml = [];
  let legX = barX;

  for (let i = 0; i < PROFILE.languageRatios.length; i++) {
    const lang = PROFILE.languageRatios[i];
    const color = mode === 'dark' ? lang.colorDark : lang.colorLight;
    const remainingSlots = PROFILE.languageRatios.length - 1 - i;
    const maxAllowedW = (barX + barW - segX) - remainingSlots * minSegW;
    const segW = i === PROFILE.languageRatios.length - 1
      ? Math.max(minSegW, barX + barW - segX)
      : Math.max(minSegW, Math.min(maxAllowedW, Math.round((lang.pct / pctTotal) * barW)));
    segmentsXml.push(`    <rect x="${segX}" y="${barY}" width="${segW}" height="${barH}" fill="${color}"/>`);
    segX += segW;

    const legText = `${lang.name} ${lang.pct}%`;
    legendXml.push(
      `  <circle cx="${legX + 3}" cy="157.5" r="2.6" fill="${color}"/>` +
      `\n  <text x="${legX + 10}" y="160.5" font-family="${FONT_MONO}" font-size="9.2" fill="${p.muted}">${escapeXml(legText)}</text>`
    );
    legX += Math.round(legText.length * 6.0 + 26);
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Verified GitHub Tech Stack for arcbass99">
  <defs>
    <clipPath id="lang-bar-clip">
      <rect x="${barX}" y="${barY}" width="${barW}" height="${barH}" rx="3"/>
    </clipPath>
  </defs>
  <rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="12" fill="${p.card}" stroke="${p.border}" stroke-width="1"/>
  <path d="M10 17 V10 H17 M${w - 17} ${h - 10} H${w - 10} V${h - 17}" fill="none" stroke="${p.accent}" stroke-width="1" stroke-opacity="0.55"/>

  <!-- Top instrument strip -->
  <text x="22" y="25" font-family="${FONT_MONO}" font-size="9.5" font-weight="600" fill="${p.muted}" letter-spacing="0.6">INSTRUMENTATION // VERIFIED GITHUB STACK</text>
  <text x="${w - 22}" y="25" text-anchor="end" font-family="${FONT_MONO}" font-size="9" fill="${p.faint}">4 PUBLIC REPOS  ·  1.56 MB CODE</text>
  <line x1="22" y1="34" x2="${w - 22}" y2="34" stroke="${p.border}" stroke-width="0.8"/>

  <!-- 4 Stack Columns -->
${colsXml}

  <!-- Language Proportion Bar -->
  <rect x="${barX}" y="${barY}" width="${barW}" height="${barH}" rx="3" fill="${p.barTrack}"/>
  <g clip-path="url(#lang-bar-clip)">
${segmentsXml.join('\n')}
  </g>
${legendXml.join('\n')}
</svg>
`;
  assertValidSvg(svg, `tech-stack-${mode}.svg`);
  return svg;
}

export function generateTechStack(outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const darkPath = path.join(outDir, 'tech-stack-dark.svg');
  const lightPath = path.join(outDir, 'tech-stack-light.svg');
  fs.writeFileSync(darkPath, renderTechStackSvg('dark'), 'utf8');
  fs.writeFileSync(lightPath, renderTechStackSvg('light'), 'utf8');
  return { darkPath, lightPath };
}
