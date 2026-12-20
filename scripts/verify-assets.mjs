import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

import { PROFILE } from './lib/theme.mjs';
import * as heroLab from './lib/hero-lab.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS = path.join(ROOT, 'assets');

const stageArg = process.argv.find((a) => a.startsWith('--stage='));
const stage = stageArg ? stageArg.slice('--stage='.length) : 'all';

function readAsset(name) {
  const full = path.join(ASSETS, name);
  assert.ok(fs.existsSync(full), `Missing asset: ${name}`);
  return fs.readFileSync(full, 'utf8');
}

function checkValidSvg(svg, label) {
  assert.match(svg, /^<svg\b[^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, `${label}: missing svg root`);
  assert.match(svg, /<\/svg>\s*$/, `${label}: missing closing </svg>`);
  // Reject bare unescaped ampersands
  const stripped = svg.replace(/&(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/g, '');
  assert.ok(!stripped.includes('&'), `${label}: contains unescaped '&'`);
  // Verify balanced major tags
  const openText = (svg.match(/<text\b/g) || []).length;
  const closeText = (svg.match(/<\/text>/g) || []).length;
  assert.equal(openText, closeText, `${label}: unbalanced <text> tags`);
  const openTspan = (svg.match(/<tspan\b/g) || []).length;
  const closeTspan = (svg.match(/<\/tspan>/g) || []).length;
  assert.equal(openTspan, closeTspan, `${label}: unbalanced <tspan> tags`);
}

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`  PASS  ${name}`);
}

function runAsciiChecks() {
  for (const mode of ['dark', 'light']) {
    const file = `ascii-avatar-${mode}.svg`;
    check(`${file} exists, valid SVG, colored ASCII runs`, () => {
      const svg = readAsset(file);
      checkValidSvg(svg, file);
      assert.match(svg, /viewBox="0 0 216 216"/, `${file}: wrong viewBox`);
      const coloredRuns = (svg.match(/<tspan fill="#[0-9a-fA-F]{6}">/g) || []).length;
      assert.ok(coloredRuns >= 120, `${file}: expected >=120 colored ASCII runs, got ${coloredRuns}`);
      assert.match(svg, /SPECIMEN \/\/ arcbass99/, `${file}: missing specimen caption`);
    });
  }
}

function runSvgChecks() {
  const linkIds = ['web', 'linkedin', 'instagram', 'youtube', 'email'];
  for (const id of linkIds) {
    for (const mode of ['dark', 'light']) {
      const file = `link-${id}-${mode}.svg`;
      check(`${file} exists and valid SVG pill`, () => {
        const svg = readAsset(file);
        checkValidSvg(svg, file);
        assert.match(svg, /height="30"/, `${file}: expected height="30"`);
        assert.match(svg, /<path\b/, `${file}: missing icon path`);
      });
    }
  }

  const bentoExpected = [
    { id: 'draw-your-data', w: 488, h: 212, maxLine: 52 },
    { id: 'tokokumaju-ai', w: 336, h: 212, maxLine: 38 },
    { id: 'nafis-jaya-accu', w: 336, h: 212, maxLine: 38 },
    { id: 'web-portofolio', w: 488, h: 212, maxLine: 52 },
  ];
  for (const card of bentoExpected) {
    for (const mode of ['dark', 'light']) {
      const file = `bento-${card.id}-${mode}.svg`;
      check(`${file} exists, exact ${card.w}x${card.h}, safe wrapped copy`, () => {
        const svg = readAsset(file);
        checkValidSvg(svg, file);
        assert.match(svg, new RegExp(`viewBox="0 0 ${card.w} ${card.h}"`), `${file}: wrong viewBox`);
        assert.match(svg, new RegExp(card.id), `${file}: missing project title`);
        const summaryLines = [...svg.matchAll(/<tspan class="summary-line"[^>]*>([^<]+)<\/tspan>/g)].map((m) => m[1]);
        assert.ok(summaryLines.length >= 2 && summaryLines.length <= 3, `${file}: expected 2-3 summary lines, got ${summaryLines.length}`);
        const joinedSummary = summaryLines.map((l) => l.replace(/&amp;/g, '&')).join(' ');
        const project = PROFILE.projects.find((p) => p.id === card.id);
        assert.equal(joinedSummary, project.summary, `${file}: summary was truncated or altered`);
        for (const line of summaryLines) {
          const decoded = line.replace(/&amp;/g, '&');
          assert.ok(decoded.length <= card.maxLine, `${file}: summary line too wide (${decoded.length} > ${card.maxLine}): "${decoded}"`);
        }
      });
    }
  }

  for (const mode of ['dark', 'light']) {
    const file = `tech-stack-${mode}.svg`;
    check(`${file} exists, 840x172, real language ratio bar with all 4 segments inside clip`, () => {
      const svg = readAsset(file);
      checkValidSvg(svg, file);
      assert.match(svg, /viewBox="0 0 840 172"/, `${file}: wrong viewBox`);
      for (const expected of ['TypeScript', 'Next.js', 'D3.js', 'Supabase', 'Gemini API', '89.3%']) {
        assert.ok(svg.includes(expected), `${file}: missing verified stack item "${expected}"`);
      }
      const clipMatch = svg.match(/<g clip-path="url\(#lang-bar-clip\)">([\s\S]*?)<\/g>/);
      assert.ok(clipMatch, `${file}: missing clipped language bar group`);
      const rects = [...clipMatch[1].matchAll(/<rect x="(\d+)" y="138" width="(\d+)"/g)].map((m) => ({
        x: Number(m[1]),
        w: Number(m[2]),
      }));
      assert.equal(rects.length, 4, `${file}: expected 4 language segments, got ${rects.length}`);
      for (const r of rects) {
        assert.ok(r.w >= 3, `${file}: segment width too small (${r.w})`);
        assert.ok(r.x >= 22 && r.x + r.w <= 818, `${file}: segment [${r.x}, ${r.x + r.w}] clipped outside [22, 818]`);
      }
    });
  }
}

