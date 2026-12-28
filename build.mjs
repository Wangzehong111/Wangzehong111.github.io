#!/usr/bin/env node
// 零依赖静态博客生成器：posts/*.md -> docs/
// 用法: node build.mjs
import fs from 'node:fs';
import { telephoneFigure } from './illustrations.mjs';
import { articleList, escapeHtml } from './assets/ledger.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SITE = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.json'), 'utf8'));
const POSTS_DIR = path.join(ROOT, 'posts');
const OUT = path.join(ROOT, 'docs');
const ASSETS = path.join(ROOT, 'assets');

const PAGE_SIZE = 9;
const KEY_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
const KEY_SUBS = ['', 'ABC', 'DEF', 'GHI', 'JKL', 'MNO', 'PQRS', 'TUV', 'WXYZ', 'LAST', 'DESK', 'RSS'];

// ---------- SVG icons (consistent stroke geometry) ----------
const ICONS = {
  brand: `<svg class="brand-mark" width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
    <rect x="2.5" y="4.5" width="15" height="11" rx="1.8" stroke="currentColor" stroke-width="1.5"/>
    <path d="M2.5 8.5H17.5" stroke="currentColor" stroke-width="1.5"/>
    <rect x="5.5" y="11" width="2.4" height="2" rx="0.4" fill="currentColor"/>
    <rect x="8.8" y="11" width="2.4" height="2" rx="0.4" fill="currentColor"/>
    <rect x="12.1" y="11" width="2.4" height="2" rx="0.4" fill="currentColor"/>
  </svg>`,
  sun: `<svg class="icon-sun" width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
    <circle cx="10" cy="10" r="3.5" stroke="currentColor" stroke-width="1.6"/>
    <path d="M10 2.5V4.2M10 15.8V17.5M2.5 10H4.2M15.8 10H17.5M4.7 4.7L5.9 5.9M14.1 14.1L15.3 15.3M15.3 4.7L14.1 5.9M5.9 14.1L4.7 15.3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
  </svg>`,
  moon: `<svg class="icon-moon" width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
    <path d="M16.1 12.2A6.5 6.5 0 0 1 7.8 3.9a6.8 6.8 0 1 0 8.3 8.3Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
  </svg>`,
  arrowRight: `<svg class="icon-arrow" width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M3.5 8H12.5M9 4.5L12.5 8L9 11.5" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  arrowLeft: `<svg class="icon-arrow" width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M12.5 8H3.5M7 4.5L3.5 8L7 11.5" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  hangUp: `<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 6.5c-4.2 0-8 1.6-10.6 4.3a1.5 1.5 0 0 0 0 2.1l2.8 2.8a1.5 1.5 0 0 0 2.1 0l2-1.8c.3-.3.5-.7.5-1.1v-2.1a13 13 0 0 1 6.4 0v2.1c0 .4.2.8.5 1.1l2 1.8a1.5 1.5 0 0 0 2.1 0l2.8-2.8a1.5 1.5 0 0 0 0-2.1C20 8.1 16.2 6.5 12 6.5Z"/>
  </svg>`,
  rss: `<svg class="icon-rss" width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <circle cx="3.5" cy="12.5" r="1.2" fill="currentColor"/>
    <path d="M3 7.5a5.5 5.5 0 0 1 5.5 5.5M3 3.2a9.8 9.8 0 0 1 9.8 9.8" stroke="currentColor" stroke-width="1.55" stroke-linecap="round"/>
  </svg>`,
  copy: `<svg class="icon-copy" width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <rect x="5.5" y="5.5" width="8" height="8" rx="1.6" stroke="currentColor" stroke-width="1.45"/>
    <path d="M3.5 10.5H3a1.5 1.5 0 0 1-1.5-1.5V3A1.5 1.5 0 0 1 3 1.5h6A1.5 1.5 0 0 1 10.5 3v.5" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"/>
  </svg>`,
  check: `<svg class="icon-check" width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M3.5 8.5L6.5 11.5L12.5 4.5" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
};

const FAVICON_URI =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#d2d7de"/><rect x="4" y="4" width="24" height="24" rx="2" fill="#fff"/><rect x="8" y="8" width="5" height="5" rx="1" fill="#ff5a14"/><rect x="19" y="8" width="5" height="5" rx="1" fill="#23262b"/><rect x="8" y="19" width="5" height="5" rx="1" fill="#23262b"/><rect x="19" y="19" width="5" height="5" rx="1" fill="#23262b"/></svg>'
  );

