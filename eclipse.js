// The change between day and night.
//
// To night: the moon lifts off the switch and covers the sun, the sun flares
// behind it, and the pair becomes a black hole that swallows the page. Then the
// hole shrinks back into the switch. To day: the sun comes out from behind the
// moon and the page comes out of the sun.
//
// Everything is drawn on one canvas above the page. The page itself is only ever
// switched from one theme to the other, so its layout and links never change.

const root = document.documentElement;
const button = document.getElementById('switch');
const TWIST = 1.9; // how tightly everything spirals, in radians per e-fold
const STREAKS = innerWidth < 700 ? 420 : 760;
const SPARKS = 70;
const JOINTS = 28;

const SHARED = `#version 300 es
precision highp float;
uniform vec2 size, c;
uniform float scale, R, time, far;
const float TWIST = ${TWIST.toFixed(2)};
vec3 heatmap(float u) {
  vec3 k = mix(vec3(1., .86, .55), vec3(1., .52, .13), smoothstep(0., .22, u));
  k = mix(k, vec3(1., .27, .50), smoothstep(.22, .46, u));
  k = mix(k, vec3(.80, .22, .88), smoothstep(.46, .66, u));
  k = mix(k, vec3(.45, .30, 1.), smoothstep(.66, .84, u));
  return mix(k, vec3(.22, .48, 1.), smoothstep(.84, 1., u));
}
`;

const SCENE_VERTEX = `#version 300 es
in vec2 corner;
void main() { gl_Position = vec4(corner, 0., 1.); }`;

const SCENE = SHARED + `
uniform sampler2D page, moonMap;
uniform vec2 m;
uniform vec3 near, away;
uniform float veil, ink, fall, smear, sun, hue, corona, ring, lit, stars;
out vec4 o;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
vec4 over(vec4 top, vec4 under) { return top + under * (1. - top.a); }

void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * scale - gl_FragCoord.y) / scale;
  vec2 d = p - c;
  float r = length(d);
  vec2 dir = d / max(r, .001);
  float edge = 1. / scale;
  float out_ = max(r - R, 0.);

  o = vec4(mix(near, away, smoothstep(0., 1., r / far)), 1.) * veil;

  if (stars > 0.) {
    vec2 cell = floor(p / 90.);
    vec2 spot = (cell + .15 + .7 * vec2(hash(cell), hash(cell + 7.))) * 90.;
    float bright = step(.72, hash(cell + 3.)) * (.25 + .5 * hash(cell + 11.));
    o.rgb += vec3(.8, .87, 1.) * bright * stars * veil * smoothstep(1.3, .3, length(p - spot));
  }

  // The page. Each pixel looks up where its piece of the page started: further
  // out, and further back along the spiral. Several looks along the way turn
  // the letters into streaks.
  if (ink > 0.) {
    vec4 sum = vec4(0.);
    float total = 0.;
    float grain = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584))));
    int looks = fall > 0. ? 12 : 1;
    for (int i = 0; i < looks; i++) {
      float w = 1. - float(i) / 16.;
      float pull = max(0., fall - smear * (float(i) + grain) / 12.) * far;
      float from = sqrt(r * r + pull * pull);
      float turn = -TWIST * log(from / max(r, 1.));
      vec2 q = c + from * mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * dir;
      vec2 uv = q / size;
      vec2 inside = step(0., uv) * step(uv, vec2(1.));
      sum += texture(page, uv) * inside.x * inside.y * w;
      total += w;
    }
    sum /= total;
    float fallen = 1. - r / sqrt(r * r + fall * fall * far * far);
    float glow = smoothstep(.12, .7, fallen);
    sum.rgb = mix(sum.rgb, heatmap(clamp(r / far * 1.5, 0., 1.)) * sum.a * 1.25, glow * .85);
    sum *= 1. + glow * .8;
    sum.a = min(sum.a, 1.);
    o = over(sum * ink * veil, o);
  }

  if (sun > 0.) {
    vec3 warm = mix(vec3(1., .42, .05), vec3(1., .80, .27), hue);
    float halo = (.62 * exp(-out_ / (R * .34)) + .25 * exp(-out_ / (R * 1.3)) * veil) * sun;
    o = over(vec4(warm, 1.) * halo, o);
    float k = clamp(r / R, 0., 1.);
    vec3 face = mix(mix(vec3(1., .72, .30), vec3(1., .992, .94), hue), mix(vec3(1., .40, .04), vec3(1., .85, .36), hue), smoothstep(.3, 1., k));
    o = over(vec4(face, 1.) * smoothstep(edge, -edge, r - R) * min(sun * 4., 1.), o);
  }

  // The flare: strongest on the right, broken into short rays.
  if (corona > 0.) {
    float side = pow(.5 + .5 * dot(dir, vec2(.97, -.24)), 2.2);
    float ray = pow(noise(dir * 6. + time * .7), 2.) * 1.3 + pow(noise(dir * 26. - time), 5.) * 3.2;
    float len = R * (.05 + corona * side * (.16 + .62 * ray));
    float f = exp(-out_ / len) * corona;
    o.rgb += vec3(1., .66, .20) * f * (.25 + 1.5 * side);
    o.rgb += vec3(1., .93, .74) * exp(-out_ / (R * .035)) * corona * (.35 + 1.6 * side);
    o.rgb += vec3(1., .50, .12) * exp(-out_ / (R * .9)) * corona * side * .4;
  }

  vec2 dm = (p - m) / (R * 1.012);
  float cover = smoothstep(edge / R, -edge / R, length(dm) - 1.);
  if (cover > 0.) o = over(vec4(texture(moonMap, dm * .497 + .5).rgb * lit, 1.) * cover, o);

  if (ring > 0.) {
    float wide = R * .012 + .55 * edge + .25;
    float beam = 1. + .3 * dot(dir, vec2(cos(time * 1.7), sin(time * 1.7)));
    float line = exp(-pow((r - R * 1.02 - wide) / wide, 2.));
    float big = smoothstep(20., 50., R);
    o.rgb += vec3(1., .95, .82) * line * ring * beam;
    o.rgb += vec3(1., .78, .45) * exp(-pow((r - R * 1.13) / (R * .02), 2.)) * ring * .22 * big;
    o.rgb += vec3(1., .60, .22) * exp(-out_ / (R * .17)) * step(R, r) * ring * .5 * big;
  }
}`;