function runHeroChecks() {
  check('hero-lab.gif exists, valid GIF89a, 840x252, >= 40 frames', () => {
    const gifPath = path.join(ASSETS, 'hero-lab.gif');
    assert.ok(fs.existsSync(gifPath), 'Missing asset: hero-lab.gif');
    const buf = fs.readFileSync(gifPath);
    assert.equal(buf.subarray(0, 6).toString('ascii'), 'GIF89a', 'hero-lab.gif: invalid GIF89a header');
    const width = buf.readUInt16LE(6);
    const height = buf.readUInt16LE(8);
    assert.equal(width, 840, `hero-lab.gif: expected width 840, got ${width}`);
    assert.equal(height, 252, `hero-lab.gif: expected height 252, got ${height}`);
    assert.ok(buf.length >= 20_000 && buf.length <= 2_500_000, `hero-lab.gif: unexpected file size ${buf.length}`);
    // Count Graphic Control Extensions (0x21 0xF9 0x04) as frame count indicator
    let frames = 0;
    for (let i = 0; i < buf.length - 3; i++) {
      if (buf[i] === 0x21 && buf[i + 1] === 0xf9 && buf[i + 2] === 0x04) frames++;
    }
    assert.ok(frames >= 40, `hero-lab.gif: expected >= 40 frames, got ${frames}`);
  });

  check('hero-lab station poses separate pipette from microscope/computer & seamless periodic loop', () => {
    assert.equal(typeof heroLab.getWorkBodySprite, 'function', 'hero-lab.mjs must export getWorkBodySprite(action, alt)');
    assert.equal(typeof heroLab.buildTimeline, 'function', 'hero-lab.mjs must export buildTimeline()');

    const timeline = heroLab.buildTimeline();
    assert.equal(timeline.length % 24, 0, `hero timeline length (${timeline.length}) must be divisible by 24 for seamless effect periods`);
    assert.equal(timeline[timeline.length - 1].x, timeline[0].x, 'hero timeline must return to exact starting x for seamless wrap');

    const compSprite = heroLab.getWorkBodySprite('computer', false).join('');
    const microSprite = heroLab.getWorkBodySprite('microscope', false).join('');
    const pipetteSprite = heroLab.getWorkBodySprite('pipette', false).join('');
    assert.ok(!compSprite.includes('E') && !compSprite.includes('K'), 'computer pose must not hold a micropipette');
    assert.ok(!microSprite.includes('E') && !microSprite.includes('K'), 'microscope pose must not hold a micropipette');
    assert.ok(pipetteSprite.includes('K') && pipetteSprite.includes('E'), 'pipette pose must show micropipette with tip');
  });
}