// ---------- tiny markdown ----------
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

function markdown(src, headings, ids = new Set(['top', 'main-content', 'post-toc', 'toc-toggle', 'theme-toggle', 'sound-toggle'])) {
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
      const base = slugify(m[2]);
      let id = base;
      for (let n = 2; ids.has(id); n++) id = base + '-' + n;
      ids.add(id);
      const content = inline(m[2]);
      const label = content.replace(/<img [^>]*alt="([^"]*)"[^>]*>/g, '$1').replace(/<[^>]+>/g, '').trim();
      if (label) headings?.push({ id, level: lv, label });
      out.push(`<h${lv} id="${id}" tabindex="-1">${content}</h${lv}>`);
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
      out.push(`<blockquote>${markdown(buf.join('\n'), null, ids)}</blockquote>`);
      continue;
    }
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
    if (!buf.length) buf.push(lines[i++]);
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
  const headings = [];
  const html = markdown(body, headings);
  return {
    slug,
    date,
    title: meta.title || slug,
    summary: meta.summary || '',
    tags: meta.tags ? meta.tags.split(',').map((t) => t.trim()).filter(Boolean) : [],
    draft: meta.draft === 'true',
    body,
    html,
    headings,
    readingTime: Math.max(1, Math.round(body.replace(/\s/g, '').length / 400)),
  };
}

const fmtDate = (d) => d;
const fmtExt = (n) => String(n).padStart(2, '0');

function loadPhoneMetrics() {
  const metricsPath = path.join(ASSETS, 'phone', 'layout-metrics.json');
  if (fs.existsSync(metricsPath)) {
    return JSON.parse(fs.readFileSync(metricsPath, 'utf8'));
  }
  return null;
}

const soundToggle = `      <button id="sound-toggle" type="button" aria-label="声音，电话音效和中文报号" aria-pressed="false" hidden>
        <svg aria-hidden="true" width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
          <path d="M2 7h3l5-4v14l-5-4H2z"/>
          <path class="speaker-on" d="M13 7a4.5 4.5 0 0 1 0 6M15.5 4.5a8 8 0 0 1 0 11"/>
          <path class="speaker-off" d="m13 8 4 4m0-4-4 4"/>
        </svg>
        <span>声音</span>
      </button>`;
const themeToggle = `      <button id="theme-toggle" type="button" aria-label="切换浅色或深色主题" title="切换主题">
        ${ICONS.sun}
        ${ICONS.moon}
      </button>`;

