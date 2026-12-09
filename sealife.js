/* =========================================================================
   sealife.js — the animals of the shark theme.

   Sharks and rays seen from above, swimming through the water behind the
   page. Each is a set of curves in its own coordinates (head toward +x,
   about 220 units long). Every point is passed through a "swim" function
   before drawing, which is what makes tails sweep and wings beat.

   ocean.js calls SeaLife.draw() once a frame.
   ========================================================================= */
(function () {
  'use strict';

  // The left half of each outline, snout to tail, as cubic segments
  // [c1x, c1y, c2x, c2y, x, y]. The right half is its mirror image.
  var SPECIES = {
    whale: {
      nose: 100, edge: '#7fa3cc', mid: '#b4d1ee',
      half: [[100,-17, 96,-25, 84,-27], [68,-31, 50,-30, 36,-29], [24,-40, 4,-62, -20,-70],
             [-9,-54, 2,-38, 2,-25], [-14,-21, -28,-17, -38,-14], [-44,-21, -50,-27, -59,-26],
             [-54,-19, -52,-14, -52,-11], [-66,-7, -76,-5, -84,-4], [-93,-12, -105,-29, -122,-35],
             [-112,-18, -105,-6, -102,0]]
    },
    hammerhead: {
      nose: 92, edge: '#8ea9c9', mid: '#c9dcee',
      half: [[93,-9, 90,-18, 91,-28], [92,-37, 89,-43, 82,-43], [76,-42, 74,-32, 74,-23],
             [73,-14, 68,-11, 57,-12], [48,-15, 40,-17, 33,-17], [26,-27, 12,-43, -6,-49],
             [1,-36, 8,-24, 9,-15], [-10,-13, -24,-12, -34,-10], [-40,-17, -47,-22, -54,-22],
             [-50,-16, -48,-11, -48,-8], [-62,-5, -74,-4, -82,-3], [-90,-8, -102,-23, -117,-28],
             [-108,-14, -102,-5, -100,0]]
    },
    reef: {
      nose: 100, edge: '#93b5c8', mid: '#d2e8f0',
      half: [[100,-7, 87,-14, 69,-17], [57,-19, 47,-20, 38,-20], [28,-31, 8,-53, -14,-62],
             [-5,-47, 6,-30, 8,-18], [-10,-15, -24,-13, -34,-11], [-40,-18, -48,-24, -55,-23],
             [-50,-17, -48,-12, -48,-9], [-62,-6, -74,-4, -82,-3], [-90,-8, -102,-23, -117,-27],
             [-108,-14, -102,-5, -100,0]]
    },
    stingray: {
      nose: 60, edge: '#a29ccd', mid: '#d6d2f0', eye: [30, 11], ray: true, tail: -138,
      half: [[54,-9, 40,-31, 17,-50], [6,-61, -10,-64, -18,-55], [-30,-40, -40,-20, -46,-9],
             [-48,-5, -50,-2, -51,0]]
    },
    manta: {
      // Wide, swept-back wings, a blunt head and the two cephalic fins
      // (the "horns") curling forward either side of the mouth.
      nose: 44, edge: '#3a4659', mid: '#5d6c84', eye: [36, 21], ray: true, tail: -108, span: 100,
      half: [[44,-7, 43,-13, 41,-18], [28,-34, 4,-82, -34,-106], [-24,-80, -20,-48, -32,-27],
             [-40,-15, -44,-7, -46,0]]
    }
  };

  // Who swims on which page: lane is a fraction of the screen height, from
  // where along the width it starts, direction, speed and length in pixels.
  var CASTS = {
    index: [
      { kind: 'hammerhead', lane: 0.24, from: 0.88, dir: -1, speed: 22, len: 200 },
      { kind: 'whale', lane: 0.74, from: 0.10, dir: 1, speed: 15, len: 330 },
      { kind: 'stingray', lane: 0.52, from: 0.93, dir: -1, speed: 13, len: 150 }
    ],
    experience: [
      { kind: 'manta', lane: 0.22, from: 0.84, dir: -1, speed: 16, len: 150 },
      { kind: 'reef', lane: 0.72, from: 0.08, dir: 1, speed: 24, len: 200 }
    ],
    projects: [
      { kind: 'hammerhead', lane: 0.22, from: 0.86, dir: -1, speed: 21, len: 200 },
      { kind: 'stingray', lane: 0.76, from: 0.08, dir: 1, speed: 14, len: 160 }
    ],
    publications: [
      { kind: 'stingray', lane: 0.24, from: 0.85, dir: -1, speed: 13, len: 160 },
      { kind: 'reef', lane: 0.76, from: 0.10, dir: 1, speed: 23, len: 200 }
    ],
    connect: [
      { kind: 'whale', lane: 0.80, from: 0.14, dir: 1, speed: 15, len: 340 },
      { kind: 'manta', lane: 0.22, from: 0.88, dir: -1, speed: 14, len: 130 }
    ]
  };

  function page() {
    var name = location.pathname.split('/').pop().replace('.html', '');
    return CASTS[name] ? name : 'index';
  }

  function swimmer(spec, t) {
    return function (x, y) {
      if (spec.ray) {
        // Wing tips beat; the midline stays still.
        var reach = Math.min(1, Math.abs(y) / (spec.span || 60));
        var tail = x < -52 ? Math.sin(x * 0.045 + t * 1.6) * 9 * Math.min(1, (-52 - x) / 60) : 0;
        var beat = Math.sin(t * 2.1 + x * 0.035);
        return [x - beat * 7 * reach * reach, y * (1 + 0.13 * beat * reach) + tail];
      }
      // A wave running head to tail, growing toward the tail.
      var w = Math.pow(Math.max(0, Math.min(1, (60 - x) / 170)), 1.5);
      return [x, y + Math.sin(x * 0.028 + t * 2.4) * 17 * w];
    };
  }

  function curve(ctx, bend, s) {
    var a = bend(s[0], s[1]), b = bend(s[2], s[3]), c = bend(s[4], s[5]);
    ctx.bezierCurveTo(a[0], a[1], b[0], b[1], c[0], c[1]);
  }

  function outline(ctx, spec, bend) {
    var h = spec.half, start = bend(spec.nose, 0), i;
    ctx.beginPath();
    ctx.moveTo(start[0], start[1]);
    for (i = 0; i < h.length; i++) curve(ctx, bend, h[i]);
    for (i = h.length - 1; i >= 0; i--) {
      var s = h[i], px = i ? h[i - 1][4] : spec.nose, py = i ? h[i - 1][5] : 0;
      curve(ctx, bend, [s[2], -s[3], s[0], -s[1], px, -py]);
    }
    ctx.closePath();
  }

  function dot(ctx, bend, x, y, r) {
    var p = bend(x, y);
    ctx.beginPath();
    ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
    ctx.fill();
  }

  // A tapering ribbon along the midline, used for ray tails.
  function ribbon(ctx, bend, from, to, width) {
    var i, p, n = 18, pts = [];
    for (i = 0; i <= n; i++) {
      var x = from + (to - from) * i / n;
      pts.push([x, width * (1 - i / n) + 0.6]);
    }
    ctx.beginPath();
    for (i = 0; i <= n; i++) { p = bend(pts[i][0], -pts[i][1]); ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }
    for (i = n; i >= 0; i--) { p = bend(pts[i][0], pts[i][1]); ctx.lineTo(p[0], p[1]); }
    ctx.fill();
  }

  // A slim fin seen from above: a soft blade lying along the back.
  function blade(ctx, bend, front, back, half) {
    var len = front - back, a = bend(front, 0), b = bend(back, 0);
    var l = bend(front - len * 0.45, -half), r = bend(front - len * 0.45, half);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.quadraticCurveTo(l[0], l[1], b[0], b[1]);
    ctx.quadraticCurveTo(r[0], r[1], a[0], a[1]);
    ctx.fill();
  }

  // A manta's cephalic fin: a narrow lobe reaching forward from the head,
  // its tip curling in toward the mouth. side is -1 or 1.
  function horn(ctx, bend, side, t) {
    var curl = Math.sin(t * 1.3 + side) * 2;
    var p = function (x, y) { return bend(x, y * side); };
    var a = p(40, 20), c1 = p(52, 26), c2 = p(64, 24 + curl), tip = p(68, 16 + curl);
    var c3 = p(70, 10), c4 = p(62, 8), b = p(56, 11);
    var c5 = p(48, 12), c6 = p(44, 11), e = p(40, 11);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], tip[0], tip[1]);
    ctx.bezierCurveTo(c3[0], c3[1], c4[0], c4[1], b[0], b[1]);
    ctx.bezierCurveTo(c5[0], c5[1], c6[0], c6[1], e[0], e[1]);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  function markings(ctx, kind, bend) {
    var x, y;
    if (kind === 'whale') {
      ctx.fillStyle = 'rgba(244, 251, 255, 0.82)';
      for (x = 80, y = 0; x > -64; x -= 11, y++) {
        var half = x > 0 ? 22 : Math.max(5, 22 + x * 0.26);
        for (var k = -half + (y % 2) * 5; k <= half; k += 10) dot(ctx, bend, x, k, x > -30 ? 2.1 : 1.5);
      }
      ctx.strokeStyle = 'rgba(244, 251, 255, 0.30)';
      ctx.lineWidth = 1.4;
      [46, 24, 2, -20].forEach(function (sx) {
        var a = bend(sx, -24), m = bend(sx - 8, 0), b = bend(sx, 24);
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.quadraticCurveTo(m[0], m[1], b[0], b[1]);
        ctx.stroke();
      });
    } else if (kind === 'manta') {
      // Pale shoulder patches, swept back from the head like a chevron.
      ctx.fillStyle = 'rgba(236, 244, 252, 0.78)';
      [-1, 1].forEach(function (side) {
        var a = bend(26, 12 * side), b = bend(6, 52 * side), c = bend(-6, 46 * side);
        var d = bend(-14, 16 * side), m1 = bend(20, 34 * side), m2 = bend(0, 30 * side);
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.quadraticCurveTo(m1[0], m1[1], b[0], b[1]);
        ctx.lineTo(c[0], c[1]);
        ctx.quadraticCurveTo(m2[0], m2[1], d[0], d[1]);
        ctx.closePath();
        ctx.fill();
      });
    } else if (kind === 'stingray') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      [[8, 32, 3], [-6, 40, 2.2], [-18, 27, 2.6], [14, 22, 1.8], [-30, 14, 1.8]].forEach(function (d) {
        dot(ctx, bend, d[0], d[1], d[2]);
        dot(ctx, bend, d[0] - 3, -d[1], d[2]);
      });
    }
  }

  function creature(ctx, c, t) {
    var spec = SPECIES[c.kind], bend = swimmer(spec, t);

    // Shadow on the water far below, which sets the animal at a depth.
    ctx.save();
    ctx.translate(26, 38);
    ctx.fillStyle = 'rgba(0, 8, 20, 0.30)';
    outline(ctx, spec, bend);
    ctx.fill();
    if (spec.ray) ribbon(ctx, bend, -44, spec.tail, c.kind === 'manta' ? 3 : 6);
    if (c.kind === 'manta') { ctx.strokeStyle = 'rgba(0,0,0,0)'; horn(ctx, bend, -1, t); horn(ctx, bend, 1, t); }
    ctx.restore();

    var g = ctx.createLinearGradient(0, -58, 0, 58);
    g.addColorStop(0, spec.edge);
    g.addColorStop(0.5, spec.mid);
    g.addColorStop(1, spec.edge);

    if (spec.ray) {
      ctx.fillStyle = spec.edge;
      ribbon(ctx, bend, -44, spec.tail, c.kind === 'manta' ? 2.5 : 5);
    }

    ctx.fillStyle = g;
    outline(ctx, spec, bend);
    ctx.fill();
    ctx.strokeStyle = 'rgba(230, 246, 255, 0.45)';   // moonlit rim
    ctx.lineWidth = 0.9;
    ctx.stroke();

    markings(ctx, c.kind, bend);

    if (c.kind === 'manta') {
      ctx.fillStyle = spec.edge;                     // the two horns
      ctx.strokeStyle = 'rgba(230, 246, 255, 0.45)';
      ctx.lineWidth = 0.9;
      horn(ctx, bend, -1, t);
      horn(ctx, bend, 1, t);
      blade(ctx, bend, -38, -50, 4);                 // small dorsal fin
    } else if (spec.ray) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      blade(ctx, bend, 46, -46, 17);
    } else {
      ctx.fillStyle = spec.edge;
      blade(ctx, bend, 18, -16, 8);                  // first dorsal fin
      blade(ctx, bend, -52, -68, 4.5);               // second dorsal fin
      ctx.strokeStyle = 'rgba(60, 92, 128, 0.35)';   // gill slits
      ctx.lineWidth = 1.3;
      [52, 46, 40].forEach(function (x) {
        [-1, 1].forEach(function (side) {
          var a = bend(x, 10 * side), m = bend(x - 4, 14 * side), b = bend(x - 2, 18 * side);
          ctx.beginPath();
          ctx.moveTo(a[0], a[1]);
          ctx.quadraticCurveTo(m[0], m[1], b[0], b[1]);
          ctx.stroke();
        });
      });
    }

    // Only the rays have eyes on top; a shark's face sideways, out of sight.
    if (spec.ray) {
      [-1, 1].forEach(function (side) {
        ctx.fillStyle = '#1c3350';
        dot(ctx, bend, spec.eye[0], spec.eye[1] * side, 3.1);
        ctx.fillStyle = '#fff';
        dot(ctx, bend, spec.eye[0] + 1, spec.eye[1] * side - 1, 1.1);
      });
    }
  }

  function draw(ctx, now, w, h, alpha) {
    ctx.clearRect(0, 0, w, h);
    if (alpha <= 0.01) return;
    var shrink = Math.max(0.6, Math.min(1, w / 1300));

    CASTS[page()].forEach(function (c, i) {
      var len = c.len * shrink;
      var lap = w + len * 2;
      // Distance along its crossing; it wraps once fully off screen.
      var start = (c.dir > 0 ? c.from * w : (1 - c.from) * w) + len;
      var gone = (start + now * c.speed) % lap;
      var x = c.dir > 0 ? gone - len : w + len - gone;
      var phase = now * 0.22 + i * 2;
      var y = c.lane * h + Math.sin(phase) * 26;
      var heading = Math.atan2(Math.cos(phase) * 26 * 0.22, c.speed * c.dir);

      ctx.save();
      ctx.globalAlpha = alpha * 0.9;
      ctx.translate(x, y);
      ctx.rotate(heading);
      ctx.scale(len / 220, len / 220);
      creature(ctx, c, now + i * 1.7);
      ctx.restore();
    });

    // Sink them deeper under the reading column, so text stays clear.
    var column = Math.min(900, w);
    var left = (w - column) / 2, right = left + column;
    var fade = ctx.createLinearGradient(left - 60, 0, right + 60, 0);
    var edge = 60 / (column + 120);
    fade.addColorStop(0, 'rgba(0,0,0,0)');
    fade.addColorStop(edge * 2, 'rgba(0,0,0,0.58)');
    fade.addColorStop(1 - edge * 2, 'rgba(0,0,0,0.58)');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = fade;
    ctx.fillRect(left - 60, 0, column + 120, h);
    ctx.restore();
  }

  window.SeaLife = { draw: draw };
})();
