import fs from 'node:fs';
import path from 'node:path';
import { PALETTES, PROFILE, FONT_SANS, escapeXml, assertValidSvg } from './theme.mjs';

function iconMarkup(id, color, accent) {
  switch (id) {
    case 'web':
      return `<g transform="translate(11, 8)" fill="none" stroke="${accent}" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="7" cy="7" r="5.5"/>
      <path d="M1.8 7h10.4M7 1.5c1.7 1.6 2.5 3.5 2.5 5.5S8.7 10.9 7 12.5C5.3 10.9 4.5 9 4.5 7S5.3 3.1 7 1.5z"/>
    </g>`;
    case 'linkedin':
      return `<g transform="translate(11, 8)">
      <path d="M2.6 5.2v6.6M2.6 2.3v.2M6.2 11.8V5.2M6.2 7.4c0-1.4 1.1-2.2 2.4-2.2 1.5 0 2.4 1 2.4 2.7v3.9" fill="none" stroke="${color}" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>
    </g>`;
    case 'instagram':
      return `<g transform="translate(11, 8)" fill="none" stroke="${color}" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">
      <rect x="1.8" y="1.8" width="10.4" height="10.4" rx="2.8"/>
      <circle cx="7" cy="7" r="2.4"/>
      <path d="M9.9 4.1h.01" stroke-width="1.7"/>
    </g>`;
    case 'youtube':
      return `<g transform="translate(11, 8)" fill="none" stroke="${color}" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">
      <rect x="1.2" y="2.8" width="11.6" height="8.4" rx="2.3"/>
      <path d="M5.9 5.3l3.1 1.7-3.1 1.7z" fill="${color}" stroke="none"/>
    </g>`;
    case 'email':
      return `<g transform="translate(11, 8)" fill="none" stroke="${color}" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">
      <rect x="1.4" y="2.6" width="11.2" height="8.8" rx="1.8"/>
      <path d="M2 3.6l5 3.7 5-3.7"/>
    </g>`;
    default:
      return '';
  }
}

function estimatePillWidth(label) {
  return Math.round(36 + label.length * 6.7 + 12);
}

function renderLinkPill(link, mode) {
  const p = PALETTES[mode];
  const isPrimary = link.id === 'web';
  const w = estimatePillWidth(link.label);
  const h = 30;
  const borderColor = isPrimary ? p.borderAccent : p.border;
  const bg = isPrimary ? (mode === 'dark' ? '#0e1d19' : '#ecfdf5') : p.pillBg;
  const textColor = isPrimary ? p.accent : p.text;
  const iconColor = isPrimary ? p.accent : p.muted;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${escapeXml(link.label)}">
  <rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="7" fill="${bg}" stroke="${borderColor}" stroke-width="1"/>
  ${iconMarkup(link.id, iconColor, p.accent)}
  <text x="31" y="19" font-family="${FONT_SANS}" font-size="11.5" font-weight="600" fill="${textColor}">${escapeXml(link.label)}</text>
</svg>
`;
  assertValidSvg(svg, `link-${link.id}-${mode}.svg`);
  return svg;
}

export function generateSocialLinks(outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const written = [];
  for (const link of PROFILE.links) {
    for (const mode of ['dark', 'light']) {
      const filePath = path.join(outDir, `link-${link.id}-${mode}.svg`);
      fs.writeFileSync(filePath, renderLinkPill(link, mode), 'utf8');
      written.push(filePath);
    }
  }
  return written;
}