// Streaks are ribbons laid along the same spiral the page falls down. The whole
// path is worked out here, from four random numbers per streak.
const STREAK_VERTEX = SHARED + `
in vec2 v;     // place along the tail, side of the ribbon
in vec4 seed;
uniform float outward, spark, span, strength;
out float side, glow;
out vec2 place;
out vec3 tint;

void main() {
  float life = spark > .5 ? .22 + .3 * seed.z : .46 + .5 * seed.z;
  float x = (time + (spark > .5 ? 0. : .22) - seed.w * (span + .22)) / life;
  float tail = spark > .5 ? .22 : .36 + .24 * seed.x;
  float head = clamp(x, 0., 1.), end = clamp(x - tail, 0., 1.);
  float r, a;
  vec2 along;
  if (spark > .5) {
    r = R * (1. + mix(head * (2. - head), end * (2. - end), v.x) * (.12 + .95 * seed.x * seed.x));
    a = -.24 + (seed.y - .5) * 2.7;
    along = vec2(1, 0);
  } else {
    // Even steps in log(r) are even steps in angle, which keeps the curve round.
    float begin = R * 1.1 + (far - R) * (.05 + .95 * pow(seed.x, 2.1));
    float twist = TWIST * (.85 + .4 * seed.z);
    vec2 ends = vec2(head, end);
    if (outward > .5) ends = 1. - ends;
    ends = mix(vec2(begin), vec2(R * 1.03), 1. - sqrt(1. - ends));
    r = ends.x * pow(ends.y / ends.x, v.x);
    a = seed.y * 6.28318 + twist * log(begin / r);
    along = normalize(vec2(-1, twist));
  }
  vec2 dir = vec2(cos(a), sin(a));
  vec2 across = -along.y * dir + along.x * vec2(-dir.y, dir.x);
  float thick = (spark > .5 ? 1.5 : .7 + .9 * seed.z) * (1. - .6 * v.x) + .6 / scale;
  vec2 spot = c + dir * r + across * thick * v.y;

  side = v.y;
  place = spot;
  float out_ = length(spot - c) / far;
  glow = step(0., x) * smoothstep(0., .12, x) * smoothstep(0., .16, time) * smoothstep(1. + tail * .5, .75, x) * pow(1. - v.x, 1.2);
  glow *= strength * (spark > .5 ? 1.4 : mix(1.15, .35, smoothstep(.1, .8, out_)));
  tint = spark > .5 ? vec3(1., .80, .42) : heatmap(clamp(pow(max(time, 0.) / (span + .7), 1.3) * .82 + x * .22 + (seed.z - .5) * .22, 0., 1.));
  gl_Position = vec4(spot.x / size.x * 2. - 1., 1. - spot.y / size.y * 2., 0., 1.);
}`;

