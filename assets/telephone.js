import { articleList, spansYears, escapeHtml as esc } from './ledger.mjs';
import { announce, play, setSound, silence } from './line.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const sound = document.querySelector('#sound-toggle');
const stage = document.querySelector('#phone-stage');
const plainClick = e => !e.button && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
const fmt = n => String(n).padStart(2, '0');

// Cache the numbers once, then move the SVG surfaces, wire and controls on
// the same eased timeline as the zoom. Restore exact endpoints after a turn.
function phoneProjection(figure) {
  const number = /-?\d*\.?\d+(?:e[+-]?\d+)?/gi;
  const tracks = [];
  for (const node of figure.querySelectorAll('*')) {
    for (const attr of node.attributes) {
      if (!attr.name.startsWith('data-front-')) continue;
      const key = attr.name.slice('data-front-'.length);
      const start = node.getAttribute(key);
      const end = attr.value;
      const a = start.match(number).map(Number);
      const b = end.match(number).map(Number);
      const parts = start.split(number);
      tracks.push(t => {
        if (t === 0 || t === 1) return node.setAttribute(key, t ? end : start);
        let value = parts[0];
        for (let i = 0; i < a.length; i++) {
          value += Math.round((a[i] + t * (b[i] - a[i])) * 100) / 100 + parts[i + 1];
        }
        node.setAttribute(key, value);
      });
    }
  }
  return t => { for (const update of tracks) update(t); };
}

// Read flags are per slug, independent of sorting, filtering and concurrent tabs.
function get(key) {
  try { return localStorage.getItem('phone.' + key); } catch { return null; }
}
function save(key, value) {
  try { localStorage.setItem('phone.' + key, value); } catch {}
}
function handoff(value) {
  try { sessionStorage.setItem('phone.transfer', JSON.stringify(value)); } catch {}
}
function takeTransfer() {
  try {
    const data = JSON.parse(sessionStorage.getItem('phone.transfer'));
    sessionStorage.removeItem('phone.transfer');
    if (data?.path === location.pathname && Date.now() - data.time < 15000) return data;
  } catch {}
}

function syncSound(on = get('sound') === 'on') {
  setSound(on);
  sound.hidden = false;
  sound.setAttribute('aria-pressed', String(on));
  sound.title = (on ? '关闭' : '开启') + '电话音效和中文报号';
  sound.querySelector('span').textContent = on ? '声音开' : '声音关';
}
sound.addEventListener('click', () => {
  const on = sound.getAttribute('aria-pressed') !== 'true';
  save('sound', on ? 'on' : 'off');
  syncSound(on);
  if (on) play('message');
});
window.addEventListener('storage', e => {
  if (!e.key || e.key === 'phone.sound') syncSound();
});
window.addEventListener('pageshow', e => { if (e.persisted) syncSound(); });
syncSound();

if (stage) setupPhone();
else setupReading();

function setupReading() {
  const slug = document.querySelector('.post').dataset.slug;
  function markRead() {
    if (!slug || document.hidden) return;
    save('read.' + slug, '1');
    save('last', slug);
  }
  markRead();
  window.addEventListener('pageshow', markRead);
  document.addEventListener('visibilitychange', markRead);

  // Speak in the receiving document so navigation never waits for or cuts off the voice.
  const transfer = takeTransfer();
  if (!transfer) {
    if (!slug) document.querySelector('.back-link span').textContent = '返回文章列表';
    return;
  }
  if (slug && transfer.sound) announce(transfer.ext, document.querySelector('h1').textContent);
  document.addEventListener('click', e => {
    const link = e.target.closest('a[href="/"]');
    if (!link || !plainClick(e)) return;
    silence();
    play('hang');
    handoff({ path: '/', time: Date.now() });
    if (sound.getAttribute('aria-pressed') === 'true') {
      e.preventDefault();
      setTimeout(() => location.assign(link.href), 135);
    }
  });
}