// ---------- layout ----------
function layout({ title, description, body, url, pageClass = '', extraHead = '', extraScript = '', hasToc = false }) {
  const fullTitle = title ? `${title} · ${SITE.title}` : SITE.title;
  const desc = description || SITE.description;
  const isPost = pageClass.includes('page-post');
  const isHome = pageClass.includes('page-home');
  const hasPhone = isHome || isPost || pageClass === 'page-about';
  const navLinks = SITE.nav
    .filter(n => !isPost || n.href !== '/')
    .map((n) => {
      const active = url === n.href;
      return `<a href="${n.href}"${active ? ' aria-current="page"' : ''}>${escapeHtml(n.label)}</a>`;
    });
  if (hasToc) navLinks.unshift('<button id="toc-toggle" type="button" aria-controls="post-toc" aria-expanded="false" hidden>目录</button>');
  if (isPost) navLinks.unshift(`<a class="hang-up" href="/" aria-label="挂断，返回首页">${ICONS.hangUp}挂断</a>`);
  const navHtml = navLinks.join('\n        ');

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(fullTitle)}</title>
<meta name="description" content="${escapeHtml(desc)}">
<meta name="theme-color" content="#ffffff">
<meta property="og:title" content="${escapeHtml(fullTitle)}">
<meta property="og:description" content="${escapeHtml(desc)}">
<meta property="og:type" content="${isPost ? 'article' : 'website'}">
<meta property="og:url" content="${SITE.url}${url}">
<link rel="icon" type="image/svg+xml" href="${FAVICON_URI}">
<link rel="canonical" href="${SITE.url}${url}">
<link rel="alternate" type="application/rss+xml" title="${escapeHtml(SITE.title)}" href="/feed.xml">
<link rel="stylesheet" href="/style.css">${hasPhone ? '\n<link rel="modulepreload" href="/line.js">\n<script type="module" src="/telephone.js"></script>' : ''}
${isHome || isPost ? `<style>@media (prefers-reduced-motion: no-preference) { @view-transition { navigation: auto; } }</style>
<script>
  // Register before the first paint, including history restores.
  function pairReadingTitle(transition, otherURL) {
    if (!transition) return;
    // A second navigation can cancel capture before either snapshot is ready.
    transition.ready.catch(() => {});
    const path = otherURL && new URL(otherURL).pathname;
    let title = document.querySelector('.page-post .post-header h1');
    if (path && (title ? path !== '/' : !path.startsWith('/posts/'))) return transition.skipTransition();
    if (!title && !document.querySelector('dialog[open]')) {
      const link = Array.from(document.querySelectorAll('.ledger-link')).find(a => a.pathname === path);
      title = link?.querySelector('.ledger-title');
    }
    if (!title) return;
    const box = title.getBoundingClientRect();
    const top = document.querySelector('.page-post .site-header')?.getBoundingClientRect().bottom || 0;
    const line = parseFloat(getComputedStyle(title).lineHeight);
    if (box.top < top || box.bottom > innerHeight || box.height > line + 1) return;
    title.style.viewTransitionName = 'reading-title';
    const clear = () => title.style.removeProperty('view-transition-name');
    transition.finished.then(clear, clear);
  }
  addEventListener('pageswap', e => pairReadingTitle(e.viewTransition, e.activation?.entry?.url));
  addEventListener('pagereveal', e => pairReadingTitle(e.viewTransition, window.navigation?.activation?.from?.url));
</script>
` : ''}${extraHead}<script>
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
${isHome ? `<div class="hotel-room">
  <button type="button" class="bedside-lamp" aria-labelledby="lamp-name theme-toggle" title="切换明暗主题">
    <span class="visually-hidden" id="lamp-name">床头灯</span>
  </button>
</div>` : `<header class="site-header">
  <div class="site-header-inner">
    <a class="brand" href="/">
      ${ICONS.brand}
      <span>${escapeHtml(SITE.title)}</span>
    </a>
    <nav aria-label="主导航">
      ${navHtml}${hasPhone ? `
${soundToggle}` : ''}
${themeToggle}
    </nav>
  </div>
  ${isPost ? '<div class="reading-progress" aria-hidden="true"><span class="reading-progress-bar"></span></div>' : ''}
</header>`}
<div class="site-shell">
  <main id="main-content">
${body}
  </main>
${isHome ? '' : `  <footer class="site-footer">
    <span class="footer-copy">© ${new Date().getFullYear()} ${escapeHtml(SITE.author)}</span>
    <div class="footer-links">
      <a class="footer-rss" href="/feed.xml">${ICONS.rss}<span>RSS</span></a>
      <a class="footer-top" href="#top">回到顶部</a>
    </div>
  </footer>`}
</div>

<script>
  (function () {
    // 1. Match the browser chrome to the selected theme.
    var headerToggle = document.getElementById('theme-toggle');
    function syncThemeLabels(theme) {
      var next = theme === 'dark' ? '切换至浅色主题' : '切换至深色主题';
      document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#141619' : '#ffffff';
      if (headerToggle) {
        headerToggle.setAttribute('aria-label', next);
        headerToggle.setAttribute('title', next);
      }
    }
    window.__toggleBlogTheme = function () {
      var cur = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.classList.add('theme-switching');
      document.documentElement.dataset.theme = cur;
      syncThemeLabels(cur);
      try { localStorage.setItem('theme', cur); } catch (e) {}
      window.setTimeout(function () {
        document.documentElement.classList.remove('theme-switching');
      }, 280);
    };
    syncThemeLabels(document.documentElement.dataset.theme);
    if (headerToggle) headerToggle.addEventListener('click', window.__toggleBlogTheme);

    // 2. Reading progress hairline on article pages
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

    // 3. Copy button for code blocks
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
  })();