const STREAK = SHARED + `
in float side, glow;
in vec2 place;
in vec3 tint;
uniform vec2 m;
uniform float solid;
out vec4 o;
void main() {
  float behindMoon = smoothstep(-.6, .6, length(place - m) - R * 1.012);
  float g = glow * (1. - side * side) * behindMoon;
  o = vec4(tint * g, min(g, 1.) * solid);
}`;

// Setting up

const canvas = document.createElement('canvas');
canvas.className = 'eclipse';
canvas.setAttribute('aria-hidden', 'true');
let gl, scene, streak, pageMap, moonMap, ready;

function program(vertex, fragment) {
  const it = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(it, shader);
  }
  gl.linkProgram(it);
  if (!gl.getProgramParameter(it, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(it) || 'link');
  const at = {};
  for (let i = gl.getProgramParameter(it, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
    const { name } = gl.getActiveUniform(it, i);
    at[name] = gl.getUniformLocation(it, name);
  }
  return { it, at, vertices: gl.createVertexArray() };
}

function attribute(it, name, width, data, perInstance) {
  gl.bindVertexArray(it.vertices);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  const where = gl.getAttribLocation(it.it, name);
  gl.enableVertexAttribArray(where);
  gl.vertexAttribPointer(where, width, gl.FLOAT, false, 0, 0);
  if (perInstance) gl.vertexAttribDivisor(where, 1);
}

function map(unit, source) {
  const it = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, it);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  if (source) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return it;
}

async function setUp() {
  gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false, depth: false, failIfMajorPerformanceCaveat: true });
  if (!gl) return false;
  const moon = new Image();
  moon.src = new URL('images/moon.webp', import.meta.url);
  await Promise.all([moon.decode(), loadStyles()]);

  scene = program(SCENE_VERTEX, SCENE);
  attribute(scene, 'corner', 2, [-1, -1, 3, -1, -1, 3]);
  streak = program(STREAK_VERTEX, STREAK);
  const strip = [];
  for (let i = 0; i <= JOINTS; i++) strip.push(i / JOINTS, -1, i / JOINTS, 1);
  attribute(streak, 'v', 2, strip);
  attribute(streak, 'seed', 4, Array.from({ length: STREAKS * 4 }, Math.random), true);

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  pageMap = map(0);
  moonMap = map(1, moon);
  gl.useProgram(scene.it);
  gl.uniform1i(scene.at.page, 0);
  gl.uniform1i(scene.at.moonMap, 1);
  return true;
}

// Get the slow parts out of the way while nobody is waiting for them.
const idle = window.requestIdleCallback || ((f) => setTimeout(f, 300));
const prepare = () => (ready ||= setUp().catch(() => false));
if (document.readyState === 'complete') idle(prepare);
else addEventListener('load', () => idle(prepare));

// A picture of the page, in either theme, without touching the page

let styles = '';

async function dataUri(url) {
  const file = await (await fetch(url)).blob();
  return new Promise((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(reader.result);
    reader.onerror = fail;
    reader.readAsDataURL(file);
  });
}

async function loadStyles() {
  const sheet = document.querySelector('link[rel="stylesheet"]').href;
  const text = await (await fetch(sheet)).text();
  const names = [...new Set([...text.matchAll(/url\(([^)]+)\)/g)].map((found) => found[1]))].filter((name) => !name.includes('moon'));
  const files = await Promise.all(names.map((name) => dataUri(new URL(name, sheet))));
  styles = names.reduce((all, name, i) => all.replaceAll(`url(${name})`, `url(${files[i]})`), text);
}

