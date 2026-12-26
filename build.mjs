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

// ---------- SF-Symbols-inspired SVG icons ----------
const ICONS = {
  brand: `<svg class="brand-mark" width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
    <rect x="1.25" y="1.25" width="17.5" height="17.5" rx="5.2" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.25" stroke-opacity="0.24"/>
    <path d="M6.8 6V14M13.2 6V14M6.8 10H13.2" stroke="currentColor" stroke-width="1.65" stroke-linecap="round"/>
  </svg>`,
  sun: `<svg class="icon-sun" width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
    <circle cx="10" cy="10" r="3.6" stroke="currentColor" stroke-width="1.65"/>
    <path d="M10 2.4V4.1M10 15.9V17.6M2.4 10H4.1M15.9 10H17.6M4.6 4.6L5.8 5.8M14.2 14.2L15.4 15.4M15.4 4.6L14.2 5.8M5.8 14.2L4.6 15.4" stroke="currentColor" stroke-width="1.65" stroke-linecap="round"/>
  </svg>`,
  moon: `<svg class="icon-moon" width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
    <path d="M16.1 12.2A6.5 6.5 0 0 1 7.8 3.9a6.8 6.8 0 1 0 8.3 8.3Z" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"/>
  </svg>`,
  chevronRight: `<svg class="icon-chevron" width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M6.25 3.75L10.5 8L6.25 12.25" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  chevronLeft: `<svg class="icon-chevron" width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M9.75 3.75L5.5 8L9.75 12.25" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  rss: `<svg class="icon-rss" width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <circle cx="3.5" cy="12.5" r="1.2" fill="currentColor"/>
    <path d="M3 7.5a5.5 5.5 0 0 1 5.5 5.5M3 3.2a9.8 9.8 0 0 1 9.8 9.8" stroke="currentColor" stroke-width="1.55" stroke-linecap="round"/>
  </svg>`,
  copy: `<svg class="icon-copy" width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <rect x="5.5" y="5.5" width="8" height="8" rx="1.8" stroke="currentColor" stroke-width="1.45"/>
    <path d="M3.5 10.5H3a1.5 1.5 0 0 1-1.5-1.5V3A1.5 1.5 0 0 1 3 1.5h6A1.5 1.5 0 0 1 10.5 3v.5" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"/>
  </svg>`,
  check: `<svg class="icon-check" width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M3.5 8.5L6.5 11.5L12.5 4.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
};

const FAVICON_URI =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8.5" fill="#1d1d1f"/><path d="M10.8 9.5v13M21.2 9.5v13M10.8 16h10.4" stroke="#f5f5f7" stroke-width="2.6" stroke-linecap="round"/></svg>'
  );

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