</script>
${extraScript}</body>
</html>
`;
}

// ---------- homepage builders ----------
function buildKeypadLayerHtml(viewName, viewMetrics, pagePosts) {
  const keysHtml = viewMetrics.keys
    .map((k, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const bgPosX = col * 50;
      const bgPosY = ((row * 100) / 3).toFixed(4);
      const p = k.patch_pct;
      const cx = k.center_pct[0];
      const cy = k.center_pct[1];
      const dx = k.press_delta_pct[0];
      const dy = k.press_delta_pct[1];

      let inner = '';
      if (idx < 9) {
        const post = pagePosts[idx];
        const digit = KEY_DIGITS[idx];
        if (post) {
          const ext = fmtExt(idx + 1);
          inner = `<a class="key-hit key-post"
            href="/posts/${escapeHtml(post.slug)}/"
            data-key-idx="${idx}"
            data-slot="${idx}"
            data-ext="${ext}"
            data-title="${escapeHtml(post.title)}"
            data-date="${escapeHtml(post.date)}"
            data-summary="${escapeHtml(post.summary)}"
            style="left:${cx}%;top:${cy}%;--pdx:${dx}cqw;--pdy:${dy}cqh"
            aria-label="拨打 ${ext} 号分机：${escapeHtml(post.title)}">
            <span class="key-legend" aria-hidden="true">
              <span class="legend-num">${digit}</span>
              <span class="legend-dot"></span>
            </span>
          </a>`;
        } else {
          inner = `<button class="key-hit key-vacant" type="button" data-key-idx="${idx}" data-slot="${idx}" data-vacant="true"
            style="left:${cx}%;top:${cy}%;--pdx:${dx}cqw;--pdy:${dy}cqh"
            aria-label="空号分机 ${digit}">
            <span class="key-legend legend-vacant" aria-hidden="true">
              <span class="legend-num">${digit}</span>
              <span class="legend-sub">${KEY_SUBS[idx]}</span>
            </span>
          </button>`;
        }
      } else if (idx === 9) {
        inner = `<button class="key-hit key-service" type="button" data-key-idx="9" data-action="redial"
          style="left:${cx}%;top:${cy}%;--pdx:${dx}cqw;--pdy:${dy}cqh"
          aria-label="重拨上次阅读的文章">
          <span class="key-legend legend-service" aria-hidden="true">
            <span class="legend-num">*</span>
            <span class="legend-sub">LAST</span>
          </span>
        </button>`;
      } else if (idx === 10) {
        inner = `<a class="key-hit key-service" href="/about/" data-key-idx="10" data-ext="00" data-title="关于"
          style="left:${cx}%;top:${cy}%;--pdx:${dx}cqw;--pdy:${dy}cqh"
          aria-label="拨打 0 号前台：关于">
          <span class="key-legend legend-service" aria-hidden="true">
            <span class="legend-num">0</span>
            <span class="legend-sub">DESK</span>
          </span>
        </a>`;
      } else {
        inner = `<a class="key-hit key-service" href="/feed.xml" data-key-idx="11" data-ext="rss"
          style="left:${cx}%;top:${cy}%;--pdx:${dx}cqw;--pdy:${dy}cqh"
          aria-label="订阅 RSS">
          <span class="key-legend legend-service" aria-hidden="true">
            <span class="legend-num">#</span>
            <span class="legend-sub">RSS</span>
          </span>
        </a>`;
      }

      return `<div class="key-slot" data-slot-wrap="${idx}">
        <span class="key-down-patch" data-patch-idx="${idx}" aria-hidden="true"
          style="left:${p.left}%;top:${p.top}%;width:${p.width}%;height:${p.height}%;background-position:${bgPosX}% ${bgPosY}%"></span>
        ${inner}
      </div>`;
    })
    .join('\n      ');

  return `<div class="keypad-layer keypad-${viewName}" aria-label="实体拨号按键">${keysHtml}</div>`;
}

// ---------- build ----------
function rmrf(dir) {
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
}

function build() {
  rmrf(OUT);
  fs.mkdirSync(OUT, { recursive: true });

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

  const allTags = [];
  for (const p of posts) {
    for (const t of p.tags) {
      if (!allTags.includes(t)) allTags.push(t);
    }
  }

  const metrics = loadPhoneMetrics();
  if (!metrics) throw new Error('Missing assets/phone/layout-metrics.json. Run scripts/pack_phone_assets.py first.');

  const dv = metrics.views.desktop;
  const mv = metrics.views.mobile;
  const edgeLight = metrics.edge_bg?.light || '#e8ebee';
  const edgeDark = metrics.edge_bg?.dark || '#25282d';
  const cardW = metrics.card_logic_w || 720;
  const cardH = metrics.card_logic_h || 480;
  const cardMatrix = `matrix3d(${dv.card_matrix3d.join(',')})`;

  const pagePosts = posts.slice(0, PAGE_SIZE);
  const totalPages = Math.max(1, Math.ceil(posts.length / PAGE_SIZE));

  const extraHead = `<style>
  :root { --phone-edge-light: ${edgeLight}; --phone-edge-dark: ${edgeDark}; }