function runReadmeAndWorkflowChecks() {
  check('README.md has all 7 sections in order, zero tables/styles, valid local paths', () => {
    const readmePath = path.join(ROOT, 'README.md');
    assert.ok(fs.existsSync(readmePath), 'Missing README.md');
    const md = fs.readFileSync(readmePath, 'utf8');
    assert.ok(md.length > 500, 'README.md appears empty or incomplete');

    // No banned table or inline style tags
    assert.ok(!/<table\b/i.test(md), 'README.md must not use HTML <table>');
    assert.ok(!/\bstyle\s*=/i.test(md), 'README.md must not contain inline style=');

    // Float clear before bio
    assert.ok(md.includes('<br clear="left"/>') || md.includes('<br clear="left" />'), 'README.md missing <br clear="left"/>');

    // Exact copy checks
    const exactBio = 'Sebagian besar cara saya melihat dunia dibentuk oleh ketertarikan pada sains. Ruang tersebut melatih saya untuk tidak sekadar menerima sesuatu di permukaan, melainkan membedahnya sampai ke akar. Insting analitis inilah yang menjadi kompas utama saat saya menjelajahi dunia desain dan kecerdasan buatan (AI). Saat merancang sebuah karya, saya tidak pernah memulai dari keinginan untuk sekadar membuat sesuatu yang indah. Melalui riset dan proses iterasi, fokus saya adalah mengurai masalah yang rumit menjadi sebuah solusi yang logis, jernih, dan benar-benar fungsional bagi penggunanya.';
    assert.ok(md.includes('Muhammad Nafis Alfa Rizky'), 'README.md missing display name');
    assert.ok(md.includes(exactBio), 'README.md missing exact verbatim bio paragraph');
    assert.ok(md.includes('Dibuat dengan presisi oleh Nafis'), 'README.md missing footer line 1');
    assert.ok(md.includes('2026'), 'README.md missing footer year 2026');

    // Verify section ordering
    const orderMarkers = [
      './assets/hero-lab.gif',
      './assets/ascii-avatar-dark.svg',
      '<h2>Muhammad Nafis Alfa Rizky</h2>',
      'https://im-nafis.vercel.app/',
      exactBio,
      './assets/bento-draw-your-data-dark.svg',
      './assets/bento-web-portofolio-dark.svg',
      './assets/tech-stack-dark.svg',
      'github-contribution-grid-snake-dark.svg',
      'Dibuat dengan presisi oleh Nafis',
    ];
    let prevPos = -1;
    for (const marker of orderMarkers) {
      const idx = md.indexOf(marker);
      assert.ok(idx > prevPos, `README.md ordering mismatch at marker: ${marker}`);
      prevPos = idx;
    }

    // Verify Bento row widths sum <= 99% (58% + 40%)
    const bentoWidths = [...md.matchAll(/bento-[^"]+"[^>]*width="(\d+)%"/g)].map((m) => Number(m[1]));
    const bentoImgWidths = [...md.matchAll(/width="(\d+)%"[^>]*bento-/g)].map((m) => Number(m[1]));
    const widths = bentoWidths.length ? bentoWidths : bentoImgWidths;
    assert.equal(widths.length, 4, `Expected 4 Bento width percentages, found ${widths.length}`);
    assert.ok(widths[0] + widths[1] <= 99, `Row 1 Bento widths exceed 99%: ${widths[0]} + ${widths[1]}`);
    assert.ok(widths[2] + widths[3] <= 99, `Row 2 Bento widths exceed 99%: ${widths[2]} + ${widths[3]}`);

    // Verify every local ./assets/... path exists on disk
    const localRefs = [...md.matchAll(/\.\/assets\/[a-zA-Z0-9._-]+/g)].map((m) => m[0]);
    assert.ok(localRefs.length >= 25, `Expected >= 25 local asset references, got ${localRefs.length}`);
    for (const ref of localRefs) {
      const target = path.join(ROOT, ref.slice(2));
      assert.ok(fs.existsSync(target), `README.md references missing local asset: ${ref}`);
    }
  });

  check('.github/workflows/snake.yml valid and aligned with arcbass99 output URLs', () => {
    const wfPath = path.join(ROOT, '.github', 'workflows', 'snake.yml');
    assert.ok(fs.existsSync(wfPath), 'Missing .github/workflows/snake.yml');
    const yml = fs.readFileSync(wfPath, 'utf8');
    assert.ok(yml.includes('Platane/snk/svg-only@v3'), 'snake.yml missing Platane/snk/svg-only@v3');
    assert.ok(yml.includes('github_user_name: arcbass99'), 'snake.yml missing github_user_name: arcbass99');
    assert.ok(yml.includes('github-contribution-grid-snake-dark.svg'), 'snake.yml missing dark snake output');
    assert.ok(yml.includes('github-contribution-grid-snake.svg'), 'snake.yml missing light snake output');
    assert.ok(yml.includes('color_snake=%23059669'), 'snake.yml light color_snake must use URL-encoded %23 hex prefix');
    assert.ok(yml.includes('color_snake=%2334d399'), 'snake.yml dark color_snake must use URL-encoded %23 hex prefix');
    assert.ok(yml.includes('target_branch: output'), 'snake.yml missing target_branch: output');
    assert.ok(yml.includes('workflow_dispatch'), 'snake.yml missing manual workflow_dispatch trigger');
  });
}

try {
  console.log(`Verifying stage: ${stage}`);
  if (stage === 'ascii') {
    runAsciiChecks();
  } else if (stage === 'svgs') {
    runAsciiChecks();
    runSvgChecks();
  } else if (stage === 'hero') {
    runHeroChecks();
  } else if (stage === 'all') {
    runAsciiChecks();
    runSvgChecks();
    runHeroChecks();
    runReadmeAndWorkflowChecks();
  } else {
    throw new Error(`Unsupported stage: ${stage}`);
  }
  console.log(`\nAll ${passed} checks passed.`);
} catch (err) {
  console.error(`\nFAIL: ${err.message}`);
  process.exit(1);
}
