#!/usr/bin/env node
// 零依赖静态博客生成器：posts/*.md -> docs/
// 用法: node build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SITE = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.json'), 'utf8'));
const POSTS_DIR = path.join(ROOT, 'posts');
const OUT = path.join(ROOT, 'docs');
const ASSETS = path.join(ROOT, 'assets');

// ---------- tiny markdown ----------
const escapeHtml = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const slugify = (s) =>
  s
    .trim()
    .toLowerCase()
    .replace(/[\s]+/g, '-')
    .replace(/[^\p{L}\p{N}-]/gu, '')
    .replace(/-+/g, '-') || 'section';

function inline(src) {
  const codes = [];
  let t = src.replace(/`([^`]+)`/g, (_, c) => {
    codes.push(c);
    return `\u0000C${codes.length - 1}\u0000`;
  });
  t = escapeHtml(t);
  t = t.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1" loading="lazy">');
  t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>');
  t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  t = t.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  t = t.replace(/~~([^~]+)~~/g, '<del>$1</del>');
  t = t.replace(/\u0000C(\d+)\u0000/g, (_, i) => `<code>${escapeHtml(codes[+i])}</code>`);
  return t;
}

function markdown(src) {
  const lines = src.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    if (/^```/.test(line)) {
      const lang = line.slice(3).trim();
      const code = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) code.push(lines[i++]);
      i++;
      out.push(
        `<pre><code${lang ? ` class="language-${escapeHtml(lang)}"` : ''}>${escapeHtml(code.join('\n'))}</code></pre>`
      );
      continue;
    }
    if (/^\s*$/.test(line)) {
      i++;
      continue;
    }
    let m;
    if ((m = line.match(/^(#{1,6})\s+(.*)$/))) {
      const lv = m[1].length;
      out.push(`<h${lv} id="${slugify(m[2])}">${inline(m[2])}</h${lv}>`);
      i++;
      continue;
    }
    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      out.push('<hr>');
      i++;
      continue;
    }
    if (/^>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
      out.push(`<blockquote>${markdown(buf.join('\n'))}</blockquote>`);
      continue;
    }
    if (/^\s*[-*+]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i]))
        items.push(lines[i++].replace(/^\s*[-*+]\s+/, ''));
      out.push(`<ul>\n${items.map((it) => `<li>${inline(it)}</li>`).join('\n')}\n</ul>`);
      continue;
    }
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i]))
        items.push(lines[i++].replace(/^\s*\d+[.)]\s+/, ''));
      out.push(`<ol>\n${items.map((it) => `<li>${inline(it)}</li>`).join('\n')}\n</ol>`);
      continue;
    }
    // paragraph
    const buf = [];
    while (
      i < lines.length &&
      !/^\s*$/.test(lines[i]) &&
      !/^(#{1,6}\s|```|>)/.test(lines[i]) &&
      !/^\s*[-*+]\s+/.test(lines[i]) &&
      !/^\s*\d+[.)]\s+/.test(lines[i])
    ) {
      buf.push(lines[i++]);
    }
    if (!buf.length) {
      buf.push(lines[i++]);
    }
    out.push(`<p>${inline(buf.join(' '))}</p>`);
  }
  return out.join('\n');
}

// ---------- frontmatter ----------
function parsePost(file) {
  const raw = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const meta = {};
  let body = raw;
  if (raw.startsWith('---\n')) {
    const end = raw.indexOf('\n---', 4);
    if (end !== -1) {
      const fm = raw.slice(4, end);
      body = raw.slice(raw.indexOf('\n', end + 1) + 1);
      for (const row of fm.split('\n')) {
        const idx = row.indexOf(':');
        if (idx === -1) continue;
        let v = row.slice(idx + 1).trim();
        if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))
          v = v.slice(1, -1);
        meta[row.slice(0, idx).trim()] = v;
      }
    }
  }
  const base = path.basename(file, '.md');
  const dateMatch = base.match(/^(\d{4}-\d{2}-\d{2})-(.*)$/);
  const slug = meta.slug || (dateMatch ? dateMatch[2] : base);
  const date = meta.date || (dateMatch ? dateMatch[1] : '1970-01-01');
  return {
    slug,
    date,
    title: meta.title || slug,
    summary: meta.summary || '',
    tags: meta.tags ? meta.tags.split(',').map((t) => t.trim()).filter(Boolean) : [],
    draft: meta.draft === 'true',
    body,
    html: markdown(body),
    readingTime: Math.max(1, Math.round(body.replace(/\s/g, '').length / 400)),
  };
}

// ---------- templates ----------
function layout({ title, description, body, url }) {
  const fullTitle = title ? `${title} · ${SITE.title}` : SITE.title;
  const desc = description || SITE.description;
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(fullTitle)}</title>
<meta name="description" content="${escapeHtml(desc)}">
<link rel="canonical" href="${SITE.url}${url}">
<link rel="alternate" type="application/rss+xml" title="${escapeHtml(SITE.title)}" href="/feed.xml">
<link rel="stylesheet" href="/style.css">
<script>
  (function () {
    var t = null;
    try { t = localStorage.getItem('theme'); } catch (e) {}
    if (!t) t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    document.documentElement.dataset.theme = t;
  })();
