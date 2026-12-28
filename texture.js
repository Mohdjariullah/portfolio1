// The intro background: slow waves drawn with nothing but characters. They
// brighten around the pointer and stop when nobody can see them.

const canvas = document.getElementById('texture');
const c = canvas.getContext('2d');
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const RAMP = '   ..::-=+*';
const SIZE = 15;
const LINE = 21;

let wide, high, step, cols, rows, frame, visible = false;
let time = 40;
let last = 0;
const pointer = { x: -999, y: -999, heat: 0 };

function fit() {
  const sharp = Math.min(2, devicePixelRatio || 1);
  wide = canvas.clientWidth;
  high = canvas.clientHeight;
  canvas.width = wide * sharp;
  canvas.height = high * sharp;
  c.setTransform(sharp, 0, 0, sharp, 0, 0);
  c.font = SIZE + "px 'Share Tech Mono', monospace";
  c.textBaseline = 'top';
  step = c.measureText('0').width;
  cols = Math.ceil(wide / step);
  rows = Math.ceil(high / LINE);
}

// Ridges: bright where the bent wave crosses zero, empty between them.
function height(x, y) {
  const bend = Math.sin(y * 0.11 + time * 0.13) * 2.2 + Math.sin(x * 0.035 - time * 0.09) * 2.6;
  const wave = Math.sin(x * 0.06 + bend) + Math.sin(y * 0.16 - x * 0.025 + bend * 0.7 + time * 0.11);
  return Math.max(0, 1 - Math.abs(wave) * 1.15);
}

function draw() {
  const style = getComputedStyle(root);
  c.clearRect(0, 0, wide, high);
  for (const lit of [false, true]) {
    if (lit && pointer.heat < 0.02) continue;
    c.fillStyle = style.getPropertyValue(lit ? '--blue' : '--texture');
    c.globalAlpha = lit ? pointer.heat * 0.55 : 1;
    for (let row = 0; row < rows; row++) {
      let line = '';
      for (let col = 0; col < cols; col++) {
        const near = Math.hypot(col * step - pointer.x, row * LINE - pointer.y) < 95;
        const level = lit === (near && pointer.heat >= 0.02) ? height(col, row) : 0;
        line += RAMP[Math.round(level * (RAMP.length - 1))];
      }
      if (line.trim()) c.fillText(line, 0, row * LINE);
    }
  }
  c.globalAlpha = 1;
}

function loop(now) {
  frame = requestAnimationFrame(loop);
  if (now - last < 48) return;
  time += Math.min(0.1, (now - last) / 1000);
  last = now;
  pointer.heat *= 0.96;
  draw();
}

function wake() {
  cancelAnimationFrame(frame);
  if (calm) draw();
  else if (visible && !document.hidden) frame = requestAnimationFrame(loop);
}

document.fonts.load(SIZE + "px 'Share Tech Mono'").finally(() => {
  fit();
  draw();
  canvas.classList.add('ready');
  new ResizeObserver(() => { fit(); draw(); }).observe(canvas);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake(); }).observe(canvas);
  new MutationObserver(draw).observe(root, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', wake);
  if (!calm) {
    addEventListener('pointermove', (e) => {
      const box = canvas.getBoundingClientRect();
      Object.assign(pointer, { x: e.clientX - box.left, y: e.clientY - box.top, heat: 1 });
    }, { passive: true });
  }
});
