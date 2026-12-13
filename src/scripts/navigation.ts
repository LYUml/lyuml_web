const toggle = document.querySelector<HTMLButtonElement>('.menu-toggle')!;
const nav = document.querySelector<HTMLElement>('#nav-links')!;
const links = Array.from(nav.querySelectorAll<HTMLAnchorElement>('a'));
const background = document.querySelectorAll<HTMLElement>(
  'main, footer, .monogram, .github-profile, .skip-link',
);

function setMenu(open: boolean) {
  for (const item of background) item.inert = open;
  toggle.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('is-open', open);
  document.body.classList.toggle('menu-open', open);
  if (open) links[0].focus();
}

toggle.addEventListener('click', () =>
  setMenu(!nav.classList.contains('is-open')),
);
for (const link of links) link.addEventListener('click', () => setMenu(false));
matchMedia('(min-width: 761px)').addEventListener('change', () =>
  setMenu(false),
);
document.addEventListener('keydown', (event) => {
  if (!nav.classList.contains('is-open')) return;
  if (event.key === 'Escape') {
    setMenu(false);
    toggle.focus();
  }
  if (event.key !== 'Tab') return;
  const last = links[links.length - 1];
  if (event.shiftKey && document.activeElement === toggle) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    toggle.focus();
  }
});

// Observe a narrow reading line and give the last, short section priority at the footer.
const chapters = Array.from(
  document.querySelectorAll<HTMLElement>('main > section'),
);
let readingLine: IntersectionObserver;
let atEnd = false;
function markCurrent() {
  const line = innerHeight * 0.28;
  const chapter = chapters.find((item) => {
    const box = item.getBoundingClientRect();
    return box.top <= line && box.bottom > line;
  });
  const id = atEnd ? 'contact' : chapter?.id === 'life' ? 'about' : chapter?.id;
  for (const link of links) {
    if (link.hash === '#' + id) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
function watchChapters() {
  readingLine?.disconnect();
  const y = Math.floor(innerHeight * 0.28);
  readingLine = new IntersectionObserver(markCurrent, {
    rootMargin: '-' + y + 'px 0px -' + (innerHeight - y - 1) + 'px 0px',
  });
  chapters.forEach((chapter) => readingLine.observe(chapter));
  markCurrent();
}
watchChapters();
window.addEventListener('resize', watchChapters);
// At maximum scroll the footer can extend a fraction of a CSS pixel past the viewport.
new IntersectionObserver(
  ([entry]) => {
    atEnd = entry.intersectionRatio >= 1;
    markCurrent();
  },
  { threshold: 1, rootMargin: '0px 0px 1px' },
).observe(document.querySelector('footer')!);
export {};
