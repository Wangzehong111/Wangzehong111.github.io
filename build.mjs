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
};

const FAVICON_URI =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#d1cec6"/><rect x="4" y="4" width="24" height="24" rx="4" fill="#e5e2da"/><circle cx="11" cy="11" r="2.8" fill="#cc3d00"/><circle cx="21" cy="11" r="2.2" fill="#27292c"/><circle cx="11" cy="21" r="2.2" fill="#27292c"/><circle cx="21" cy="21" r="2.2" fill="#27292c"/></svg>'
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
<meta name="theme-color" content="#cfc7ba" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0b0c0e" media="(prefers-color-scheme: dark)">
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
    ? `<div class="cinema-stage" aria-hidden="true">
  <div class="cinema-light-beam"></div>
  <canvas class="cinema-dust" id="cinema-dust"></canvas>
  <div class="cinema-vignette"></div>
  <div class="cinema-grain"></div>
</div>
<div class="cinema-transition" id="dial-curtain" aria-hidden="true">
  <div class="cinema-bar cinema-bar-top"></div>
  <div class="cinema-bar cinema-bar-bot"></div>
  <div class="cinema-intertitle">
    <div class="intertitle-ext" id="curtain-ext">EXT 01</div>
    <div class="intertitle-rule" aria-hidden="true"></div>
    <div class="intertitle-title" id="curtain-title"></div>
    <div class="intertitle-sub">CONNECTING LINE · 正在转接正文</div>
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
        if (stateEl) stateEl.textContent = theme === 'dark' ? '夜间模式 · 切亮' : '白昼模式 · 切暗';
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

      // Subtle tactile switch transient + warm dual-tone DTMF (user-gesture only)
      function playTone(index) {
        if (prefersReducedMotion()) return;
        try {
          var AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (!AudioCtx) return;
          var ctx = new AudioCtx();
          var now = ctx.currentTime;

          // 1. Crisp 18ms mechanical keycap click transient
          var bufLen = Math.floor(ctx.sampleRate * 0.02);
          var noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
          var data = noiseBuf.getChannelData(0);
          for (var i = 0; i < bufLen; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.22));
          }
          var noiseSrc = ctx.createBufferSource();
          noiseSrc.buffer = noiseBuf;
          var bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(1950, now);
          bp.Q.setValueAtTime(1.8, now);
          var clickGain = ctx.createGain();
          clickGain.gain.setValueAtTime(0.08, now);
          noiseSrc.connect(bp);
          bp.connect(clickGain);
          clickGain.connect(ctx.destination);
          noiseSrc.start(now);

          // 2. Warm dual-tone DTMF pulse
          var rows = [697, 770, 852, 941];
          var cols = [1209, 1336, 1477];
          var f1 = rows[index % rows.length];
          var f2 = cols[index % cols.length];
          var gain = ctx.createGain();
          gain.gain.setValueAtTime(0.0001, now + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.032, now + 0.032);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
          gain.connect(ctx.destination);
          [f1, f2].forEach(function (freq) {
            var osc = ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + 0.015);
            osc.connect(gain);
            osc.start(now + 0.015);
            osc.stop(now + 0.17);
          });
          window.setTimeout(function () {
            if (ctx.close) ctx.close().catch(function () {});
          }, 320);
        } catch (e) {}
      }

      function setLcd(status, text) {
        if (lcdStatus) lcdStatus.textContent = status;
        if (lcdText) lcdText.textContent = text;
      }

      var pullTimer = null;
      function resetDialState() {
        if (navTimer) {
          window.clearTimeout(navTimer);
          navTimer = null;
        }
        if (pullTimer) {
          window.clearTimeout(pullTimer);
          pullTimer = null;
        }
        dialing = false;
        phone.classList.remove('is-dialing', 'is-focus-pull');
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

        // Rack-focus push-in + anamorphic letterbox intertitle transition
        pullTimer = window.setTimeout(function () {
          if (!dialing) return;
          phone.classList.add('is-focus-pull');
          if (curtainExt) curtainExt.textContent = 'EXT ' + ext;
          if (curtainTitle) curtainTitle.textContent = title;
          if (curtain) {
            curtain.classList.add('is-open');
            curtain.setAttribute('aria-hidden', 'false');
          }
        }, 230);

        navTimer = window.setTimeout(function () {
          window.location.href = href;
        }, 780);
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
        if (e.key === '*') {
          e.preventDefault();
          toggleTheme();
          return;
        }
        if (e.key === '#') {
          var rssKey = phone.querySelector('.service-key[data-ext="rss"]');
          if (rssKey) {
            e.preventDefault();
            rssKey.focus();
            window.location.href = rssKey.getAttribute('href');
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
          var cols = window.innerWidth >= 720 ? 2 : 1;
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

      // Cinema depth parallax (desktop fine pointers only, rAF-smoothed)
      var deskEl = document.querySelector('.braun-desk');
      var canHover = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
      if (deskEl && canHover && !prefersReducedMotion()) {
        var tx = 0, ty = 0, cx = 0, cy = 0, pRunning = false;
        function tickParallax() {
          cx += (tx - cx) * 0.075;
          cy += (ty - cy) * 0.075;
          document.documentElement.style.setProperty('--px', cx.toFixed(4));
          document.documentElement.style.setProperty('--py', cy.toFixed(4));
          if (Math.abs(tx - cx) > 0.001 || Math.abs(ty - cy) > 0.001) {
            window.requestAnimationFrame(tickParallax);
          } else {
            pRunning = false;
          }
        }
        function kickParallax() {
          if (!pRunning) {
            pRunning = true;
            window.requestAnimationFrame(tickParallax);
          }
        }
        window.addEventListener('pointermove', function (e) {
          if (dialing) { tx = 0; ty = 0; kickParallax(); return; }
          tx = (e.clientX / window.innerWidth) * 2 - 1;
          ty = (e.clientY / window.innerHeight) * 2 - 1;
          kickParallax();
        }, { passive: true });
        document.addEventListener('mouseleave', function () {
          tx = 0; ty = 0; kickParallax();
        });
      }

      // Subtle floating dust motes drifting through the warm bedside lamp beam
      var dustCanvas = document.getElementById('cinema-dust');
      if (dustCanvas && !prefersReducedMotion()) {
        var dCtx = dustCanvas.getContext('2d');
        if (dCtx) {
          var motes = [];
          var moteCount = window.innerWidth < 700 ? 14 : 30;
          var dW = 0, dH = 0, dustRaf = null;
          function resizeDust() {
            var dpr = Math.min(window.devicePixelRatio || 1, 2);
            dW = window.innerWidth;
            dH = window.innerHeight;
            dustCanvas.width = Math.floor(dW * dpr);
            dustCanvas.height = Math.floor(dH * dpr);
            dCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
          }
          function initMotes() {
            motes = [];
            for (var i = 0; i < moteCount; i++) {
              motes.push({
                x: Math.random() * dW,
                y: Math.random() * dH,
                r: 0.7 + Math.random() * 1.9,
                vx: 0.06 + Math.random() * 0.14,
                vy: -0.05 - Math.random() * 0.12,
                a: 0.12 + Math.random() * 0.24,
                p: Math.random() * Math.PI * 2,
                ps: 0.006 + Math.random() * 0.012
              });
            }
          }
          function drawDust() {
            if (document.hidden) { dustRaf = null; return; }
            dCtx.clearRect(0, 0, dW, dH);
            var isDark = document.documentElement.dataset.theme === 'dark';
            for (var i = 0; i < motes.length; i++) {
              var m = motes[i];
              m.x += m.vx;
              m.y += m.vy;
              m.p += m.ps;
              if (m.x > dW + 10) m.x = -10;
              if (m.y < -10) m.y = dH + 10;
              // Concentrate visibility inside the upper-left warm bedside light beam
              var bx = m.x / (dW || 1);
              var by = m.y / (dH || 1);
              var beam = Math.max(0.18, 1.0 - Math.hypot(bx - 0.28, by - 0.30) * 1.15);
              var alpha = m.a * beam * (0.65 + 0.35 * Math.sin(m.p));
              dCtx.beginPath();
              dCtx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
              dCtx.fillStyle = isDark
                ? 'rgba(255, 224, 184, ' + (alpha * 0.95).toFixed(3) + ')'
                : 'rgba(255, 248, 232, ' + (alpha * 0.85).toFixed(3) + ')';
              dCtx.fill();
            }
            dustRaf = window.requestAnimationFrame(drawDust);
          }
          resizeDust();
          initMotes();
          drawDust();
          window.addEventListener('resize', resizeDust, { passive: true });
          document.addEventListener('visibilitychange', function () {
            if (!document.hidden && !dustRaf) dustRaf = window.requestAnimationFrame(drawDust);
          });
        }
      }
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

function keycapMarkup(tone, legend) {
  return `<span class="braun-keycap" data-tone="${tone}" aria-hidden="true">
                <img class="cap-img cap-light cap-up" src="/phone/keys/key-${tone}-up-light.webp" alt="" width="256" height="256" decoding="async">
                <img class="cap-img cap-light cap-down" src="/phone/keys/key-${tone}-down-light.webp" alt="" width="256" height="256" decoding="async">
                <img class="cap-img cap-dark cap-up" src="/phone/keys/key-${tone}-up-dark.webp" alt="" width="256" height="256" decoding="async">
                <img class="cap-img cap-dark cap-down" src="/phone/keys/key-${tone}-down-dark.webp" alt="" width="256" height="256" decoding="async">
                <span class="cap-legend">${escapeHtml(legend)}</span>
              </span>`;
}

function dialKeyItem(p, index) {
  const ext = fmtExt(index + 1);
  const tone = index === 0 ? 'orange' : 'stone';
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
              ${keycapMarkup(tone, ext)}
              <span class="key-label">
                <span class="key-meta">
                  <span class="key-ext">EXT ${ext}</span>
                  <span class="meta-dot" aria-hidden="true">·</span>
                  <time datetime="${p.date}">${fmtDate(p.date)}</time>
                  <span class="meta-dot" aria-hidden="true">·</span>
                  <span>${p.readingTime} 分钟</span>
                </span>
                <span class="key-title">${escapeHtml(p.title)}</span>
                ${p.summary ? `<span class="key-summary">${escapeHtml(p.summary)}</span>` : ''}
                ${tagLine}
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

  // read exact Cycles render dimensions dynamically when available
  let phoneMetrics = { res_w: 1600, top_h: 712, bot_h: 317 };
  const metricsPath = path.join(ASSETS, 'phone', 'layout-metrics.json');
  if (fs.existsSync(metricsPath)) {
    try {
      phoneMetrics = JSON.parse(fs.readFileSync(metricsPath, 'utf8'));
    } catch (e) {}
  }

  // index: Photorealistic Braun / Dieter Rams Vintage Hotel Telephone (Blender Cycles)
  const indexBody = `<section class="braun-desk" aria-label="博朗风格复古酒店电话总机">
  <div class="braun-phone" id="hotel-phone">
    <div class="phone-crown" aria-hidden="true">
      <img class="phone-layer phone-top-img theme-light-only" src="/phone/phone-top-light.webp" alt="" width="${phoneMetrics.res_w}" height="${phoneMetrics.top_h}" decoding="async">
      <img class="phone-layer phone-top-img theme-dark-only" src="/phone/phone-top-dark.webp" alt="" width="${phoneMetrics.res_w}" height="${phoneMetrics.top_h}" decoding="async">
      <img class="phone-layer phone-lamp-glow theme-light-only" src="/phone/lamp-glow-light.webp" alt="" width="${phoneMetrics.res_w}" height="${phoneMetrics.top_h}" decoding="async">
      <img class="phone-layer phone-lamp-glow theme-dark-only" src="/phone/lamp-glow-dark.webp" alt="" width="${phoneMetrics.res_w}" height="${phoneMetrics.top_h}" decoding="async">
      <img class="phone-layer phone-handset-img theme-light-only" src="/phone/handset-light.webp" alt="" width="${phoneMetrics.res_w}" height="${phoneMetrics.top_h}" decoding="async">
      <img class="phone-layer phone-handset-img theme-dark-only" src="/phone/handset-dark.webp" alt="" width="${phoneMetrics.res_w}" height="${phoneMetrics.top_h}" decoding="async">
    </div>

    <div class="phone-body-mid">
      <div class="faceplate-well">
        <div class="plate-head">
          <div class="plate-signal-note">
            <span class="plate-signal"><span class="signal-dot" aria-hidden="true"></span><span>MESSAGE WAITING</span></span>
            <span class="plate-sub">红灯提示新文 · 按键直拨</span>
          </div>
          <div class="plate-identity">
            <h1>${escapeHtml(SITE.title)}</h1>
            <p>${escapeHtml(SITE.description)}</p>
          </div>
        </div>

        <div class="phone-lcd" role="status" aria-live="polite">
          <div class="lcd-row-top">
            <span class="lcd-status" id="lcd-status">READY</span>
            <span class="lcd-count" id="lcd-count">共 ${posts.length} 线</span>
          </div>
          <div class="lcd-text" id="lcd-text">${escapeHtml(shortcutHint)}</div>
        </div>

        <div class="directory-head">
          <span class="directory-title">EXT DIRECTORY · 文章分机</span>
          ${dirTabs}
        </div>

        <ul class="dial-grid" aria-label="文章分机按键">