</script>
</head>
<body>
<header class="site-header">
  <a class="brand" href="/">${escapeHtml(SITE.title)}</a>
  <nav>
    ${SITE.nav.map((n) => `<a href="${n.href}">${escapeHtml(n.label)}</a>`).join('\n    ')}
    <button id="theme-toggle" aria-label="切换主题" title="切换主题">◐</button>
  </nav>
</header>
<main>
${body}
</main>
<footer class="site-footer">
  <span>© ${new Date().getFullYear()} ${escapeHtml(SITE.author)}</span>
  <span><a href="/feed.xml">RSS</a></span>
</footer>
<script>
  document.getElementById('theme-toggle').addEventListener('click', function () {
    var cur = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = cur;
    try { localStorage.setItem('theme', cur); } catch (e) {}
  });
</script>
</body>
</html>
`;
}

const fmtDate = (d) => d; // 已经是 YYYY-MM-DD

function postCard(p) {
  return `  <li class="post-item">
    <a href="/posts/${p.slug}/">
      <span class="post-date">${fmtDate(p.date)}</span>
      <span class="post-title">${escapeHtml(p.title)}</span>
    </a>
    ${p.summary ? `<p class="post-summary">${escapeHtml(p.summary)}</p>` : ''}
  </li>`;
}

// ---------- build ----------
function rmrf(dir) {
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
}

function build() {
  rmrf(OUT);
  fs.mkdirSync(OUT, { recursive: true });

  // static assets (css, images...)
  if (fs.existsSync(ASSETS)) {
    for (const f of fs.readdirSync(ASSETS)) {
      fs.cpSync(path.join(ASSETS, f), path.join(OUT, f), { recursive: true });
    }
  }

  const posts = fs
    .readdirSync(POSTS_DIR)
    .filter((f) => f.endsWith('.md'))
    .map((f) => parsePost(path.join(POSTS_DIR, f)))
    .filter((p) => !p.draft)
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  // index
  const indexBody = `<section class="hero">
  <h1>${escapeHtml(SITE.title)}</h1>
  <p>${escapeHtml(SITE.description)}</p>
</section>
<ul class="post-list">
${posts.map(postCard).join('\n')}
</ul>`;
  fs.writeFileSync(
    path.join(OUT, 'index.html'),
    layout({ title: '', description: SITE.description, body: indexBody, url: '/' })
  );

  // posts
  for (const p of posts) {
    const dir = path.join(OUT, 'posts', p.slug);
    fs.mkdirSync(dir, { recursive: true });
    const tags = p.tags.length
      ? `<div class="tags">${p.tags.map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join('')}</div>`
      : '';
    const body = `<article class="post">
  <header class="post-header">
    <h1>${escapeHtml(p.title)}</h1>
    <div class="post-meta">
      <time datetime="${p.date}">${fmtDate(p.date)}</time>
      <span>·</span>
      <span>${p.readingTime} 分钟</span>
    </div>
    ${tags}
  </header>
  <div class="post-content">
${p.html}
  </div>
</article>
<p class="back-link"><a href="/">← 回到首页</a></p>`;
    fs.writeFileSync(
      path.join(dir, 'index.html'),
      layout({ title: p.title, description: p.summary, body, url: `/posts/${p.slug}/` })
    );
  }

  // about
  const aboutFile = path.join(ROOT, 'about.md');
  if (fs.existsSync(aboutFile)) {
    const md = fs.readFileSync(aboutFile, 'utf8');
    const dir = path.join(OUT, 'about');
    fs.mkdirSync(dir, { recursive: true });
    const body = `<article class="post">
  <header class="post-header"><h1>关于</h1></header>
  <div class="post-content">
${markdown(md)}
  </div>
</article>`;
    fs.writeFileSync(
      path.join(dir, 'index.html'),
      layout({ title: '关于', description: SITE.description, body, url: '/about/' })
    );
  }

  // rss
  const items = posts
    .map(
      (p) => `    <item>
      <title>${escapeHtml(p.title)}</title>
      <link>${SITE.url}/posts/${p.slug}/</link>
      <guid>${SITE.url}/posts/${p.slug}/</guid>
      <pubDate>${new Date(p.date + 'T00:00:00Z').toUTCString()}</pubDate>
      <description>${escapeHtml(p.summary)}</description>
    </item>`
    )
    .join('\n');
  const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${escapeHtml(SITE.title)}</title>
    <link>${SITE.url}/</link>
    <description>${escapeHtml(SITE.description)}</description>
    <language>zh-CN</language>
${items}
  </channel>
</rss>
`;
  fs.writeFileSync(path.join(OUT, 'feed.xml'), rss);

  // 404
  fs.writeFileSync(
    path.join(OUT, '404.html'),
    layout({
      title: '404',
      body: `<section class="hero"><h1>404</h1><p>这页不存在。</p><p><a href="/">回首页</a></p></section>`,
      url: '/404.html',
    })
  );

  // .nojekyll 让 GitHub Pages 原样托管
  fs.writeFileSync(path.join(OUT, '.nojekyll'), '');

  console.log(`built ${posts.length} post(s) -> ${OUT}`);
}

build();
