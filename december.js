// A string of lights and a little snow, made of the same characters as the rest
// of the site. script.js loads this in December. It takes itself down when the
// visitor's clock reaches January 1, even if the page is still open.

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isDecember = () => new Date().getMonth() === 11;

// Lights: one wire, hanging in loops, with six bulbs on each.
const LOOP = 180;
const SAG = 20;
const COLORS = ['#ffcb04', '#e5484d', '#3d9bff', '#5fb236'];
const loops = Math.ceil(Math.max(screen.width, innerWidth) / LOOP) + 1;
const drop = (t) => 3 + SAG * 4 * t * (1 - t);

let wire = 'M0 3';
let bulbs = '';
for (let n = 0; n < loops; n++) {
  wire += ` q${LOOP / 2} ${SAG * 2} ${LOOP} 0`;
  for (let k = 0; k < 6; k++) {
    const t = (k + 0.5) / 6;
    const i = n * 6 + k;
    const tilt = (t - 0.5) * -24;
    bulbs += `<g transform="translate(${(n + t) * LOOP} ${drop(t)}) rotate(${tilt})" fill="${COLORS[i % 4]}">
      <g class="glow" style="animation-delay:-${((i * 7) % 11) * 0.4}s"><circle cy="11" r="13" opacity=".2"/><ellipse cy="11" rx="4.6" ry="7"/></g>
      <path class="cap" d="M-2.6 0h5.2v5h-5.2z"/></g>`;
  }
}
const lights = document.createElement('div');
lights.className = 'lights';
lights.setAttribute('aria-hidden', 'true');
lights.innerHTML = `<svg width="${loops * LOOP}" height="54"><path class="wire" d="${wire}"/>${bulbs}</svg>`;
document.querySelector('main').prepend(lights);

// Snow: falls behind the text, across the whole page.
const snow = document.createElement('canvas');
snow.className = 'snow';
snow.setAttribute('aria-hidden', 'true');
let frame;

if (!calm) {
  const c = snow.getContext('2d');
  let wide, high, flakes;
  const between = (a, b) => a + Math.random() * (b - a);
  const flake = (top) => ({ x: between(0, wide), y: top ? -20 : between(0, high), size: between(12, 26), sway: between(0, 7), char: Math.random() < 0.7 ? '*' : '+' });
  const fit = () => {
    const sharp = Math.min(2, devicePixelRatio || 1);
    wide = innerWidth;
    high = innerHeight;
    snow.width = wide * sharp;
    snow.height = high * sharp;
    c.setTransform(sharp, 0, 0, sharp, 0, 0);
    flakes = Array.from({ length: Math.round(Math.min(46, wide / 26)) }, () => flake(false));
  };
  let last = performance.now();
  const fall = (now) => {
    frame = requestAnimationFrame(fall);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    c.clearRect(0, 0, wide, high);
    c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--snow');
    flakes.forEach((f, i) => {
      f.y += f.size * 1.7 * dt;
      f.x += Math.sin(now / 1500 + f.sway) * 14 * dt;
      if (f.y > high + 30) flakes[i] = flake(true);
      c.globalAlpha = 0.35 + (f.size - 12) / 28;
      c.font = f.size + "px 'Share Tech Mono', monospace";
      c.fillText(f.char, f.x, f.y);
    });
  };
  document.body.prepend(snow);
  fit();
  // Phones fire resize when the address bar hides, so only react to a new width.
  addEventListener('resize', () => { if (innerWidth !== wide) fit(); });
  frame = requestAnimationFrame(fall);
}

const clock = setInterval(() => {
  if (isDecember()) return;
  clearInterval(clock);
  cancelAnimationFrame(frame);
  lights.remove();
  snow.remove();
}, 15000);