${posts.map((p, idx) => dialKeyItem(p, idx)).join('\n')}
        </ul>

        <div class="concierge-deck" aria-label="客房快捷服务键">
          <a class="service-key" href="/about/" data-dial="true" data-ext="00" data-title="关于" data-summary="总机前台 · 了解博主 Hammer">
            ${keycapMarkup('dark', '0')}
            <span class="service-copy">
              <span class="service-code">FRONT DESK</span>
              <span class="service-name">前台 · 关于</span>
              <span class="service-sub">博主介绍</span>
            </span>
          </a>
          <a class="service-key" href="/feed.xml" data-ext="rss">
            ${keycapMarkup('dark', '#')}
            <span class="service-copy">
              <span class="service-code">RSS WIRE</span>
              <span class="service-name">传真 · RSS</span>
              <span class="service-sub">订阅更新</span>
            </span>
          </a>
          <button class="service-key" id="phone-theme-key" type="button" aria-label="切换房间灯光模式">
            ${keycapMarkup('dark', '*')}
            <span class="service-copy">
              <span class="service-code">ROOM LAMP</span>
              <span class="service-name">房间灯光</span>
              <span class="service-sub">白昼 / 夜间</span>
            </span>
          </button>
        </div>

        <div class="plate-foot">
          <span class="plate-serial">HAMMER · T-66</span>
          <span class="plate-hint">键盘：1–${Math.max(1, maxShortcut)} 拨号 · 0 前台 · * 灯光 · # RSS</span>
        </div>
      </div>
    </div>

    <div class="phone-chin" aria-hidden="true">
      <img class="phone-layer phone-bot-img theme-light-only" src="/phone/phone-bot-light.webp" alt="" width="${phoneMetrics.res_w}" height="${phoneMetrics.bot_h}" decoding="async">
      <img class="phone-layer phone-bot-img theme-dark-only" src="/phone/phone-bot-dark.webp" alt="" width="${phoneMetrics.res_w}" height="${phoneMetrics.bot_h}" decoding="async">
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