function setupPhone() {
  const data = document.querySelector('#posts-data');
  const { pageSize, digits, subs, renderWidth } = JSON.parse(document.querySelector('#phone-config').textContent);
  const handset = document.querySelector('#handset');
  const lamp = document.querySelector('#message-lamp');
  const scene = document.querySelector('.phone-scene');
  const figure = document.querySelector('.telephone-figure');
  const lens = figure.querySelector('.figure-lamp');
  const receiver = figure.querySelector('.receiver');
  const figureKeys = figure.querySelectorAll('.figure-key');
  const figureNumber = figure.querySelector('.figure-number');
  const wire = figure.querySelector('.wire');
  const explode = document.querySelector('#take-apart');
  const photo = document.querySelector('#show-photo');
  const filter = document.querySelector('#tag-filter');
  const tools = document.querySelectorAll('#show-keys, #show-views');
  const shortcuts = document.querySelector('#enable-shortcuts');
  const listStatus = document.querySelector('#list-status');
  const plate = document.querySelector('#card-nameplate-text');
  const number = document.querySelector('.number-window b');
  const status = document.querySelector('#line-status');
  const wing = document.querySelector('#card-right-wing');
  const services = wing.innerHTML;
  const cord = stage.querySelector('.cord');
  const selector = '[data-key-idx], [data-pair-slot], [data-pair-key]';
  const indexOf = el => Number(el.dataset.keyIdx ?? el.dataset.pairSlot ?? el.dataset.pairKey);
  let posts, group, pages;
  let page = 0, tag = '', state = 'idle';
  let idleLabel = plate.textContent;
  let callTimer, releaseTimer, noticeTimer;

  const phoneToggle = document.querySelector('#phone-toggle');
  const panel = document.querySelector('#phone-panel');
  const phoneFrame = document.querySelector('.phone-frame');
  let reveal;
  function showPhone(open) {
    const from = phoneFrame.getBoundingClientRect();
    reveal?.cancel();
    if (!open) {
      hangUp();
      setExploded(false);
      setPhoto(false);
      showTool(null);
    }
    panel.inert = !open;
    scene.classList.toggle('is-open', open);
    syncShortcuts();
    syncDrawing();
    phoneToggle.setAttribute('aria-expanded', String(open));
    phoneToggle.title = phoneToggle.querySelector('span').textContent = open ? '收起电话' : '拨号阅读';
    if (open) panel.scrollIntoView({ block: 'nearest' });
    if (!reduced.matches && phoneFrame.animate && from.bottom > 0 && from.top < innerHeight) {
      const origin = scaleFrom(from, phoneFrame.getBoundingClientRect());
      reveal = phoneFrame.animate([origin, { transform: 'none' }], {
        duration: open ? 340 : 240, easing: 'cubic-bezier(.22, .7, .25, 1)',
      });
    }
  }
  phoneToggle.addEventListener('click', () => showPhone(panel.inert));

  shortcuts.checked = get('shortcuts') !== 'off';
  function showTool(active) {
    for (const button of tools) {
      const section = document.getElementById(button.getAttribute('aria-controls'));
      section.hidden = button !== active;
      button.setAttribute('aria-expanded', String(!section.hidden));
    }
    if (active) document.getElementById(active.getAttribute('aria-controls')).scrollIntoView({ block: 'nearest' });
  }
  for (const button of tools) {
    button.addEventListener('click', () => showTool(button.getAttribute('aria-expanded') === 'true' ? null : button));
  }
  shortcuts.addEventListener('change', () => {
    save('shortcuts', shortcuts.checked ? 'on' : 'off');
    syncShortcuts();
  });
  function syncShortcuts() {
    document.querySelectorAll('[data-shortcut]').forEach(el => {
      if (!panel.inert && shortcuts.checked) el.setAttribute('aria-keyshortcuts', el.dataset.shortcut);
      else el.removeAttribute('aria-keyshortcuts');
    });
  }

  // The card's perspective matrix uses the original Blender render coordinates.
  const alignCard = () => stage.style.setProperty('--stage-scale', stage.clientWidth / renderWidth);
  alignCard();
  if ('ResizeObserver' in window) new ResizeObserver(alignCard).observe(stage);
  else window.addEventListener('resize', alignCard);

  function readPosts() {
    posts = JSON.parse(data.textContent);
    page = 0;
    tag = '';
    render();
  }

  function render() {
    const filtered = tag ? posts.filter(p => p.tags?.includes(tag)) : posts;
    pages = Math.max(1, Math.ceil(filtered.length / pageSize));
    page = Math.max(0, Math.min(page, pages - 1));
    // Dial numbers always follow the visible list. Read history uses stable slugs.
    group = filtered.slice(page * pageSize, (page + 1) * pageSize)
      .map((post, index) => ({ ...post, ext: fmt(index + 1) }));
    idleLabel = pages > 1 ? 'GROUP ' + (page + 1) + ' / ' + pages : 'HAMMER · SUITE';
    if (state === 'idle') plate.textContent = idleLabel;

    // Reuse the original Blender hit positions and travel vectors in both views.
    stage.querySelectorAll('[data-slot]').forEach(old => {
      const i = Number(old.dataset.slot);
      const p = group[i];
      const hit = document.createElement(p ? 'a' : 'button');
      hit.className = 'key-hit ' + (p ? 'key-post' : 'key-vacant');
      hit.dataset.keyIdx = hit.dataset.slot = i;
      hit.style.cssText = old.style.cssText;
      if (p) {
        hit.href = '/posts/' + p.slug + '/';
        hit.dataset.ext = p.ext;
        hit.dataset.title = p.title;
      } else {
        hit.type = 'button';
        hit.setAttribute('aria-label', '空号分机 ' + digits[i]);
      }
      hit.innerHTML = '<span aria-hidden="true" class="key-legend' + (p ? '' : ' legend-vacant')
        + '"><span class="legend-num">' + digits[i] + '</span>'
        + (p ? '<span class="legend-dot"></span>' : '<span class="legend-sub">' + subs[i] + '</span>') + '</span>';
      old.replaceWith(hit);
    });

    const entries = group.map((p, i) => {
      const attrs = ' href="/posts/' + esc(p.slug) + '/" data-pair-slot="' + i
        + '" data-ext="' + p.ext + '" data-title="' + esc(p.title) + '"';
      return '<a class="card-entry"' + attrs + '><span class="entry-num">' + p.ext
        + '</span><span class="entry-title">' + esc(p.title) + '</span></a>';
    });
    document.querySelector('#card-left-list').innerHTML = entries.slice(0, 5).join('')
      || '<p class="card-empty">当前筛选暂无文章</p>';
    wing.innerHTML = entries.length > 5
      ? '<div class="card-wing-head">分机索引</div><div class="card-entry-list">'
        + entries.slice(5).join('') + '</div>'
      : services;
    const list = document.querySelector('#ledger-list');
    list.innerHTML = articleList(group, spansYears(filtered));
    list.querySelectorAll('.dial-post').forEach(button => { button.hidden = false; });
    if (filter) filter.value = tag;
    document.querySelectorAll('.group-pager').forEach(pager => {
      pager.hidden = pages <= 1;
      pager.querySelector('.pager-info').textContent = '第 ' + (page + 1) + ' / ' + pages + ' 组';
      pager.querySelector('[data-page-dir="-1"]').disabled = page === 0;
      pager.querySelector('[data-page-dir="1"]').disabled = page === pages - 1;
    });
    syncShortcuts();
    syncMessages();
    return filtered.length;
  }

  function syncMessages() {
    const fresh = new Set(posts.filter(p => !get('read.' + p.slug)).map(p => p.slug));
    const unread = fresh.size;
    scene.classList.toggle('has-messages', unread > 0);
    const label = unread ? '全站 ' + unread + ' 篇未读' : '全部已读';
    lamp.title = label;
    lens.setAttribute('aria-label', '留言灯，' + label);
    lamp.setAttribute('aria-label', '留言灯，' + label);
    document.querySelector('.lamp-note span:last-child').textContent = label + ' · 按键直拨';
    document.querySelector('.message-count span:last-child').textContent = label;
    group.forEach((p, i) => {
      const isNew = fresh.has(p.slug);
      document.querySelectorAll('[data-slot="' + i + '"], [data-pair-slot="' + i + '"]').forEach(el => {
        el.classList.toggle('is-unread', isNew);
        el.setAttribute('aria-label', '按 ' + (i + 1) + ' 阅读《' + p.title + '》' + (isNew ? '，未读' : '，已读'));
      });
    });
    figureKeys.forEach((key, i) => {
      const hit = stage.querySelector('.keypad-mobile [data-key-idx="' + i + '"]');
      key.setAttribute('aria-label', hit.getAttribute('aria-label'));
      key.classList.toggle('is-unread', fresh.has(group[i]?.slug));
    });
  }

  function display(text, ext = '––') {
    plate.textContent = text;
    number.textContent = ext;
    figureNumber.textContent = ext;
    if (!reduced.matches && ext !== '––' && plate.animate) {
      for (const el of [plate, number]) {
        el.animate([{ transform: 'rotateX(-68deg)', opacity: 0.3 }, { transform: 'none', opacity: 1 }],
          { duration: 145, easing: 'ease-out' });
      }
    }
  }

  function notice(text) {
    clearTimeout(noticeTimer);
    status.textContent = text;
    noticeTimer = setTimeout(() => { status.textContent = ''; noticeTimer = null; }, 1900);
  }

  function press(index) {
    clearTimeout(releaseTimer);
    releaseTimer = null;
    document.querySelectorAll('.is-pressed, .is-down').forEach(el => el.classList.remove('is-pressed', 'is-down'));
    if (index == null) return;
    document.querySelectorAll(selector).forEach(el => {
      if (indexOf(el) === index) el.classList.add('is-pressed');
    });
    stage.querySelectorAll('[data-patch-idx="' + index + '"]').forEach(el => el.classList.add('is-down'));
  }

  function swing(distance) {
    const cable = stage.clientWidth ? cord : wire;
    if (reduced.matches || !cable.animate) return;
    cable.getAnimations?.().filter(a => a.id === 'swing').forEach(a => a.cancel());
    cable.animate([0, -1, 0.48, -0.2, 0.07, 0].map(x => ({
      transform: 'translateX(' + x * distance + 'px) scaleY(' + (1 - x * 0.012) + ')',
      easing: 'ease-in-out',
    })), { duration: 610, id: 'swing', composite: 'add' });
  }

  function setLifted(up) {
    if (stage.classList.contains('off-hook') === up) return;
    stage.classList.toggle('off-hook', up);
    figure.classList.toggle('raised', up);
    handset.title = up ? '放下听筒' : '提起听筒';
    handset.setAttribute('aria-label', handset.title);
    receiver.setAttribute('aria-label', handset.title);
    swing(up ? 4 : -3);
  }

  function hangUp(audible = true) {
    clearTimeout(callTimer);
    clearTimeout(noticeTimer);
    noticeTimer = null;
    status.textContent = '';
    silence();
    if (audible && state !== 'idle') play('hang');
    state = 'idle';
    stage.classList.remove('is-dialing');
    figure.classList.remove('is-dialing');
    setLifted(false);
    press(null);
    document.querySelectorAll('.is-paired').forEach(el => el.classList.remove('is-paired'));
    display(idleLabel);
  }

  function toggleHandset() {
    setExploded(false);
    if (state !== 'idle') return hangUp();
    state = 'ready';
    setLifted(true);
    play('lift');
    play('ready');
    display('请拨号');
    notice('已提起听筒，请拨号');
    callTimer = setTimeout(() => hangUp(), 8200);
  }

  function dial(index) {
    if (state === 'connecting') return;
    setExploded(false);
    const digit = digits[index];
    const rss = digit === '#';
    const redial = digit === '*';
    const last = redial && get('last');
    const post = redial ? group.find(p => p.slug === last) ?? posts.find(p => p.slug === last) : group[index];
    const ext = post?.ext ?? (rss || redial ? digit : fmt(digit));
    const service = digit === '0' ? '/about/' : rss ? '/feed.xml' : null;
    const href = post ? '/posts/' + post.slug + '/' : service;
    clearTimeout(callTimer);
    silence();
    press(index);
    releaseTimer = setTimeout(() => press(null), 175);
    play('key', index);
    if (!rss && state === 'idle') {
      play('lift');
      setLifted(true);
    }
    if (!href) {
      state = 'busy';
      const reason = redial ? '暂无重拨记录' : '空号';
      display(ext + ' · ' + reason, ext);
      notice(redial ? '请先阅读一篇文章' : group.length ? '空号，请按 1' : '暂无文章');
      play('busy');
      callTimer = setTimeout(() => hangUp(), 1450);
      return;
    }

    state = 'connecting';
    display(rss ? 'RSS' : 'EXT  ' + ext, ext);
    notice(rss ? 'RSS 订阅' : (redial ? '重拨' : '分机 ' + ext) + ' · ' + (post?.title || '关于'));
    if (!rss && !reduced.matches) {
      stage.classList.add('is-dialing');
      figure.classList.add('is-dialing');
    }
    const toneTime = sound.getAttribute('aria-pressed') === 'true' ? 145 : 0;
    const delay = reduced.matches || rss ? toneTime : 350;
    callTimer = setTimeout(() => {
      if (!rss) handoff({
        path: new URL(href, location.href).pathname, time: Date.now(), ext,
        sound: sound.getAttribute('aria-pressed') === 'true',
      });
      location.assign(href);
    }, delay);
  }

  function highlight(e, on) {
    const el = e.target.closest(selector);
    if (!el || el.contains(e.relatedTarget)) return;
    const index = indexOf(el);
    document.querySelectorAll(selector).forEach(item => {
      if (indexOf(item) === index) item.classList.toggle('is-paired', on);
    });
    if (state === 'idle') {
      const post = on && group[index];
      const info = post ? '分机 ' + post.ext + ' · ' + post.title
        : ['重拨', '关于', 'RSS'][index-9] || '空号 ' + fmt(index+1);
      if (!noticeTimer) status.textContent = on ? info : '';
      plate.textContent = post ? 'EXT ' + post.ext + ' · ' + post.date : idleLabel;
    }
  }

  document.addEventListener('pointerover', e => highlight(e, true));
  document.addEventListener('pointerout', e => highlight(e, false));
  document.addEventListener('focusin', e => highlight(e, true));
  document.addEventListener('focusout', e => highlight(e, false));
  document.addEventListener('pointerdown', e => {
    const el = e.target.closest(selector);
    if (el && plainClick(e) && state !== 'connecting') press(indexOf(el));
  });
  for (const event of ['pointerup', 'pointercancel', 'blur']) {
    window.addEventListener(event, () => { if (!releaseTimer) press(null); });
  }
  document.addEventListener('click', e => {
    // Article links keep native navigation, including new tabs and context menus.
    if (e.target.closest('.ledger-link') && plainClick(e)) {
      hangUp(false);
      return;
    }
    const el = e.target.closest(selector);
    if (el && plainClick(e)) {
      e.preventDefault();
      dial(indexOf(el));
      return;
    }
    const pager = e.target.closest('[data-page-dir]');
    if (pager) changePage(Number(pager.dataset.pageDir));
  });

  filter?.addEventListener('change', () => {
    hangUp();
    tag = filter.value;
    page = 0;
    const count = render();
    listStatus.textContent = '共 ' + count + ' 篇文章';
  });

  function changePage(step) {
    if (page + step < 0 || page + step >= pages) return;
    hangUp();
    page += step;
    render();
    listStatus.textContent = '第 ' + (page + 1) + ' 组，共 ' + pages + ' 组';
    if (!dialog.open) document.querySelector('.ledger-link')?.focus();
  }

  document.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing || e.repeat ||
      e.target.matches('input:not([type="checkbox"]),textarea,select') || e.target.isContentEditable) return;
    if (e.target.closest('.telephone-figure [role="button"]') && ['Enter', ' '].includes(e.key)) {
      e.preventDefault();
      e.target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      return;
    }
    if (e.key === 'Escape') {
      if (dialog.open) return; // The native dialog dispatches cancel.
      if (figure.classList.contains('exploded')) {
        setExploded(false);
        hangUp(false);
      } else if (state !== 'idle') {
        e.preventDefault();
        hangUp();
      } else if (!panel.inert) {
        showPhone(false);
        phoneToggle.focus();
      }
      return;
    }
    if (panel.inert || e.target === shortcuts || !shortcuts.checked) return;
    const index = digits.indexOf(e.key);
    if (index !== -1) {
      e.preventDefault();
      dial(index);
    } else if (pages > 1 && ['[', ']'].includes(e.key)) {
      e.preventDefault();
      changePage(e.key === ']' ? 1 : -1);
    }
  });

  lamp.addEventListener('click', () => {
    syncMessages();
    notice(lamp.title);
    play('message');
  });
  handset.addEventListener('click', toggleHandset);
  receiver.addEventListener('click', toggleHandset);
  lens.addEventListener('click', () => lamp.click());

  function setExploded(on) {
    figure.classList.toggle('exploded', on);
    syncDrawing();
    document.querySelector('#phone-heading').textContent = on ? '结构示意' : '分机直拨';
    explode.setAttribute('aria-pressed', String(on));
    explode.textContent = on ? '装回' : '拆解';
  }
  explode.addEventListener('click', () => {
    const on = !figure.classList.contains('exploded');
    hangUp(false);
    setPhoto(false);
    setExploded(on);
    explode.scrollIntoView({ block: 'nearest' });
    if (on) notice('听筒、键帽、机壳、电路板');
  });
  function setPhoto(on) {
    scene.classList.toggle('show-photo', on);
    photo.setAttribute('aria-pressed', String(on));
    photo.textContent = on ? '图解' : '实景';
  }
  photo.addEventListener('click', () => {
    const on = !scene.classList.contains('show-photo');
    setExploded(false);
    setPhoto(on);
    photo.scrollIntoView({ block: 'nearest' });
    if (state === 'idle') notice(on ? '实景电话' : '按键直拨');
  });
  figure.querySelectorAll('[data-part]').forEach(part => {
    part.addEventListener('pointerenter', () => {
      if (figure.classList.contains('exploded')) notice(part.dataset.part);
    });
  });
  reduced.addEventListener('change', () => {
    cord.getAnimations?.().forEach(a => a.cancel());
    wire.getAnimations?.().forEach(a => a.cancel());
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => stage.classList.toggle('out-of-view', !entry.isIntersecting)).observe(stage);
  }
  // Move the same interactive phone into the large view to preserve the call state.
  const dialog = document.querySelector('#phone-dialog');
  const enlarge = document.querySelector('#enlarge-phone');
  const card = document.querySelector('#show-card');
  const surface = dialog.querySelector('.zoom-surface');
  const lineInfo = status.parentElement;
  const canEnlarge = matchMedia('(min-height: 460px)');
  let zoom, opener, project, turnFrame;
  // A front view keeps the touch targets aligned in straight, separate rows.
  const touchLayout = matchMedia('(max-width: 540px), (pointer: coarse)');
  function syncDrawing() {
    const upright = touchLayout.matches && !panel.inert && !figure.classList.contains('exploded');
    if (upright === scene.classList.contains('upright')) return;
    scene.classList.toggle('upright', upright);
    project ??= phoneProjection(figure);
    project(upright || surface.contains(figure) ? 1 : 0);
  }
  touchLayout.addEventListener('change', syncDrawing);
  function turnPhone(progress) {
    if (opener === card) return;
    if (surface.contains(figure)) {
      if (scene.classList.contains('upright')) return;
      project ??= phoneProjection(figure);
      project(progress);
    } else {
      // The mobile photograph's key rows slope up to the right by 6.4°.
      stage.style.transform = progress ? `rotate(${6.4 * progress}deg)` : '';
    }
  }
  function animateZoom(closing) {
    if (reduced.matches || !surface.animate) {
      if (closing) finishZoom();
      else turnPhone(1);
      return;
    }
    if (closing && zoom?.playState === 'running') {
      zoom.reverse();
    } else {
      zoom?.cancel();
      zoom = surface.animate([zoomOrigin(), {}], {
        duration: closing ? 320 : 460,
        direction: closing ? 'reverse' : 'normal',
        easing: closing ? 'cubic-bezier(.78, 0, .62, 1)' : 'cubic-bezier(.28, .08, .16, 1)',
        fill: 'both',
      });
    }
    cancelAnimationFrame(turnFrame);
    function turn() {
      turnPhone(zoom.effect.getComputedTiming().progress);
      if (zoom.playState === 'running') turnFrame = requestAnimationFrame(turn);
    }
    turn();
    zoom.onfinish = closing ? finishZoom : () => turnPhone(1);
  }
  function zoomOrigin() {
    if (opener === card) return { opacity: 0 };
    return scaleFrom(phoneFrame.getBoundingClientRect(), surface.getBoundingClientRect());
  }
  function scaleFrom(from, to) {
    const x = from.left + from.width / 2 - to.left - to.width / 2;
    const y = from.top + from.height / 2 - to.top - to.height / 2;
    return { transform: `translate(${x}px, ${y}px) scale(${from.width / to.width})` };
  }
  function finishZoom() {
    cancelAnimationFrame(turnFrame);
    turnPhone(0);
    zoom?.cancel();
    zoom = null;
    dialog.classList.remove('expanded', 'card-view');
    opener.setAttribute('aria-expanded', 'false');
    dialog.close();
    phoneFrame.append(surface.firstElementChild);
    lineInfo.prepend(status);
    alignCard();
    (opener.getClientRects().length ? opener : photo).focus({ preventScroll: true });
  }
  function collapse() {
    if (!dialog.open || !dialog.classList.contains('expanded')) return;
    dialog.classList.remove('expanded');
    animateZoom(true);
  }
  function syncZoom() {
    enlarge.hidden = !canEnlarge.matches || !dialog.showModal;
    card.hidden = !dialog.showModal;
    if (dialog.open && !opener.getClientRects().length) finishZoom();
  }
  syncZoom();
  window.addEventListener('resize', syncZoom);
  reduced.addEventListener('change', () => {
    if (reduced.matches && zoom?.playState === 'running') zoom.finish();
  });
  function expand(e) {
    if (dialog.open) return;
    opener = e.currentTarget;
    dialog.classList.toggle('card-view', opener === card);
    dialog.setAttribute('aria-label', opener === card ? '分机卡' : '放大电话');
    surface.append(opener === card || scene.classList.contains('show-photo') ? stage : figure);
    dialog.append(status);
    dialog.showModal();
    alignCard();
    opener.setAttribute('aria-expanded', 'true');
    animateZoom(false);
    dialog.classList.add('expanded');
  }
  enlarge.addEventListener('click', expand);
  card.addEventListener('click', expand);
  document.querySelector('#close-phone').addEventListener('click', collapse);
  dialog.addEventListener('click', e => {
    if (e.target === dialog || e.target === surface || e.target === figure) collapse();
  });
  dialog.addEventListener('cancel', e => {
    e.preventDefault();
    if (state !== 'idle') hangUp();
    collapse();
  });

  if (filter) filter.parentElement.hidden = false;
  document.addEventListener('hotelphone:refresh', () => { hangUp(false); readPosts(); });
  window.addEventListener('storage', e => {
    if (!e.key || e.key.startsWith('phone.read.')) syncMessages();
  });
  window.addEventListener('pagehide', () => hangUp(false));
  window.addEventListener('pageshow', e => {
    if (e.persisted) {
      hangUp(false);
      syncMessages();
    }
  });
  readPosts();
  scene.hidden = false;
  if (takeTransfer() && !reduced.matches) {
    setLifted(true);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (state === 'idle') setLifted(false);
    }));
  }
}
