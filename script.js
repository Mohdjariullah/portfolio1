const root = document.documentElement;
const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Day and night. eclipse.js plays the change. With reduced motion, or without
// WebGL, the two themes crossfade instead.
const toggle = document.getElementById('switch');
const showState = (night) => toggle.setAttribute('aria-pressed', night);
showState(root.classList.contains('night'));

const eclipse = calm ? null : import('./eclipse.js').catch(() => null);
let turning = false;

async function crossfade(flip) {
  if (!document.startViewTransition) return flip();
  const change = document.startViewTransition(flip);
  change.ready.then(() => {
    root.animate({ opacity: [0, 1] }, { duration: 450, easing: 'ease', pseudoElement: '::view-transition-new(root)' });
  }).catch(() => {});
  await change.finished;
}

toggle.addEventListener('click', async () => {
  if (turning) return;
  turning = true;
  const night = !root.classList.contains('night');
  const flip = () => root.classList.toggle('night', night);
  showState(night);
  try { localStorage.setItem('theme', night ? 'night' : 'day'); } catch (e) {}
  try {
    const show = await eclipse;
    if (!show || !(await show.play(night, flip))) await crossfade(flip);
  } catch (e) {
    flip();
  }
  turning = false;
});

// Sections below the fold ease in. They are only hidden here, by the script
// that shows them again, so the page is complete without JavaScript.
if (!calm && 'IntersectionObserver' in window) {
  const seen = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.remove('waiting');
      seen.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -8% 0px' });

  document.querySelectorAll('.section_title, .section_content > p, .status, .skills_group, .project').forEach((el) => {
    if (el.getBoundingClientRect().top < innerHeight) return;
    el.classList.add('reveal', 'waiting');
    seen.observe(el);
  });
}

// The pointing hand shows up once you have scrolled past the intro.
const topButton = document.getElementById('top-button');
new IntersectionObserver(([entry]) => {
  topButton.classList.toggle('shown', !entry.isIntersecting);
}).observe(document.querySelector('.intro'));

document.getElementById('year').textContent = new Date().getFullYear();

// The section you are reading gets its brackets in the top bar.
const spots = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    const link = document.querySelector('.bar nav a[href="#' + target.id + '"]');
    if (isIntersecting) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }
}, { rootMargin: '-35% 0px -64.9% 0px' });
document.querySelectorAll('.section').forEach((el) => spots.observe(el));

// Search. The index is read from the page, so new projects and skills show up on their own.
const EMAIL = 'jariullah@aidaptics.com';
const search = document.getElementById('search');
const searchIn = document.getElementById('search-in');
const searchList = document.getElementById('search-list');
const goTo = (el) => el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
const text = (el, selector) => el.querySelector(selector).textContent.trim();

const index = [
  ...[...document.querySelectorAll('.section')].map((el) => ({ name: text(el, '.section_title'), kind: 'section', run: () => goTo(el) })),
  ...[...document.querySelectorAll('.project')].map((el) => ({
    name: text(el, '.project_name'),
    kind: 'project',
    words: text(el, '.project_kicker') + ' ' + text(el, '.tags'),
    run: () => {
      el.classList.remove('waiting');
      // Open at full height straight away, or the page is still too short to scroll all the way there.
      el.classList.add('at-once');
      el.open = true;
      goTo(el);
      el.classList.remove('at-once');
      el.querySelector('summary').focus({ preventScroll: true });
    },
  })),
  ...[...document.querySelectorAll('.skills li')].map((el) => ({ name: text(el, 'span'), kind: 'skill', run: () => goTo(document.getElementById('skills')) })),
  {
    name: 'Copy email address',
    kind: 'contact',
    words: 'contact hire ' + EMAIL,
    copy: true,
    run: () => navigator.clipboard.writeText(EMAIL).then(() => 'Copied', () => EMAIL),
  },
  ...[...document.querySelectorAll('.footer_links a[target]')].map((el) => ({ name: el.textContent.trim(), kind: 'link', words: 'social contact', run: () => window.open(el.href, '_blank', 'noopener') })),
  { name: 'Day or night', kind: 'theme', words: 'dark light mode', run: () => toggle.click() },
];
let found = [];
let picked = 0;

function pick(i) {
  picked = (i + found.length) % found.length;
  [...searchList.children].forEach((li, n) => li.setAttribute('aria-selected', n === picked));
  searchIn.setAttribute('aria-activedescendant', 'found-' + picked);
}

function row(name, kind) {
  const li = document.createElement('li');
  const label = document.createElement('span');
  label.textContent = name;
  li.append(label);
  if (kind) {
    const small = document.createElement('small');
    small.textContent = kind;
    li.append(small);
  }
  return li;
}

function closeSearch() {
  searchList.hidden = true;
  searchIn.setAttribute('aria-expanded', 'false');
  searchIn.removeAttribute('aria-activedescendant');
}

function look() {
  const query = searchIn.value.trim().toLowerCase();
  if (!query) return closeSearch();
  const rank = ({ name, kind, words = '' }) => {
    const title = name.toLowerCase();
    if (title.startsWith(query)) return 0;
    if (title.includes(query)) return 1;
    return (kind + ' ' + words).toLowerCase().includes(query) ? 2 : 3;
  };
  found = index.map((item) => [rank(item), item]).filter(([r]) => r < 3).sort((a, b) => a[0] - b[0]).slice(0, 5).map(([, item]) => item);
  searchList.replaceChildren(...found.map((item, i) => {
    const li = row(item.name, item.kind);
    li.id = 'found-' + i;
    li.setAttribute('role', 'option');
    li.addEventListener('pointermove', () => { if (picked !== i) pick(i); });
    li.addEventListener('click', () => choose(i));
    return li;
  }));
  searchList.hidden = false;
  searchIn.setAttribute('aria-expanded', 'true');
  if (found.length) {
    pick(0);
  } else {
    searchIn.removeAttribute('aria-activedescendant');
    const none = row('Nothing found');
    none.setAttribute('role', 'presentation');
    searchList.append(none);
  }
}

async function choose(i) {
  const item = found[i];
  if (!item) return;
  const result = item.run();
  if (item.copy) {
    searchList.children[i].firstChild.textContent = await result;
    await new Promise((done) => setTimeout(done, 1000));
  }
  searchIn.value = '';
  searchIn.blur();
  closeSearch();
}

search.hidden = false;
if (/Mac|iPhone|iPad/.test(navigator.platform)) search.querySelector('kbd').textContent = '\u2318 K';
searchIn.addEventListener('input', look);
searchIn.addEventListener('focus', look);
searchIn.addEventListener('blur', closeSearch);
searchList.addEventListener('pointerdown', (e) => e.preventDefault());
searchIn.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    searchIn.value = '';
    searchIn.blur();
  } else if (found.length && !searchList.hidden && e.key === 'ArrowDown') pick(picked + 1);
  else if (found.length && !searchList.hidden && e.key === 'ArrowUp') pick(picked - 1);
  else if (e.key === 'Enter' && !e.isComposing && !searchList.hidden) choose(picked);
  else return;
  e.preventDefault();
});
addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    searchIn.focus();
    searchIn.select();
  }
});

import('./texture.js');

// Lights and snow, in December only.
if (new Date().getMonth() === 11) import('./december.js');
