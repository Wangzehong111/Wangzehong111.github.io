// The same anchor list serves as the desktop rail and the mobile disclosure.
const toc = document.getElementById('post-toc');
const toggle = document.getElementById('toc-toggle');
const header = document.querySelector('.site-header');
const narrow = matchMedia('(max-width: 899px)');
const sections = Array.from(toc.querySelectorAll('a'), link => ({
  link, heading: document.getElementById(link.getAttribute('href').slice(1)),
}));
let current;

function highlight() {
  const top = header.offsetHeight + 32;
  let active = sections[0];
  for (const section of sections) {
    if (section.heading.getBoundingClientRect().top > top) break;
    active = section;
  }
  // Several headings can share the final scroll position in a short article.
  if (scrollY + innerHeight >= document.documentElement.scrollHeight - 1) {
    active = sections.find(s => s.heading.matches(':target') && s.heading.getBoundingClientRect().top >= top - 32)
      || (scrollY > 0 ? sections.at(-1) : active);
  }
  if (active === current) return;
  current?.link.removeAttribute('aria-current');
  current = active;
  current.link.setAttribute('aria-current', 'location');
  if (!narrow.matches && !toc.contains(document.activeElement)) revealCurrent();
}

function revealCurrent() {
  const link = current.link.getBoundingClientRect();
  const box = toc.getBoundingClientRect();
  if (link.top < box.top) toc.scrollTop += link.top - box.top;
  if (link.bottom > box.bottom) toc.scrollTop += link.bottom - box.bottom;
}

function setOpen(open) {
  toggle.setAttribute('aria-expanded', String(open));
  toc.hidden = narrow.matches && !open;
  if (open) {
    revealCurrent();
    current.link.focus({ preventScroll: true });
  }
}
toggle.hidden = false;
setOpen(false);
toggle.addEventListener('click', () => setOpen(toc.hidden));
narrow.addEventListener('change', () => {
  if (narrow.matches && toc.contains(document.activeElement)) toggle.focus();
  setOpen(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && narrow.matches && !toc.hidden) {
    setOpen(false);
    toggle.focus();
  }
});
document.addEventListener('click', e => {
  if (narrow.matches && !toc.hidden && e.target !== toggle) setOpen(false);
});
document.addEventListener('focusin', e => {
  if (narrow.matches && !toc.hidden && !toc.contains(e.target) && e.target !== toggle) setOpen(false);
});
window.addEventListener('scroll', highlight, { passive: true });
window.addEventListener('hashchange', highlight);
if ('ResizeObserver' in window) new ResizeObserver(highlight).observe(document.querySelector('.reading-column'));
highlight();