</style>
<noscript><style>#theme-toggle, .bedside-lamp { display: none }</style></noscript>
`;

  const tagFilter = allTags.length >= 2
    ? `<label class="tag-filter" hidden>
        <select id="tag-filter" aria-label="按标签筛选文章" aria-controls="ledger-list">
          <option value="">全部标签</option>
          ${allTags.map(t => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join('\n          ')}
        </select>
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="m4 6 4 4 4-4"/>
        </svg>
      </label>`
    : '';

  const postsMetaForClient = posts.map((p) => ({
    slug: p.slug,
    date: p.date,
    title: p.title,
    tags: p.tags,
  }));

  const aboutFile = path.join(ROOT, 'about.md');
  const aboutText = fs.existsSync(aboutFile) ? fs.readFileSync(aboutFile, 'utf8') : '';
  const intro = aboutText.trim().split(/\r?\n\s*\r?\n/).find(p => p !== `你好，我是 ${SITE.author}。` && !p.startsWith('#'));
  const owner = new URL(SITE.url).hostname.match(/^([\w-]+)\.github\.io$/i)?.[1];
  const indexBody = `<section class="profile" aria-labelledby="profile-name">
  <div class="profile-head">
    <h1 id="profile-name">${escapeHtml(SITE.author)}</h1>
    ${themeToggle}
  </div>
  <p>${intro ? inline(intro) : ''}${intro !== SITE.description ? `<span>${escapeHtml(SITE.description)}</span>` : ''}</p>
  <nav class="profile-links" aria-label="个人链接">
    ${owner ? `<a href="https://github.com/${owner}" rel="me">
      <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
        <path d="M8 0a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.39v-1.49c-2.23.48-2.7-1.07-2.7-1.07-.36-.92-.89-1.17-.89-1.17-.73-.5.05-.49.05-.49.81.06 1.23.83 1.23.83.72 1.22 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.65-.89-3.65-3.96 0-.87.31-1.59.82-2.15-.08-.2-.35-1.02.08-2.12 0 0 .67-.21 2.2.82a7.65 7.65 0 0 1 4 0c1.53-1.03 2.2-.82 2.2-.82.43 1.1.16 1.92.08 2.12.51.56.82 1.28.82 2.15 0 3.08-1.88 3.75-3.66 3.95.29.25.54.74.54 1.49v2.32c0 .22.15.47.55.39A8 8 0 0 0 8 0Z"/>
      </svg>GitHub</a>` : ''}
    ${SITE.nav.filter(n => n.href !== '/').map(n => `<a href="${escapeHtml(n.href)}">${escapeHtml(n.label)}</a>`).join('')}
    <a href="/feed.xml">${ICONS.rss}RSS</a>
  </nav>
</section>

<section class="desk-ledger" aria-labelledby="article-heading">
  <div class="ledger-head">
    <h2 id="article-heading">文章</h2>
    ${tagFilter}
  </div>
  <p class="visually-hidden" id="list-status" role="status"></p>
  <ul class="ledger-list" id="ledger-list" role="list">
    ${articleList(posts)}
  </ul>
  <div class="group-pager ledger-pager" hidden>
    <button class="pager-btn" type="button" data-page-dir="-1" data-shortcut="[">上一组</button>
    <span class="pager-info">第 1 / ${totalPages} 组</span>
    <button class="pager-btn" type="button" data-page-dir="1" data-shortcut="]">下一组</button>
  </div>
</section>

<footer class="home-footer">
  <span class="footer-copy">© ${new Date().getFullYear()} ${escapeHtml(SITE.author)}</span>
  <aside class="phone-scene" aria-labelledby="phone-heading" hidden>
  <div class="phone-tools">
    <button id="phone-toggle" type="button" aria-expanded="false" aria-controls="phone-panel" title="拨号阅读">
      <span>拨号阅读</span>
    </button>
    ${soundToggle}
  </div>
  <div id="phone-panel" inert>
  <figure class="plate">
    <figcaption class="visually-hidden" id="phone-heading">分机直拨</figcaption>
    <div class="phone-frame">
      ${telephoneFigure(KEY_DIGITS)}
      <div class="phone-stage" id="phone-stage" style="--stage-scale:0.75">
        <picture class="stage-bg stage-bg-desktop theme-light-only" aria-hidden="true">
          <img loading="lazy" src="/phone/phone-desktop-light.webp" alt="" width="${dv.res_w}" height="${dv.res_h}" decoding="async" fetchpriority="low">
        </picture>
        <picture class="stage-bg stage-bg-desktop theme-dark-only" aria-hidden="true">
          <img loading="lazy" src="/phone/phone-desktop-dark.webp" alt="" width="${dv.res_w}" height="${dv.res_h}" decoding="async" fetchpriority="low">
        </picture>
        <picture class="stage-bg stage-bg-mobile theme-light-only" aria-hidden="true">
          <img loading="lazy" src="/phone/phone-mobile-light.webp" alt="" width="${mv.res_w}" height="${mv.res_h}" decoding="async" fetchpriority="low">
        </picture>
        <picture class="stage-bg stage-bg-mobile theme-dark-only" aria-hidden="true">
          <img loading="lazy" src="/phone/phone-mobile-dark.webp" alt="" width="${mv.res_w}" height="${mv.res_h}" decoding="async" fetchpriority="low">
        </picture>

        <img class="stage-lifted stage-view-desktop theme-light-only" loading="lazy" src="/phone/phone-desktop-lifted-light.webp" alt="" width="${dv.res_w}" height="${dv.res_h}" aria-hidden="true">
        <img class="stage-lifted stage-view-desktop theme-dark-only" loading="lazy" src="/phone/phone-desktop-lifted-dark.webp" alt="" width="${dv.res_w}" height="${dv.res_h}" aria-hidden="true">
        <img class="stage-lifted stage-view-mobile theme-light-only" loading="lazy" src="/phone/phone-mobile-lifted-light.webp" alt="" width="${mv.res_w}" height="${mv.res_h}" aria-hidden="true">
        <img class="stage-lifted stage-view-mobile theme-dark-only" loading="lazy" src="/phone/phone-mobile-lifted-dark.webp" alt="" width="${mv.res_w}" height="${mv.res_h}" aria-hidden="true">

        <img class="stage-lamp stage-view-desktop theme-light-only" loading="lazy" src="/phone/lamp-desktop-light.webp" alt="" aria-hidden="true"
          style="left:${dv.lamp_pct.left}%;top:${dv.lamp_pct.top}%;width:${dv.lamp_pct.width}%;height:${dv.lamp_pct.height}%">
        <img class="stage-lamp stage-view-desktop theme-dark-only" loading="lazy" src="/phone/lamp-desktop-dark.webp" alt="" aria-hidden="true"
          style="left:${dv.lamp_pct.left}%;top:${dv.lamp_pct.top}%;width:${dv.lamp_pct.width}%;height:${dv.lamp_pct.height}%">
        <img class="stage-lamp stage-view-mobile theme-light-only" loading="lazy" src="/phone/lamp-mobile-light.webp" alt="" aria-hidden="true"
          style="left:${mv.lamp_pct.left}%;top:${mv.lamp_pct.top}%;width:${mv.lamp_pct.width}%;height:${mv.lamp_pct.height}%">
        <img class="stage-lamp stage-view-mobile theme-dark-only" loading="lazy" src="/phone/lamp-mobile-dark.webp" alt="" aria-hidden="true"
          style="left:${mv.lamp_pct.left}%;top:${mv.lamp_pct.top}%;width:${mv.lamp_pct.width}%;height:${mv.lamp_pct.height}%">

        <div class="receiver-travel" aria-hidden="true"></div>
        <div class="cord" aria-hidden="true"></div>
        <div class="light-pool" aria-hidden="true"></div>
        <div class="desk-shadow" aria-hidden="true"></div>
        <button type="button" id="handset" aria-label="提起听筒" title="提起听筒"></button>
        <button type="button" id="message-lamp" aria-label="查看未读文章数"></button>
        <div class="number-window" aria-hidden="true"><span>EXT</span><b>––</b></div>

        <div class="faceplate-card" aria-label="印刷分机索引卡"
          style="width:${cardW}px;height:${cardH}px;transform:scale(var(--stage-scale)) ${cardMatrix}">
          <div class="card-wing card-wing-left">
            <div class="card-wing-head">
              <span class="lamp-note"><span class="lamp-dot" aria-hidden="true"></span><span>红灯示新 · 按键直拨</span></span>
            </div>
            <div class="card-entry-list" id="card-left-list">
              ${pagePosts
                .slice(0, 5)
                .map((p, i) => {
                  const ext = fmtExt(i + 1);
                  return `<a class="card-entry" href="/posts/${escapeHtml(p.slug)}/" data-pair-slot="${i}" data-ext="${ext}" data-title="${escapeHtml(p.title)}">
                <span class="entry-num">${ext}</span>
                <span class="entry-body"><span class="entry-title">${escapeHtml(p.title)}</span><span class="entry-hint">按 ${i + 1} 拨号</span></span>
              </a>`;
                })
                .join('\n          ')}
            </div>
          </div>
          <div class="card-center-gap">
            <div class="card-nameplate" id="card-nameplate-text">HAMMER · SUITE</div>
          </div>
          <div class="card-wing card-wing-right" id="card-right-wing">
            <div class="card-brand">
              <div class="card-brand-title">${escapeHtml(SITE.title)}</div>
              <div class="card-brand-desc">${escapeHtml(SITE.description)}</div>
            </div>
            <div class="card-service-list">
              <a class="card-service" href="/about/" data-pair-key="10" data-ext="00" data-title="关于"><span class="svc-key">0</span><span class="svc-label">前台 · 关于</span></a>
              <button class="card-service" type="button" data-action="redial" data-pair-key="9"><span class="svc-key">*</span><span class="svc-label">重拨 · 最近阅读</span></button>
              <a class="card-service" href="/feed.xml" data-pair-key="11"><span class="svc-key">#</span><span class="svc-label">RSS 订阅</span></a>
            </div>
          </div>
        </div>

        ${buildKeypadLayerHtml('desktop', dv, pagePosts)}
        ${buildKeypadLayerHtml('mobile', mv, pagePosts)}
      </div>
    </div>
    <div class="plate-footer">
      <div class="line-info">
        <div id="line-status" role="status" aria-atomic="true"></div>
        <span class="message-count"><span class="lamp-dot" aria-hidden="true"></span><span></span></span>
      </div>
      <div class="plate-actions">
        <button type="button" id="take-apart" aria-pressed="false">拆解</button>
        <button type="button" id="show-photo" aria-pressed="false">实景</button>
        <button type="button" id="show-keys" aria-expanded="false" aria-controls="phone-keys">按键说明</button>
        <button type="button" id="enlarge-phone" aria-label="放大电话" title="放大电话" aria-haspopup="dialog" aria-controls="phone-dialog" aria-expanded="false" hidden>
          <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M3 8V3h5m4 0h5v5m0 4v5h-5m-4 0H3v-5"/>
          </svg>
        </button>
      </div>
    </div>
  </figure>
  <div id="phone-keys" hidden>
    <p>按文章旁的数字拨号。再按听筒或 Esc 挂断。</p>
    <div class="phone-services">
      <a class="phone-service" data-pair-key="10" href="/about/" data-ext="00" data-title="关于"><span class="svc-key">0</span><span>关于</span></a>
      <button class="phone-service" data-pair-key="9" type="button" data-action="redial"><span class="svc-key">*</span><span>重拨</span></button>
      <a class="phone-service" data-pair-key="11" href="/feed.xml"><span class="svc-key">#</span><span>RSS</span></a>
    </div>
    <label><input type="checkbox" id="enable-shortcuts" checked>启用键盘快捷键</label>
    <button type="button" id="show-card" aria-haspopup="dialog" aria-controls="phone-dialog" aria-expanded="false">查看分机卡</button>
  </div>
  </div>
  <dialog id="phone-dialog" aria-label="放大电话" aria-modal="true">
    <button type="button" id="close-phone" aria-label="收起电话" autofocus>
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
        <path d="m4 4 12 12M4 16 16 4"/>
      </svg>
    </button>
    <div class="zoom-surface"></div>
  </dialog>
  </aside>
</footer>`;

  fs.writeFileSync(
    path.join(OUT, 'index.html'),
    layout({
      title: '',
      description: SITE.description,
      body: indexBody,
      url: '/',
      pageClass: 'page-home',
      extraHead,
      extraScript: `<script>
  document.querySelector('.bedside-lamp').addEventListener('click', window.__toggleBlogTheme);
</script>
<script id="posts-data" type="application/json">${JSON.stringify(postsMetaForClient).replace(/</g, '\\u003c')}</script>
<script id="phone-config" type="application/json">${JSON.stringify({
        pageSize: PAGE_SIZE, digits: KEY_DIGITS, subs: KEY_SUBS, renderWidth: dv.res_w,
      })}</script>\n`,
    })
  );

  // posts
  for (let idx = 0; idx < posts.length; idx++) {
    const p = posts[idx];
    const ext = fmtExt(idx + 1);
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
    <span class="post-nav-label">${ICONS.arrowLeft}<span>较新一篇 · EXT ${fmtExt(idx)}</span></span>
    <span class="post-nav-title">${escapeHtml(newer.title)}</span>
  </a>`
      : '<span></span>'
  }
  ${
    older
      ? `<a class="post-nav-link post-nav-next" href="/posts/${older.slug}/">
    <span class="post-nav-label"><span>较早一篇 · EXT ${fmtExt(idx + 2)}</span>${ICONS.arrowRight}</span>
    <span class="post-nav-title">${escapeHtml(older.title)}</span>
  </a>`
      : '<span></span>'
  }
