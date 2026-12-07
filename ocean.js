/* =========================================================================
   ocean.js — the backdrop for the shark theme.

   Two canvases behind the page. The first is a WebGL shader painting the
   water: a moonlit horizon at the top of the page that turns into sea foam
   seen from above as you scroll. The second, on the landing page only, draws
   two shark silhouettes leaping with their splashes and reflections.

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

  // A shark in profile, facing right, about 200 units long.
  var SHARK = 'M100,2 C80,-12 45,-20 16,-19 L-6,-47 C-7,-34 -11,-22 -21,-15 ' +
    'C-45,-10 -62,-7 -73,-5 L-106,-38 C-95,-20 -89,-8 -87,0 C-89,8 -92,16 -98,26 ' +
    'L-72,5 C-45,10 -12,19 16,19 L-3,43 C18,36 35,26 43,16 C66,14 88,10 100,2 Z';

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

  function splash(x, y, size, dir) {
    for (var i = 0; i < 150; i++) {
      state.drops.push({
        x: x + (Math.random() - 0.5) * 60 * size,
        y: y,
        vx: (Math.random() - 0.5) * 90 * size + dir * 30 * size,
        vy: -(40 + Math.random() * Math.random() * 260) * size,
        r: (0.4 + Math.random() * Math.random() * 2.2) * size,
        life: 1
      });
    }
    state.rings.push({ x: x, y: y, age: 0, size: size });
  }

  function silhouette(x, y, angle, scale, waterY) {
    var ctx = state.ctx;
    // Reflection, faint and squashed, only below the waterline.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, waterY, window.innerWidth, window.innerHeight);
    ctx.clip();
    ctx.translate(x, waterY + (waterY - y) * 0.7 + 8);
    ctx.scale(scale, -scale * 0.7);
    ctx.rotate(angle);
    ctx.fillStyle = 'rgba(1, 8, 18, 0.30)';
    ctx.fill(state.shape);
    ctx.restore();
    // The shark itself, hidden below the waterline so it rises out of it.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, window.innerWidth, waterY);
    ctx.clip();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#020a15';
    ctx.fill(state.shape);
    ctx.strokeStyle = 'rgba(140, 195, 235, 0.38)';
    ctx.lineWidth = 0.9;
    ctx.stroke(state.shape);
    ctx.restore();
  }

  function drawLeap(now, dt, alpha) {
    var ctx = state.ctx, w = window.innerWidth, h = window.innerHeight;
    ctx.clearRect(0, 0, w, h);
    state.leap.style.opacity = alpha;
    if (alpha <= 0.01) return;

    var narrow = w < 700;
    var waterY = h * (narrow ? 0.90 : 0.83);
    var size = narrow ? 0.55 : Math.min(1.15, w / 1300);
    var height = h * (narrow ? 0.09 : 0.19);
    var span = w * (narrow ? 0.34 : 0.19);
    var pair = [
      { delay: 0.0, x0: w * (narrow ? 0.18 : 0.54), dy: 0, s: size, lift: 1.0 },
      { delay: 0.7, x0: w * (narrow ? 0.46 : 0.72), dy: h * 0.045, s: size * 0.86, lift: 0.78 }
    ];

    pair.forEach(function (p, i) {
      var line = waterY + p.dy;
      var u = still ? 0.5 + i * 0.12 : (((now - 0.6 - p.delay) % 8 + 8) % 8) / 2.4;
      var prev = state.prev[i];
      state.prev[i] = u;
      if (!still && prev !== undefined) {
        if (prev > u && u < 0.3) splash(p.x0, line, p.s, -1);
        if (prev < 0.92 && u >= 0.92 && u < 1.2) splash(p.x0 + span, line, p.s, 1);
      }
      if (u > 1.15 || (!still && now < 0.6 + p.delay)) return;
      var H = height * p.lift;
      var x = p.x0 + span * u;
      // Dips slightly below the line at both ends so the tail clears the water.
      var y = line + 35 * p.s - (H + 35 * p.s) * 4 * u * (1 - u);
      var angle = Math.atan2(-(H + 35 * p.s) * 4 * (1 - 2 * u), span);
      silhouette(x, y, angle, p.s, line);
    });

    state.rings = state.rings.filter(function (r) { return r.age < 1.8; });
    state.rings.forEach(function (r) {
      r.age += dt;
      ctx.strokeStyle = 'rgba(175, 220, 245, ' + 0.30 * Math.max(0, 1 - r.age / 1.8) + ')';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, (18 + r.age * 70) * r.size, (3 + r.age * 8) * r.size, 0, 0, Math.PI * 2);
      ctx.stroke();
    });

    state.drops = state.drops.filter(function (d) { return d.life > 0; });
    state.drops.forEach(function (d) {
      d.vy += 260 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.life -= dt * 0.85;
      if (d.y > waterY + 40) d.life = 0;
      ctx.strokeStyle = 'rgba(205, 238, 250, ' + Math.max(0, d.life) * 0.75 + ')';
      ctx.lineWidth = d.r;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - d.vx * 0.035, d.y - d.vy * 0.035);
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
      last: 0, lastWater: -1, prev: [], drops: [], rings: []
    };
    state.life = canvas('ocean-life');
    state.lifeCtx = state.life.getContext('2d');
    state.gl = initGl(state.water);
    if (!state.gl) state.water.style.display = 'none';
    if (landing && window.Path2D) {
      state.leap = canvas('ocean-leap');
      state.ctx = state.leap.getContext('2d');
      state.shape = new Path2D(SHARK);
    }
    resize();
    window.addEventListener('resize', redraw);
    window.addEventListener('scroll', onScroll, { passive: true });
    state.frame = requestAnimationFrame(render);
  }

  window.Ocean = { start: start, stop: stop };
})();
