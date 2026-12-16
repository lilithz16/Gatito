'use strict';
const cv = document.getElementById('gl'), hc = document.getElementById('hearts');
const gl = cv.getContext('webgl', { antialias: true, alpha: false }), hx = hc.getContext('2d');

// ---------- 1. Imagen -> puntos ----------
const GRID = { pts: null, n: 0, asp: 1 };
function buildPoints(img) {
  const W = img.width, H = img.height, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, W, H).data, arr = []; GRID.asp = W / H;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4; if (d[i + 3] < 128) continue;
    const r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255, l = (r + gg + b) / 3;
    const k = 1.3 + 0.6 * (1 - l);                          // realza los tonos oscuros
    const px = (x / W - .5) * 2 * GRID.asp, py = -(y / H - .5) * 2;
    arr.push(px, py, (l - .35) * .45,                       // el brillo da relieve en z
             Math.min(1, r * k), Math.min(1, gg * k), Math.min(1, b * k), Math.random());
  }
  GRID.pts = new Float32Array(arr); GRID.n = arr.length / 7;
}

// ---------- 2. WebGL ----------
const VS = `
attribute vec3 aPos, aCol; attribute float aSeed;
uniform mat3 uR; uniform float uT, uF, uAsp, uPs, uIntro; varying vec3 vC;
float h(float n){ return fract(sin(n*91.345)*47453.5453); }
void main(){
  vec3 p = aPos;
  p.z += .03*sin(p.x*5.+uT*.9) * cos(p.y*4.+uT*.7);                   // respiración
  p += .004*vec3(sin(uT*2.3+aSeed*90.), cos(uT*2.9+aSeed*70.), 0.);   // brillo granular
  float g = smoothstep(0., 1., clamp(uIntro*1.5 - aSeed*.5, 0., 1.));
  vec3 sc = (vec3(h(aSeed), h(aSeed+1.7), h(aSeed+3.1))*2.-1.) * vec3(4.,3.,2.);
  p = mix(sc, p, g);
  vec3 q = uR * p; float w = 6. - q.z;
  gl_Position = vec4(q.x*uF/uAsp, q.y*uF, -q.z*.15, w);
  gl_PointSize = uPs * 6. / w;
  vC = aCol * (.85 + .3*sin(uT*1.5 + aSeed*40.)*.5);
}`;
const FS = `precision mediump float; varying vec3 vC;
void main(){ vec2 d = gl_PointCoord-.5; if (dot(d,d) > .25) discard; gl_FragColor = vec4(vC, 1.); }`;
const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
  if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
const prog = gl.createProgram();
gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
gl.linkProgram(prog); gl.useProgram(prog);
const A = n => gl.getAttribLocation(prog, n), U = n => gl.getUniformLocation(prog, n);
const loc = { pos: A('aPos'), col: A('aCol'), seed: A('aSeed') };
const uni = {}; for (const n of ['uR','uT','uF','uAsp','uPs','uIntro']) uni[n] = U(n);

// ---------- 3. Corazoncitos flotantes ----------
const COLORS = ['#ff7eb6', '#c9a0ff', '#7fe3ff', '#ffe27a', '#ff9ab0'];
const hearts = Array.from({ length: 36 }, () => ({
  x: Math.random(), y: Math.random(), s: 3 + Math.random() * 5, v: .012 + Math.random() * .03,
  ph: Math.random() * 6.28, col: COLORS[Math.random() * COLORS.length | 0] }));
function heart(x, y, s) {
  hx.beginPath(); hx.moveTo(x, y + s * .35);
  hx.bezierCurveTo(x - s, y - s * .4, x - s * .5, y - s, x, y - s * .45);
  hx.bezierCurveTo(x + s * .5, y - s, x + s, y - s * .4, x, y + s * .35); hx.fill();
}

// ---------- 4. Bucle ----------
let GL_BUF, started = false, t = 0, last = performance.now(), paused = false;
const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
addEventListener('pointermove', e => { mouse.tx = e.clientX / innerWidth * 2 - 1; mouse.ty = e.clientY / innerHeight * 2 - 1; });
addEventListener('keydown', e => { if (e.key === ' ') { paused = !paused; e.preventDefault(); } });
function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  for (const c of [cv, hc]) { c.width = innerWidth * dpr; c.height = innerHeight * dpr; }
  gl.viewport(0, 0, cv.width, cv.height);
}
addEventListener('resize', resize); resize();

function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; if (!paused) t += dt;
  mouse.x += (mouse.tx - mouse.x) * .05; mouse.y += (mouse.ty - mouse.y) * .05;
  const ay = Math.sin(t * .4) * .1 + mouse.x * .45, ax = Math.sin(t * .3 + 1) * .04 + mouse.y * .3;
  const cy = Math.cos(ay), sy = Math.sin(ay), cx = Math.cos(ax), sx = Math.sin(ax);
  const asp = cv.width / cv.height;
  gl.clearColor(.02, .016, .024, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);
  gl.uniformMatrix3fv(uni.uR, false, [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy]);
  gl.uniform1f(uni.uT, t); gl.uniform1f(uni.uAsp, asp);
  gl.uniform1f(uni.uF, Math.min(6 / 1.25, 6 * asp / (GRID.asp * 1.25)));
  const cell = Math.min(cv.width / (GRID.asp * 230 / 1.25 * .5), cv.height / (230 / GRID.asp / 1.25 * .5)) ;
  gl.uniform1f(uni.uPs, Math.max(1.5, Math.min(cv.height / 1.25, cv.width / (GRID.asp * 1.25)) / 230 * 2.1));
  const k = Math.min(1, t / 3.5); gl.uniform1f(uni.uIntro, 1 - Math.pow(1 - k, 3));
  gl.bindBuffer(gl.ARRAY_BUFFER, GL_BUF); const S = 28;
  gl.enableVertexAttribArray(loc.pos);  gl.vertexAttribPointer(loc.pos, 3, gl.FLOAT, false, S, 0);
  gl.enableVertexAttribArray(loc.col);  gl.vertexAttribPointer(loc.col, 3, gl.FLOAT, false, S, 12);
  gl.enableVertexAttribArray(loc.seed); gl.vertexAttribPointer(loc.seed, 1, gl.FLOAT, false, S, 24);
  gl.drawArrays(gl.POINTS, 0, GRID.n);

  hx.clearRect(0, 0, hc.width, hc.height);
  const fade = smoothFade(t);
  for (const h of hearts) {
    if (!paused) { h.y -= h.v * dt; if (h.y < -.05) { h.y = 1.05; h.x = Math.random(); } }
    hx.globalAlpha = fade * (.55 + .45 * Math.sin(t * 2 + h.ph)); hx.fillStyle = h.col;
    heart((h.x + Math.sin(t * .6 + h.ph) * .015) * hc.width, h.y * hc.height, h.s * hc.width / 900 * 1.6);
  }
  requestAnimationFrame(frame);
}
const smoothFade = t => Math.max(0, Math.min(1, (t - 2.5) / 1.5));

const img = new Image();
img.onload = () => {
  buildPoints(img);
  GL_BUF = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, GL_BUF);
  gl.bufferData(gl.ARRAY_BUFFER, GRID.pts, gl.STATIC_DRAW);
  requestAnimationFrame(frame);
};
img.src = CAT_IMG;
