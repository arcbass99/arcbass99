import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateAsciiAvatar } from './lib/ascii-avatar.mjs';
import { generateSocialLinks } from './lib/social-links.mjs';
import { generateBentoCards } from './lib/bento-cards.mjs';
import { generateTechStack } from './lib/tech-stack.mjs';
import { generateHeroLab } from './lib/hero-lab.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS = path.join(ROOT, 'assets');
const AVATAR_SRC = path.join(ROOT, 'scripts', 'source', 'avatar.png');

fs.mkdirSync(ASSETS, { recursive: true });

const ascii = generateAsciiAvatar(AVATAR_SRC, ASSETS);
const links = generateSocialLinks(ASSETS);
const bento = generateBentoCards(ASSETS);
const stack = generateTechStack(ASSETS);
const hero = generateHeroLab(path.join(ASSETS, 'hero-lab.gif'));

const files = fs.readdirSync(ASSETS).sort();
const totalBytes = files.reduce((sum, f) => sum + fs.statSync(path.join(ASSETS, f)).size, 0);

console.log(`Generated ${files.length} assets in ./assets (${(totalBytes / 1024).toFixed(1)} KB total):`);
console.log(`  - ASCII portrait: ${path.basename(ascii.darkPath)}, ${path.basename(ascii.lightPath)}`);
console.log(`  - Social links:   ${links.length} SVGs`);
console.log(`  - Bento cards:    ${bento.length} SVGs`);
console.log(`  - Tech stack:     ${path.basename(stack.darkPath)}, ${path.basename(stack.lightPath)}`);
console.log(`  - Hero pixel GIF: ${path.basename(hero.outPath)} (${hero.width}x${hero.height}, ${hero.frames} frames)`);