function parseTableRow(row) {
  return row
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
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
      const langLabel = lang
        ? `<span class="code-lang">${escapeHtml(lang)}</span>`
        : '<span class="code-lang">code</span>';
      out.push(
        `<div class="code-block"><div class="code-toolbar">${langLabel}<button class="code-copy" type="button" aria-label="复制代码">${ICONS.copy}${ICONS.check}<span class="code-copy-text">复制</span></button></div><pre><code${
          lang ? ` class="language-${escapeHtml(lang)}"` : ''
        }>${escapeHtml(code.join('\n'))}</code></pre></div>`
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
    // simple pipe table
    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(lines[i + 1])
    ) {
      const headers = parseTableRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].includes('|') && !/^\s*$/.test(lines[i])) {
        rows.push(parseTableRow(lines[i++]));
      }
      const thead = `<thead><tr>${headers.map((h) => `<th>${inline(h)}</th>`).join('')}</tr></thead>`;
      const tbody = rows.length
        ? `<tbody>${rows
            .map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`)
            .join('')}</tbody>`
        : '';
      out.push(`<div class="table-wrap"><table>${thead}${tbody}</table></div>`);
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
    // standalone image -> figure with optional caption
    const imgOnly = line.trim().match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
    if (imgOnly) {
      const alt = escapeHtml(imgOnly[1]);
      const srcUrl = escapeHtml(imgOnly[2]);
      out.push(
        `<figure class="post-figure"><img src="${srcUrl}" alt="${alt}" loading="lazy">${
          alt ? `<figcaption>${alt}</figcaption>` : ''
        }</figure>`
      );
      i++;
      continue;
    }
    // paragraph
    const buf = [];
    while (
      i < lines.length &&
      !/^\s*$/.test(lines[i]) &&
      !/^(#{1,6}\s|```|>)/.test(lines[i]) &&
      !/^\s*[-*+]\s+/.test(lines[i]) &&
      !/^\s*\d+[.)]\s+/.test(lines[i]) &&
      !/^(-{3,}|\*{3,}|_{3,})\s*$/.test(lines[i]) &&
      !/^!\[([^\]]*)\]\(([^)\s]+)\)$/.test(lines[i].trim())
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
function layout({ title, description, body, url, pageClass = '' }) {
  const fullTitle = title ? `${title} · ${SITE.title}` : SITE.title;
  const desc = description || SITE.description;
  const isPost = pageClass.includes('page-post');
  const navHtml = SITE.nav
    .map((n) => {
      const active =
        n.href === '/'
          ? url === '/' || url.startsWith('/posts/')
          : url === n.href;
      return `<a href="${n.href}"${active ? ' aria-current="page"' : ''}>${escapeHtml(n.label)}</a>`;
    })
    .join('\n        ');

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(fullTitle)}</title>
<meta name="description" content="${escapeHtml(desc)}">
<meta name="theme-color" content="#f5f5f7" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0a0a0c" media="(prefers-color-scheme: dark)">
<meta property="og:title" content="${escapeHtml(fullTitle)}">
<meta property="og:description" content="${escapeHtml(desc)}">
<meta property="og:type" content="${isPost ? 'article' : 'website'}">
<meta property="og:url" content="${SITE.url}${url}">
<link rel="icon" type="image/svg+xml" href="${FAVICON_URI}">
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
<body id="top"${pageClass ? ` class="${pageClass}"` : ''}>
<a class="skip-link" href="#main-content">跳至正文</a>
<header class="site-header">
  <div class="site-header-inner">
    <a class="brand" href="/">
      ${ICONS.brand}
      <span>${escapeHtml(SITE.title)}</span>
    </a>
    <nav aria-label="主导航">
      ${navHtml}
      <button id="theme-toggle" type="button" aria-label="切换浅色或深色主题" title="切换主题">
        ${ICONS.sun}
        ${ICONS.moon}
      </button>
    </nav>
  </div>
  ${isPost ? '<div class="reading-progress" aria-hidden="true"><span class="reading-progress-bar"></span></div>' : ''}
</header>
<div class="site-shell">
  <main id="main-content">
${body}
  </main>
  <footer class="site-footer">
    <span class="footer-copy">© ${new Date().getFullYear()} ${escapeHtml(SITE.author)}</span>
    <div class="footer-links">
      <a class="footer-rss" href="/feed.xml">${ICONS.rss}<span>RSS</span></a>
      <a class="footer-top" href="#top">回到顶部</a>
    </div>
  </footer>
