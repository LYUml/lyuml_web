export {};
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const requestedReduction =
  new URLSearchParams(location.search).get('motion') === 'reduce';
const motionReduced = () => reduced.matches || requestedReduction;
const applyMotionPreference = () => {
  document.body.classList.toggle('is-reduced-motion', motionReduced());
  document.documentElement.dataset.kineticMotion = motionReduced()
    ? 'reduce'
    : 'full';
};
applyMotionPreference();
reduced.addEventListener('change', applyMotionPreference);

const curve = 'cubic-bezier(.22,1,.36,1)';
const animations = new Set<Animation>();
function finite(el: Element, frames: Keyframe[], duration = 700, delay = 0) {
  if (motionReduced()) return;
  const a = el.animate(frames, {
    duration,
    delay,
    easing: curve,
    fill: 'both',
  });
  animations.add(a);
  a.finished
    .then(() => {
      a.cancel();
      animations.delete(a);
    })
    .catch(() => animations.delete(a));
  return a;
}
if (!location.hash || location.hash === '#home') {
  document
    .querySelectorAll('.hero h1 > span > span')
    .forEach((el, i) =>
      finite(
        el,
        [{ transform: 'translateY(105%) skewY(4deg)' }, { transform: 'none' }],
        960,
        i * 90,
      ),
    );
  document.querySelectorAll('.hero-introduction > *').forEach((el, i) =>
    finite(
      el,
      [
        { opacity: 0, transform: 'translateY(18px)' },
        { opacity: 1, transform: 'none' },
      ],
      720,
      250 + i * 80,
    ),
  );
}
// Word-level clipping is limited to large display headings, never paragraph text.
const entrances = new WeakMap<Element, () => void>();
const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      entrances.get(entry.target)?.();
      entrances.delete(entry.target);
    }
  },
  { threshold: 0.14, rootMargin: '0px 0px -4% 0px' },
);
function once(el: Element, run: () => void) {
  entrances.set(el, run);
  observer.observe(el);
}
document
  .querySelectorAll('.chapter h2,.contact-section h2,.research-index h2,.skills-heading h3')
  .forEach((title) => {
    const name = Array.from(title.childNodes)
      .map((node) => (node.nodeName === 'BR' ? ' ' : node.textContent))
      .join('')
      .replace(/\s+/g, ' ')
      .trim();
    title.setAttribute('aria-label', name);
    for (const node of Array.from(title.childNodes)) {
      if (node.nodeType !== Node.TEXT_NODE) continue;
      const fragment = document.createDocumentFragment();
      (node.textContent ?? '').split(/(\s+)/).forEach((word) => {
        if (!word.trim()) {
          fragment.append(document.createTextNode(word));
          return;
        }
        const clip = document.createElement('span');
        clip.className = 'heading-clip';
        clip.setAttribute('aria-hidden', 'true');
        const inside = document.createElement('span');
        inside.textContent = word;
        clip.append(inside);
        fragment.append(clip);
      });
      node.replaceWith(fragment);
    }
    once(title, () =>
      title
        .querySelectorAll('.heading-clip>span')
        .forEach((word, i) =>
          finite(
            word,
            [
              { transform: 'translateY(105%) rotate(2deg)' },
              { transform: 'translateY(0) rotate(0)' },
            ],
            800,
            i * 55,
          ),
        ),
    );
  });
document
  .querySelectorAll<HTMLDetailsElement>('.experience')
  .forEach((details) => {
    details.addEventListener('toggle', () => {
      if (!details.open) return;
      details
        .querySelectorAll(
          '.work-category,h3,.supervisor,li,.experience-story p,.tags',
        )
        .forEach((el, i) =>
          finite(
            el,
            [
              { opacity: 0, transform: 'translateY(10px)' },
              { opacity: 1, transform: 'translateY(0)' },
            ],
            450,
            i * 30,
          ),
        );
    });
  });
document.querySelectorAll('.award,.skill-group').forEach((el) =>
  once(el, () =>
    finite(
      el,
      [
        { opacity: 0.2, transform: 'translateY(18px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      650,
    ),
  ),
);

// Local illustration loops are independently stopped when hidden or off screen.
type LoopGroup = { animations: Animation[]; visible: boolean };
const groups = new Map<Element, LoopGroup>();
const loopsObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      const group = groups.get(entry.target);
      if (group) group.visible = entry.isIntersecting;
    });
    syncLoops();
  },
  { threshold: 0.05 },
);
function loop(
  groupEl: Element,
  el: Element,
  keyframes: Keyframe[],
  duration: number,
  delay = 0,
  easing = 'ease-in-out',
) {
  const a = el.animate(keyframes, {
    duration,
    delay,
    easing,
    iterations: Infinity,
  });
  a.pause();
  let group = groups.get(groupEl);
  if (!group) {
    group = { animations: [], visible: false };
    groups.set(groupEl, group);
    loopsObserver.observe(groupEl);
  }
  group.animations.push(a);
}
function syncLoops() {
  groups.forEach((group) =>
    group.animations.forEach((a) => {
      if (group.visible && !document.hidden && !motionReduced()) a.play();
      else {
        a.pause();
        if (motionReduced()) a.currentTime = 0;
      }
    }),
  );
}
const music = document.querySelector('.music-wave');
if (music) {
  // The fixed peak shares the track's top and bottom edges as the other bars move.
  music.querySelectorAll('.sound-lines path:not([data-peak])').forEach((el, i) =>
    loop(
      music,
      el,
      [
        { transform: 'scaleY(.6)', opacity: 0.55 },
        { transform: 'scaleY(1)', opacity: 1 },
        { transform: 'scaleY(.6)', opacity: 0.55 },
      ],
      1000 + (i % 7) * 170,
      i * 33,
    ),
  );
}
const sport = document.querySelector('.sport-art'),
  route = sport?.querySelector<SVGPathElement>('.runner-route'),
  runner = sport?.querySelector('.runner-dot');
if (sport && route && runner) {
  const length = route.getTotalLength();
  const frames = Array.from({ length: 97 }, (_, i) => {
    const p = route.getPointAtLength((length * i) / 96);
    return { transform: `translate(${p.x}px,${p.y}px)`, offset: i / 96 };
  });
  loop(sport, runner, frames, 8500, 0, 'linear');
}
reduced.addEventListener('change', () => {
  animations.forEach((a) => a.cancel());
  animations.clear();
  syncLoops();
});
document.addEventListener('visibilitychange', syncLoops);