</nav>`
        : '';

    const hasToc = p.headings.length > 0;
    const firstLevel = Math.min(...p.headings.map(h => h.level));
    const toc = hasToc ? `<nav id="post-toc" aria-label="文章目录">
  <strong>目录</strong>
  ${p.headings.map(({id, label, level}) =>
    `<a href="#${id}" style="--depth:${level - firstLevel}">${label}</a>`).join('\n  ')}
</nav>` : '';
    const body = `${toc}
<div class="reading-column">
<article class="post" data-slug="${escapeHtml(p.slug)}">
  <header class="post-header">
    <h1>${escapeHtml(p.title)}</h1>
    <div class="post-meta">
      <span class="ext-chip">EXT ${ext}</span>
      <span class="meta-dot" aria-hidden="true">·</span>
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
</div>`;
    fs.writeFileSync(
      path.join(dir, 'index.html'),
      layout({ title: p.title, description: p.summary, body, url: `/posts/${p.slug}/`, pageClass: 'page-post', hasToc,
        extraScript: hasToc ? '<script type="module" src="/contents.js"></script>\n' : '' })
    );
  }

  // about
  if (fs.existsSync(aboutFile)) {
    const dir = path.join(OUT, 'about');
    fs.mkdirSync(dir, { recursive: true });
    const body = `<article class="post page-about-article">
  <header class="post-header">
    <h1>关于</h1>
    <div class="post-meta">
      <span class="ext-chip">EXT 00</span>
      <span class="meta-dot" aria-hidden="true">·</span>
      <span>总机前台</span>
    </div>
  </header>
  <div class="post-content">
${markdown(aboutText)}
  </div>
</article>
<p class="back-link"><a href="/">${ICONS.arrowLeft}<span>返回首页总机</span></a></p>`;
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
  <p class="not-found-text">您拨打的分机为空号，该页面可能已移动或尚未入住。</p>
  <a class="not-found-btn" href="/">${ICONS.arrowLeft}<span>返回首页总机</span></a>
</section>`,
      url: '/404.html',
      pageClass: 'page-404',
    })
  );

  fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
  console.log(`built ${posts.length} post(s) -> ${OUT}`);
}

build();