</div>
<script>
  (function () {
    var btn = document.getElementById('theme-toggle');
    function syncLabel(theme) {
      if (!btn) return;
      var next = theme === 'dark' ? '切换至浅色外观' : '切换至深色外观';
      btn.setAttribute('aria-label', next);
      btn.setAttribute('title', next);
    }
    syncLabel(document.documentElement.dataset.theme);
    if (btn) {
      btn.addEventListener('click', function () {
        var cur = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        document.documentElement.classList.add('theme-switching');
        document.documentElement.dataset.theme = cur;
        syncLabel(cur);
        try { localStorage.setItem('theme', cur); } catch (e) {}
        window.setTimeout(function () {
          document.documentElement.classList.remove('theme-switching');
        }, 320);
      });
    }

    var progressBar = document.querySelector('.reading-progress-bar');
    if (progressBar) {
      var ticking = false;
      function updateProgress() {
        var doc = document.documentElement;
        var max = doc.scrollHeight - window.innerHeight;
        var ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
        progressBar.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
        ticking = false;
      }
      window.addEventListener('scroll', function () {
        if (!ticking) {
          window.requestAnimationFrame(updateProgress);
          ticking = true;
        }
      }, { passive: true });
      updateProgress();
    }

    var copyButtons = document.querySelectorAll('.code-copy');
    copyButtons.forEach(function (button) {
      button.addEventListener('click', function () {
        var block = button.closest('.code-block');
        var code = block ? block.querySelector('pre code') : null;
        if (!code) return;
        var text = code.textContent || '';
        function markCopied() {
          button.classList.add('is-copied');
          var label = button.querySelector('.code-copy-text');
          if (label) label.textContent = '已复制';
          window.setTimeout(function () {
            button.classList.remove('is-copied');
            if (label) label.textContent = '复制';
          }, 1800);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(markCopied).catch(function () {});
        } else {
          var ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          try { document.execCommand('copy'); markCopied(); } catch (e) {}
          document.body.removeChild(ta);
        }
      });
    });

    var filterButtons = document.querySelectorAll('.tag-filter-btn');
    var postItems = document.querySelectorAll('.post-item');
    var countEl = document.getElementById('post-count');
    if (filterButtons.length && postItems.length) {
      filterButtons.forEach(function (button) {
        button.addEventListener('click', function () {
          var selected = button.dataset.tag || '';
          filterButtons.forEach(function (b) {
            b.setAttribute('aria-pressed', b === button ? 'true' : 'false');
          });
          var visible = 0;
          postItems.forEach(function (item) {
            var tags = (item.dataset.tags || '').split(',').filter(Boolean);
            var match = !selected || tags.indexOf(selected) !== -1;
            item.hidden = !match;
            if (match) visible++;
          });
          if (countEl) countEl.textContent = '共 ' + visible + ' 篇';
        });
      });
    }
  })();
