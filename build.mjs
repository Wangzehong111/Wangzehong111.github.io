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

// ---------- SVG icons (consistent stroke geometry) ----------
const ICONS = {
  brand: `<svg class="brand-mark" width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
    <path d="M4.2 7.8C6.6 5.6 13.4 5.6 15.8 7.8C16.8 8.7 17.2 10.1 16.6 11.2L15.9 12.1C15.4 12.7 14.5 12.8 13.9 12.3L12.6 11.3C12.2 11 12 10.5 12.1 10C10.8 9.6 9.2 9.6 7.9 10C8 10.5 7.8 11 7.4 11.3L6.1 12.3C5.5 12.8 4.6 12.7 4.1 12.1L3.4 11.2C2.8 10.1 3.2 8.7 4.2 7.8Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M6.5 15.2H13.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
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
  coiledCord: `<svg class="phone-cord" viewBox="0 0 64 260" fill="none" aria-hidden="true">
    <path d="M56 12 C28 12, 20 26, 20 40 C20 50, 36 52, 36 60 C36 68, 16 70, 16 80 C16 90, 36 92, 36 100 C36 108, 16 110, 16 120 C16 130, 36 132, 36 140 C36 148, 16 150, 16 160 C16 170, 36 172, 36 180 C36 188, 16 190, 16 200 C16 212, 34 218, 54 222" stroke="currentColor" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M56 12 C28 12, 20 26, 20 40 C20 50, 36 52, 36 60 C36 68, 16 70, 16 80 C16 90, 36 92, 36 100 C36 108, 16 110, 16 120 C16 130, 36 132, 36 140 C36 148, 16 150, 16 160 C16 170, 36 172, 36 180 C36 188, 16 190, 16 200 C16 212, 34 218, 54 222" stroke="rgba(255,255,255,0.22)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
};

const FAVICON_URI =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#231f1b"/><path d="M7.5 13.5C11.2 10 20.8 10 24.5 13.5C26 14.9 26.5 17 25.5 18.6L24.4 20C23.7 20.9 22.3 21 21.4 20.3L19.6 18.8C19 18.3 18.8 17.6 18.9 16.9C17.1 16.3 14.9 16.3 13.1 16.9C13.2 17.6 13 18.3 12.4 18.8L10.6 20.3C9.7 21 8.3 20.9 7.6 20L6.5 18.6C5.5 17 6 14.9 7.5 13.5Z" stroke="#dfb668" stroke-width="2.1" fill="none" stroke-linejoin="round"/></svg>'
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

const fmtDate = (d) => d;
const fmtExt = (n) => String(n).padStart(2, '0');

