/* =========================================================================
   ocean.js — the backdrop for the shark theme.

   Two canvases behind the page. The first is a WebGL shader painting the
   water: a moonlit horizon at the top of the page that turns into sea foam
   seen from above as you scroll. The second, on the landing page only, draws
   two sharks breaching, with their spray, foam and reflections.

   main.js calls Ocean.start() / Ocean.stop() when the theme changes. Without
   WebGL the CSS gradient on <body> shows instead.
   ========================================================================= */
(function () {
  'use strict';

  var VERT = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }';

  var FRAG = [
    'precision highp float;',
    'uniform vec2 uRes; uniform float uTime; uniform float uTilt;',
    'float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*0.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }',
    'float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);',
    '  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }',
    'float fbm(vec2 p){ float v = 0.0, a = 0.5; for(int i=0;i<5;i++){ v += a*noise(p); p = mat2(1.6,1.2,-1.2,1.6)*p; a *= 0.5; } return v; }',
    'float ridge(vec2 p){ float v = 0.0, a = 0.6; for(int i=0;i<4;i++){ float n = 1.0-abs(2.0*noise(p)-1.0); v += a*n*n*n; p = mat2(1.6,1.2,-1.2,1.6)*p; a *= 0.5; } return v; }',

    /* Horizon view. uv.y runs from the bottom of the screen. */
    'vec3 horizon(vec2 uv, float asp){',
    '  float h = 0.46; vec3 col;',
    '  float moon = exp(-pow((uv.x-0.97)/0.34, 2.0));',
    '  if(uv.y > h){',
    '    float k = (uv.y-h)/(1.0-h);',
    '    col = mix(vec3(0.075,0.255,0.345), vec3(0.030,0.115,0.200), smoothstep(0.0,0.75,k));',
    '    float c = fbm(vec2(uv.x*asp*1.1 + uv.y*1.4 + uTime*0.008, uv.y*13.0 - uv.x*2.2));',
    '    col += (c-0.5)*0.16*smoothstep(0.02,0.3,k)*vec3(0.5,0.85,1.0);',
    '    col += moon*0.07*(1.0-k)*vec3(0.5,0.9,1.0);',
    '    col += vec3(0.12,0.27,0.30)*exp(-k*38.0);',
    '  } else {',
    '    float d = h-uv.y; float z = 1.0/(d+0.035);',
    '    col = mix(vec3(0.105,0.250,0.395), vec3(0.012,0.045,0.100), smoothstep(0.0,0.30,d));',
    '    vec2 w = vec2((uv.x-0.5)*asp*z*2.2, z*3.4);',
    '    float r = noise(w*vec2(1.0,2.2) + vec2(uTime*0.12, uTime*0.55));',
    '    r = mix(r, noise(w*vec2(2.3,4.1) - vec2(uTime*0.2, -uTime*0.3)), 0.4);',
    '    float near = smoothstep(0.0,0.09,d);',
    '    col += (r-0.5)*0.085*near*vec3(0.55,0.8,1.0);',
    '    col += moon*(0.16*(1.0-d*1.4) + pow(smoothstep(0.42,0.85,r),2.0)*0.55*near)*vec3(0.45,0.68,0.95);',
    '    col += vec3(0.10,0.22,0.27)*exp(-d*70.0);',
    '  }',
    '  return col;',
    '}',

    /* Looking straight down: dark water laced with foam. */
    'vec3 foam(vec2 uv, float asp){',
    '  vec2 p = vec2(uv.x*asp, uv.y)*2.6; float t = uTime*0.035;',
    '  vec2 w = vec2(fbm(p + vec2(t, -t)), fbm(p + vec2(5.2, 1.3) - t));',
    '  float body = fbm(p*0.9 + w*1.8 + vec2(0.0, t));',
    '  float mask = smoothstep(0.40, 0.72, body - (uv.x+uv.y-1.0)*0.10);',
    '  float lace = ridge(p*2.4 + w*3.0 + t);',
    '  float grain = fbm(p*9.0 + w*4.0);',
    '  vec3 col = mix(vec3(0.008,0.055,0.130), vec3(0.055,0.250,0.400), smoothstep(0.25,0.75,body));',
    '  float f = smoothstep(0.35,0.85,lace)*(0.18 + mask*0.9) + mask*mask*smoothstep(0.35,0.7,grain)*0.55;',
    '  return mix(col, vec3(0.74,0.87,0.95), clamp(f,0.0,0.92));',
    '}',

    'void main(){',
    '  vec2 uv = gl_FragCoord.xy/uRes; float asp = uRes.x/uRes.y;',
    '  vec3 col = uTilt < 0.999 ? horizon(uv, asp) : vec3(0.0);',
    '  if(uTilt > 0.001) col = mix(col, foam(uv, asp)*0.62, uTilt);',
    '  col += (hash(gl_FragCoord.xy)-0.5)/255.0;',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var state = null;

  function canvas(cls) {
    var c = document.createElement('canvas');
    c.className = 'ocean-canvas ' + cls;
    c.setAttribute('aria-hidden', 'true');
    document.body.appendChild(c);
    return c;
  }

  function initGl(c) {
    var gl = c.getContext('webgl', { antialias: false });
    if (!gl) return null;
    var prog = gl.createProgram();
    [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]].forEach(function (s) {
      var sh = gl.createShader(s[0]);
      gl.shaderSource(sh, s[1]);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh));
      gl.attachShader(prog, sh);
    });
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    return {
      gl: gl,
      res: gl.getUniformLocation(prog, 'uRes'),
      time: gl.getUniformLocation(prog, 'uTime'),
      tilt: gl.getUniformLocation(prog, 'uTilt')
    };
  }

  function resize() {
    var w = window.innerWidth, h = window.innerHeight;
    // The water is soft, so it renders below screen resolution to stay cheap.
    state.water.width = Math.round(w * 0.8);
    state.water.height = Math.round(h * 0.8);
    if (state.gl) state.gl.gl.viewport(0, 0, state.water.width, state.water.height);
    var sharp = Math.min(window.devicePixelRatio || 1, 1.5);
    state.life.width = w * sharp;
    state.life.height = h * sharp;
    state.lifeCtx.setTransform(sharp, 0, 0, sharp, 0, 0);
    if (state.leap) {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      state.leap.width = w * dpr;
      state.leap.height = h * dpr;
      state.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  // 0 while the hero is on screen, 1 once scrolled into the content.
  function tiltAmount() {
    // Only the landing page has the horizon; elsewhere you look straight down.
    if (!state.landing) return 1;
    var h = window.innerHeight;
    var t = Math.max(0, Math.min(1, (window.scrollY - h * 0.25) / (h * 0.75)));
    return t * t * (3 - 2 * t);
  }

  /* --- The leaping sharks ------------------------------------------------

     Each shark is built every frame around a flexible spine, so the body can
     bend as it turns over and the tail can beat. Its centre of mass follows a
     real ballistic arc (it comes up from below, hangs at the top and falls
     back in), and the water it carries sheets off it on the way out. */

  // Half-depths of the body above and below the spine, u = 0 snout to 1 tail.
  function depth(u) {
    if (u < 0.3) return 32 * Math.pow(u / 0.3, 0.62);
    var k = (u - 0.3) / 0.7;
    return 32 - 25 * Math.pow(k, 1.7);
  }
  function top(u) { return depth(u) * 0.47; }
  function belly(u) { return depth(u) * 0.53; }

  // Lays the spine out around the centre of mass for one moment of the leap.
  function spine(f) {
    var N = 24, L = 168 * f.s, uc = 0.38, pts = [];
    // Each part of the body takes the angle the head had a moment earlier,
    // so a turn flows down it from snout to tail, plus a slow tail sweep.
    function ang(u) {
      return f.angle(f.t - 0.17 * u) + f.sway * Math.sin(f.phase - 4 * u) * Math.pow(u, 1.6);
    }
    var ic = Math.round(uc * N);
    pts[ic] = { x: f.x, y: f.y };
    for (var i = ic + 1; i <= N; i++) {
      var a = ang((i - 0.5) / N);
      pts[i] = { x: pts[i - 1].x - Math.cos(a) * L / N, y: pts[i - 1].y - Math.sin(a) * L / N };
    }
    for (i = ic - 1; i >= 0; i--) {
      a = ang((i + 0.5) / N);
      pts[i] = { x: pts[i + 1].x + Math.cos(a) * L / N, y: pts[i + 1].y + Math.sin(a) * L / N };
    }
    for (i = 0; i <= N; i++) pts[i].a = ang(i / N);
    // A point (u along the body, h towards the back) in screen space. The
    // tail fin past u = 1 carries on along the last stretch of the spine.
    f.at = function (u, h) {
      var j, p, a2;
      if (u >= 1) {
        p = pts[N]; a2 = pts[N].a;
        var d = (u - 1) * L * f.tail;
        return { x: p.x - Math.cos(a2) * d + Math.sin(a2) * h * f.s, y: p.y - Math.sin(a2) * d - Math.cos(a2) * h * f.s };
      }
      var t = Math.max(0, u) * N;
      j = Math.min(N - 1, Math.floor(t));
      var r = t - j, q = pts[j + 1];
      p = pts[j];
      a2 = p.a + (q.a - p.a) * r;
      return {
        x: p.x + (q.x - p.x) * r + Math.sin(a2) * h * f.s,
        y: p.y + (q.y - p.y) * r - Math.cos(a2) * h * f.s
      };
    };
    f.pts = pts;
    return f;
  }

  function sharkPaths(f) {
    var at = f.at, body = new Path2D(), back = new Path2D(), fin = new Path2D();
    function M(p, u, h) { var q = at(u, h); p.moveTo(q.x, q.y); }
    function Lto(p, u, h) { var q = at(u, h); p.lineTo(q.x, q.y); }
    function Q(p, cu, ch, u, h) { var c = at(cu, ch), q = at(u, h); p.quadraticCurveTo(c.x, c.y, q.x, q.y); }
    var u;

    // Snout, then along the back to the first dorsal fin.
    M(body, 0, 1.5);
    for (u = 0.02; u <= 0.335; u += 0.025) Lto(body, u, top(u));
    Q(body, 0.37, 24, 0.445, 40);           // tall, raked dorsal fin
    Q(body, 0.43, 22, 0.475, top(0.475));
    for (u = 0.5; u <= 0.79; u += 0.03) Lto(body, u, top(u));
    Q(body, 0.815, top(0.8) + 5, 0.845, top(0.84) + 6);   // second dorsal
    Lto(body, 0.85, top(0.85));
    for (u = 0.88; u <= 0.98; u += 0.03) Lto(body, u, top(u));
    // Crescent tail: high upper lobe, nearly as long lower one.
    Q(body, 1.04, 12, 1.2, 37);
    Q(body, 1.1, 14, 1.06, 1);
    Q(body, 1.09, -9, 1.16, -29);
    Q(body, 1.04, -9, 0.98, -belly(0.98));
    // Back along the belly, with anal and pelvic fins.
    for (u = 0.94; u >= 0.86; u -= 0.03) Lto(body, u, -belly(u));
    Q(body, 0.845, -belly(0.84) - 5, 0.825, -belly(0.82) - 6);
    for (u = 0.8; u >= 0.67; u -= 0.03) Lto(body, u, -belly(u));
    Q(body, 0.66, -belly(0.66) - 9, 0.64, -belly(0.64) - 11);
    Lto(body, 0.61, -belly(0.61));
    for (u = 0.58; u >= 0.02; u -= 0.025) Lto(body, u, -belly(u));
    Q(body, 0, -2, 0, 1.5);
    body.closePath();

    // The moonlit ridge of the back, for the rim light.
    M(back, 0.01, 2);
    for (u = 0.03; u <= 0.335; u += 0.025) Lto(back, u, top(u));
    Q(back, 0.37, 24, 0.445, 40);
    M(back, 0.48, top(0.48));
    for (u = 0.5; u <= 0.98; u += 0.03) Lto(back, u, top(u));
    Q(back, 1.04, 12, 1.2, 37);

    // Long sickle pectoral fin on the near side.
    M(fin, 0.25, -belly(0.25) * 0.35);
    Q(fin, 0.29, -belly(0.3) - 16, 0.39, -belly(0.39) - 28);
    Q(fin, 0.34, -belly(0.33) - 10, 0.33, -belly(0.33) * 0.6);
    fin.closePath();
    return { body: body, back: back, fin: fin };
  }

  function drawShark(ctx, f, mode, alpha) {
    var p = f.paths = sharkPaths(f), at = f.at, s = f.s;
    ctx.globalAlpha = alpha;
    if (mode !== 'lit') {
      // Reflection or submerged: one soft, flat shape.
      ctx.fillStyle = mode === 'under' ? 'rgb(4, 22, 40)' : 'rgb(1, 8, 18)';
      ctx.fill(p.body);
      ctx.fill(p.fin);
      ctx.globalAlpha = 1;
      return;
    }
    // Countershaded: near-black back, a slate belly lit from the water.
    var a = at(0.36, top(0.36)), b = at(0.36, -belly(0.36));
    var g = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
    g.addColorStop(0, '#030c16');
    g.addColorStop(0.52, '#0b2132');
    g.addColorStop(0.62, '#24465a');
    g.addColorStop(1, '#3a6276');
    ctx.fillStyle = g;
    ctx.fill(p.body);

    // A wet sheen running down the flank.
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (var u = 0.06; u <= 0.9; u += 0.04) {
      var q = at(u, top(u) * 0.35);
      if (u === 0.06) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y);
    }
    ctx.strokeStyle = 'rgba(150, 205, 235, 0.10)';
    ctx.lineWidth = 3 * s;
    ctx.stroke();

    // Gill slits, mouth, eye.
    ctx.strokeStyle = 'rgba(0, 4, 10, 0.55)';
    ctx.lineWidth = 0.9 * s;
    for (var k = 0; k < 5; k++) {
      var gu = 0.205 + k * 0.016, g1 = at(gu, top(gu) * 0.25), g2 = at(gu + 0.006, -belly(gu) * 0.55);
      ctx.beginPath(); ctx.moveTo(g1.x, g1.y); ctx.lineTo(g2.x, g2.y); ctx.stroke();
    }
    var m1 = at(0.045, -belly(0.045) * 0.55), m2 = at(0.16, -belly(0.16) * 0.8), mc = at(0.11, -belly(0.11) * 0.62);
    ctx.beginPath(); ctx.moveTo(m1.x, m1.y); ctx.quadraticCurveTo(mc.x, mc.y, m2.x, m2.y); ctx.stroke();
    var e = at(0.085, top(0.085) * 0.35);
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.arc(e.x, e.y, 1.7 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(210, 240, 255, 0.8)';
    ctx.beginPath(); ctx.arc(e.x + 0.5 * s, e.y - 0.5 * s, 0.55 * s, 0, Math.PI * 2); ctx.fill();

    // The pectoral fin, a shade lighter so it reads against the body.
    ctx.fillStyle = '#0e2638';
    ctx.fill(p.fin);
    ctx.strokeStyle = 'rgba(130, 190, 225, 0.22)';
    ctx.lineWidth = 0.8 * s;
    ctx.stroke(p.fin);

    // Moonlight catching the ridge of the back.
    ctx.strokeStyle = 'rgba(175, 222, 248, 0.55)';
    ctx.lineWidth = 1.1 * s;
    ctx.stroke(p.back);
    ctx.globalAlpha = 1;
  }

  function addDrop(x, y, vx, vy, r) {
    if (state.drops.length > 700) return;
    state.drops.push({ x: x, y: y, vx: vx, vy: vy, r: r, life: 1 });
  }

  // A burst of spray where the shark breaks the surface. power ~ 1 on exit.
  function splash(x, y, s, power, vx) {
    var n = Math.round(110 * power);
    for (var i = 0; i < n; i++) {
      var spread = (Math.random() - 0.5) * 2;
      var up = 120 + Math.pow(Math.random(), 1.6) * 480 * power;
      addDrop(x + spread * 26 * s, y, (spread * 110 + vx * 0.25) * s, -up * s,
        (0.5 + Math.pow(Math.random(), 3) * 2.4) * s);
    }
    state.rings.push({ x: x, y: y, age: 0, size: s * (0.8 + power * 0.4) });
    state.foam.push({ x: x, y: y, age: 0, size: s * (0.7 + power * 0.5) });
  }

  // Where the spine pierces the waterline, if it does.
  function crossing(f, line) {
    for (var i = 0; i < f.pts.length - 1; i++) {
      var p = f.pts[i], q = f.pts[i + 1];
      if ((p.y - line) * (q.y - line) <= 0 && p.y !== q.y) {
        return p.x + (q.x - p.x) * (line - p.y) / (q.y - p.y);
      }
    }
    return null;
  }

  var GRAVITY = 900;

  function ease(k) {
    k = Math.max(0, Math.min(1, k));
    return k * k * k * (k * (6 * k - 15) + 10);
  }

  // One shark at time t (s) since its centre of mass broke the surface. It
  // comes up almost vertically, hangs at the top, then rolls forward and
  // falls back in head first: the roll is eased, never tied to the arc.
  function leapFrame(p, t) {
    var g = GRAVITY, vy0 = g * p.T / 2, vx = p.span / p.T;
    var tc = Math.min(t, p.T + 0.45);
    var x = p.x0 + vx * t, y, vy;
    if (t < 0) { y = p.line - vy0 * t; vy = -vy0; }
    else { y = p.line - vy0 * tc + 0.5 * g * tc * tc; vy = -vy0 + g * tc; if (t > tc) y += vy * (t - tc); }
    var up = -Math.PI / 2 + 0.14, down = 1.2;
    var air = ease(t / 0.5);
    return spine({
      x: x, y: y, s: p.s, vx: vx, vy: vy, t: t,
      angle: function (tt) { return up + (down - up) * ease((tt - 0.18 * p.T) / (0.85 * p.T)); },
      sway: 0.2 - air * 0.14,
      phase: t * 7.5 + p.seed,
      tail: 0.86 + 0.14 * Math.cos(t * 7.5 + p.seed - 4)
    });
  }

  function drawLeap(now, dt, alpha) {
    var ctx = state.ctx, w = window.innerWidth, h = window.innerHeight;
    ctx.clearRect(0, 0, w, h);
    state.leap.style.opacity = alpha;
    if (alpha <= 0.01) return;

    var narrow = w < 700;
    var waterY = h * (narrow ? 0.90 : 0.83);
    var size = narrow ? 0.5 : Math.min(1.05, w / 1350);
    var lift = h * (narrow ? 0.07 : 0.15);
    var span = w * (narrow ? 0.08 : 0.05);
    var PERIOD = 9, LEAD = 0.55;
    var pair = [
      { delay: 0.0, x0: w * (narrow ? 0.2 : 0.55), dy: 0, s: size, k: 1.0, seed: 0 },
      { delay: 1.1, x0: w * (narrow ? 0.5 : 0.74), dy: h * 0.04, s: size * 0.82, k: 0.8, seed: 2 }
    ];
    var frames = [];

    pair.forEach(function (q, i) {
      var p = {
        line: waterY + q.dy, s: q.s, seed: q.seed, x0: q.x0,
        H: (150 * q.s + lift * 0.5) * q.k, span: span * q.k
      };
      p.T = Math.sqrt(8 * p.H / GRAVITY);
      var t = still ? p.T * (0.42 + i * 0.2)
        : (((now - 0.5 - q.delay) % PERIOD) + PERIOD) % PERIOD - LEAD;
      if (!still && now < 0.5 + q.delay) return;
      if (t > p.T + 1.1) { state.prev[i] = null; return; }
      var f = leapFrame(p, t);
      f.line = p.line;
      frames.push(f);

      // Splashes when the snout and the tail break the surface each way.
      var head = f.at(0, 0), tail = f.at(1, 0), last = state.prev[i];
      if (!still && last) {
        if (last.hy > p.line && head.y <= p.line) splash(head.x, p.line, p.s, 1, f.vx);
        if (last.ty > p.line && tail.y <= p.line) splash(tail.x, p.line, p.s, 0.45, f.vx);
        if (last.hy < p.line && head.y >= p.line) splash(head.x, p.line, p.s, 1.6, f.vx);
        if (last.ty < p.line && tail.y >= p.line) splash(tail.x, p.line, p.s, 0.7, f.vx);
      }
      state.prev[i] = { hy: head.y, ty: tail.y };

      if (!still) {
        // Water sheeting off where the body passes through the surface...
        var cx = crossing(f, p.line);
        if (cx !== null && t > -0.2) {
          for (var k = 0; k < 6; k++) {
            addDrop(cx + (Math.random() - 0.5) * 14 * p.s, p.line,
              (f.vx * 0.3 + (Math.random() - 0.5) * 90),
              (f.vy * (0.25 + Math.random() * 0.35) - 40 * Math.random()),
              (0.5 + Math.random() * 1.4) * p.s);
          }
        }
        // ...and dripping off the belly and fins while it's in the air.
        if (t > 0 && t < p.T && Math.random() < 0.7) {
          var du = 0.35 + Math.random() * 0.75, d = f.at(du, -belly(Math.min(du, 1)));
          if (d.y < p.line) addDrop(d.x, d.y, f.vx * 0.55 + (Math.random() - 0.5) * 40,
            f.vy * 0.4, (0.5 + Math.random()) * p.s);
        }
      }
    });

    // Back to front: reflections, the body under the surface, foam, rings.
    frames.forEach(function (f) {
      ctx.save();
      ctx.beginPath(); ctx.rect(0, f.line, w, h - f.line); ctx.clip();
      ctx.translate(0, f.line); ctx.scale(1, -0.6); ctx.translate(0, -f.line - 6);
      drawShark(ctx, f, 'reflect', 0.28);
      ctx.restore();
      ctx.save();
      ctx.beginPath(); ctx.rect(0, f.line, w, h - f.line); ctx.clip();
      drawShark(ctx, f, 'under', Math.max(0, 0.5 - Math.max(0, f.y - f.line) / (260 * f.s)));
      ctx.restore();
    });

    state.foam = state.foam.filter(function (o) { return o.age < 2.6; });
    state.foam.forEach(function (o) {
      o.age += dt;
      var r = (34 + o.age * 30) * o.size, fade = 1 - o.age / 2.6;
      var gr = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, r);
      gr.addColorStop(0, 'rgba(215, 240, 252, ' + 0.55 * fade * fade + ')');
      gr.addColorStop(0.6, 'rgba(175, 220, 245, ' + 0.14 * fade + ')');
      gr.addColorStop(1, 'rgba(175, 220, 245, 0)');
      ctx.save();
      ctx.translate(o.x, o.y); ctx.scale(1, 0.16); ctx.translate(-o.x, -o.y);
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(o.x, o.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    state.rings = state.rings.filter(function (r) { return r.age < 2.2; });
    state.rings.forEach(function (r) {
      r.age += dt;
      for (var k = 0; k < 2; k++) {
        var ra = r.age - k * 0.35;
        if (ra <= 0) continue;
        ctx.strokeStyle = 'rgba(175, 220, 245, ' + 0.28 * Math.max(0, 1 - ra / 1.85) + ')';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, (22 + ra * 80) * r.size, (3 + ra * 9) * r.size, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    });

    // The sharks above the water.
    frames.forEach(function (f) {
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, w, f.line); ctx.clip();
      drawShark(ctx, f, 'lit', 1);
      // Whitewater clinging to the body where it pierces the surface.
      var band = 36 * f.s, cx = crossing(f, f.line);
      if (cx !== null) {
        ctx.beginPath(); ctx.rect(0, f.line - band, w, band); ctx.clip();
        var wg = ctx.createLinearGradient(0, f.line - band, 0, f.line);
        wg.addColorStop(0, 'rgba(215, 240, 252, 0)');
        wg.addColorStop(1, 'rgba(215, 240, 252, 0.55)');
        ctx.fillStyle = wg;
        ctx.fill(f.paths.body);
        var mr = 30 * f.s, mg = ctx.createRadialGradient(cx, f.line, 0, cx, f.line, mr);
        mg.addColorStop(0, 'rgba(225, 245, 255, 0.6)');
        mg.addColorStop(1, 'rgba(200, 235, 250, 0)');
        ctx.translate(cx, f.line); ctx.scale(1, 0.35); ctx.translate(-cx, -f.line);
        ctx.fillStyle = mg;
        ctx.beginPath(); ctx.arc(cx, f.line, mr, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    });

    // Spray: round droplets, stretched a little when they're moving fast.
    var gd = GRAVITY;
    state.drops = state.drops.filter(function (d) { return d.life > 0; });
    ctx.lineCap = 'round';
    state.drops.forEach(function (d) {
      d.vy += gd * dt;
      d.vx *= 1 - 0.6 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.life -= dt * 0.55;
      if (d.y > waterY + 30) d.life = 0;
      var a = Math.max(0, Math.min(1, d.life * 1.6)) * 0.85;
      var sp = Math.sqrt(d.vx * d.vx + d.vy * d.vy);
      ctx.strokeStyle = 'rgba(218, 242, 252, ' + a + ')';
      ctx.lineWidth = d.r * 2;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      var tl = Math.min(0.022, 6 / (sp + 1));
      ctx.lineTo(d.x - d.vx * tl * (sp > 250 ? 1 : 0.3), d.y - d.vy * tl * (sp > 250 ? 1 : 0.3) + 0.01);
      ctx.stroke();
    });
  }

  function render(ms) {
    if (!state) return;
    var now = (ms - state.start) / 1000;
    var tilt = tiltAmount();
    // About 30 frames a second is plenty for slow water.
    if (still || now - state.lastWater > 0.032) {
      state.lastWater = now;
      if (state.gl) {
        var g = state.gl;
        g.gl.uniform2f(g.res, state.water.width, state.water.height);
        g.gl.uniform1f(g.time, still ? 8 : now);
        g.gl.uniform1f(g.tilt, tilt);
        g.gl.drawArrays(g.gl.TRIANGLES, 0, 3);
      }
    }
    if (state.leap) drawLeap(now, Math.min(0.05, now - state.last), 1 - Math.min(1, tilt * 1.6));
    state.last = now;
    if (window.SeaLife) {
      // On the landing page they surface into view as the camera tips down.
      window.SeaLife.draw(state.lifeCtx, still ? 0 : now, window.innerWidth, window.innerHeight, tilt);
    }
    // The landing page starts clear and dims its reading column on scroll.
    document.documentElement.style.setProperty('--sea-scrim', state.landing ? tilt : 1);
    if (!still) state.frame = requestAnimationFrame(render);
  }

  function redraw() {
    if (!state) return;
    resize();
    if (still) state.frame = requestAnimationFrame(render);
  }

  function onScroll() {
    if (still && state) state.frame = requestAnimationFrame(render);
  }

  function stop() {
    if (!state) return;
    cancelAnimationFrame(state.frame);
    window.removeEventListener('resize', redraw);
    window.removeEventListener('scroll', onScroll);
    if (state.water.parentNode) state.water.parentNode.removeChild(state.water);
    if (state.leap) state.leap.parentNode.removeChild(state.leap);
    state.life.parentNode.removeChild(state.life);
    document.documentElement.style.removeProperty('--sea-scrim');
    state = null;
  }

  function start(landing) {
    stop();
    state = {
      landing: landing, water: canvas('ocean-water'), start: performance.now(),
      last: 0, lastWater: -1, prev: [], drops: [], rings: [], foam: []
    };
    state.life = canvas('ocean-life');
    state.lifeCtx = state.life.getContext('2d');
    state.gl = initGl(state.water);
    if (!state.gl) state.water.style.display = 'none';
    if (landing && window.Path2D) {
      state.leap = canvas('ocean-leap');
      state.ctx = state.leap.getContext('2d');
    }
    resize();
    window.addEventListener('resize', redraw);
    window.addEventListener('scroll', onScroll, { passive: true });
    state.frame = requestAnimationFrame(render);
  }

  window.Ocean = { start: start, stop: stop };
})();
