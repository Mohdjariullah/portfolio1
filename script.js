const root = document.documentElement;
const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Day and night. The new theme spreads out from the switch where supported.
const toggle = document.getElementById('switch');
const showState = () => toggle.setAttribute('aria-checked', root.classList.contains('night'));
showState();

toggle.addEventListener('click', () => {
  const flip = () => {
    const night = root.classList.toggle('night');
    showState();
    try { localStorage.setItem('theme', night ? 'night' : 'day'); } catch (e) {}
  };
  if (calm || !document.startViewTransition) return flip();

  const box = toggle.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.startViewTransition(flip).ready.then(() => {
    root.animate(
      { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] },
      { duration: 650, easing: 'cubic-bezier(.22, 1, .36, 1)', pseudoElement: '::view-transition-new(root)' }
    );
  }).catch(() => {});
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