async function picture(night, wide, high, scale) {
  const down = scrollY;
  const copy = document.body.cloneNode(true);
  const originals = [...document.body.querySelectorAll('*')];
  const copies = [...copy.querySelectorAll('*')];
  const twin = (el) => copies[originals.indexOf(el)];
  const visible = (box) => box.bottom > 0 && box.top < high && box.width > 0;
  const photos = [];

  // What is off the screen only needs its height.
  document.querySelectorAll('.intro, .section, .footer').forEach((el) => {
    const box = el.getBoundingClientRect();
    if (visible(box)) return;
    twin(el).style.height = box.height + 'px';
    twin(el).replaceChildren();
  });
  document.querySelectorAll('img').forEach((el) => {
    const box = el.getBoundingClientRect();
    const it = twin(el);
    it.removeAttribute('src');
    it.style.cssText += `width:${box.width}px;height:${box.height}px;visibility:hidden`;
    if (visible(box) && el.naturalWidth && el.checkVisibility?.({ visibilityProperty: true }) !== false) photos.push([el, box]);
  });
  document.getAnimations().forEach(({ effect }) => {
    const it = effect.pseudoElement ? null : twin(effect.target);
    if (!it) return;
    const now = getComputedStyle(effect.target);
    it.style.transform = now.transform;
    it.style.opacity = now.opacity;
  });
  const typed = copy.querySelector('#search-in');
  typed.setAttribute('value', typed.value);
  copy.querySelectorAll('script, canvas, .skip, #search-list, #top-button').forEach((el) => el.remove());

  const xml = new XMLSerializer().serializeToString(copy);
  const image = new Image();
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" class="${night ? 'night' : ''}" width="${innerWidth}" height="${high}" style="font-size:${getComputedStyle(root).fontSize}">
    <style><![CDATA[${styles}
      *, *::before, *::after { animation: none !important; transition: none !important; }
      body { width: ${wide}px; background: none; transform: translateY(${-down}px); }
      body::before { display: none; }
      .bar { position: relative; top: ${down}px; background: none; }
      main { clip-path: inset(${down}px 0 0); }
      #switch { visibility: hidden; }
    ]]></style>
    <foreignObject width="${wide}" height="${high}">${xml}</foreignObject></svg>`);
  await image.decode();

  const sheet = document.createElement('canvas');
  sheet.width = Math.round(wide * scale);
  sheet.height = Math.round(high * scale);
  const pen = sheet.getContext('2d');
  pen.scale(scale, scale);
  const bar = document.querySelector('.bar').offsetHeight;
  for (const [el, box] of photos) {
    pen.save();
    pen.beginPath();
    pen.rect(0, bar, wide, high);
    pen.clip();
    pen.beginPath();
    pen.roundRect(box.left, box.top, box.width, box.height, parseFloat(getComputedStyle(el).borderRadius) || 0);
    pen.clip();
    pen.drawImage(el, box.left, box.top, box.width, box.height);
    pen.restore();
  }
  pen.drawImage(image, 0, 0, innerWidth, high);
  return sheet;
}

// The two scripts. Times are in seconds.

const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => x * x * x * (x * (x * 6 - 15) + 10);
const during = (t, from, to, curve = smooth) => curve(clamp((t - from) / (to - from)));
const mix = (a, b, k) => a + (b - a) * k;

function keyed(t, stops) {
  let i = 1;
  while (i < stops.length - 1 && t > stops[i][0]) i++;
  const [from, a] = stops[i - 1];
  const [to, b] = stops[i];
  const k = during(t, from, to, (x) => x * x * (3 - 2 * x));
  return a.map((v, n) => mix(v, b[n], k));
}

const NIGHT = {
  length: 2.4,
  flip: 0.56,
  at: (t) => ({
    out: during(t, 0, 0.66) - during(t, 1.8, 2.34),
    apart: 1 - during(t, 0, 0.6),
    veil: during(t, 0.1, 0.54) - during(t, 1.86, 2.4),
    near: [0, 0, 0],
    away: [0.012, 0.012, 0.022],
    ink: during(t, 0.16, 0.5),
    fall: during(t, 0.7, 1.78, (x) => x ** 2.1) * 1.04,
    smear: during(t, 0.75, 1.2) * 0.075,
    sun: 1 - during(t, 0.5, 0.62),
    hue: 1 - 0.35 * during(t, 0.2, 0.6),
    lit: 1 - during(t, 0.24, 0.62),
    corona: during(t, 0.36, 0.7) * (1 - during(t, 0.8, 0.98)),
    ring: during(t, 0.8, 0.9) * (1 - 0.35 * during(t, 1.9, 2.35)),
    stars: during(t, 0.6, 1) * 0.8,
    sparks: t - 0.52,
    streaks: t - 0.78,
    strength: 1 - during(t, 1.75, 2.1),
    span: 0.62,
    solid: 0,
  }),
};

const DAY = {
  length: 2.35,
  flip: 0.5,
  at: (t) => ({
    out: during(t, 0, 0.56) - during(t, 1.54, 2.2),
    apart: during(t, 0.36, 1.42),
    veil: during(t, 0.04, 0.46) - during(t, 1.92, 2.34),
    near: keyed(t, [[0.5, [0, 0, 0]], [0.86, [0.93, 0.47, 0.10]], [1.2, [1, 0.86, 0.68]], [1.62, [1, 1, 1]]]),
    away: keyed(t, [[0.5, [0.01, 0.01, 0.02]], [0.9, [0.25, 0.08, 0.10]], [1.24, [0.78, 0.70, 0.93]], [1.72, [1, 1, 1]]]),
    ink: during(t, 0.86, 1.2),
    fall: (1 - during(t, 0.8, 1.86, (x) => 1 - (1 - x) ** 2.6)) * 1.04,
    smear: (1 - during(t, 1.2, 1.75)) * -0.06,
    sun: during(t, 0.3, 0.6),
    hue: during(t, 0.55, 1.25),
    lit: during(t, 0.7, 1.4),
    corona: during(t, 0.42, 0.66) * (1 - during(t, 0.7, 1.1)) * 0.55,
    ring: 0.65 * (1 - during(t, 0.24, 0.5)),
    stars: during(t, 0.1, 0.4) * 0.8 * (1 - during(t, 0.5, 0.8)),
    sparks: t - 0.5,
    streaks: t - 0.56,
    strength: 1 - during(t, 1.5, 1.95),
    span: 0.6,
    solid: during(t, 0.7, 1.1),
  }),
};

function send(it, values) {
  gl.useProgram(it.it);
  for (const name in values) {
    const where = it.at[name];
    const value = values[name];
    if (!where) continue;
    if (value.length === 3) gl.uniform3fv(where, value);
    else if (value.length === 2) gl.uniform2fv(where, value);
    else gl.uniform1f(where, value);
  }
}

const still = (e) => e.preventDefault();
canvas.addEventListener('wheel', still, { passive: false });
canvas.addEventListener('touchmove', still, { passive: false });

/** Plays the change. Resolves to false when it cannot, so the caller can fall back. */
export async function play(night, flip) {
  if (!(await prepare()) || gl.isContextLost()) return false;

  const plan = night ? NIGHT : DAY;
  const wide = root.clientWidth;
  const high = innerHeight;
  const scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.3e6 / (wide * high)));
  canvas.width = Math.round(wide * scale);
  canvas.height = Math.round(high * scale);
  gl.viewport(0, 0, canvas.width, canvas.height);

  // Where a browser will not hand over the picture, the page just fades.
  let drawn = false;
  try {
    const sheet = await picture(night, wide, high, scale);
    gl.deleteTexture(pageMap);
    pageMap = map(0, sheet);
    drawn = true;
  } catch (e) {}

  const box = button.getBoundingClientRect();
  const small = 12;
  const gap = 34 / small;
  const home = [box.right - 16, box.top + 16];
  const centre = [wide / 2, high / 2];
  const large = Math.min(130, Math.max(58, Math.min(wide, high) * 0.135));

  const draw = (t) => {
    const now = plan.at(t);
    const R = small * (large / small) ** now.out;
    const along = (R - small) / (large - small);
    const c = [mix(home[0], centre[0], along), mix(home[1], centre[1], along)];
    const far = Math.hypot(Math.max(c[0], wide - c[0]), Math.max(c[1], high - c[1]));
    const m = [c[0] - now.apart * gap * R, c[1]];
    const shared = { size: [wide, high], c, m, R, scale, far };

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    send(scene, { ...now, ...shared, time: t, ink: drawn ? now.ink : 0 });
    gl.bindVertexArray(scene.vertices);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindVertexArray(streak.vertices);
    for (const [spark, time, span, count] of [[0, now.streaks, now.span, STREAKS], [1, now.sparks, 0.16, SPARKS]]) {
      if (time <= 0 || now.strength <= 0) continue;
      send(streak, { ...shared, time, span, spark, outward: night ? 0 : 1, strength: now.strength, solid: now.solid });
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (JOINTS + 1) * 2, count);
    }
  };

  draw(0);
  document.body.append(canvas);
  button.classList.add('turning');

  let flipped = false;
  let stop = false;
  const end = () => { stop = true; };
  addEventListener('resize', end);
  canvas.addEventListener('webglcontextlost', end);

  await new Promise((done) => {
    let start;
    const frame = (stamp) => {
      start ??= stamp;
      const t = (stamp - start) / 1000;
      if (!flipped && (stop || t >= plan.flip)) {
        flipped = true;
        flip();
      }
      if (stop || t >= plan.length) return done();
      draw(t);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });

  removeEventListener('resize', end);
  canvas.removeEventListener('webglcontextlost', end);
  button.classList.remove('turning');
  canvas.remove();
  canvas.width = canvas.height = 1;
  if (!gl.isContextLost()) {
    gl.deleteTexture(pageMap);
    pageMap = map(0);
  }
  return true;
}
