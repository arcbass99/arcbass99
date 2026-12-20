export const PALETTES = {
  dark: {
    bg: '#0d1117',
    card: '#11161e',
    cardAlt: '#161d27',
    border: '#232c3b',
    borderAccent: '#1f4d3f',
    text: '#e6edf3',
    muted: '#8b949e',
    faint: '#57606a',
    accent: '#34d399',
    accentSoft: '#0f2d24',
    cyan: '#38bdf8',
    amber: '#f59e0b',
    pillBg: '#131922',
    barTrack: '#1c2430',
  },
  light: {
    bg: '#ffffff',
    card: '#f6f8fa',
    cardAlt: '#eef2f6',
    border: '#d0d7de',
    borderAccent: '#a7f3d0',
    text: '#1f2328',
    muted: '#57606a',
    faint: '#8c959f',
    accent: '#059669',
    accentSoft: '#d1fae5',
    cyan: '#0284c7',
    amber: '#d97706',
    pillBg: '#f6f8fa',
    barTrack: '#e2e8f0',
  },
};

export const PROFILE = {
  username: 'arcbass99',
  fullName: 'Muhammad Nafis Alfa Rizky',
  subtitle: '@arcbass99  ·  Biology  ·  Design  ·  AI',
  bio: 'Sebagian besar cara saya melihat dunia dibentuk oleh ketertarikan pada sains. Ruang tersebut melatih saya untuk tidak sekadar menerima sesuatu di permukaan, melainkan membedahnya sampai ke akar. Insting analitis inilah yang menjadi kompas utama saat saya menjelajahi dunia desain dan kecerdasan buatan (AI). Saat merancang sebuah karya, saya tidak pernah memulai dari keinginan untuk sekadar membuat sesuatu yang indah. Melalui riset dan proses iterasi, fokus saya adalah mengurai masalah yang rumit menjadi sebuah solusi yang logis, jernih, dan benar-benar fungsional bagi penggunanya.',
  links: [
    { id: 'web', label: 'im-nafis.vercel.app', href: 'https://im-nafis.vercel.app/' },
    { id: 'linkedin', label: 'LinkedIn', href: 'https://linkedin.com/in/muhammad-nafis-alfa-rizky' },
    { id: 'instagram', label: 'Instagram', href: 'https://www.instagram.com/nfs_ky07' },
    { id: 'youtube', label: 'YouTube', href: 'https://www.youtube.com/@ncyt07' },
    { id: 'email', label: 'Email', href: 'mailto:nafisalfa97@gmail.com' },
  ],
  projects: [
    {
      id: 'draw-your-data',
      code: '01 / SCIENTIFIC VIZ',
      title: 'draw-your-data',
      href: 'https://github.com/arcbass99/draw-your-data',
      liveHost: 'draw-your-data.vercel.app',
      summary: 'Aplikasi web 100% client-side untuk membuat grafik presentasi & publikasi ilmiah (SVG, PNG HD, Vector PDF).',
      stack: ['TS 97%', 'React', 'D3.js', 'Vite', 'Dexie'],
      metric: '697 KB  ·  v0.4.0',
      size: 'wide',
      motif: 'scatter',
    },
    {
      id: 'tokokumaju-ai',
      code: '02 / AI CO-BUILDER',
      title: 'tokokumaju-ai',
      href: 'https://github.com/arcbass99/tokokumaju-ai',
      liveHost: 'tokokumaju-ai.vercel.app',
      summary: 'AI co-builder UMKM Indonesia untuk landing page, strategi brand, dan marketing kit instan.',
      stack: ['TypeScript', 'Next.js', 'Gemini API', 'Upstash'],
      metric: '179 KB  ·  AI',
      size: 'compact',
      motif: 'none',
    },
    {
      id: 'nafis-jaya-accu',
      code: '03 / WEB PRODUK',
      title: 'nafis-jaya-accu',
      href: 'https://github.com/arcbass99/nafis-jaya-accu',
      liveHost: 'nafis-jaya-accu.vercel.app',
      summary: 'Web bisnis & katalog panduan aki Surabaya-Sidoarjo dengan peta Leaflet dan alur WhatsApp.',
      stack: ['TypeScript', 'Next.js', 'Leaflet', '60f WebP'],
      metric: '233 KB  ·  v1.0.0',
      size: 'compact',
      motif: 'none',
    },
    {
      id: 'web-portofolio',
      code: '04 / DIGITAL SPACE',
      title: 'web-portofolio',
      href: 'https://github.com/arcbass99/web-portofolio',
      liveHost: 'im-nafis.vercel.app',
      summary: 'Ruang digital & portofolio personal interaktif dengan admin console real-time dan animasi kustom.',
      stack: ['TS 95%', 'Next.js', 'Supabase', 'Framer Motion'],
      metric: '448 KB  ·  ACTIVE',
      size: 'wide',
      motif: 'nodes',
    },
  ],
  techGroups: [
    {
      title: 'LANGUAGES',
      items: ['TypeScript', 'JavaScript', 'HTML / CSS'],
    },
    {
      title: 'FRONTEND & VIZ',
      items: ['React 19', 'Next.js', 'Vite', 'Tailwind CSS', 'D3.js', 'Framer Motion', 'Leaflet'],
    },
    {
      title: 'DATA, BACKEND & AI',
      items: ['Supabase', 'Gemini API', 'Upstash Redis', 'Dexie (IndexedDB)', 'Zod'],
    },
    {
      title: 'TOOLING & DEPLOY',
      items: ['Vercel', 'Vitest', 'Git', 'GitHub Actions'],
    },
  ],
  languageRatios: [
    { name: 'TypeScript', pct: 89.3, colorDark: '#34d399', colorLight: '#059669' },
    { name: 'CSS', pct: 6.5, colorDark: '#38bdf8', colorLight: '#0284c7' },
    { name: 'JavaScript', pct: 4.1, colorDark: '#f59e0b', colorLight: '#d97706' },
    { name: 'HTML', pct: 0.2, colorDark: '#94a3b8', colorLight: '#64748b' },
  ],
};

export const FONT_SANS = "'Segoe UI', -apple-system, BlinkMacSystemFont, Helvetica, Arial, sans-serif";
export const FONT_MONO = "'Cascadia Code', 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

export function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function wrapLines(text, maxChars) {
  const words = text.trim().split(/\s+/);
  const lines = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function assertValidSvg(svg, label) {
  if (!/^<svg\b[^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/.test(svg)) {
    throw new Error(`${label}: missing valid <svg> root`);
  }
  if (!/<\/svg>\s*$/.test(svg)) {
    throw new Error(`${label}: missing closing </svg>`);
  }
  const stripped = svg.replace(/&(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/g, '');
  if (stripped.includes('&')) {
    throw new Error(`${label}: contains unescaped ampersand`);
  }
}
