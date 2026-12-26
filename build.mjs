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

const PAGE_SIZE = 9;
const KEY_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
const KEY_SUBS = ['', 'ABC', 'DEF', 'GHI', 'JKL', 'MNO', 'PQRS', 'TUV', 'WXYZ', 'LAMP', 'DESK', 'RSS'];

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
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#c9c0ac"/><rect x="4" y="4" width="24" height="24" rx="2" fill="#e2dac9"/><rect x="8" y="8" width="5" height="5" rx="1" fill="#c84004"/><rect x="19" y="8" width="5" height="5" rx="1" fill="#23262b"/><rect x="8" y="19" width="5" height="5" rx="1" fill="#23262b"/><rect x="19" y="19" width="5" height="5" rx="1" fill="#23262b"/></svg>'
  );

// ---------- tiny markdown ----------
const escapeHtml = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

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

const fmtDate = (d) => d;
const fmtExt = (n) => String(n).padStart(2, '0');

function loadPhoneMetrics() {
  const metricsPath = path.join(ASSETS, 'phone', 'layout-metrics.json');
  if (fs.existsSync(metricsPath)) {
    return JSON.parse(fs.readFileSync(metricsPath, 'utf8'));
  }
  return null;
}

// ---------- layout ----------
function layout({ title, description, body, url, pageClass = '', extraHead = '', extraScript = '' }) {
  const fullTitle = title ? `${title} · ${SITE.title}` : SITE.title;
  const desc = description || SITE.description;
  const isPost = pageClass.includes('page-post');
  const isHome = pageClass.includes('page-home');
  const navHtml = SITE.nav
    .map((n) => {
      const active = n.href === '/' ? url === '/' || url.startsWith('/posts/') : url === n.href;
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
<meta name="theme-color" content="#b5b2aa" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#121316" media="(prefers-color-scheme: dark)">
<meta property="og:title" content="${escapeHtml(fullTitle)}">
<meta property="og:description" content="${escapeHtml(desc)}">
<meta property="og:type" content="${isPost ? 'article' : 'website'}">
<meta property="og:url" content="${SITE.url}${url}">
<link rel="icon" type="image/svg+xml" href="${FAVICON_URI}">
<link rel="canonical" href="${SITE.url}${url}">
<link rel="alternate" type="application/rss+xml" title="${escapeHtml(SITE.title)}" href="/feed.xml">
<link rel="stylesheet" href="/style.css">
${extraHead}<script>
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
${
  isHome
    ? `<div class="dial-curtain" id="dial-curtain" aria-hidden="true">
  <div class="curtain-bar curtain-bar-top"></div>
  <div class="curtain-bar curtain-bar-bot"></div>
  <div class="curtain-card">
    <div class="curtain-ext" id="curtain-ext">EXT 01</div>
    <div class="curtain-rule" aria-hidden="true"></div>
    <div class="curtain-title" id="curtain-title"></div>
    <div class="curtain-sub">正在转接正文</div>
  </div>
</div>`
    : ''
}
<script>
  (function () {
    // 1. Theme toggle synced across header & phone * key
    var headerToggle = document.getElementById('theme-toggle');
    function syncThemeLabels(theme) {
      var next = theme === 'dark' ? '切换至白昼模式' : '切换至夜灯模式';
      if (headerToggle) {
        headerToggle.setAttribute('aria-label', next);
        headerToggle.setAttribute('title', next);
      }
      var lampBtns = document.querySelectorAll('[data-action="toggle-theme"]');
      lampBtns.forEach(function (btn) {
        btn.setAttribute('aria-label', next);
        var stateEl = btn.querySelector('.lamp-state-text');
        if (stateEl) stateEl.textContent = theme === 'dark' ? '夜灯 · 切亮' : '日光 · 切暗';
      });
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
        const isFirst = idx === 0 && !!post;
        const digit = KEY_DIGITS[idx];
        if (post) {
          const ext = fmtExt(idx + 1);
          inner = `<a class="key-hit key-post${isFirst ? ' is-accent' : ''}"
            href="/posts/${escapeHtml(post.slug)}/"
            data-key-idx="${idx}"
            data-slot="${idx}"
            data-ext="${ext}"
            data-title="${escapeHtml(post.title)}"
            data-date="${escapeHtml(post.date)}"
            data-summary="${escapeHtml(post.summary)}"
            style="left:${cx}%;top:${cy}%;--pdx:${dx}cqw;--pdy:${dy}cqh"
            aria-label="拨打 ${ext} 号分机：${escapeHtml(post.title)}">
            <span class="key-legend${isFirst ? ' legend-accent' : ''}" aria-hidden="true">
              <span class="legend-num">${digit}</span>
              ${isFirst ? '<span class="legend-dot"></span>' : ''}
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
        inner = `<button class="key-hit key-service" type="button" data-key-idx="9" data-action="toggle-theme"
          style="left:${cx}%;top:${cy}%;--pdx:${dx}cqw;--pdy:${dy}cqh"
          aria-label="切换房间灯光模式">
          <span class="key-legend legend-service" aria-hidden="true">
            <span class="legend-num">*</span>
            <span class="legend-sub">LAMP</span>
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
        inner = `<a class="key-hit key-service" href="/feed.xml" data-key-idx="11" data-ext="rss" data-direct="true"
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

function buildHomepageScript(postsData) {
  const safeJson = JSON.stringify(postsData).replace(/</g, '\\u003c');
  return `<script id="posts-data" type="application/json">${safeJson}</script>
<script>
(function () {
  var stage = document.getElementById('phone-stage');
  if (!stage) return;

  var PAGE_SIZE = ${PAGE_SIZE};
  var KEY_SUBS = ${JSON.stringify(KEY_SUBS)};
  var KEY_DIGITS = ${JSON.stringify(KEY_DIGITS)};
  var DATA_EL = document.getElementById('posts-data');
  var nameplateEl = document.getElementById('card-nameplate-text');
  var curtain = document.getElementById('dial-curtain');
  var curtainExt = document.getElementById('curtain-ext');
  var curtainTitle = document.getElementById('curtain-title');

  var currentTag = '';
  var currentPage = 0;
  var dialing = false;
  var navTimer = null;
  var liftTimer = null;
  var defaultNameplate = 'HAMMER · SUITE';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function fmtExt(n) { return String(n).padStart(2, '0'); }
  function reducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  function loadPosts() {
    try { return JSON.parse(DATA_EL.textContent || '[]'); } catch (e) { return []; }
  }

  // Keep desktop perspective card matrix3d scaled exactly to live stage pixel width
  function updateStageScale() {
    var w = stage.clientWidth || 1920;
    stage.style.setProperty('--stage-scale', (w / 1920).toFixed(6));
  }
  updateStageScale();
  if (typeof ResizeObserver !== 'undefined') {
    var ro = new ResizeObserver(updateStageScale);
    ro.observe(stage);
  }
  window.addEventListener('resize', updateStageScale, { passive: true });

  // Subtle mechanical key click + soft DTMF tone (user-gesture only)
  function playTone(idx) {
    if (reducedMotion()) return;
    try {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      var ctx = new AudioCtx();
      var now = ctx.currentTime;
      var bufLen = Math.floor(ctx.sampleRate * 0.018);
      var buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < bufLen; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.24));
      var src = ctx.createBufferSource();
      src.buffer = buf;
      var bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1850, now);
      var cg = ctx.createGain();
      cg.gain.setValueAtTime(0.06, now);
      src.connect(bp); bp.connect(cg); cg.connect(ctx.destination);
      src.start(now);

      var rows = [697, 770, 852, 941], cols = [1209, 1336, 1477];
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.025, now + 0.028);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      g.connect(ctx.destination);
      [rows[idx % 4], cols[idx % 3]].forEach(function (f) {
        var o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(f, now + 0.012);
        o.connect(g);
        o.start(now + 0.012);
        o.stop(now + 0.15);
      });
      setTimeout(function () { if (ctx.close) ctx.close().catch(function () {}); }, 260);
    } catch (e) {}
  }

  function setActivePair(slotIdx, on) {
    stage.querySelectorAll('[data-slot="' + slotIdx + '"], [data-pair-slot="' + slotIdx + '"]').forEach(function (el) {
      el.classList.toggle('is-paired', on);
    });
    stage.querySelectorAll('[data-patch-idx="' + slotIdx + '"]').forEach(function (el) {
      el.classList.toggle('is-pair-hover', on);
    });
    if (nameplateEl && !dialing) {
      if (on) {
        var key = stage.querySelector('.keypad-desktop [data-slot="' + slotIdx + '"]');
        if (key && key.dataset.ext) {
          nameplateEl.textContent = 'EXT ' + key.dataset.ext + ' · ' + (key.dataset.date || '');
          return;
        }
      }
      nameplateEl.textContent = defaultNameplate;
    }
  }

  function setPressedKey(idx, on) {
    stage.querySelectorAll('[data-key-idx="' + idx + '"]').forEach(function (el) {
      el.classList.toggle('is-pressed', on);
    });
    stage.querySelectorAll('[data-patch-idx="' + idx + '"]').forEach(function (el) {
      el.classList.toggle('is-down', on);
    });
  }

  function resetDial() {
    if (navTimer) { clearTimeout(navTimer); navTimer = null; }
    if (liftTimer) { clearTimeout(liftTimer); liftTimer = null; }
    dialing = false;
    stage.classList.remove('is-dialing');
    stage.querySelectorAll('.is-pressed, .is-down, .is-paired, .is-pair-hover').forEach(function (el) {
      el.classList.remove('is-pressed', 'is-down', 'is-paired', 'is-pair-hover');
    });
    if (curtain) {
      curtain.classList.remove('is-open');
      curtain.setAttribute('aria-hidden', 'true');
    }
    if (nameplateEl) nameplateEl.textContent = defaultNameplate;
  }
  window.addEventListener('pageshow', resetDial);

  function startDial(href, ext, title, keyIdx) {
    if (!href) return;
    if (reducedMotion()) {
      window.location.href = href;
      return;
    }
    if (dialing) return;
    dialing = true;
    playTone(keyIdx);
    setPressedKey(keyIdx, true);
    stage.classList.add('is-dialing');
    if (nameplateEl) nameplateEl.textContent = 'DIALING ' + ext;

    liftTimer = setTimeout(function () {
      if (!dialing) return;
      if (curtainExt) curtainExt.textContent = 'EXT ' + ext;
      if (curtainTitle) curtainTitle.textContent = title || '';
      if (curtain) {
        curtain.classList.add('is-open');
        curtain.setAttribute('aria-hidden', 'false');
      }
    }, 200);

    navTimer = setTimeout(function () {
      window.location.href = href;
    }, 640);
  }

  function renderAll() {
    var allPosts = loadPosts();
    var filtered = currentTag
      ? allPosts.filter(function (p) { return (p.tags || []).indexOf(currentTag) !== -1; })
      : allPosts;

    var totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (currentPage >= totalPages) currentPage = totalPages - 1;
    if (currentPage < 0) currentPage = 0;

    var start = currentPage * PAGE_SIZE;
    var pagePosts = filtered.slice(start, start + PAGE_SIZE);
    defaultNameplate = totalPages > 1 ? 'GROUP ' + (currentPage + 1) + ' / ' + totalPages : 'HAMMER · SUITE';
    if (nameplateEl && !dialing) nameplateEl.textContent = defaultNameplate;

    // 1. Update physical keypad slots 0..8 on BOTH desktop & mobile views
    ['desktop', 'mobile'].forEach(function (view) {
      var layer = stage.querySelector('.keypad-' + view);
      if (!layer) return;
      for (var i = 0; i < 9; i++) {
        var wrap = layer.querySelector('[data-slot-wrap="' + i + '"]');
        if (!wrap) continue;
        var oldHit = wrap.querySelector('.key-hit');
        var styleStr = oldHit ? oldHit.getAttribute('style') : '';
        var post = pagePosts[i];
        var digit = KEY_DIGITS[i];
        var isFirst = i === 0 && !!post;
        var elHtml = '';
        if (post) {
          var ext = fmtExt(start + i + 1);
          elHtml = '<a class="key-hit key-post' + (isFirst ? ' is-accent' : '') + '"'
            + ' href="/posts/' + esc(post.slug) + '/"'
            + ' data-key-idx="' + i + '" data-slot="' + i + '" data-ext="' + ext + '"'
            + ' data-title="' + esc(post.title) + '" data-date="' + esc(post.date) + '"'
            + ' data-summary="' + esc(post.summary || '') + '"'
            + ' style="' + esc(styleStr) + '"'
            + ' aria-label="拨打 ' + ext + ' 号分机：' + esc(post.title) + '">'
            + '<span class="key-legend' + (isFirst ? ' legend-accent' : '') + '" aria-hidden="true">'
            + '<span class="legend-num">' + digit + '</span>'
            + (isFirst ? '<span class="legend-dot"></span>' : '')
            + '</span></a>';
        } else {
          elHtml = '<button class="key-hit key-vacant" type="button"'
            + ' data-key-idx="' + i + '" data-slot="' + i + '" data-vacant="true"'
            + ' style="' + esc(styleStr) + '"'
            + ' aria-label="空号分机 ' + digit + '">'
            + '<span class="key-legend legend-vacant" aria-hidden="true">'
            + '<span class="legend-num">' + digit + '</span>'
            + '<span class="legend-sub">' + KEY_SUBS[i] + '</span>'
            + '</span></button>';
        }
        if (oldHit) oldHit.outerHTML = elHtml;
      }
    });

    // 2. Desktop perspective printed paper card wings
    var leftList = document.getElementById('card-left-list');
    var rightWing = document.getElementById('card-right-wing');
    if (leftList) {
      var leftPosts = pagePosts.slice(0, 5);
      leftList.innerHTML = leftPosts.length
        ? leftPosts.map(function (p, i) {
            var ext = fmtExt(start + i + 1);
            var isFirst = i === 0;
            return '<a class="card-entry' + (isFirst ? ' is-accent' : '') + '"'
              + ' href="/posts/' + esc(p.slug) + '/"'
              + ' data-pair-slot="' + i + '" data-ext="' + ext + '" data-title="' + esc(p.title) + '">'
              + '<span class="entry-num">' + ext + '</span>'
              + '<span class="entry-body"><span class="entry-title">' + esc(p.title) + '</span>'
              + '<span class="entry-hint">按 ' + (i + 1) + ' 拨号</span></span></a>';
          }).join('')
        : '<p class="card-empty">当前筛选暂无文章</p>';
    }
    if (rightWing) {
      var rightPosts = pagePosts.slice(5, 9);
      if (rightPosts.length) {
        rightWing.innerHTML = '<div class="card-wing-head"><span>分机 06–' + fmtExt(start + pagePosts.length) + '</span></div>'
          + '<div class="card-entry-list">' + rightPosts.map(function (p, j) {
            var i = j + 5;
            var ext = fmtExt(start + i + 1);
            return '<a class="card-entry" href="/posts/' + esc(p.slug) + '/"'
              + ' data-pair-slot="' + i + '" data-ext="' + ext + '" data-title="' + esc(p.title) + '">'
              + '<span class="entry-num">' + ext + '</span>'
              + '<span class="entry-body"><span class="entry-title">' + esc(p.title) + '</span>'
              + '<span class="entry-hint">按 ' + (i + 1) + ' 拨号</span></span></a>';
          }).join('') + '</div>';
      } else {
        var isDark = document.documentElement.dataset.theme === 'dark';
        rightWing.innerHTML = '<div class="card-brand">'
          + '<div class="card-brand-title">${escapeHtml(SITE.title)}</div>'
          + '<div class="card-brand-desc">${escapeHtml(SITE.description)}</div>'
          + '</div>'
          + '<div class="card-service-list">'
          + '<a class="card-service" href="/about/" data-pair-key="10" data-ext="00" data-title="关于">'
          + '<span class="svc-key">0</span><span class="svc-label">前台 · 关于</span></a>'
          + '<button class="card-service" type="button" data-action="toggle-theme" data-pair-key="9">'
          + '<span class="svc-key">*</span><span class="svc-label lamp-state-text">' + (isDark ? '夜灯 · 切亮' : '日光 · 切暗') + '</span></button>'
          + '<a class="card-service" href="/feed.xml" data-pair-key="11">'
          + '<span class="svc-key">#</span><span class="svc-label">RSS 订阅</span></a>'
          + '</div>';
      }
    }

    // 3. Mobile paired paper room-card directory
    var mobileList = document.getElementById('mobile-post-list');
    if (mobileList) {
      mobileList.innerHTML = pagePosts.length
        ? pagePosts.map(function (p, i) {
            var ext = fmtExt(start + i + 1);
            var isFirst = i === 0;
            return '<a class="mob-entry' + (isFirst ? ' is-accent' : '') + '"'
              + ' href="/posts/' + esc(p.slug) + '/"'
              + ' data-pair-slot="' + i + '" data-ext="' + ext + '" data-title="' + esc(p.title) + '">'
              + '<span class="mob-badge">' + (i + 1) + '</span>'
              + '<span class="mob-copy">'
              + '<span class="mob-title">' + esc(p.title) + '</span>'
              + '<span class="mob-meta">分机 ' + ext + ' · ' + esc(p.date) + '</span>'
              + '</span>'
              + '<span class="mob-arrow" aria-hidden="true">→</span></a>';
          }).join('')
        : '<p class="mob-empty">当前筛选暂无文章</p>';
    }

    // 4. Below-the-phone ledger archive list
    var ledgerList = document.getElementById('ledger-list');
    if (ledgerList) {
      ledgerList.innerHTML = pagePosts.map(function (p, i) {
        var ext = fmtExt(start + i + 1);
        var tagsHtml = (p.tags || []).map(function (t) { return '<span class="ledger-tag">' + esc(t) + '</span>'; }).join('');
        return '<li class="ledger-item"><a class="ledger-link" href="/posts/' + esc(p.slug) + '/"'
          + ' data-pair-slot="' + i + '" data-ext="' + ext + '" data-title="' + esc(p.title) + '">'
          + '<span class="ledger-ext">EXT ' + ext + '</span>'
          + '<span class="ledger-main">'
          + '<span class="ledger-title">' + esc(p.title) + '</span>'
          + (p.summary ? '<span class="ledger-summary">' + esc(p.summary) + '</span>' : '')
          + '</span>'
          + '<span class="ledger-meta"><time datetime="' + esc(p.date) + '">' + esc(p.date) + '</time>'
          + '<span>' + (p.readingTime || 1) + ' 分钟</span>' + tagsHtml + '</span></a></li>';
      }).join('');
    }

    // 5. Pagination bars (mobile + ledger) — hidden automatically when totalPages === 1
    var pagers = document.querySelectorAll('.group-pager');
    pagers.forEach(function (pager) {
      pager.hidden = totalPages <= 1;
      var info = pager.querySelector('.pager-info');
      var prev = pager.querySelector('[data-page-dir="-1"]');
      var next = pager.querySelector('[data-page-dir="1"]');
      if (info) info.textContent = '第 ' + (currentPage + 1) + ' / ' + totalPages + ' 组';
      if (prev) prev.disabled = currentPage <= 0;
      if (next) next.disabled = currentPage >= totalPages - 1;
    });

    // 6. Sync filter tabs active state
    document.querySelectorAll('.filter-tab').forEach(function (btn) {
      btn.setAttribute('aria-pressed', (btn.dataset.tag || '') === currentTag ? 'true' : 'false');
    });

    // 7. Re-sync lamp label state after dynamic re-render
    var isNowDark = document.documentElement.dataset.theme === 'dark';
    document.querySelectorAll('[data-action="toggle-theme"] .lamp-state-text').forEach(function (el) {
      el.textContent = isNowDark ? '夜灯 · 切亮' : '日光 · 切暗';
    });
  }

  // Event delegation (clean, survives dynamic paging/filtering!)
  document.addEventListener('pointerover', function (e) {
    var slotEl = e.target.closest('[data-slot], [data-pair-slot]');
    if (slotEl) setActivePair(slotEl.dataset.slot || slotEl.dataset.pairSlot, true);
  });
  document.addEventListener('pointerout', function (e) {
    var slotEl = e.target.closest('[data-slot], [data-pair-slot]');
    if (slotEl) setActivePair(slotEl.dataset.slot || slotEl.dataset.pairSlot, false);
  });
  document.addEventListener('focusin', function (e) {
    var slotEl = e.target.closest('[data-slot], [data-pair-slot]');
    if (slotEl) setActivePair(slotEl.dataset.slot || slotEl.dataset.pairSlot, true);
  });
  document.addEventListener('focusout', function (e) {
    var slotEl = e.target.closest('[data-slot], [data-pair-slot]');
    if (slotEl) setActivePair(slotEl.dataset.slot || slotEl.dataset.pairSlot, false);
  });

  document.addEventListener('click', function (e) {
    // Theme key / service button
    var lampBtn = e.target.closest('[data-action="toggle-theme"]');
    if (lampBtn) {
      e.preventDefault();
      setPressedKey(9, true);
      setTimeout(function () { setPressedKey(9, false); }, 180);
      if (window.__toggleBlogTheme) window.__toggleBlogTheme();
      return;
    }

    // Filter tab
    var tab = e.target.closest('.filter-tab');
    if (tab) {
      currentTag = tab.dataset.tag || '';
      currentPage = 0;
      renderAll();
      return;
    }

    // Pager button
    var pBtn = e.target.closest('[data-page-dir]');
    if (pBtn && !pBtn.disabled) {
      currentPage += parseInt(pBtn.dataset.pageDir, 10);
      renderAll();
      return;
    }

    // Vacant key click -> tactile bounce only
    var vacant = e.target.closest('.key-vacant');
    if (vacant) {
      var vIdx = parseInt(vacant.dataset.keyIdx, 10);
      setPressedKey(vIdx, true);
      playTone(vIdx);
      if (nameplateEl) nameplateEl.textContent = 'VACANT · 空号';
      setTimeout(function () {
        setPressedKey(vIdx, false);
        if (nameplateEl && !dialing) nameplateEl.textContent = defaultNameplate;
      }, 240);
      return;
    }

    // Dialable link (keycap, desktop card entry, mobile room-card row, ledger row, or About)
    var link = e.target.closest('.key-post, .card-entry, .mob-entry, .ledger-link, .key-service[data-ext="00"], .card-service[data-ext="00"]');
    if (link) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      if (link.dataset.direct === 'true') return;
      e.preventDefault();
      var kIdx = link.dataset.keyIdx != null
        ? parseInt(link.dataset.keyIdx, 10)
        : (link.dataset.pairSlot != null ? parseInt(link.dataset.pairSlot, 10) : 10);
      startDial(link.getAttribute('href'), link.dataset.ext || '00', link.dataset.title || '', kIdx);
    }
  });

  // Keyboard shortcuts: 1-9 dial current page slot, 0 About, * theme, # RSS, [ / ] paging, Escape cancel
  document.addEventListener('keydown', function (e) {
    var tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) return;
    if (e.key === 'Escape' && dialing) { resetDial(); return; }
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    if (/^[1-9]$/.test(e.key)) {
      var slot = parseInt(e.key, 10) - 1;
      var target = stage.querySelector('.keypad-desktop .key-post[data-slot="' + slot + '"]');
      if (target) {
        e.preventDefault();
        startDial(target.getAttribute('href'), target.dataset.ext, target.dataset.title, slot);
      }
      return;
    }
    if (e.key === '0') {
      e.preventDefault();
      startDial('/about/', '00', '关于', 10);
      return;
    }
    if (e.key === '*') {
      e.preventDefault();
      setPressedKey(9, true);
      setTimeout(function () { setPressedKey(9, false); }, 180);
      if (window.__toggleBlogTheme) window.__toggleBlogTheme();
      return;
    }
    if (e.key === '#') {
      e.preventDefault();
      window.location.href = '/feed.xml';
      return;
    }
    if (e.key === '[' || e.key === ']') {
      var allPosts = loadPosts();
      var filtered = currentTag ? allPosts.filter(function (p) { return (p.tags || []).indexOf(currentTag) !== -1; }) : allPosts;
      var totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
      if (totalPages > 1) {
        e.preventDefault();
        currentPage = Math.max(0, Math.min(totalPages - 1, currentPage + (e.key === ']' ? 1 : -1)));
        renderAll();
      }
    }
  });

  // External hook for dynamic updates / tests (re-reads #posts-data)
  document.addEventListener('hotelphone:refresh', function () {
    currentPage = 0;
    currentTag = '';
    renderAll();
  });

  renderAll();
})();
</script>`;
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
  const edgeLight = (metrics.edge_bg && metrics.edge_bg.light) || '#b5b2aa';
  const edgeDark = (metrics.edge_bg && metrics.edge_bg.dark) || '#121316';
  const cardW = metrics.card_logic_w || 720;
  const cardH = metrics.card_logic_h || 480;
  const cardMatrix = `matrix3d(${dv.card_matrix3d.join(',')})`;

  const pagePosts = posts.slice(0, PAGE_SIZE);
  const totalPages = Math.max(1, Math.ceil(posts.length / PAGE_SIZE));

  const extraHead = `<style>
  :root { --phone-edge-light: ${edgeLight}; --phone-edge-dark: ${edgeDark}; }
</style>
`;

  const filterTabsHtml =
    allTags.length >= 2
      ? `<div class="filter-tabs" role="group" aria-label="按标签筛选文章">
        <button class="filter-tab" type="button" data-tag="" aria-pressed="true">全部</button>
        ${allTags
          .map(
            (t) =>
              `<button class="filter-tab" type="button" data-tag="${escapeHtml(t)}" aria-pressed="false">${escapeHtml(t)}</button>`
          )
          .join('\n        ')}
      </div>`
      : '';

  const postsMetaForClient = posts.map((p) => ({
    slug: p.slug,
    date: p.date,
    title: p.title,
    summary: p.summary,
    tags: p.tags,
    readingTime: p.readingTime,
  }));

  const indexBody = `<section class="phone-scene" aria-label="复古酒店电话桌面总机">
  <div class="phone-stage" id="phone-stage" style="--stage-scale:0.75">
    <picture class="stage-bg stage-bg-desktop theme-light-only" aria-hidden="true">
      <img src="/phone/phone-desktop-light.webp" alt="" width="${dv.res_w}" height="${dv.res_h}" decoding="async" fetchpriority="high">
    </picture>
    <picture class="stage-bg stage-bg-desktop theme-dark-only" aria-hidden="true">
      <img src="/phone/phone-desktop-dark.webp" alt="" width="${dv.res_w}" height="${dv.res_h}" decoding="async" fetchpriority="high">
    </picture>
    <picture class="stage-bg stage-bg-mobile theme-light-only" aria-hidden="true">
      <img src="/phone/phone-mobile-light.webp" alt="" width="${mv.res_w}" height="${mv.res_h}" decoding="async" fetchpriority="high">
    </picture>
    <picture class="stage-bg stage-bg-mobile theme-dark-only" aria-hidden="true">
      <img src="/phone/phone-mobile-dark.webp" alt="" width="${mv.res_w}" height="${mv.res_h}" decoding="async" fetchpriority="high">
    </picture>

    <img class="stage-lifted stage-view-desktop theme-light-only" src="/phone/phone-desktop-lifted-light.webp" alt="" width="${dv.res_w}" height="${dv.res_h}" aria-hidden="true">
    <img class="stage-lifted stage-view-desktop theme-dark-only" src="/phone/phone-desktop-lifted-dark.webp" alt="" width="${dv.res_w}" height="${dv.res_h}" aria-hidden="true">
    <img class="stage-lifted stage-view-mobile theme-light-only" src="/phone/phone-mobile-lifted-light.webp" alt="" width="${mv.res_w}" height="${mv.res_h}" aria-hidden="true">
    <img class="stage-lifted stage-view-mobile theme-dark-only" src="/phone/phone-mobile-lifted-dark.webp" alt="" width="${mv.res_w}" height="${mv.res_h}" aria-hidden="true">

    <img class="stage-lamp stage-view-desktop theme-light-only" src="/phone/lamp-desktop-light.webp" alt="" aria-hidden="true"
      style="left:${dv.lamp_pct.left}%;top:${dv.lamp_pct.top}%;width:${dv.lamp_pct.width}%;height:${dv.lamp_pct.height}%">
    <img class="stage-lamp stage-view-desktop theme-dark-only" src="/phone/lamp-desktop-dark.webp" alt="" aria-hidden="true"
      style="left:${dv.lamp_pct.left}%;top:${dv.lamp_pct.top}%;width:${dv.lamp_pct.width}%;height:${dv.lamp_pct.height}%">
    <img class="stage-lamp stage-view-mobile theme-light-only" src="/phone/lamp-mobile-light.webp" alt="" aria-hidden="true"
      style="left:${mv.lamp_pct.left}%;top:${mv.lamp_pct.top}%;width:${mv.lamp_pct.width}%;height:${mv.lamp_pct.height}%">
    <img class="stage-lamp stage-view-mobile theme-dark-only" src="/phone/lamp-mobile-dark.webp" alt="" aria-hidden="true"
      style="left:${mv.lamp_pct.left}%;top:${mv.lamp_pct.top}%;width:${mv.lamp_pct.width}%;height:${mv.lamp_pct.height}%">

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
              return `<a class="card-entry${i === 0 ? ' is-accent' : ''}" href="/posts/${escapeHtml(p.slug)}/" data-pair-slot="${i}" data-ext="${ext}" data-title="${escapeHtml(p.title)}">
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
          <button class="card-service" type="button" data-action="toggle-theme" data-pair-key="9"><span class="svc-key">*</span><span class="svc-label lamp-state-text">日光 · 切暗</span></button>
          <a class="card-service" href="/feed.xml" data-pair-key="11"><span class="svc-key">#</span><span class="svc-label">RSS 订阅</span></a>
        </div>
      </div>
    </div>

    ${buildKeypadLayerHtml('desktop', dv, pagePosts)}
    ${buildKeypadLayerHtml('mobile', mv, pagePosts)}
  </div>

  <div class="mobile-directory" aria-label="手机分机索引">
    <div class="mob-head">
      <div class="mob-title-group">
        <span class="mob-brand">${escapeHtml(SITE.title)}</span>
        <span class="mob-note"><span class="lamp-dot" aria-hidden="true"></span><span>点键或条目直拨</span></span>
      </div>
    </div>
    <div class="mob-list" id="mobile-post-list"></div>
    <div class="group-pager mob-pager"${totalPages <= 1 ? ' hidden' : ''}>
      <button class="pager-btn" type="button" data-page-dir="-1">上一组</button>
      <span class="pager-info">第 1 / ${totalPages} 组</span>
      <button class="pager-btn" type="button" data-page-dir="1">下一组</button>
    </div>
    <div class="mob-services">
      <a class="mob-svc" href="/about/" data-ext="00" data-title="关于"><span class="svc-key">0</span><span>关于</span></a>
      <button class="mob-svc" type="button" data-action="toggle-theme"><span class="svc-key">*</span><span class="lamp-state-text">灯光</span></button>
      <a class="mob-svc" href="/feed.xml"><span class="svc-key">#</span><span>RSS</span></a>
    </div>
  </div>
</section>

<section class="desk-ledger" aria-label="文章筛选与目录档案">
  <div class="ledger-head">
    <div class="ledger-heading">
      <h1>${escapeHtml(SITE.title)}</h1>
      <p>${escapeHtml(SITE.description)}</p>
    </div>
    ${filterTabsHtml}
  </div>

  <div class="group-pager ledger-pager"${totalPages <= 1 ? ' hidden' : ''}>
    <button class="pager-btn" type="button" data-page-dir="-1">上一组</button>
    <span class="pager-info">第 1 / ${totalPages} 组</span>
    <button class="pager-btn" type="button" data-page-dir="1">下一组</button>
  </div>

  <ul class="ledger-list" id="ledger-list"></ul>

  <p class="desk-kbd-hint">键盘：1–9 拨号 · 0 关于 · * 切换灯光 · # RSS · [ / ] 翻组</p>
</section>`;

  fs.writeFileSync(
    path.join(OUT, 'index.html'),
    layout({
      title: '',
      description: SITE.description,
      body: indexBody,
      url: '/',
      pageClass: 'page-home',
      extraHead,
      extraScript: buildHomepageScript(postsMetaForClient),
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

    const body = `<article class="post">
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
<p class="back-link"><a href="/">${ICONS.arrowLeft}<span>放回听筒 · 返回首页总机</span></a></p>`;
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
    <div class="post-meta">
      <span class="ext-chip">EXT 00</span>
      <span class="meta-dot" aria-hidden="true">·</span>
      <span>总机前台</span>
    </div>
  </header>
  <div class="post-content">
${markdown(md)}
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