// ---------- templates ----------
function layout({ title, description, body, url, pageClass = '' }) {
  const fullTitle = title ? `${title} · ${SITE.title}` : SITE.title;
  const desc = description || SITE.description;
  const isPost = pageClass.includes('page-post');
  const isHome = pageClass.includes('page-home');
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
<meta name="theme-color" content="#ede7dc" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#121110" media="(prefers-color-scheme: dark)">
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
${
  isHome
    ? `<div class="dial-curtain" id="dial-curtain" aria-hidden="true">
  <div class="dial-curtain-card">
    <div class="dial-curtain-ext" id="curtain-ext">EXT 01</div>
    <div class="dial-curtain-title" id="curtain-title"></div>
    <div class="dial-curtain-wave" aria-hidden="true"><span></span><span></span><span></span></div>
    <div class="dial-curtain-sub">正在为您转接正文</div>
  </div>
</div>`
    : ''
}
<script>
  (function () {
    // 1. Theme toggle (header + phone lamp switch synced)
    var headerToggle = document.getElementById('theme-toggle');
    var phoneToggle = document.getElementById('phone-theme-key');
    function syncThemeLabels(theme) {
      var next = theme === 'dark' ? '切换至白昼模式' : '切换至夜灯模式';
      if (headerToggle) {
        headerToggle.setAttribute('aria-label', next);
        headerToggle.setAttribute('title', next);
      }
      if (phoneToggle) {
        phoneToggle.setAttribute('aria-label', next);
        var stateEl = phoneToggle.querySelector('.service-sub');
        if (stateEl) stateEl.textContent = theme === 'dark' ? '夜灯 · 切亮' : '白昼 · 切暗';
      }
    }
    function toggleTheme() {
      var cur = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.classList.add('theme-switching');
      document.documentElement.dataset.theme = cur;
      syncThemeLabels(cur);
      try { localStorage.setItem('theme', cur); } catch (e) {}
      window.setTimeout(function () {
        document.documentElement.classList.remove('theme-switching');
      }, 320);
    }
    syncThemeLabels(document.documentElement.dataset.theme);
    if (headerToggle) headerToggle.addEventListener('click', toggleTheme);
    if (phoneToggle) phoneToggle.addEventListener('click', toggleTheme);

    // 2. Vintage Hotel Telephone interactions (homepage)
    var phone = document.getElementById('hotel-phone');
    if (phone) {
      var lcdStatus = document.getElementById('lcd-status');
      var lcdText = document.getElementById('lcd-text');
      var curtain = document.getElementById('dial-curtain');
      var curtainExt = document.getElementById('curtain-ext');
      var curtainTitle = document.getElementById('curtain-title');
      var dialKeys = Array.prototype.slice.call(phone.querySelectorAll('.dial-key'));
      var serviceDialKeys = Array.prototype.slice.call(phone.querySelectorAll('.service-key[data-dial="true"]'));
      var defaultStatus = lcdStatus ? lcdStatus.textContent : 'READY';
      var defaultText = lcdText ? lcdText.textContent : '';
      var navTimer = null;
      var dialing = false;

      var prefersReducedMotion = function () {
        return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      };

      // Subtle DTMF tone synthesis (zero external assets, user-gesture only)
      function playTone(index) {
        if (prefersReducedMotion()) return;
        try {
          var AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (!AudioCtx) return;
          var ctx = new AudioCtx();
          var rows = [697, 770, 852, 941];
          var cols = [1209, 1336, 1477];
          var f1 = rows[index % rows.length];
          var f2 = cols[index % cols.length];
          var now = ctx.currentTime;
          var gain = ctx.createGain();
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.exponentialRampToValueAtTime(0.032, now + 0.014);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
          gain.connect(ctx.destination);
          [f1, f2].forEach(function (freq) {
            var osc = ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now);
            osc.connect(gain);
            osc.start(now);
            osc.stop(now + 0.12);
          });
          window.setTimeout(function () {
            if (ctx.close) ctx.close().catch(function () {});
          }, 260);
        } catch (e) {}
      }

      function setLcd(status, text) {
        if (lcdStatus) lcdStatus.textContent = status;
        if (lcdText) lcdText.textContent = text;
      }

      function resetDialState() {
        if (navTimer) {
          window.clearTimeout(navTimer);
          navTimer = null;
        }
        dialing = false;
        phone.classList.remove('is-dialing');
        dialKeys.concat(serviceDialKeys).forEach(function (k) {
          k.classList.remove('is-pressed');
        });
        if (curtain) {
          curtain.classList.remove('is-open');
          curtain.setAttribute('aria-hidden', 'true');
        }
        setLcd(defaultStatus, defaultText);
      }

      // Restore cleanly when returning via browser Back (bfcache)
      window.addEventListener('pageshow', resetDialState);

      function startDial(linkEl, toneIdx) {
        var href = linkEl.getAttribute('href');
        if (!href) return;
        if (prefersReducedMotion()) {
          window.location.href = href;
          return;
        }
        if (dialing) return;
        dialing = true;
        var ext = linkEl.dataset.ext || '00';
        var title = linkEl.dataset.title || '';

        playTone(toneIdx);
        linkEl.classList.add('is-pressed');
        phone.classList.add('is-dialing');
        setLcd('DIALING ' + ext, '正在接通「' + title + '」…');

        window.setTimeout(function () {
          if (!dialing) return;
          if (curtainExt) curtainExt.textContent = 'EXT ' + ext;
          if (curtainTitle) curtainTitle.textContent = title;
          if (curtain) {
            curtain.classList.add('is-open');
            curtain.setAttribute('aria-hidden', 'false');
          }
        }, 150);

        navTimer = window.setTimeout(function () {
          window.location.href = href;
        }, 560);
      }

      dialKeys.forEach(function (key, idx) {
        function preview() {
          if (dialing) return;
          var ext = key.dataset.ext || '';
          var date = key.dataset.date || '';
          var summary = key.dataset.summary || key.dataset.title || '';
          setLcd('EXT ' + ext + ' · ' + date, summary);
        }
        function clearPreview() {
          if (dialing) return;
          setLcd(defaultStatus, defaultText);
        }
        key.addEventListener('mouseenter', preview);
        key.addEventListener('focus', preview);
        key.addEventListener('mouseleave', clearPreview);
        key.addEventListener('blur', clearPreview);
        key.addEventListener('click', function (e) {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
          e.preventDefault();
          startDial(key, idx);
        });
      });

      serviceDialKeys.forEach(function (key) {
        key.addEventListener('mouseenter', function () {
          if (!dialing) setLcd('EXT ' + (key.dataset.ext || '00'), key.dataset.summary || key.dataset.title || '');
        });
        key.addEventListener('focus', function () {
          if (!dialing) setLcd('EXT ' + (key.dataset.ext || '00'), key.dataset.summary || key.dataset.title || '');
        });
        key.addEventListener('mouseleave', function () {
          if (!dialing) setLcd(defaultStatus, defaultText);
        });
        key.addEventListener('blur', function () {
          if (!dialing) setLcd(defaultStatus, defaultText);
        });
        key.addEventListener('click', function (e) {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
          e.preventDefault();
          startDial(key, 9);
        });
      });

      // Tag filter tabs on the hotel directory
      var filterButtons = phone.querySelectorAll('.dir-tab');
      var countEl = document.getElementById('lcd-count');
      if (filterButtons.length) {
        filterButtons.forEach(function (button) {
          button.addEventListener('click', function () {
            var selected = button.dataset.tag || '';
            filterButtons.forEach(function (b) {
              b.setAttribute('aria-pressed', b === button ? 'true' : 'false');
            });
            var visible = 0;
            dialKeys.forEach(function (key) {
              var item = key.closest('.dial-item');
              var tags = (key.dataset.tags || '').split(',').filter(Boolean);
              var match = !selected || tags.indexOf(selected) !== -1;
              if (item) item.hidden = !match;
              if (match) visible++;
            });
            if (countEl) countEl.textContent = '共 ' + visible + ' 线';
            if (!dialing) {
              setLcd(selected ? 'TAG · ' + selected : defaultStatus, selected ? '已筛选「' + selected + '」分机（' + visible + ' 篇）' : defaultText);
            }
          });
        });
      }

      // Keyboard navigation: 1-9 quick dial, 0 for About, Arrow keys across keypad, Escape to cancel
      document.addEventListener('keydown', function (e) {
        var tag = (e.target && e.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) return;

        if (e.key === 'Escape' && dialing) {
          resetDialState();
          return;
        }
        if (e.metaKey || e.ctrlKey || e.altKey) return;

        // Number shortcuts 1..9 -> corresponding visible post extension
        if (/^[1-9]$/.test(e.key)) {
          var num = parseInt(e.key, 10);
          var targetKey = dialKeys[num - 1];
          if (targetKey && !targetKey.closest('.dial-item').hidden) {
            e.preventDefault();
            targetKey.focus();
            startDial(targetKey, num - 1);
          }
          return;
        }
        if (e.key === '0') {
          var aboutKey = phone.querySelector('.service-key[data-ext="00"]');
          if (aboutKey) {
            e.preventDefault();
            aboutKey.focus();
            startDial(aboutKey, 9);
          }
          return;
        }

        // Arrow navigation among visible dial keys
        var active = document.activeElement;
        if (active && active.classList && active.classList.contains('dial-key')) {
          var visibleKeys = dialKeys.filter(function (k) {
            var li = k.closest('.dial-item');
            return !li || !li.hidden;
          });
          var idx = visibleKeys.indexOf(active);
          if (idx === -1) return;
          var cols = window.innerWidth >= 660 ? 2 : 1;
          var nextIdx = idx;
          if (e.key === 'ArrowRight') nextIdx = Math.min(visibleKeys.length - 1, idx + 1);
          else if (e.key === 'ArrowLeft') nextIdx = Math.max(0, idx - 1);
          else if (e.key === 'ArrowDown') nextIdx = Math.min(visibleKeys.length - 1, idx + cols);
          else if (e.key === 'ArrowUp') nextIdx = Math.max(0, idx - cols);
          else return;
          if (nextIdx !== idx) {
            e.preventDefault();
            visibleKeys[nextIdx].focus();
          }
        }
      });
    }

    // 3. Reading progress hairline on article pages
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

    // 4. Copy button for code blocks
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
</body>
</html>
`;
}

function dialKeyItem(p, index) {
  const ext = fmtExt(index + 1);
  const tagLine = p.tags.length
    ? `<span class="key-tags">${p.tags.map((t) => `<span class="key-tag">${escapeHtml(t)}</span>`).join('')}</span>`
    : '';
  const aria = `拨打 ${ext} 号分机：${p.title}，${p.date}，预计阅读 ${p.readingTime} 分钟`;
  return `          <li class="dial-item" style="--stagger:${Math.min(index, 10)}">
            <a class="dial-key"
               href="/posts/${p.slug}/"
               aria-label="${escapeHtml(aria)}"
               data-ext="${ext}"
               data-title="${escapeHtml(p.title)}"
               data-summary="${escapeHtml(p.summary)}"
               data-date="${fmtDate(p.date)}"
               data-tags="${escapeHtml(p.tags.join(','))}">
              <span class="keycap" aria-hidden="true">
                <span class="keycap-led"></span>
                <span class="keycap-num">${ext}</span>
              </span>
              <span class="key-label">
                <span class="key-head">
                  <span class="key-title">${escapeHtml(p.title)}</span>
                </span>
                ${p.summary ? `<span class="key-summary">${escapeHtml(p.summary)}</span>` : ''}
                <span class="key-meta">
                  <time datetime="${p.date}">${fmtDate(p.date)}</time>
                  <span class="meta-dot" aria-hidden="true">·</span>
                  <span>${p.readingTime} 分钟</span>
                  ${tagLine}
                </span>
              </span>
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

  // collect unique tags
  const allTags = [];
  for (const p of posts) {
    for (const t of p.tags) {
      if (!allTags.includes(t)) allTags.push(t);
    }
  }

  const maxShortcut = Math.min(posts.length, 9);
  const shortcutHint =
    posts.length > 0
      ? maxShortcut === 1
        ? '轻按分机键阅读文章（快捷键 1）'
        : `轻按分机键阅读文章（快捷键 1–${maxShortcut}）`
      : '暂无文章分机';

  const dirTabs =
    allTags.length >= 2
      ? `<div class="dir-tabs" role="group" aria-label="按标签筛选文章分机">
          <button class="dir-tab" type="button" data-tag="" aria-pressed="true">全部</button>
          ${allTags
            .map(
              (t) =>
                `<button class="dir-tab" type="button" data-tag="${escapeHtml(t)}" aria-pressed="false">${escapeHtml(t)}</button>`
            )
            .join('\n          ')}
        </div>`
      : '';

  // index: Vintage Hotel Telephone Console
  const indexBody = `<section class="hotel-desk" aria-label="复古酒店电话总机">
  <div class="hotel-phone" id="hotel-phone">
    ${ICONS.coiledCord}

    <div class="phone-top" aria-hidden="true">
      <div class="cradle-bed">
        <span class="cradle-fork cradle-fork-left"></span>
        <span class="cradle-fork cradle-fork-right"></span>
      </div>
      <div class="phone-handset">
        <span class="handset-bell handset-bell-left"></span>
        <span class="handset-bridge"></span>
        <span class="handset-bell handset-bell-right"></span>
      </div>
    </div>

    <div class="phone-chassis">
      <div class="phone-masthead">
        <div class="brass-plate">
          <span class="rivet" aria-hidden="true"></span>
          <div class="brass-plate-copy">
            <h1>${escapeHtml(SITE.title)}</h1>
            <p>${escapeHtml(SITE.description)}</p>
          </div>
          <span class="rivet" aria-hidden="true"></span>
        </div>
        <div class="phone-instruments" aria-hidden="true">
          <div class="mw-lamp-wrap" title="线路状态指示灯">
            <span class="mw-lamp"></span>
            <span class="mw-label">LINE</span>
          </div>
          <div class="speaker-grille">
            <span></span><span></span><span></span><span></span><span></span>
            <span></span><span></span><span></span><span></span><span></span>
            <span></span><span></span><span></span><span></span><span></span>
          </div>
        </div>
      </div>

      <div class="phone-lcd" role="status" aria-live="polite">
        <div class="lcd-row-top">
          <span class="lcd-status" id="lcd-status">READY</span>
          <span class="lcd-count" id="lcd-count">共 ${posts.length} 线</span>
        </div>
        <div class="lcd-text" id="lcd-text">${escapeHtml(shortcutHint)}</div>
      </div>

      <div class="directory-well">
        <div class="directory-head">
          <span class="directory-title">分机目录 · 文章直拨</span>
          ${dirTabs}
        </div>
        <ul class="dial-grid" aria-label="文章分机按键">
${posts.map((p, idx) => dialKeyItem(p, idx)).join('\n')}
        </ul>
      </div>

      <div class="concierge-deck" aria-label="客房快捷服务键">
        <a class="service-key" href="/about/" data-dial="true" data-ext="00" data-title="关于" data-summary="总机前台 · 了解博主 Hammer">
          <span class="service-cap" aria-hidden="true">0</span>
          <span class="service-copy">
            <span class="service-name">前台 · 关于</span>
            <span class="service-sub">关于页面</span>
          </span>
        </a>
        <a class="service-key" href="/feed.xml">
          <span class="service-cap" aria-hidden="true">#</span>
          <span class="service-copy">
            <span class="service-name">传真 · RSS</span>
            <span class="service-sub">订阅源</span>
          </span>
        </a>
        <button class="service-key" id="phone-theme-key" type="button" aria-label="切换房间灯光模式">
          <span class="service-cap service-cap-lamp" aria-hidden="true">${ICONS.sun}${ICONS.moon}</span>
          <span class="service-copy">
            <span class="service-name">房间灯光</span>
            <span class="service-sub">亮 / 暗</span>
          </span>
        </button>
      </div>

      <div class="chassis-hint">
        <span>键盘操作：Tab / 方向键选键 · Enter 或数字键 1–${Math.max(1, maxShortcut)} 拨号 · 0 前台</span>
      </div>
    </div>
  </div>
</section>`;

  fs.writeFileSync(
    path.join(OUT, 'index.html'),
    layout({ title: '', description: SITE.description, body: indexBody, url: '/', pageClass: 'page-home' })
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

  // .nojekyll 让 GitHub Pages 原样托管
  fs.writeFileSync(path.join(OUT, '.nojekyll'), '');

  console.log(`built ${posts.length} post(s) -> ${OUT}`);
}

build();