</script>
</body>
</html>
`;
}

const fmtDate = (d) => d; // 已经是 YYYY-MM-DD

function postCard(p, index) {
  const tagsMarkup = p.tags.length
    ? `<div class="post-card-tags">${p.tags
        .map((t) => `<span class="tag-pill">${escapeHtml(t)}</span>`)
        .join('')}</div>`
    : '';
  return `  <li class="post-item" style="--stagger:${Math.min(index, 8)}" data-tags="${escapeHtml(p.tags.join(','))}">
    <a class="post-card" href="/posts/${p.slug}/">
      <div class="post-card-meta">
        <time class="post-date" datetime="${p.date}">${fmtDate(p.date)}</time>
        <span class="meta-dot" aria-hidden="true">·</span>
        <span class="post-reading">${p.readingTime} 分钟阅读</span>
      </div>
      <h2 class="post-title">${escapeHtml(p.title)}</h2>
      ${p.summary ? `<p class="post-summary">${escapeHtml(p.summary)}</p>` : ''}
      <div class="post-card-foot">
        ${tagsMarkup}
        <span class="post-cta" aria-hidden="true"><span>阅读全文</span>${ICONS.chevronRight}</span>
      </div>
    </a>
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

  // collect unique tags in order of appearance
  const allTags = [];
  for (const p of posts) {
    for (const t of p.tags) {
      if (!allTags.includes(t)) allTags.push(t);
    }
  }

  const filterBar =
    allTags.length >= 2
      ? `<div class="tag-filter" role="group" aria-label="按标签筛选文章">
      <button class="tag-filter-btn" type="button" data-tag="" aria-pressed="true">全部</button>
      ${allTags
        .map(
          (t) =>
            `<button class="tag-filter-btn" type="button" data-tag="${escapeHtml(t)}" aria-pressed="false">${escapeHtml(t)}</button>`
        )
        .join('\n      ')}
    </div>`
      : '';

  // index
  const indexBody = `<section class="hero">
  <h1>${escapeHtml(SITE.title)}</h1>
  <p class="hero-desc">${escapeHtml(SITE.description)}</p>
  <div class="hero-bar">
    ${filterBar}
    <span id="post-count" class="hero-count">共 ${posts.length} 篇</span>
  </div>
</section>
<section class="post-section" aria-label="文章列表">
  <ul class="post-list">
${posts.map((p, idx) => postCard(p, idx)).join('\n')}
  </ul>
</section>`;
  fs.writeFileSync(
    path.join(OUT, 'index.html'),
    layout({ title: '', description: SITE.description, body: indexBody, url: '/', pageClass: 'page-home' })
  );

  // posts
  for (let idx = 0; idx < posts.length; idx++) {
    const p = posts[idx];
    const newer = idx > 0 ? posts[idx - 1] : null;
    const older = idx < posts.length - 1 ? posts[idx + 1] : null;
    const dir = path.join(OUT, 'posts', p.slug);
    fs.mkdirSync(dir, { recursive: true });
    const tags = p.tags.length
      ? `<div class="tags">${p.tags.map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join('')}</div>`
      : '';
    const postNav =
      newer || older
        ? `<nav class="post-nav" aria-label="文章翻页">
  ${
    newer
      ? `<a class="post-nav-link post-nav-prev" href="/posts/${newer.slug}/">
    <span class="post-nav-label">${ICONS.chevronLeft}<span>较新一篇</span></span>
    <span class="post-nav-title">${escapeHtml(newer.title)}</span>
  </a>`
      : '<span></span>'
  }
  ${
    older
      ? `<a class="post-nav-link post-nav-next" href="/posts/${older.slug}/">
    <span class="post-nav-label"><span>较早一篇</span>${ICONS.chevronRight}</span>
    <span class="post-nav-title">${escapeHtml(older.title)}</span>
  </a>`
      : '<span></span>'
  }
</nav>`
        : '';

    const body = `<article class="post">
  <header class="post-header">
    <h1>${escapeHtml(p.title)}</h1>
    <div class="post-meta">
      <time datetime="${p.date}">${fmtDate(p.date)}</time>
      <span class="meta-dot" aria-hidden="true">·</span>
      <span>${p.readingTime} 分钟阅读</span>
    </div>
    ${tags}
  </header>
  <div class="post-content">
${p.html}
  </div>
</article>
${postNav}
<p class="back-link"><a href="/">${ICONS.chevronLeft}<span>返回文章列表</span></a></p>`;
    fs.writeFileSync(
      path.join(dir, 'index.html'),
      layout({ title: p.title, description: p.summary, body, url: `/posts/${p.slug}/`, pageClass: 'page-post' })
    );
  }

  // about
  const aboutFile = path.join(ROOT, 'about.md');
  if (fs.existsSync(aboutFile)) {
    const md = fs.readFileSync(aboutFile, 'utf8');
    const dir = path.join(OUT, 'about');
    fs.mkdirSync(dir, { recursive: true });
    const body = `<article class="post page-about-article">
  <header class="post-header">
    <h1>关于</h1>
  </header>
  <div class="post-content">
${markdown(md)}
  </div>
</article>
<p class="back-link"><a href="/">${ICONS.chevronLeft}<span>返回文章列表</span></a></p>`;
    fs.writeFileSync(
      path.join(dir, 'index.html'),
      layout({ title: '关于', description: SITE.description, body, url: '/about/', pageClass: 'page-about' })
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
      ${p.tags.map((t) => `<category>${escapeHtml(t)}</category>`).join('\n      ')}
    </item>`
    )
    .join('\n');
  const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeHtml(SITE.title)}</title>
    <link>${SITE.url}/</link>
    <atom:link href="${SITE.url}/feed.xml" rel="self" type="application/rss+xml" />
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
      body: `<section class="not-found">
  <h1 class="not-found-code">404</h1>
  <p class="not-found-text">找不到你访问的页面，它可能已经移动或尚未发布。</p>
  <a class="not-found-btn" href="/">${ICONS.chevronLeft}<span>返回首页</span></a>
</section>`,
      url: '/404.html',
      pageClass: 'page-404',
    })
  );

  // .nojekyll 让 GitHub Pages 原样托管
  fs.writeFileSync(path.join(OUT, '.nojekyll'), '');

  console.log(`built ${posts.length} post(s) -> ${OUT}`);
}

build();
